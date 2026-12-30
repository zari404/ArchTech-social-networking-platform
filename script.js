

let currentStudentId = null;

const currentStudentIdPromise = fetch("/api/auth/me", {
    method: "GET",
    credentials: "same-origin"
})
.then(async function(response) {

    if (!response.ok) {
        return null;
    }

    const result = await response.json();

    currentStudentId = Number(result.student.studentId);

    console.log("Current Student ID:", currentStudentId);

    return currentStudentId;

})
.catch(function(error) {

    console.error("Unable to get current student ID:", error);
    return null;

});
// 1. STUDENT REGISTRATION
// =============================================

const registerForm = document.getElementById("registerForm");

if (registerForm) {

    registerForm.addEventListener("submit", async function(event) {

        event.preventDefault();

        const fullName = document.getElementById("fullName").value.trim();
        const email = document.getElementById("email").value.trim();
        const studentId = document.getElementById("studentId").value.trim();
        const department = document.getElementById("department").value.trim();
        const password = document.getElementById("password").value;
        const confirmPassword = document.getElementById("confirmPassword").value;

        if (password !== confirmPassword) {
            alert("Passwords do not match!");
            return;
        }

        try {

            const response = await fetch("/api/auth/register", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    fullName,
                    email,
                    studentId,
                    department,
                    password
                })
            });

            const result = await response.json();

            if (response.ok) {

                alert(result.message);
                registerForm.reset();

            } else {

                const message = result.errors
                    ? result.errors.join("\n")
                    : result.message;

                alert(message || "Registration failed.");

            }

        } catch (error) {

            console.error("Registration error:", error);
            alert("Unable to connect to CampusConnect server.");

        }

    });

}


// =============================================
// 2. STUDENT LOGIN
// =============================================

const loginForm = document.getElementById("loginForm");

if (loginForm) {

    loginForm.addEventListener("submit", async function(event) {

        event.preventDefault();

        const email = document.getElementById("loginEmail").value.trim();
        const password = document.getElementById("loginPassword").value;

        try {

            const response = await fetch("/api/auth/login", {
                method: "POST",
                credentials: "same-origin",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    email,
                    password
                })
            });

            const result = await response.json();

            if (response.ok) {

                alert("Welcome, " + result.student.fullName + "!");
                window.location.href = "dashboard.html";

            } else {

                const errorMessage = result.errors
                    ? result.errors.join("\n")
                    : result.message;

                alert(errorMessage || "Login failed.");

            }

        } catch (error) {

            console.error("Login error:", error);
            alert("Unable to connect to CampusConnect server.");

        }

    });

}


// =============================================
// 3. NAVIGATION MENU
// =============================================

const menuToggle = document.getElementById("menuToggle");
const navLinks = document.querySelector(".nav-links");

if (menuToggle && navLinks) {

    menuToggle.addEventListener("click", function() {
        navLinks.classList.toggle("active");
    });

}


// =============================================
// 4. SMOOTH SCROLLING
// =============================================

const navigationLinks = document.querySelectorAll(
    '.nav-links a[href^="#"]'
);

navigationLinks.forEach(function(link) {

    link.addEventListener("click", function(event) {

        const targetId = this.getAttribute("href");
        const targetSection = document.querySelector(targetId);

        if (targetSection) {

            event.preventDefault();

            targetSection.scrollIntoView({
                behavior: "smooth"
            });

        }

    });

});


// =============================================
// 5. CURRENT YEAR IN FOOTER
// =============================================

const yearElement = document.getElementById("currentYear");

if (yearElement) {
    yearElement.textContent = new Date().getFullYear();
}


// =============================================
// 6. DASHBOARD - LOAD STUDENT INFORMATION
// =============================================

const dashboardPage = document.getElementById("dashboardPage");

if (dashboardPage) {

    fetch("/api/auth/me", {
        method: "GET",
        credentials: "same-origin"
    })

    .then(async function(response) {

        const result = await response.json();

        if (!response.ok) {
            window.location.href = "login.html";
            return;
        }

        document.getElementById("welcomeName").textContent =
            result.student.fullName;

        document.getElementById("profileName").textContent =
            result.student.fullName;

        document.getElementById("profileEmail").textContent =
            result.student.email;

        document.getElementById("studentId").textContent =
            result.student.studentId;

    })

    .catch(function(error) {

        console.error("Dashboard error:", error);

        alert("Unable to load your profile. Please log in again.");

        window.location.href = "login.html";

    });

}


