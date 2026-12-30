
const express = require("express");
const { body, validationResult } = require("express-validator");
const { pool } = require("../config/db");

const router = express.Router();

// Check whether student is logged in
function checkLogin(req, res, next) {
    if (!req.session || !req.session.student) {
        return res.status(401).json({
            success: false,
            message: "Please log in first."
        });
    }

    next();
}

router.use(checkLogin);

// =============================================
// 1. GET ALL OTHER STUDENTS
// =============================================

// =============================================
// 1. GET STUDENTS BASED ON PROFILE VISIBILITY
// =============================================

router.get("/students", async (req, res) => {
    try {
        const studentId = req.session.student.studentId;

        const [students] = await pool.execute(
            `SELECT
                s.student_id,
                s.full_name,
                s.department
             FROM students s
             LEFT JOIN privacy_settings ps
                ON ps.student_id = s.student_id
             WHERE s.student_id != ?
               AND (
                    COALESCE(ps.profile_visibility, 'public') = 'public'

                    OR

                    (
                        COALESCE(ps.profile_visibility, 'public') = 'friends'
                        AND EXISTS (
                            SELECT 1
                            FROM friend_requests fr
                            WHERE fr.status = 'accepted'
                              AND (
                                  (fr.sender_id = ? AND fr.receiver_id = s.student_id)
                                  OR
                                  (fr.sender_id = s.student_id AND fr.receiver_id = ?)
                              )
                        )
                    )
               )
             ORDER BY s.full_name ASC`,
            [studentId, studentId, studentId]
        );

        res.json({
            success: true,
            students
        });

    } catch (error) {
        console.error("Get students error:", error.message);

        res.status(500).json({
            success: false,
            message: "Unable to load students."
        });
    }
});


// =============================================
// 2. SEND FRIEND REQUEST
// =============================================

router.post("/request/:studentId", async (req, res) => {
    const senderId = req.session.student.studentId;
    const receiverId = Number(req.params.studentId);

    if (!Number.isInteger(receiverId) || receiverId <= 0 ||
        receiverId === senderId) {
        return res.status(400).json({
            success: false,
            message: "Invalid student ID."
        });
    }

    try {
        const [students] = await pool.execute(
            "SELECT student_id FROM students WHERE student_id = ?",
            [receiverId]
        );

        if (students.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Student not found."
            });
        }
// =============================================
// CHECK RECEIVER'S FRIEND REQUEST PRIVACY
// =============================================

const [privacyRows] = await pool.execute(
    `SELECT friend_requests
     FROM privacy_settings
     WHERE student_id = ?`,
    [receiverId]
);

const requestSetting = privacyRows.length > 0
    ? privacyRows[0].friend_requests
    : "everyone";

if (requestSetting === "friends_of_friends") {

    const [mutualFriends] = await pool.execute(
        `SELECT COUNT(*) AS total
         FROM friend_requests rf
         INNER JOIN friend_requests sf
            ON (
                CASE
                    WHEN rf.sender_id = ? THEN rf.receiver_id
                    ELSE rf.sender_id
                END
            ) = (
                CASE
                    WHEN sf.sender_id = ? THEN sf.receiver_id
                    ELSE sf.sender_id
                END
            )
         WHERE rf.status = 'accepted'
           AND (
                rf.sender_id = ?
                OR rf.receiver_id = ?
           )
           AND sf.status = 'accepted'
           AND (
                sf.sender_id = ?
                OR sf.receiver_id = ?
           )`,
        [
            receiverId,
            senderId,
            receiverId,
            receiverId,
            senderId,
            senderId
        ]
    );

    if (Number(mutualFriends[0].total) === 0) {
        return res.status(403).json({
            success: false,
            message: "This student only accepts friend requests from friends of friends."
        });
    }

}
        // Check requests in either direction
        const [existing] = await pool.execute(
           

            `SELECT request_id, sender_id, receiver_id, status
             FROM friend_requests
             WHERE (sender_id = ? AND receiver_id = ?)
                OR (sender_id = ? AND receiver_id = ?)`,
            [senderId, receiverId, receiverId, senderId]
        );

        if (existing.length > 0) {
            const request = existing[0];

            if (request.status === "accepted") {
                return res.status(409).json({
                    success: false,
                    message: "You are already friends."
                });
            }

            if (request.status === "pending") {
                return res.status(409).json({
                    success: false,
                    message: request.receiver_id === senderId
                        ? "This student has already sent you a request."
                        : "Friend request already sent."
                });
            }

            // Allow a rejected request to be sent again
            if (request.sender_id === senderId) {
                await pool.execute(
                    `UPDATE friend_requests
                     SET status = 'pending',
                         created_at = CURRENT_TIMESTAMP
                     WHERE request_id = ?`,
                    [request.request_id]
                );
            } else {
                await pool.execute(
                    `INSERT INTO friend_requests
                     (sender_id, receiver_id, status)
                     VALUES (?, ?, 'pending')`,
                    [senderId, receiverId]
                );
            }

        } else {
            await pool.execute(
                `INSERT INTO friend_requests
                 (sender_id, receiver_id)
                 VALUES (?, ?)`,
                [senderId, receiverId]
            );
        }

        res.status(201).json({
            success: true,
            message: "Friend request sent successfully!"
        });

    } catch (error) {
        console.error("Send request error:", error.message);

        res.status(500).json({
            success: false,
            message: "Unable to send friend request."
        });
    }
});


