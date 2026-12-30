
const express = require("express");
const { body, validationResult } = require("express-validator");
const { pool } = require("../config/db");
const multer = require("multer");
const path = require("path");
const fs = require("fs");
const crypto = require("crypto");

const router = express.Router();

// =============================================
// IMAGE UPLOAD CONFIGURATION
// =============================================

const uploadFolder = path.join(__dirname, "../uploads");

if (!fs.existsSync(uploadFolder)) {
    fs.mkdirSync(uploadFolder, { recursive: true });
}

const storage = multer.diskStorage({

    destination: function (req, file, cb) {
        cb(null, uploadFolder);
    },

    filename: function (req, file, cb) {
        const extension = path.extname(file.originalname).toLowerCase();
        const uniqueName = crypto.randomUUID() + extension;

        cb(null, uniqueName);
    }

});

const upload = multer({

    storage: storage,

    limits: {
        fileSize: 5 * 1024 * 1024
    },

    fileFilter: function (req, file, cb) {

        const allowedTypes = [
            "image/jpeg",
            "image/png",
            "image/gif",
            "image/webp"
        ];

        if (allowedTypes.includes(file.mimetype)) {
            cb(null, true);
        } else {
            cb(new Error("Only JPG, PNG, GIF, and WEBP images are allowed."));
        }

    }

});


// =============================================
// CREATE A NEW POST WITH OPTIONAL IMAGE
// =============================================

router.post(
    "/",
    upload.single("image"),
    [
        body("content")
            .optional({ checkFalsy: true })
            .isString()
            .withMessage("Post content must be text.")
            .trim()
            .isLength({ max: 2000 })
            .withMessage("Post cannot exceed 2000 characters.")
    ],
    async (req, res) => {

        if (!req.session || !req.session.student) {

            if (req.file) {
                fs.unlinkSync(req.file.path);
            }

            return res.status(401).json({
                success: false,
                message: "Please log in first."
            });
        }

        const errors = validationResult(req);
        const content = (req.body.content || "").trim();

        if (!errors.isEmpty() || (!content && !req.file)) {

            if (req.file) {
                fs.unlinkSync(req.file.path);
            }

            return res.status(400).json({
                success: false,
                message: !content && !req.file
                    ? "Please write something or select an image."
                    : errors.array()[0].msg
            });
        }

        try {

            const studentId = req.session.student.studentId;

            const imageUrl = req.file
                ? "/uploads/" + req.file.filename
                : null;

            const [result] = await pool.execute(
                `INSERT INTO posts (student_id, content, image_url)
                 VALUES (?, ?, ?)`,
                [studentId, content, imageUrl]
            );

            const io = req.app.get("io");

            if (io) {
                io.emit("new_post", {
                    message: "A new post has been published!"
                });
            }

            res.status(201).json({
                success: true,
                message: "Post published successfully!",
                postId: result.insertId,
                image_url: imageUrl
            });

        } catch (error) {

            if (req.file && fs.existsSync(req.file.path)) {
                fs.unlinkSync(req.file.path);
            }

            console.error("Create post error:", error.message);

            res.status(500).json({
                success: false,
                message: "Unable to publish post."
            });

        }

    }
);


// =============================================
// GET ALL POSTS - WITH PRIVACY ENFORCEMENT
// =============================================

router.get("/", async (req, res) => {

    if (!req.session || !req.session.student) {
        return res.status(401).json({
            success: false,
            message: "Please log in first."
        });
    }

    try {

        const currentStudentId = req.session.student.studentId;

        const [posts] = await pool.execute(
            `SELECT
                posts.post_id,
                posts.student_id,
                posts.image_url,
                posts.content,
                posts.created_at,
                students.full_name,

                COUNT(DISTINCT post_likes.like_id) AS like_count,

                MAX(
                    CASE
                        WHEN post_likes.student_id = ? THEN 1
                        ELSE 0
                    END
                ) AS liked_by_me

             FROM posts

             INNER JOIN students
                ON posts.student_id = students.student_id

             LEFT JOIN privacy_settings ps
                ON ps.student_id = posts.student_id

             LEFT JOIN post_likes
                ON post_likes.post_id = posts.post_id

             WHERE

                posts.student_id = ?

                OR

                COALESCE(ps.profile_visibility, 'public') = 'public'

                OR

                (
                    COALESCE(ps.profile_visibility, 'public') = 'friends'

                    AND EXISTS (
                        SELECT 1
                        FROM friend_requests fr
                        WHERE fr.status = 'accepted'
                          AND (
                              (
                                  fr.sender_id = ?
                                  AND fr.receiver_id = posts.student_id
                              )
                              OR
                              (
                                  fr.sender_id = posts.student_id
                                  AND fr.receiver_id = ?
                              )
                          )
                    )
                )

             GROUP BY
                posts.post_id,
                posts.student_id,
                posts.image_url,
                posts.content,
                posts.created_at,
                students.full_name

             ORDER BY
                posts.created_at DESC,
                posts.post_id DESC`,

            [
                currentStudentId,
                currentStudentId,
                currentStudentId,
                currentStudentId
            ]
        );

        res.json({
            success: true,
            posts: posts
        });

    } catch (error) {

        console.error("Get posts error:", error.message);

        res.status(500).json({
            success: false,
            message: "Unable to load posts."
        });

    }

});