// =============================================
// 7. STUDENT LOGOUT
// =============================================

const logoutButton = document.getElementById("logoutButton");

if (logoutButton) {

    logoutButton.addEventListener("click", async function() {

        try {

            const response = await fetch("/api/auth/logout", {
                method: "POST",
                credentials: "same-origin"
            });

            const result = await response.json();

            if (response.ok) {

                alert("You have logged out successfully!");
                window.location.href = "login.html";

            } else {

                alert(result.message || "Logout failed.");

            }

        } catch (error) {

            console.error("Logout error:", error);
            alert("Unable to connect to the server.");

        }

    });

}


// =============================================
// 8. LOAD AND UPDATE STUDENT PROFILE
// =============================================

const profilePage = document.getElementById("profilePage");

if (profilePage) {

    const profileForm = document.getElementById("profileForm");
    const profileMessage = document.getElementById("profileMessage");

    // LOAD PROFILE INFORMATION

    async function loadStudentProfile() {

        try {

            const response = await fetch("/api/auth/profile", {
                method: "GET",
                credentials: "same-origin"
            });

            const result = await response.json();

            if (!response.ok) {
                window.location.href = "login.html";
                return;
            }

            document.getElementById("profileFullName").value =
                result.student.fullName;

            document.getElementById("profileEmailInput").value =
                result.student.email;

            document.getElementById("profileStudentId").value =
                result.student.studentId;

            document.getElementById("profileDepartment").value =
                result.student.department;

        } catch (error) {

            console.error("Profile loading error:", error);

            profileMessage.textContent = "Unable to load your profile.";
            profileMessage.style.color = "red";

        }

    }


    // UPDATE PROFILE INFORMATION

    if (profileForm) {

        profileForm.addEventListener("submit", async function(event) {

            event.preventDefault();

            const fullName =
                document.getElementById("profileFullName").value.trim();

            const department =
                document.getElementById("profileDepartment").value.trim();

            try {

                const response = await fetch("/api/auth/profile", {
                    method: "PUT",
                    credentials: "same-origin",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify({
                        fullName,
                        department
                    })
                });

                const result = await response.json();

                profileMessage.textContent = result.message;
                profileMessage.style.color = response.ok ? "green" : "red";

            } catch (error) {

                console.error("Profile update error:", error);

                profileMessage.textContent = "Unable to update profile.";
                profileMessage.style.color = "red";

            }

        });

    }

    loadStudentProfile();

}

// =============================================
// 9. CAMPUSCONNECT NEWS FEED
// =============================================

const feedPage = document.getElementById("feedPage");

