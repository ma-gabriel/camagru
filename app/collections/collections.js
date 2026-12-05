import { showNotification } from "/notification.js";

function disableSendMessage() {
  const commentInput = document.getElementById("comment-input");
  const commentSubmit = document.getElementById("comment-submit");
  commentInput.disabled = true;
  commentSubmit.disabled = true;

  commentInput.placeholder = "Login to comment";

  commentInput.classList.add("not-connected");
  commentSubmit.classList.add("not-connected");
}

document.addEventListener("DOMContentLoaded", () => {
  // Configuration
  const POSTS_PER_PAGE = 16;

  // Elements
  const container = document.getElementById("posts-container");
  const loader = document.getElementById("posts-loader");

  // Pagination state
  let lastCreatedAt = null;
  let lastId = null;

  let hasMore = true;
  let isLoading = false;

  // ==========================================
  // CREATE POST CARD
  // ==========================================

  function createPost(post) {
    const article = document.createElement("article");
    article.classList.add("card");

    article.dataset.postId = post.id;

    // Image wrapper
    const imageWrapper = document.createElement("div");
    imageWrapper.classList.add("image-wrapper");

    const img = document.createElement("img");
    img.src = "/_img/" + post.image;
    img.alt = post.title;
    img.loading = "lazy";

    imageWrapper.appendChild(img);

    if (!sessionStorage.getItem("connected")) {
      disableSendMessage();
    }

    // Delete button
    const deleteButton = document.createElement("button");
    deleteButton.classList.add("delete-button");
    deleteButton.type = "button";
    deleteButton.textContent = "Delete";

    deleteButton.addEventListener("click", async (event) => {
      event.stopPropagation();

      // Native confirmation popup
      const confirmed = confirm("Are you sure you want to delete this post?");

      if (!confirmed) return;

      deleteButton.disabled = true;

      try {
        const response = await fetch("/_backend/delete_post", {
          method: "DELETE",
          headers: {
            "Content-Type": "application/x-www-form-urlencoded",
          },
          body: new URLSearchParams({
            post_id: post.id,
          }),
        });

        const data = await response.json();
        if (!response.ok || !data.success) {
          throw new Error(data.error || "Could not delete post");
        }

        // Remove post from grid
        article.remove();
      } catch (error) {
        console.error("Delete error:", error);

        showNotification(error);

        deleteButton.disabled = false;
      }
    });

    imageWrapper.appendChild(deleteButton);

    // Card content
    const content = document.createElement("div");
    content.classList.add("card-content");

    const title = document.createElement("h2");
    title.textContent = post.title;

    const description = document.createElement("p");
    description.textContent = post.description;

    // Footer
    const footer = document.createElement("div");
    footer.classList.add("card-footer");

    const author = document.createElement("span");
    author.textContent = post.username;

    const likes = document.createElement("span");
    likes.textContent = `${post.liked_by_me ? "♥" : "♡"} ${post.likes}`;
    if (post.liked_by_me) {
      likes.classList.add("liked");
    }

    post.UI = {
      // saveButton,
      likes,
    };

    footer.appendChild(author);
    footer.appendChild(likes);

    // Assemble everything
    content.appendChild(title);
    content.appendChild(description);
    content.appendChild(footer);

    article.appendChild(imageWrapper);
    article.appendChild(content);

    // Open post
    article.addEventListener("click", () => openPost(post));

    return article;
  }

  // ==========================================
  // FETCH POSTS
  // ==========================================

  async function fetchPosts() {
    // Prevent unnecessary requests
    if (isLoading || !hasMore) {
      return;
    }

    isLoading = true;
    loader.style.display = "block";
    loader.textContent = "Loading posts...";

    try {
      const params = new URLSearchParams();

      // Send pagination cursor if available
      if (lastCreatedAt !== null && lastId !== null) {
        params.append("last_created_at", lastCreatedAt);
        params.append("last_id", lastId);
      }

      const response = await fetch(`/_backend/my_posts?${params.toString()}`);

      if (!response.ok) {
        throw new Error("Failed to fetch posts.");
      }

      const data = await response.json();

      if (!data.success) {
        throw new Error("Server returned an unsuccessful response.");
      }

      // Create and append posts
      data.posts.forEach((post) => {
        const card = createPost(post);
        container.appendChild(card);
      });

      // Update pagination cursor
      if (data.posts.length > 0) {
        const lastPost = data.posts[data.posts.length - 1];

        lastCreatedAt = lastPost.created_at;
        lastId = lastPost.id;
      }

      // Check if more posts are available
      hasMore = data.has_more;

      if (!hasMore) {
        loader.textContent = "You've reached the end!";
      } else {
        loader.textContent = "";
      }
    } catch (error) {
      console.error("Post loading error:", error);

      loader.textContent = "Couldn't load posts. Scroll to try again.";
    } finally {
      isLoading = false;

      if (!hasMore) {
        observer.disconnect();
      }
    }
  }

  // ==========================================
  // INFINITE SCROLL
  // ==========================================

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          fetchPosts();
        }
      });
    },
    {
      root: null,
      rootMargin: "300px",
      threshold: 0,
    },
  );

  // Start observing the loader
  observer.observe(loader);

  // Initial fetch
  fetchPosts();
  document
    .getElementById("comment-form")
    .addEventListener("submit", async (event) => {
      event.preventDefault();

      const input = document.getElementById("comment-input");
      const button = document.getElementById("comment-submit");
      const feedback = document.getElementById("comment-feedback");

      const content = input.value.trim();

      if (!content || !currentCommentPostId) return;

      const postId = currentCommentPostId;

      button.disabled = true;
      feedback.textContent = "";

      try {
        const response = await fetch("/_backend/create_comment", {
          method: "POST",
          headers: {
            "Content-Type": "application/x-www-form-urlencoded",
          },
          body: new URLSearchParams({
            post_id: postId,
            content: content,
          }),
        });

        const data = await response.json();

        if (!response.ok || !data.success) {
          throw new Error(data.error || "Could not publish comment");
        }

        input.value = "";

        // Only append if we're still viewing the same post
        if (String(currentCommentPostId) === String(postId)) {
          const commentsContainer = document.getElementById("viewer-comments");

          // Remove "No comments yet" if present
          commentsContainer.replaceChildren(
            ...Array.from(commentsContainer.children).filter(
              (child) => !child.classList.contains("comments-empty"),
            ),
          );

          commentsContainer.appendChild(createComment(data.comment));
        }
      } catch (error) {
        console.error("Comment error:", error);
        if (error == "Error: you're not connected") disableSendMessage();
        showNotification(error);
      } finally {
        button.disabled = false;
      }
    });
});

