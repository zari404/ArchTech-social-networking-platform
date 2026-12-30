
const express = require("express");
const bcrypt = require("bcrypt");
const { body, validationResult } = require("express-validator");
const { rateLimit } = require("express-rate-limit");

const { pool } = require("../config/db");

const router = express.Router();
// =============================================
// LOGIN RATE LIMITER
// =============================================

const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 50,
    standardHeaders: "draft-7",
    legacyHeaders: false,

    message: {
        success: false,
        message: "Too many login attempts. Try again later."
    }
});
// Limit repeated registration attempts
const registerLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 50,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    message: {
        success: false,
        message: "Too many registration attempts. Try again later."
    }
});

// POST: Register a student
router.post(
    "/register",
    registerLimiter,

    [
        body("fullName")
            .trim()
            .isLength({ min: 2, max: 100 })
            .withMessage("Enter a valid full name."),

        body("email")
            .trim()
            .isEmail()
            .normalizeEmail()
            .withMessage("Enter a valid email address.")
            .custom((email) => {
                const domain = process.env.UNIVERSITY_EMAIL_DOMAIN;

                if (!domain || !email.toLowerCase().endsWith(`@${domain.toLowerCase()}`)) {
                    throw new Error("Use your Northbridge University email.");
                }

                return true;
            }),

        body("studentId")
            .trim()
            .isLength({ min: 2, max: 50 })
            .withMessage("Enter a valid student ID."),

        body("department")
            .trim()
            .isLength({ min: 2, max: 100 })
            .withMessage("Enter a valid department."),

        body("password")
            .isLength({ min: 12, max: 72 })
            .withMessage("Password must contain 12 to 72 characters.")
            .matches(/[a-z]/)
            .withMessage("Include a lowercase letter.")
            .matches(/[A-Z]/)
            .withMessage("Include an uppercase letter.")
            .matches(/[0-9]/)
            .withMessage("Include a number.")
            .matches(/[^A-Za-z0-9]/)
            .withMessage("Include a special character.")
    ],

    async (req, res) => {
        const errors = validationResult(req);

        if (!errors.isEmpty()) {
            return res.status(400).json({
                success: false,
                errors: errors.array().map(error => error.msg)
            });
        }

        const {
            fullName,
            email,
            studentId,
            department,
            password
        } = req.body;

        try {
            // Hash password before saving
            const passwordHash = await bcrypt.hash(password, 12);

            // Prepared statement prevents SQL injection
            await pool.execute(
                `INSERT INTO students
                (full_name, email, university_id, department, password_hash)
                VALUES (?, ?, ?, ?, ?)`,
                [
                    fullName,
                    email,
                    studentId,
                    department,
                    passwordHash
                ]
            );

            return res.status(201).json({
                success: true,
                message: "Registration successful. Email verification is still required."
            });

        } catch (error) {
            if (error.code === "ER_DUP_ENTRY") {
                return res.status(409).json({
                    success: false,
                    message: "An account with these details already exists."
                });
            }

            console.error("Registration error:", error.message);

            return res.status(500).json({
                success: false,
                message: "Registration could not be completed."
            });
        }
    }
);


// =============================================
// STUDENT LOGIN API
// =============================================