if (feedPage) {

    const postForm = document.getElementById("postForm");
    const postContent = document.getElementById("postContent");
    const postsList = document.getElementById("postsList");
    const postMessage = document.getElementById("postMessage");
    const postImage = document.getElementById("postImage");
    const imagePreview = document.getElementById("imagePreview");
    const removeImage = document.getElementById("removeImage");
let currentPreviewURL = null;
// IMAGE PREVIEW
if (postImage && imagePreview) {

    postImage.addEventListener("change", function() {

        const file = postImage.files[0];

        if (!file) {
            clearSelectedImage();
            return;
        }

        const allowedTypes = [
            "image/jpeg",
            "image/png",
            "image/gif",
            "image/webp"
        ];

        if (!allowedTypes.includes(file.type)) {
            alert("Please select a JPG, PNG, GIF, or WEBP image.");
            clearSelectedImage();
            return;
        }

        if (file.size > 5 * 1024 * 1024) {
            alert("Image size must be less than 5 MB.");
            clearSelectedImage();
            return;
        }

        if (currentPreviewURL) {
            URL.revokeObjectURL(currentPreviewURL);
        }

        currentPreviewURL = URL.createObjectURL(file);

        imagePreview.src = currentPreviewURL;
        imagePreview.style.display = "block";

        if (removeImage) {
            removeImage.style.display = "inline-block";
        }

    });

}

// REMOVE SELECTED IMAGE
function clearSelectedImage() {

    postImage.value = "";

    imagePreview.src = "";
    imagePreview.style.display = "none";

    if (currentPreviewURL) {
        URL.revokeObjectURL(currentPreviewURL);
        currentPreviewURL = null;
    }

    if (removeImage) {
        removeImage.style.display = "none";
    }

}

if (removeImage) {
    removeImage.addEventListener("click", clearSelectedImage);
}
    


    // =========================================
    // LOAD ALL POSTS
    // =========================================

    async function loadPosts() {

        try {

            // Wait until logged-in student ID is available
            await currentStudentIdPromise;

            const response = await fetch("/api/posts", {
                method: "GET",
                credentials: "same-origin"
            });

            const result = await response.json();

            if (!response.ok) {
                window.location.href = "login.html";
                return;
            }

            postsList.innerHTML = "";

            if (!result.posts || result.posts.length === 0) {
                postsList.textContent =
                    "No posts yet. Be the first to share something!";
                return;
            }

            result.posts.forEach(function(post) {

                console.log(
                    "Post ID:", post.post_id,
                    "| Post Owner:", post.student_id,
                    "| Logged-in Student:", currentStudentId
                );

                const postCard = document.createElement("div");
                postCard.className = "post-card";

                // POST AUTHOR
                const author = document.createElement("h3");
                author.className = "post-author";
                author.textContent = post.full_name;

                // POST DATE
                const date = document.createElement("p");
                date.className = "post-date";
                date.textContent =
                    new Date(post.created_at).toLocaleString();

                // POST IMAGE
                let postImageElement = null;

                if (post.image_url) {
                    postImageElement = document.createElement("img");
                    postImageElement.src = post.image_url;
                    postImageElement.alt = "Post image";
                    postImageElement.className = "post-image";
                    postImageElement.style.maxWidth = "100%";
                    postImageElement.style.borderRadius = "12px";
                    postImageElement.style.margin = "12px 0";
                }

                // POST CONTENT
                const content = document.createElement("p");
                content.className = "post-content";
                content.textContent = post.content || "";

                // =================================
                // LIKE SECTION
                // =================================

                const likeSection = document.createElement("div");
                likeSection.className = "like-section";

                const likeButton = document.createElement("button");
                likeButton.className = "like-btn";

                likeButton.textContent = Number(post.liked_by_me) === 1
                    ? `❤️ Liked (${post.like_count})`
                    : `🤍 Like (${post.like_count})`;

                if (Number(post.liked_by_me) === 1) {
                    likeButton.classList.add("liked");
                }

                likeButton.addEventListener("click", async function() {

                    try {

                        const response = await fetch(
                            `/api/posts/${post.post_id}/like`,
                            {
                                method: "POST",
                                credentials: "same-origin"
                            }
                        );

                        const result = await response.json();

                        if (response.ok) {
                            loadPosts();
                        } else {
                            alert(result.message || "Unable to like post.");
                        }

                    } catch (error) {
                        console.error("Like error:", error);
                        alert("Unable to connect to server.");
                    }

                });

                likeSection.appendChild(likeButton);

                // =================================
                // COMMENT SECTION
                // =================================

                const commentSection = document.createElement("div");
                commentSection.className = "comment-section";

                const commentHeading = document.createElement("h4");
                commentHeading.textContent = "Comments";

                const commentsList = document.createElement("div");
                commentsList.className = "comments-list";

                const commentForm = document.createElement("form");
                commentForm.className = "comment-form";

                const commentInput = document.createElement("input");
                commentInput.type = "text";
                commentInput.placeholder = "Write a comment...";
                commentInput.maxLength = 1000;
                commentInput.required = true;

                const commentButton = document.createElement("button");
                commentButton.type = "submit";
                commentButton.textContent = "Comment";

                commentForm.append(commentInput, commentButton);

                commentSection.append(
                    commentHeading,
                    commentsList,
                    commentForm
                );

                // LOAD COMMENTS
                async function loadComments() {

                    try {

                        const response = await fetch(
                            `/api/posts/${post.post_id}/comments`,
                            { credentials: "same-origin" }
                        );

                        const result = await response.json();

                        if (!response.ok) {
                            commentsList.textContent = "Unable to load comments.";
                            return;
                        }

                        commentsList.innerHTML = "";

                        if (!result.comments || result.comments.length === 0) {
                            commentsList.textContent = "No comments yet.";
                            return;
                        }

                        result.comments.forEach(function(comment) {

                            const commentCard = document.createElement("div");
                            commentCard.className = "comment-card";

                            const commentAuthor = document.createElement("strong");
                            commentAuthor.textContent = comment.full_name;

                            const commentText = document.createElement("p");
                            commentText.textContent = comment.comment_text;

                            const commentDate = document.createElement("small");
                            commentDate.textContent =
                                new Date(comment.created_at).toLocaleString();

                            commentCard.append(
                                commentAuthor,
                                commentText,
                                commentDate
                            );

                            // DELETE COMMENT BUTTON
                            // Show only to the comment author or post owner.
                            console.log("COMMENT PERMISSION CHECK:", {
                                commentStudentId: comment.student_id,
                                currentStudentId: currentStudentId,
                                postStudentId: post.student_id
                            });

                            const canDelete =
                                Number(comment.student_id) === Number(currentStudentId) ||
                                Number(post.student_id) === Number(currentStudentId);

                            if (canDelete) {

                                const deleteButton = document.createElement("button");
                                deleteButton.type = "button";
                                deleteButton.textContent = "Delete";
                                deleteButton.className = "delete-comment-btn";

                                deleteButton.addEventListener("click", async function() {

                                    const confirmed = confirm(
                                        "Are you sure you want to delete this comment?"
                                    );

                                    if (!confirmed) return;

                                    try {

                                        const deleteResponse = await fetch(
                                            `/api/posts/comments/${comment.comment_id}`,
                                            {
                                                method: "DELETE",
                                                credentials: "same-origin"
                                            }
                                        );

                                        const deleteResult = await deleteResponse.json();

                                        if (deleteResponse.ok) {
                                            await loadComments();
                                        } else {
                                            alert(
                                                deleteResult.message ||
                                                "Unable to delete comment."
                                            );
                                        }

                                    } catch (error) {
                                        console.error("Delete comment error:", error);
                                        alert("Unable to connect to server.");
                                    }

                                });

                                commentCard.appendChild(deleteButton);

                            }

                            commentsList.appendChild(commentCard);

                        });

                    } catch (error) {
                        console.error("Load comments error:", error);
                        commentsList.textContent = "Unable to load comments.";
                    }

                }

                // SUBMIT COMMENT
                commentForm.addEventListener("submit", async function(event) {

                    event.preventDefault();

                    const comment = commentInput.value.trim();

                    if (!comment) return;

                    try {

                        const response = await fetch(
                            `/api/posts/${post.post_id}/comments`,
                            {
                                method: "POST",
                                credentials: "same-origin",
                                headers: {
                                    "Content-Type": "application/json"
                                },
                                body: JSON.stringify({ comment })
                            }
                        );

                        const result = await response.json();

                        if (response.ok) {
                            commentForm.reset();
                            await loadComments();
                        } else {
                            alert(
                                result.message ||
                                (result.errors
                                    ? result.errors.join(" ")
                                    : "Unable to add comment.")
                            );
                        }

                    } catch (error) {
                        console.error("Submit comment error:", error);
                        alert("Unable to connect to server.");
                    }

                });

                loadComments();

                // =================================
                // DELETE POST - ONLY POST AUTHOR
                // =================================

                if (Number(post.student_id) === Number(currentStudentId)) {

                    console.log("DELETE BUTTON CHECK:", {
                        postId: post.post_id,
                        postOwner: post.student_id,
                        loggedInStudent: currentStudentId,
                        allowed: Number(post.student_id) === Number(currentStudentId)
                    });

                    const deletePostButton = document.createElement("button");
                    deletePostButton.textContent = "Delete Post";
                    deletePostButton.className = "delete-post-button";

                    deletePostButton.addEventListener("click", async function() {

                        const confirmDelete = confirm(
                            "Are you sure you want to delete this post?"
                        );

                        if (!confirmDelete) return;

                        try {

                            const response = await fetch(
                                `/api/posts/${post.post_id}`,
                                {
                                    method: "DELETE",
                                    credentials: "same-origin"
                                }
                            );

                            const result = await response.json();

                            if (response.ok) {
                                alert("Post deleted successfully!");
                                await loadPosts();
                            } else {
                                alert(result.message || "Unable to delete post.");
                            }

                        } catch (error) {
                            console.error("Delete post error:", error);
                            alert("Unable to connect to server.");
                        }

                    });

                    likeSection.appendChild(deletePostButton);

                }

                // =================================
                // ADD EVERYTHING TO POST CARD
                // =================================

                postCard.append(author, date);

                if (postImageElement) {
                    postCard.appendChild(postImageElement);
                }

                if (post.content) {
                    postCard.appendChild(content);
                }

                postCard.append(likeSection, commentSection);

                postsList.appendChild(postCard);

            }); // CLOSE result.posts.forEach()

        } catch (error) {
            console.error("Load posts error:", error);
            postsList.textContent = "Unable to load posts.";
        }

    } // CLOSE loadPosts()


    // =========================================
    // REAL-TIME FEED REFRESH LISTENER
    // =========================================

    document.addEventListener("campusconnect:new-post", function() {
        loadPosts();
    });


    // =========================================
    // PUBLISH A NEW POST WITH OPTIONAL IMAGE
    // =========================================

    if (postForm) {

        postForm.addEventListener("submit", async function(event) {

            event.preventDefault();

            const content = postContent.value.trim();
            const imageFile = postImage ? postImage.files[0] : null;

            if (!content && !imageFile) {
                postMessage.textContent =
                    "Please write something or select an image.";
                postMessage.style.color = "red";
                return;
            }

            const formData = new FormData();
            formData.append("content", content);

            if (imageFile) {
                formData.append("image", imageFile);
            }

            try {

                postMessage.textContent = "Publishing...";
                postMessage.style.color = "green";

                // No Content-Type header: the browser sets it for FormData
                const response = await fetch("/api/posts", {
                    method: "POST",
                    credentials: "same-origin",
                    body: formData
                });

                const result = await response.json();

                if (response.ok) {

                    postMessage.textContent = result.message;
                    postMessage.style.color = "green";

                    postForm.reset();

                    if (imagePreview) {
                        imagePreview.src = "";
                        imagePreview.style.display = "none";
                    }

                    await loadPosts();

                } else {

                    postMessage.textContent =
                        result.message ||
                        (result.errors
                            ? result.errors.join(" ")
                            : "Unable to publish post.");
                    postMessage.style.color = "red";

                }

            } catch (error) {
                console.error("Publish post error:", error);
                postMessage.textContent = "Unable to connect to the server.";
                postMessage.style.color = "red";
            }

        });

    }


    // LOAD POSTS WHEN PAGE OPENS

    loadPosts();

}   
// =============================================
// 10. CAMPUSCONNECT FRIENDS SYSTEM
// =============================================

