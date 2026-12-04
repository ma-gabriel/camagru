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

    // Like button
    const saveButton = document.createElement("button");
    saveButton.classList.add("save-button");
    saveButton.type = "button";
    saveButton.textContent = "Like";

    if (Number(post.liked_by_me) === 1) {
      saveButton.classList.add("liked");
      saveButton.textContent = "Liked";
    }

    // Prevent opening the post when clicking Like
    saveButton.addEventListener("click", (event) => {
      event.stopPropagation();

      // Like functionality will be implemented later.
    });

    imageWrapper.appendChild(saveButton);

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
    const isLiked = Number(post.liked_by_me) === 1;
    likes.textContent = `${isLiked ? "♥" : "♡"} ${post.likes}`;
    if (isLiked) {
      likes.classList.add("liked");
    }
    likes.textContent = `♡ ${post.likes}`;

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

      const response = await fetch(`/_backend/liked_posts?${params.toString()}`);

      if (!response.ok) {
        throw new Error("Failed to fetch posts.");
      }

      const data = await response.json();

      if (!data.success) {
        if (data.error === "no valid session" || data.error === "account not found in db")
          location.href = "/login";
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
});

function openPost(post) {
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

  // Likes
  const likeButton = document.getElementById("viewer-like");

  document.getElementById("viewer-likes").textContent = post.likes;

  likeButton.classList.toggle("liked", Number(post.liked_by_me) === 1);

  likeButton.firstChild.textContent =
    Number(post.liked_by_me) === 1 ? "♥ " : "♡ ";

  // Show modal
  modal.classList.add("open");
}

// Close modal
function closePost() {
  document.getElementById("post-modal").classList.remove("open");
}

window["closePost"] = closePost;