// =============================================
// LIKE OR UNLIKE A POST
// =============================================

router.post("/:postId/like", async (req, res) => {

    if (!req.session || !req.session.student) {
        return res.status(401).json({
            success: false,
            message: "Please log in first."
        });
    }

    const postId = Number(req.params.postId);
    const studentId = req.session.student.studentId;

    if (!Number.isInteger(postId) || postId <= 0) {
        return res.status(400).json({
            success: false,
            message: "Invalid post ID."
        });
    }

    try {

        const [posts] = await pool.execute(
            "SELECT post_id FROM posts WHERE post_id = ?",
            [postId]
        );

        if (posts.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Post not found."
            });
        }

        const [existingLike] = await pool.execute(
            `SELECT like_id
             FROM post_likes
             WHERE post_id = ? AND student_id = ?`,
            [postId, studentId]
        );

        if (existingLike.length > 0) {

            await pool.execute(
                `DELETE FROM post_likes
                 WHERE post_id = ? AND student_id = ?`,
                [postId, studentId]
            );

            return res.json({
                success: true,
                liked: false,
                message: "Like removed."
            });
        }

        await pool.execute(
            `INSERT INTO post_likes (post_id, student_id)
             VALUES (?, ?)`,
            [postId, studentId]
        );

        res.json({
            success: true,
            liked: true,
            message: "Post liked!"
        });

    } catch (error) {

        console.error("Like post error:", error.message);

        res.status(500).json({
            success: false,
            message: "Unable to like post."
        });

    }

});


// =============================================
// DELETE A POST
// ONLY THE POST AUTHOR CAN DELETE IT
// =============================================

router.delete("/:postId", async (req, res) => {

    if (!req.session || !req.session.student) {
        return res.status(401).json({
            success: false,
            message: "Please log in first."
        });
    }

    const postId = Number(req.params.postId);
    const studentId = req.session.student.studentId;

    if (!Number.isInteger(postId) || postId <= 0) {
        return res.status(400).json({
            success: false,
            message: "Invalid post ID."
        });
    }

    let connection;

    try {

        connection = await pool.getConnection();

        await connection.beginTransaction();

        const [posts] = await connection.execute(
            `SELECT post_id, student_id, image_url
             FROM posts
             WHERE post_id = ?
             FOR UPDATE`,
            [postId]
        );

        if (posts.length === 0) {

            await connection.rollback();

            return res.status(404).json({
                success: false,
                message: "Post not found."
            });
        }

        if (Number(posts[0].student_id) !== Number(studentId)) {

            await connection.rollback();

            return res.status(403).json({
                success: false,
                message: "You can only delete your own posts."
            });
        }

        // Delete related comments
        await connection.execute(
            `DELETE FROM post_comments
             WHERE post_id = ?`,
            [postId]
        );

        // Delete related likes
        await connection.execute(
            `DELETE FROM post_likes
             WHERE post_id = ?`,
            [postId]
        );

        // Delete the post
        await connection.execute(
            `DELETE FROM posts
             WHERE post_id = ?`,
            [postId]
        );

        await connection.commit();

        // Delete uploaded image from server
        if (posts[0].image_url) {

            const imageName = path.basename(posts[0].image_url);
            const imagePath = path.join(uploadFolder, imageName);

            if (fs.existsSync(imagePath)) {
                fs.unlinkSync(imagePath);
            }

        }

        // Notify connected students
        const io = req.app.get("io");

        if (io) {
            io.emit("post_deleted", {
                postId: postId,
                message: "A post has been deleted."
            });
        }

        res.json({
            success: true,
            message: "Post deleted successfully!"
        });

    } catch (error) {

        if (connection) {
            await connection.rollback();
        }

        console.error("Delete post error:", error.message);

        res.status(500).json({
            success: false,
            message: "Unable to delete post."
        });

    } finally {

        if (connection) {
            connection.release();
        }

    }

});