// =============================================
// 3. VIEW RECEIVED FRIEND REQUESTS
// =============================================

router.get("/requests", async (req, res) => {
    try {
        const studentId = req.session.student.studentId;

        const [requests] = await pool.execute(
            `SELECT
                friend_requests.request_id,
                friend_requests.created_at,
                students.student_id,
                students.full_name,
                students.department
             FROM friend_requests
             INNER JOIN students
                ON friend_requests.sender_id = students.student_id
             WHERE friend_requests.receiver_id = ?
               AND friend_requests.status = 'pending'
             ORDER BY friend_requests.created_at DESC`,
            [studentId]
        );

        res.json({
            success: true,
            requests
        });

    } catch (error) {
        console.error("Get requests error:", error.message);

        res.status(500).json({
            success: false,
            message: "Unable to load friend requests."
        });
    }
});


// =============================================
// 4. ACCEPT OR REJECT FRIEND REQUEST
// =============================================

router.patch(
    "/requests/:requestId",
    [
        body("status")
            .isIn(["accepted", "rejected"])
            .withMessage("Status must be accepted or rejected.")
    ],
    async (req, res) => {
        const studentId = req.session.student.studentId;
        const requestId = Number(req.params.requestId);

        if (!Number.isInteger(requestId) || requestId <= 0) {
            return res.status(400).json({
                success: false,
                message: "Invalid request ID."
            });
        }

        const errors = validationResult(req);

        if (!errors.isEmpty()) {
            return res.status(400).json({
                success: false,
                errors: errors.array().map(error => error.msg)
            });
        }

        try {
            const [result] = await pool.execute(
                `UPDATE friend_requests
                 SET status = ?
                 WHERE request_id = ?
                   AND receiver_id = ?
                   AND status = 'pending'`,
                [req.body.status, requestId, studentId]
            );

            if (result.affectedRows === 0) {
                return res.status(404).json({
                    success: false,
                    message: "Pending friend request not found."
                });
            }

            res.json({
                success: true,
                message: req.body.status === "accepted"
                    ? "Friend request accepted!"
                    : "Friend request rejected."
            });

        } catch (error) {
            console.error("Update request error:", error.message);

            res.status(500).json({
                success: false,
                message: "Unable to update friend request."
            });
        }
    }
);


// =============================================
// 5. VIEW MY FRIENDS
// =============================================

router.get("/list", async (req, res) => {
    try {
        const studentId = req.session.student.studentId;

        const [friends] = await pool.execute(
            `SELECT
                students.student_id,
                students.full_name,
                students.department
             FROM friend_requests
             INNER JOIN students
                ON students.student_id =
                   CASE
                       WHEN friend_requests.sender_id = ?
                       THEN friend_requests.receiver_id
                       ELSE friend_requests.sender_id
                   END
             WHERE (
                 friend_requests.sender_id = ?
                 OR friend_requests.receiver_id = ?
             )
             AND friend_requests.status = 'accepted'
             ORDER BY students.full_name ASC`,
            [studentId, studentId, studentId]
        );

        res.json({
            success: true,
            friends
        });

    } catch (error) {
        console.error("Get friends error:", error.message);

        res.status(500).json({
            success: false,
            message: "Unable to load friends."
        });
    }
});

module.exports = router;
