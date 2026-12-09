
const API_BASE = "https://skillproof-api.simonkz198.workers.dev";

async function loadChallenges() {
  const list = document.getElementById("challenge-list");
  const error = document.getElementById("challenge-error");

  if (!list) return;

  list.replaceChildren();

  const loading = document.createElement("p");
  loading.className = "loading";
  loading.textContent = "Loading challenges...";
  list.appendChild(loading);

  if (error) error.textContent = "";

  try {
    const response = await fetch(`${API_BASE}/api/challenges`);

    if (!response.ok) {
      throw new Error(`API returned HTTP ${response.status}`);
    }

    const data = await response.json();
    const challenges = Array.isArray(data.challenges)
      ? data.challenges
      : [];

    list.replaceChildren();

    if (challenges.length === 0) {
      const empty = document.createElement("p");
      empty.className = "loading";
      empty.textContent = "No published challenges yet.";
      list.appendChild(empty);
      return;
    }

    challenges.forEach((challenge) => {
      const card = document.createElement("article");
      card.className = "challenge-card";

      const category = document.createElement("div");
      category.className = "card-label";
      category.textContent = challenge.category || "SKILL CHALLENGE";

      const title = document.createElement("h3");
      title.textContent = challenge.title || "Untitled Challenge";

      const description = document.createElement("p");
      description.textContent =
        challenge.description || "No description available.";

      card.append(category, title, description);
      list.appendChild(card);
    });

  } catch (err) {
    console.error("Failed to load challenges:", err);

    list.replaceChildren();

    const message = document.createElement("p");
    message.className = "loading";
    message.textContent =
      "Unable to load challenges. Please try again later.";

    list.appendChild(message);

    if (error) {
      error.textContent = err.message;
    }
  }
}

document.addEventListener("DOMContentLoaded", () => {
  loadChallenges();
});