let lastPost = null;
document
  .getElementById("viewer-like")
  .addEventListener("click", async (event) => {
    event.stopPropagation();
    const initialStatus = lastPost.liked_by_me ? "♥ " : "♡ ";
    const initialLikes = lastPost.likes;
    document.getElementById("viewer-likes").textContent =
      lastPost.likes + (lastPost.liked_by_me ? -1 : 1);
    document.getElementById("viewer-like").firstChild.textContent =
      lastPost.liked_by_me ? "♡ " : "♥ ";
    if ((await likePost(lastPost)) === false) {
      document.getElementById("viewer-likes").textContent = initialLikes;
      document.getElementById("viewer-like").firstChild.textContent =
        initialStatus;
    }
  });
function openPost(post) {
  lastPost = post;
  currentCommentPostId = post.id;
  loadComments(post.id);

  const modal = document.getElementById("post-modal");

  // Image
  const image = document.getElementById("viewer-image");

  image.src = "/_img/" + post.image;
  image.alt = post.title;

  // Author
  const username = document.getElementById("viewer-username");

  username.textContent = post.username;

  // Avatar
  const avatar = document.getElementById("viewer-avatar");

  avatar.replaceChildren();

  if (post.profile_picture) {
    const avatarImage = document.createElement("img");

    avatarImage.src = "/_pfp/" + post.profile_picture;
    avatarImage.alt = post.username;

    avatar.appendChild(avatarImage);
  } else {
    avatar.textContent = post.username.charAt(0).toUpperCase();
  }

  // Date
  const date = document.getElementById("viewer-date");

  const postDate = new Date(post.created_at.replace(" ", "T"));

  date.textContent = postDate.toLocaleDateString(undefined, {
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  // Title and description
  document.getElementById("viewer-title").textContent = post.title;

  document.getElementById("viewer-description").textContent = post.description;
  document.getElementById("viewer-likes").textContent = post.likes;
  document
    .getElementById("viewer-like")
    .classList.toggle("liked", Number(post.liked_by_me) === 1);
  document.getElementById("viewer-like").firstChild.textContent =
    Number(post.liked_by_me) === 1 ? "♥ " : "♡ ";

  // Show modal
  modal.classList.add("open");
}

// Close modal
function closePost() {
  document.getElementById("post-modal").classList.remove("open");
}

window["closePost"] = closePost;
async function likePost(post) {
  // if (post.UI.saveButton.disabled) return false;
  let res = true;
  const previousLiked = post.liked_by_me;
  const previousLikes = post.likes;
  post.liked_by_me = !post.liked_by_me;
  post.likes += post.liked_by_me ? 1 : -1;
  // post.UI.saveButton.classList.toggle("liked", post.liked_by_me);
  // post.UI.saveButton.textContent = post.liked_by_me ? "Liked" : "Like";
  post.UI.likes.textContent = `${post.liked_by_me ? "♥" : "♡"} ${post.likes}`;
  post.UI.likes.classList.toggle("liked", post.liked_by_me);
  // post.UI.saveButton.disabled = true;
  try {
    const response = await fetch(
      post.liked_by_me ? "/_backend/like_post" : "/_backend/unlike_post",
      {
        method: post.liked_by_me ? "POST" : "DELETE",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: new URLSearchParams({
          post_id: post.id,
        }),
      },
    );
    const data = await response.json();
    if (!response.ok || !data.success) {
      throw new Error(data.error || "Could not update like");
    }
    post.likes = Number(data.likes);
    post.UI.likes.textContent = `${post.liked_by_me ? "♥" : "♡"} ${post.likes}`;
  } catch (error) {
    console.error("Like error:", error);
    post.liked_by_me = previousLiked;
    post.likes = previousLikes;
    // post.UI.saveButton.classList.toggle("liked", post.liked_by_me);
    // post.UI.saveButton.textContent = post.liked_by_me ? "Liked" : "Like";
    post.UI.likes.textContent = `${post.liked_by_me ? "♥" : "♡"} ${post.likes}`;
    // post.UI.likes.classList.toggle("liked", post.liked_by_me);
    res = false;
    showNotification(error);
  } finally {
    // post.UI.saveButton.disabled = false;
  }
  return res;
}

let currentCommentPostId = null;

function createComment(comment) {
  const article = document.createElement("div");
  article.classList.add("comment");

  // Avatar
  const avatar = document.createElement("div");
  avatar.classList.add("comment-avatar");

  if (comment.profile_picture) {
    const img = document.createElement("img");

    img.src = "/_pfp/" + comment.profile_picture;
    img.alt = comment.username;

    avatar.appendChild(img);
  } else {
    avatar.textContent = comment.username.charAt(0).toUpperCase();
  }

  // Body
  const body = document.createElement("div");
  body.classList.add("comment-body");

  // Header
  const header = document.createElement("div");
  header.classList.add("comment-header");

  const username = document.createElement("strong");
  username.textContent = comment.username;

  const date = document.createElement("span");

  const commentDate = new Date(comment.created_at.replace(" ", "T") + "Z");

  date.textContent = commentDate.toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

  header.appendChild(username);
  header.appendChild(date);

  // Text
  const text = document.createElement("p");
  text.textContent = comment.content;

  body.appendChild(header);
  body.appendChild(text);

  article.appendChild(avatar);
  article.appendChild(body);

  return article;
}

let commentRequestId = 0;

async function loadComments(postId) {
  const commentsContainer = document.getElementById("viewer-comments");

  const requestId = ++commentRequestId;

  commentsContainer.replaceChildren();

  const loading = document.createElement("p");
  loading.classList.add("comments-loading");
  loading.textContent = "Loading comments...";

  commentsContainer.appendChild(loading);

  try {
    const response = await fetch(
      `/_backend/comments?post_id=${encodeURIComponent(postId)}`,
    );

    const data = await response.json();

    if (!response.ok || !data.success) {
      throw new Error(data.error || "Could not load comments");
    }

    // Ignore outdated requests
    if (requestId !== commentRequestId) return;

    commentsContainer.replaceChildren();

    if (data.comments.length === 0) {
      const empty = document.createElement("p");
      empty.classList.add("comments-empty");
      empty.textContent = "No comments yet. Be the first!";

      commentsContainer.appendChild(empty);
      return;
    }

    data.comments.forEach((comment) => {
      commentsContainer.appendChild(createComment(comment));
    });
  } catch (error) {
    if (requestId !== commentRequestId) return;

    console.error("Comment loading error:", error);

    commentsContainer.replaceChildren();

    const message = document.createElement("p");
    message.textContent = "Couldn't load comments.";

    commentsContainer.appendChild(message);
  }
}