const friendsPage = document.getElementById("friendsPage");

if (friendsPage) {

    const studentsList = document.getElementById("studentsList");
    const requestsList = document.getElementById("requestsList");
    const friendsList = document.getElementById("friendsList");


    // =========================================
    // LOAD STUDENTS
    // =========================================

    async function loadStudents() {

        try {

            const response = await fetch("/api/friends/students", {
                credentials: "same-origin"
            });

            const result = await response.json();

            if (!response.ok) {
                window.location.href = "login.html";
                return;
            }

            studentsList.innerHTML = "";

            if (result.students.length === 0) {

                studentsList.textContent =
                    "No other students registered yet.";

                return;
            }

            result.students.forEach(function(student) {

                const card = document.createElement("div");
                card.className = "student-card";

                const name = document.createElement("h3");
                name.textContent = student.full_name;

                const department = document.createElement("p");
                department.textContent = student.department;

                const button = document.createElement("button");
                button.textContent = "Add Friend";
                button.className = "friend-btn";

                button.addEventListener("click", async function() {

                    button.disabled = true;

                    try {

                        const response = await fetch(
                            `/api/friends/request/${student.student_id}`,
                            {
                                method: "POST",
                                credentials: "same-origin"
                            }
                        );

                        const result = await response.json();

                        alert(result.message);

                        if (response.ok) {
                            button.textContent = "Request Sent";
                        } else {
                            button.disabled = false;
                        }

                    } catch (error) {

                        console.error(error);

                        alert("Unable to connect to server.");
                        button.disabled = false;

                    }

                });

                card.append(name, department, button);
                studentsList.appendChild(card);

            });

        } catch (error) {

            console.error("Load students error:", error);
            studentsList.textContent = "Unable to load students.";

        }

    }


    // =========================================
    // LOAD RECEIVED FRIEND REQUESTS
    // =========================================

    async function loadRequests() {

        try {

            const response = await fetch("/api/friends/requests", {
                credentials: "same-origin"
            });

            const result = await response.json();

            if (!response.ok) {

                requestsList.textContent = "Unable to load requests.";
                return;

            }

            requestsList.innerHTML = "";

            if (result.requests.length === 0) {

                requestsList.textContent =
                    "You have no pending friend requests.";

                return;

            }

            result.requests.forEach(function(request) {

                const card = document.createElement("div");
                card.className = "student-card";

                const name = document.createElement("h3");
                name.textContent = request.full_name;

                const department = document.createElement("p");
                department.textContent = request.department;

                const acceptButton = document.createElement("button");
                acceptButton.textContent = "Accept";
                acceptButton.className = "accept-btn";

                const rejectButton = document.createElement("button");
                rejectButton.textContent = "Reject";
                rejectButton.className = "reject-btn";

                acceptButton.addEventListener("click", function() {
                    updateRequest(request.request_id, "accepted");
                });

                rejectButton.addEventListener("click", function() {
                    updateRequest(request.request_id, "rejected");
                });

                card.append(
                    name,
                    department,
                    acceptButton,
                    rejectButton
                );

                requestsList.appendChild(card);

            });

        } catch (error) {

            console.error("Load requests error:", error);
            requestsList.textContent = "Unable to load requests.";

        }

    }


    // =========================================
    // ACCEPT OR REJECT REQUEST
    // =========================================

    async function updateRequest(requestId, status) {

        try {

            const response = await fetch(
                `/api/friends/requests/${requestId}`,
                {
                    method: "PATCH",
                    credentials: "same-origin",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify({ status })
                }
            );

            const result = await response.json();

            alert(result.message);

            if (response.ok) {

                loadRequests();
                loadFriends();
                loadStudents();

            }

        } catch (error) {

            console.error("Update request error:", error);
            alert("Unable to connect to server.");

        }

    }


    // =========================================
    // LOAD MY FRIENDS
    // =========================================

    async function loadFriends() {

        try {

            const response = await fetch("/api/friends/list", {
                credentials: "same-origin"
            });

            const result = await response.json();

            if (!response.ok) {

                friendsList.textContent = "Unable to load friends.";
                return;

            }

            friendsList.innerHTML = "";

            if (result.friends.length === 0) {

                friendsList.textContent =
                    "You haven't added any friends yet.";

                return;

            }

            result.friends.forEach(function(friend) {

                const card = document.createElement("div");
                card.className = "student-card";

                const name = document.createElement("h3");
                name.textContent = friend.full_name;

                const department = document.createElement("p");
                department.textContent = friend.department;

                card.append(name, department);
                friendsList.appendChild(card);

            });

        } catch (error) {

            console.error("Load friends error:", error);
            friendsList.textContent = "Unable to load friends.";

        }

    }


    // INITIAL PAGE LOAD

    loadStudents();
    loadRequests();
    loadFriends();

}


