const express = require("express");
const { body, param, validationResult } = require("express-validator");
const { pool } = require("../config/db");
const checkLogin = require("../middleware/requireAuth");

const router = express.Router();

// Protect all study group routes
router.use(checkLogin);
// GET ALL STUDY GROUPS
router.get("/", async (req, res) => {
    try {
        const studentId = req.session.student.studentId;

        const [groups] = await pool.query(
            `SELECT 
                sg.group_id,
                sg.group_name,
                sg.description,
                sg.subject,
                sg.created_at,
                s.full_name AS creator_name,
                COUNT(DISTINCT gm.student_id) AS member_count,
                MAX(gm.student_id = ?) AS is_member
             FROM study_groups sg
             JOIN students s ON sg.creator_id = s.student_id
             LEFT JOIN group_members gm ON sg.group_id = gm.group_id
             GROUP BY sg.group_id
             ORDER BY sg.created_at DESC`,
            [studentId]
        );

        res.status(200).json({
            success: true,
            groups
        });

    } catch (error) {
        console.error("Get groups error:", error.message);

        res.status(500).json({
            success: false,
            message: "Unable to load study groups."
        });
    }
});
// CREATE A NEW STUDY GROUP
router.post(
    "/",
    [
        body("groupName")
            .trim()
            .notEmpty()
            .withMessage("Group name is required.")
            .isLength({ max: 100 })
            .withMessage("Group name cannot exceed 100 characters."),

        body("subject")
            .trim()
            .notEmpty()
            .withMessage("Subject is required.")
            .isLength({ max: 100 })
            .withMessage("Subject cannot exceed 100 characters."),

        body("description")
            .optional()
            .trim()
            .isLength({ max: 2000 })
            .withMessage("Description cannot exceed 2000 characters.")
    ],
    async (req, res) => {
        const errors = validationResult(req);

        if (!errors.isEmpty()) {
            return res.status(400).json({
                success: false,
                errors: errors.array()
            });
        }

        const connection = await pool.getConnection();

        try {
            const studentId = req.session.student.studentId;
            const { groupName, subject, description } = req.body;

            await connection.beginTransaction();

            const [result] = await connection.query(
                `INSERT INTO study_groups
                (creator_id, group_name, description, subject)
                VALUES (?, ?, ?, ?)`,
                [studentId, groupName, description || null, subject]
            );

            await connection.query(
                `INSERT INTO group_members (group_id, student_id)
                 VALUES (?, ?)`,
                [result.insertId, studentId]
            );

            await connection.commit();

            res.status(201).json({
                success: true,
                message: "Study group created successfully!",
                groupId: result.insertId
            });

        } catch (error) {
            await connection.rollback();

            console.error("Create group error:", error.message);

            res.status(500).json({
                success: false,
                message: "Unable to create study group."
            });

        } finally {
            connection.release();
        }
    }
);
// JOIN A STUDY GROUP
router.post(
    "/:groupId/join",
    [
        param("groupId")
            .isInt({ min: 1 })
            .withMessage("Invalid group ID.")
    ],
    async (req, res) => {
        const errors = validationResult(req);

        if (!errors.isEmpty()) {
            return res.status(400).json({
                success: false,
                errors: errors.array()
            });
        }

        try {
            const studentId = req.session.student.studentId;
            const groupId = Number(req.params.groupId);

            const [groups] = await pool.query(
                "SELECT group_id FROM study_groups WHERE group_id = ?",
                [groupId]
            );

            if (groups.length === 0) {
                return res.status(404).json({
                    success: false,
                    message: "Study group not found."
                });
            }

            const [existing] = await pool.query(
                `SELECT member_id FROM group_members
                 WHERE group_id = ? AND student_id = ?`,
                [groupId, studentId]
            );

            if (existing.length > 0) {
                return res.status(409).json({
                    success: false,
                    message: "You have already joined this group."
                });
            }

            await pool.query(
                `INSERT INTO group_members (group_id, student_id)
                 VALUES (?, ?)`,
                [groupId, studentId]
            );

            res.status(201).json({
                success: true,
                message: "You joined the study group successfully!"
            });

        } catch (error) {
            console.error("Join group error:", error.message);

            res.status(500).json({
                success: false,
                message: "Unable to join this group."
            });
        }
    }
);
// LEAVE A STUDY GROUP
router.delete(
    "/:groupId/leave",
    [
        param("groupId")
            .isInt({ min: 1 })
            .withMessage("Invalid group ID.")
    ],
    async (req, res) => {
        const errors = validationResult(req);

        if (!errors.isEmpty()) {
            return res.status(400).json({
                success: false,
                errors: errors.array()
            });
        }

        try {
            const studentId = req.session.student.studentId;
            const groupId = Number(req.params.groupId);

            const [result] = await pool.query(
                `DELETE FROM group_members
                 WHERE group_id = ? AND student_id = ?`,
                [groupId, studentId]
            );

            if (result.affectedRows === 0) {
                return res.status(404).json({
                    success: false,
                    message: "You are not a member of this group."
                });
            }

            res.status(200).json({
                success: true,
                message: "You left the study group successfully."
            });

        } catch (error) {
            console.error("Leave group error:", error.message);

            res.status(500).json({
                success: false,
                message: "Unable to leave the study group."
            });
        }
    }
);
// GET MEMBERS OF A STUDY GROUP
router.get(
    "/:groupId/members",
    [
        param("groupId")
            .isInt({ min: 1 })
            .withMessage("Invalid group ID.")
    ],
    async (req, res) => {
        const errors = validationResult(req);

        if (!errors.isEmpty()) {
            return res.status(400).json({
                success: false,
                errors: errors.array()
            });
        }

        try {
            const groupId = Number(req.params.groupId);

            const [members] = await pool.query(
                `SELECT
                    s.student_id,
                    s.full_name,
                    s.department,
                    gm.joined_at
                 FROM group_members gm
                 JOIN students s
                    ON gm.student_id = s.student_id
                 WHERE gm.group_id = ?
                 ORDER BY gm.joined_at ASC`,
                [groupId]
            );

            res.status(200).json({
                success: true,
                members
            });

        } catch (error) {
            console.error("Get group members error:", error.message);

            res.status(500).json({
                success: false,
                message: "Unable to load group members."
            });
        }
    }
);
module.exports = router;