router.post(
    "/login",
    loginLimiter,

    [
        body("email")
            .trim()
            .isEmail()
            .withMessage("Enter a valid email address.")
            .normalizeEmail(),

        body("password")
            .isString()
            .notEmpty()
            .withMessage("Password is required.")
    ],

    async (req, res) => {

        // Check validation errors
        const errors = validationResult(req);

        if (!errors.isEmpty()) {
            return res.status(400).json({
                success: false,
                errors: errors.array().map(error => error.msg)
            });
        }

        const { email, password } = req.body;

        try {

            // Find student by email
            const [students] = await pool.execute(
                `SELECT student_id, full_name, email, password_hash
                 FROM students
                 WHERE email = ?
                 LIMIT 1`,
                [email]
            );

            // Check if student exists
            if (students.length === 0) {
                return res.status(401).json({
                    success: false,
                    message: "Invalid email or password."
                });
            }

            const student = students[0];

            // Compare entered password with stored hash
            const passwordMatches = await bcrypt.compare(
                password,
                student.password_hash
            );

            if (!passwordMatches) {
                return res.status(401).json({
                    success: false,
                    message: "Invalid email or password."
                });
            }

            // Regenerate session to prevent session fixation
            req.session.regenerate((error) => {

                if (error) {
                    console.error("Session error:", error.message);

                    return res.status(500).json({
                        success: false,
                        message: "Unable to create login session."
                    });
                }

                // Store minimum student information in session
                req.session.student = {
                    studentId: student.student_id,
                    fullName: student.full_name,
                    email: student.email
                };

                // Save session before responding
                req.session.save((saveError) => {

                    if (saveError) {
                        console.error("Session save error:", saveError.message);

                        return res.status(500).json({
                            success: false,
                            message: "Unable to complete login."
                        });
                    }

                    return res.status(200).json({
                        success: true,
                        message: "Login successful!",
                        student: {
                            studentId: student.student_id,
                            fullName: student.full_name,
                            email: student.email
                        }
                    });

                });

            });

        } catch (error) {

            console.error("Login error:", error.message);

            return res.status(500).json({
                success: false,
                message: "Login failed. Please try again."
            });

        }
    }
);

// =============================================
// GET LOGGED-IN STUDENT
// =============================================

router.get("/me", (req, res) => {

    if (!req.session || !req.session.student) {
        return res.status(401).json({
            success: false,
            message: "Please log in first."
        });
    }

    res.json({
        success: true,
        student: req.session.student
    });

});


// =============================================
// STUDENT LOGOUT
// =============================================

router.post("/logout", (req, res) => {

    if (!req.session) {
        return res.status(200).json({
            success: true,
            message: "Logged out successfully."
        });
    }

    req.session.destroy((error) => {

        if (error) {
            console.error("Logout error:", error.message);

            return res.status(500).json({
                success: false,
                message: "Unable to log out."
            });
        }

        res.clearCookie("campusconnect.sid", {
            httpOnly: true,
            secure: process.env.NODE_ENV === "production",
            sameSite: "lax",
            path: "/"
        });

        return res.json({
            success: true,
            message: "Logged out successfully."
        });

    });

});

// =============================================
// 8. GET STUDENT PROFILE
// =============================================

router.get("/profile", async (req, res) => {

    if (!req.session || !req.session.student) {
        return res.status(401).json({
            success: false,
            message: "Please log in first."
        });
    }

    try {

        const [students] = await pool.execute(
            `SELECT full_name, email, university_id, department
             FROM students
             WHERE student_id = ?`,
            [req.session.student.studentId]
        );

        if (students.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Student profile not found."
            });
        }

        const student = students[0];

        res.json({
            success: true,
            student: {
                fullName: student.full_name,
                email: student.email,
                studentId: student.university_id,
                department: student.department
            }
        });

    } catch (error) {

        console.error("Profile error:", error.message);

        res.status(500).json({
            success: false,
            message: "Unable to load student profile."
        });

    }

});


// =============================================
// 9. UPDATE STUDENT PROFILE
// =============================================

router.put("/profile", async (req, res) => {

    if (!req.session || !req.session.student) {
        return res.status(401).json({
            success: false,
            message: "Please log in first."
        });
    }

    const fullName = typeof req.body.fullName === "string"
        ? req.body.fullName.trim()
        : "";

    const department = typeof req.body.department === "string"
        ? req.body.department.trim()
        : "";

    if (fullName.length < 2 || fullName.length > 100) {
        return res.status(400).json({
            success: false,
            message: "Full name must be between 2 and 100 characters."
        });
    }

    if (department.length < 2 || department.length > 100) {
        return res.status(400).json({
            success: false,
            message: "Department must be between 2 and 100 characters."
        });
    }

    try {

        await pool.execute(
            `UPDATE students
             SET full_name = ?, department = ?
             WHERE student_id = ?`,
            [
                fullName,
                department,
                req.session.student.studentId
            ]
        );

        req.session.student.fullName = fullName;

        res.json({
            success: true,
            message: "Profile updated successfully!"
        });

    } catch (error) {

        console.error("Profile update error:", error.message);

        res.status(500).json({
            success: false,
            message: "Unable to update profile."
        });

    }

});



module.exports = router;