
const express = require("express");
const { body, validationResult } = require("express-validator");
const { pool } = require("../config/db");

const router = express.Router();

// =============================================
// CHECK LOGIN
// =============================================

router.use((req, res, next) => {

    if (!req.session || !req.session.student) {
        return res.status(401).json({
            success: false,
            message: "Please log in first."
        });
    }

    next();

});

// =============================================
// DEFAULT SETTINGS
// =============================================

async function ensurePrivacySettings(studentId) {

    await pool.execute(
        `INSERT IGNORE INTO privacy_settings (student_id)
         VALUES (?)`,
        [studentId]
    );

}

// =============================================
// GET PRIVACY SETTINGS
// =============================================

router.get("/", async (req, res) => {

    try {

        const studentId = req.session.student.studentId;

        await ensurePrivacySettings(studentId);

        const [settings] = await pool.execute(
            `SELECT
                profile_visibility,
                friend_requests,
                email_visibility,
                phone_visibility
             FROM privacy_settings
             WHERE student_id = ?`,
            [studentId]
        );

        res.json({
            success: true,
            settings: settings[0]
        });

    } catch (error) {

        console.error("Get privacy settings:", error.message);

        res.status(500).json({
            success: false,
            message: "Unable to load privacy settings."
        });

    }

});

// =============================================
// UPDATE PRIVACY SETTINGS
// =============================================

router.put(
    "/",
    [
        body("profile_visibility")
            .isIn(["public", "friends", "private"]),

        body("friend_requests")
            .isIn(["everyone", "friends_of_friends"]),

        body("email_visibility")
            .isIn(["hidden", "visible"]),

        body("phone_visibility")
            .isIn(["hidden", "visible"])
    ],
    async (req, res) => {

        const errors = validationResult(req);

        if (!errors.isEmpty()) {
            return res.status(400).json({
                success: false,
                message: "Invalid privacy settings."
            });
        }

        const studentId = req.session.student.studentId;

        const {
            profile_visibility,
            friend_requests,
            email_visibility,
            phone_visibility
        } = req.body;

        try {

            await pool.execute(
                `INSERT INTO privacy_settings
                (
                    student_id,
                    profile_visibility,
                    friend_requests,
                    email_visibility,
                    phone_visibility
                )
                VALUES (?, ?, ?, ?, ?)
                ON DUPLICATE KEY UPDATE
                    profile_visibility = VALUES(profile_visibility),
                    friend_requests = VALUES(friend_requests),
                    email_visibility = VALUES(email_visibility),
                    phone_visibility = VALUES(phone_visibility)`,
                [
                    studentId,
                    profile_visibility,
                    friend_requests,
                    email_visibility,
                    phone_visibility
                ]
            );

            res.json({
                success: true,
                message: "Privacy settings saved successfully!"
            });

        } catch (error) {

            console.error("Update privacy settings:", error.message);

            res.status(500).json({
                success: false,
                message: "Unable to save privacy settings."
            });

        }

    }
);

module.exports = router;
