
// =============================================
// CAMPUSCONNECT - AUTHENTICATION MIDDLEWARE
// =============================================

function requireAuth(req, res, next) {

    // Check whether a student is logged in
    if (!req.session || !req.session.student) {

        return res.redirect("/login.html");

    }

    // Student is authenticated
    next();
}

module.exports = requireAuth;