// =============================================
// 11. CAMPUSCONNECT - STUDY GROUPS
// =============================================

const groupsPage = document.querySelector(".groups-page");

if (groupsPage) {

    const allGroupsList = document.getElementById("allGroupsList");
    const myGroupsList = document.getElementById("myGroupsList");
    const groupsCount = document.getElementById("groupsCount");

    const createGroupForm = document.getElementById("createGroupForm");
    const createGroupSection = document.getElementById("createGroupSection");
    const createGroupMessage = document.getElementById("createGroupMessage");

    const groupSearch = document.getElementById("groupSearch");

    const membersModal = document.getElementById("membersModal");
    const groupMembersList = document.getElementById("groupMembersList");

    let allGroups = [];


    // LOAD ALL GROUPS

    async function loadGroups() {

        try {

            const response = await fetch("/api/groups", {
                credentials: "same-origin"
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message || "Unable to load groups.");
            }

            allGroups = data.groups;

            displayGroups();

        } catch (error) {

            allGroupsList.textContent = error.message;
            myGroupsList.textContent = error.message;

        }

    }


    // DISPLAY GROUPS

    function displayGroups() {

        const searchValue = groupSearch.value.trim().toLowerCase();

        const filteredGroups = allGroups.filter(group =>
            group.group_name.toLowerCase().includes(searchValue) ||
            group.subject.toLowerCase().includes(searchValue)
        );

        const myGroups = filteredGroups.filter(group =>
            Number(group.is_member) === 1
        );

        const discoverGroups = filteredGroups.filter(group =>
            Number(group.is_member) !== 1
        );

        groupsCount.textContent = `${filteredGroups.length} Groups`;

        myGroupsList.replaceChildren();
        allGroupsList.replaceChildren();

        if (myGroups.length === 0) {

            myGroupsList.textContent =
                "You haven't joined any study groups yet.";

        } else {

            myGroups.forEach(group => {
                myGroupsList.appendChild(createGroupCard(group, true));
            });

        }

        if (discoverGroups.length === 0) {

            allGroupsList.textContent = searchValue
                ? "No matching groups found."
                : "No new groups to discover right now.";

        } else {

            discoverGroups.forEach(group => {
                allGroupsList.appendChild(createGroupCard(group, false));
            });

        }

    }


    // CREATE GROUP CARD

    function createGroupCard(group, isMember) {

        const card = document.createElement("article");
        card.className = "group-card";

        const subject = document.createElement("span");
        subject.className = "group-subject";
        subject.textContent = group.subject;

        const heading = document.createElement("h3");
        heading.textContent = group.group_name;

        const description = document.createElement("p");
        description.className = "group-description";

        description.textContent =
            group.description || "No description provided.";

        const meta = document.createElement("div");
        meta.className = "group-meta";

        const creator = document.createElement("div");
        creator.textContent = `Created by: ${group.creator_name}`;

        const members = document.createElement("div");
        members.textContent = `👥 ${group.member_count} Members`;

        meta.append(creator, members);

        const actions = document.createElement("div");
        actions.className = "group-card-actions";

        const membersButton = document.createElement("button");
        membersButton.className = "group-action-btn secondary";
        membersButton.textContent = "View Members";

        membersButton.addEventListener("click", function() {
            viewGroupMembers(group.group_id);
        });

        actions.appendChild(membersButton);

        const membershipButton = document.createElement("button");
        membershipButton.className = "group-action-btn";

        if (isMember) {

            membershipButton.textContent = "Leave Group";

            membershipButton.addEventListener("click", function() {
                leaveGroup(group.group_id);
            });

        } else {

            membershipButton.textContent = "Join Group";

            membershipButton.addEventListener("click", function() {
                joinGroup(group.group_id);
            });

        }

        actions.appendChild(membershipButton);

        card.append(
            subject,
            heading,
            description,
            meta,
            actions
        );

        return card;

    }


    // OPEN CREATE GROUP FORM

    const showCreateGroupButton =
        document.getElementById("showCreateGroup");

    if (showCreateGroupButton) {

        showCreateGroupButton.addEventListener("click", function() {

            createGroupSection.hidden = false;

            createGroupSection.scrollIntoView({
                behavior: "smooth",
                block: "center"
            });

        });

    }


    // CLOSE CREATE GROUP FORM

    const closeCreateGroupButton =
        document.getElementById("closeCreateGroup");

    if (closeCreateGroupButton) {

        closeCreateGroupButton.addEventListener("click", function() {

            createGroupSection.hidden = true;
            createGroupMessage.textContent = "";

        });

    }


    // CREATE A NEW GROUP

    if (createGroupForm) {

        createGroupForm.addEventListener("submit", async function(event) {

            event.preventDefault();

            const groupName =
                document.getElementById("groupName").value.trim();

            const subject =
                document.getElementById("groupSubject").value.trim();

            const description =
                document.getElementById("groupDescription").value.trim();

            createGroupMessage.textContent = "Creating your group...";

            try {

                const response = await fetch("/api/groups", {
                    method: "POST",
                    credentials: "same-origin",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify({
                        groupName,
                        subject,
                        description
                    })
                });

                const data = await response.json();

                if (!response.ok) {

                    throw new Error(
                        data.errors?.[0]?.msg ||
                        data.message ||
                        "Unable to create group."
                    );

                }

                createGroupMessage.textContent =
                    "Study group created successfully!";

                createGroupMessage.style.color = "#244B38";

                createGroupForm.reset();

                await loadGroups();

                setTimeout(function() {

                    createGroupSection.hidden = true;
                    createGroupMessage.textContent = "";

                }, 1500);

            } catch (error) {

                createGroupMessage.textContent = error.message;
                createGroupMessage.style.color = "#B23B3B";

            }

        });

    }


    // JOIN GROUP

    async function joinGroup(groupId) {

        try {

            const response = await fetch(
                `/api/groups/${groupId}/join`,
                {
                    method: "POST",
                    credentials: "same-origin"
                }
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message || "Unable to join group.");
            }

            alert(data.message);
            await loadGroups();

        } catch (error) {

            alert(error.message);

        }

    }


    // LEAVE GROUP

    async function leaveGroup(groupId) {

        const confirmed = confirm(
            "Are you sure you want to leave this study group?"
        );

        if (!confirmed) return;

        try {

            const response = await fetch(
                `/api/groups/${groupId}/leave`,
                {
                    method: "DELETE",
                    credentials: "same-origin"
                }
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message || "Unable to leave group.");
            }

            alert(data.message);
            await loadGroups();

        } catch (error) {

            alert(error.message);

        }

    }


    // VIEW GROUP MEMBERS

    async function viewGroupMembers(groupId) {

        groupMembersList.textContent = "Loading members...";
        membersModal.hidden = false;

        try {

            const response = await fetch(
                `/api/groups/${groupId}/members`,
                {
                    credentials: "same-origin"
                }
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message || "Unable to load members.");
            }

            groupMembersList.replaceChildren();

            if (data.members.length === 0) {

                groupMembersList.textContent = "No members found.";
                return;

            }

            data.members.forEach(function(member) {

                const item = document.createElement("div");
                item.className = "member-item";

                const name = document.createElement("strong");
                name.textContent = member.full_name;

                const department = document.createElement("p");
                department.textContent =
                    member.department || "Department not provided";

                item.append(name, department);

                groupMembersList.appendChild(item);

            });

        } catch (error) {

            groupMembersList.textContent = error.message;

        }

    }


    // CLOSE MEMBERS MODAL

    const closeMembersModalButton =
        document.getElementById("closeMembersModal");

    if (closeMembersModalButton) {

        closeMembersModalButton.addEventListener("click", function() {
            membersModal.hidden = true;
        });

    }

    if (membersModal) {

        membersModal.addEventListener("click", function(event) {

            if (event.target === membersModal) {
                membersModal.hidden = true;
            }

        });

    }


    // SEARCH GROUPS

    if (groupSearch) {
        groupSearch.addEventListener("input", displayGroups);
    }


    // INITIAL LOAD

    loadGroups();

}


