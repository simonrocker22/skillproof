
const API_BASE = "https://skillproof-api.simonkz198.workers.dev";

async function loadChallenges() {
  const list = document.getElementById("challenge-list");
  const error = document.getElementById("challenge-error");

  if (!list) return;

  list.textContent = "Loading challenges...";

  try {
    const response = await fetch(`${API_BASE}/api/challenges`);

    if (!response.ok) {
      throw new Error(`API returned HTTP ${response.status}`);
    }

    const data = await response.json();
    const challenges = data.challenges || [];

    list.replaceChildren();

    if (challenges.length === 0) {
      list.textContent = "No published challenges yet.";
      return;
    }

    challenges.forEach((challenge) => {
      const card = document.createElement("article");
      card.className = "challenge-card";

      const category = document.createElement("div");
      category.className = "card-label";
      category.textContent = challenge.category || "SKILL CHALLENGE";

      const title = document.createElement("h3");
      title.textContent = challenge.title;

      const description = document.createElement("p");
      description.textContent = challenge.description || "";

      card.append(category, title, description);
      list.appendChild(card);
    });

    if (error) error.textContent = "";
  } catch (err) {
    console.error("Failed to load challenges:", err);
    list.textContent = "Unable to load challenges. Please try again later.";

    if (error) {
      error.textContent = err.message;
    }
  }
}

document.addEventListener("DOMContentLoaded", loadChallenges);