// =============================================
// ADD A COMMENT TO A POST
// =============================================

router.post(
    "/:postId/comments",
    [
        body("comment")
            .isString()
            .withMessage("Comment must be text.")
            .trim()
            .isLength({ min: 1, max: 1000 })
            .withMessage("Comment must contain 1 to 1000 characters.")
    ],
    async (req, res) => {

        if (!req.session || !req.session.student) {
            return res.status(401).json({
                success: false,
                message: "Please log in first."
            });
        }

        const errors = validationResult(req);

        if (!errors.isEmpty()) {
            return res.status(400).json({
                success: false,
                errors: errors.array().map(error => error.msg)
            });
        }

        const postId = Number(req.params.postId);
        const studentId = req.session.student.studentId;
        const comment = req.body.comment.trim();

        if (!Number.isInteger(postId) || postId <= 0) {
            return res.status(400).json({
                success: false,
                message: "Invalid post ID."
            });
        }

        try {

            const [posts] = await pool.execute(
                "SELECT post_id FROM posts WHERE post_id = ?",
                [postId]
            );

            if (posts.length === 0) {
                return res.status(404).json({
                    success: false,
                    message: "Post not found."
                });
            }

            await pool.execute(
                `INSERT INTO post_comments
                 (post_id, student_id, comment_text)
                 VALUES (?, ?, ?)`,
                [postId, studentId, comment]
            );

            res.status(201).json({
                success: true,
                message: "Comment added successfully!"
            });

        } catch (error) {

            console.error("Add comment error:", error.message);

            res.status(500).json({
                success: false,
                message: "Unable to add comment."
            });

        }

    }
);


// =============================================
// GET COMMENTS FOR A POST
// =============================================

router.get("/:postId/comments", async (req, res) => {

    if (!req.session || !req.session.student) {
        return res.status(401).json({
            success: false,
            message: "Please log in first."
        });
    }

    const postId = Number(req.params.postId);

    if (!Number.isInteger(postId) || postId <= 0) {
        return res.status(400).json({
            success: false,
            message: "Invalid post ID."
        });
    }

    try {

        const [comments] = await pool.execute(
            `SELECT
                post_comments.comment_id,
                post_comments.comment_text,
                post_comments.created_at,
                post_comments.student_id,
                students.full_name

             FROM post_comments

             INNER JOIN students
                ON post_comments.student_id = students.student_id

             WHERE post_comments.post_id = ?

             ORDER BY post_comments.created_at ASC`,
            [postId]
        );

        res.json({
            success: true,
            comments: comments
        });

    } catch (error) {

        console.error("Get comments error:", error.message);

        res.status(500).json({
            success: false,
            message: "Unable to load comments."
        });

    }

});


// =============================================
// DELETE A COMMENT
// COMMENT AUTHOR OR POST AUTHOR CAN DELETE
// =============================================

router.delete("/comments/:commentId", async (req, res) => {

    if (!req.session || !req.session.student) {
        return res.status(401).json({
            success: false,
            message: "Please log in first."
        });
    }

    const commentId = Number(req.params.commentId);
    const studentId = req.session.student.studentId;

    if (!Number.isInteger(commentId) || commentId <= 0) {
        return res.status(400).json({
            success: false,
            message: "Invalid comment ID."
        });
    }

    try {

        const [comments] = await pool.execute(
            `SELECT
                post_comments.student_id AS comment_owner,
                posts.student_id AS post_owner

             FROM post_comments

             INNER JOIN posts
                ON post_comments.post_id = posts.post_id

             WHERE post_comments.comment_id = ?`,
            [commentId]
        );

        if (comments.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Comment not found."
            });
        }

        const comment = comments[0];

        if (
            Number(comment.comment_owner) !== Number(studentId) &&
            Number(comment.post_owner) !== Number(studentId)
        ) {
            return res.status(403).json({
                success: false,
                message: "You are not allowed to delete this comment."
            });
        }

        await pool.execute(
            `DELETE FROM post_comments
             WHERE comment_id = ?`,
            [commentId]
        );

        res.json({
            success: true,
            message: "Comment deleted successfully!"
        });

    } catch (error) {

        console.error("Delete comment error:", error.message);

        res.status(500).json({
            success: false,
            message: "Unable to delete comment."
        });

    }

});


// =============================================
// EXPORT ROUTER
// =============================================

module.exports = router;