// =============================================
// 12. REAL-TIME SOCKET.IO CONNECTION
// =============================================

// Connect only on authenticated pages that need
// real-time CampusConnect updates.

if (
    typeof io !== "undefined" &&
    (dashboardPage || feedPage)
) {

    const campusSocket = io();

    // CONNECTION SUCCESS

    campusSocket.on("connect", function() {

        console.log(
            "Connected to CampusConnect real-time server!",
            campusSocket.id
        );

    });


    // SERVER CONFIRMATION

    campusSocket.on("connection_success", function(data) {

        console.log(
            data.message || "Real-time connection confirmed."
        );

    });


    // CONNECTION ERROR

    campusSocket.on("connect_error", function(error) {

        console.error(
            "Socket connection error:",
            error.message
        );

    });


    // DISCONNECTION

    campusSocket.on("disconnect", function() {

        console.log("Disconnected from real-time server.");

    });


    // NEW POST NOTIFICATION

    campusSocket.on("new_post", function(data) {

        console.log("NEW POST EVENT RECEIVED:", data);

        showRealtimeMessage(
            data.message || "A new post has been published!"
        );

        // Notify the feed page to reload its posts.
        // The feed page has its own loadPosts function.

        document.dispatchEvent(
            new Event("campusconnect:new-post")
        );

    });

}



// =============================================
// 13. REAL-TIME NOTIFICATION DISPLAY
// =============================================

function showRealtimeMessage(message) {

    let notification = document.getElementById(
        "realtimeNotification"
    );

    // Create notification if it does not exist
    if (!notification) {

        notification = document.createElement("div");

        notification.id = "realtimeNotification";

        notification.className = "realtime-notification";

        document.body.appendChild(notification);

    }

    // Display notification message
    notification.textContent = message;

    notification.classList.add("show");

    // Clear previous timer
    clearTimeout(notification.hideTimer);

    // Hide notification after 3.5 seconds
    notification.hideTimer = setTimeout(function() {

        notification.classList.remove("show");

    }, 3500);
}