
// =============================================
// CAMPUSCONNECT - MAIN BACKEND SERVER
// =============================================

const express = require("express");
const path = require("path");
const http = require("http");
const helmet = require("helmet");
const session = require("express-session");
const MySQLStore = require("express-mysql-session")(session);

const { Server } = require("socket.io");
const privacyRoutes = require("./routes/privacy");

require("dotenv").config();

const { pool, testConnection } = require("./config/db");

const authRoutes = require("./routes/auth");
const postsRoutes = require("./routes/posts");
const friendsRoutes = require("./routes/friends");
const groupsRoutes = require("./routes/groups");

const requireAuth = require("./middleware/requireAuth");

const app = express();
const PORT = process.env.PORT || 3000;

// =============================================
// CREATE HTTP SERVER
// =============================================

const server = http.createServer(app);

// =============================================
// SECURITY MIDDLEWARE
// =============================================

app.use(helmet({
    contentSecurityPolicy: {
        directives: {
            defaultSrc: ["'self'"],
            styleSrc: [
                "'self'",
                "'unsafe-inline'",
                "https://fonts.googleapis.com"
            ],
            fontSrc: [
                "'self'",
                "https://fonts.gstatic.com"
            ],
            imgSrc: ["'self'", "data:", "blob:"],
            scriptSrc: ["'self'"],
            objectSrc: ["'none'"]
        }
    }
}));

app.use(express.json({ limit: "10kb" }));

app.use(express.urlencoded({
    extended: false,
    limit: "10kb"
}));

// =============================================
// SESSION CONFIGURATION
// =============================================

const sessionStore = new MySQLStore({
    host: process.env.DB_HOST,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    port: Number(process.env.DB_PORT) || 3306
});

const sessionMiddleware = session({
    name: "campusconnect.sid",
    secret: process.env.SESSION_SECRET,
    store: sessionStore,
    resave: false,
    saveUninitialized: false,

    cookie: {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        maxAge: 24 * 60 * 60 * 1000
    }
});

// Use the same session for Express and Socket.IO
app.use(sessionMiddleware);

// =============================================
// SOCKET.IO REAL-TIME CONNECTION
// =============================================

const io = new Server(server);

// Authenticate Socket.IO using existing sessions
io.use((socket, next) => {

    sessionMiddleware(socket.request, {}, (error) => {

        if (error) {
            return next(
                new Error("Session authentication failed.")
            );
        }

        if (
            !socket.request.session ||
            !socket.request.session.student
        ) {
            return next(
                new Error("Please log in first.")
            );
        }

        next();
    });

});

// Handle connected students
io.on("connection", (socket) => {

    const student = socket.request.session.student;

    console.log(
        `CONNECTED: ${student.fullName} (ID: ${student.studentId})`
    );

    // Join the student's private room
    socket.join(`student_${student.studentId}`);

    // Send successful connection message
    socket.emit("connection_success", {
        message: "You are connected to CampusConnect!"
    });

    // Handle disconnection
    socket.on("disconnect", () => {

        console.log(
            `DISCONNECTED: ${student.fullName}`
        );

    });

});

// Make Socket.IO available to API routes
app.set("io", io);

// =============================================
// AUTHENTICATION AND APPLICATION APIs
// =============================================

app.use("/api/auth", authRoutes);
app.use("/api/posts", postsRoutes);
app.use("/api/friends", friendsRoutes);
app.use("/api/groups", groupsRoutes);
app.use("/api/privacy", privacyRoutes);

// =============================================
// DATABASE TEST ROUTE
// =============================================

app.get("/api/db-check", async (req, res) => {

    try {

        const [result] = await pool.query(`
            SELECT
                DATABASE() AS database_name,
                COUNT(*) AS total_students
            FROM students
        `);

        res.status(200).json(result[0]);

    } catch (error) {

        console.error(
            "Database check error:",
            error.message
        );

        res.status(500).json({
            success: false,
            message: "Database check failed."
        });

    }

});

// =============================================
// SERVER HEALTH CHECK
// =============================================

app.get("/api/health", (req, res) => {

    res.status(200).json({
        success: true,
        message: "CampusConnect server is running!"
    });

});

// =============================================
// PROTECT STUDENT DASHBOARD
// =============================================

const frontendPath = path.join(__dirname, "../frontend");

app.get("/dashboard.html", requireAuth, (req, res) => {

    res.sendFile(
        path.join(frontendPath, "dashboard.html")
    );

});
// Serve uploaded post images
app.use("/uploads", express.static(
    path.join(__dirname, "uploads")
));
// Serve frontend files
app.use(express.static(frontendPath));

// =============================================
// ERROR HANDLER
// =============================================

app.use((err, req, res, next) => {

    console.error("Server error:", err.message);

    res.status(500).json({
        success: false,
        message: "Something went wrong."
    });

});

// =============================================
// START SERVER
// =============================================

async function startServer() {

    try {

        await testConnection();

        server.listen(PORT, () => {

            console.log(
                `CampusConnect running at http://localhost:${PORT}`
            );

            console.log(
                "Socket.IO real-time server is ready!"
            );

        });

    } catch (error) {

        console.error(
            "Unable to start server:",
            error.message
        );

        process.exit(1);

    }

}

startServer();
