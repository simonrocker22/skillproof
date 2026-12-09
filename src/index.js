const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status,
  headers: {
    "content-type": "application/json; charset=utf-8",
    "access-control-allow-origin": "*",
    "access-control-allow-methods": "GET, POST, OPTIONS",
    "access-control-allow-headers": "Content-Type"
  }
});

const demoChallenges = [{
  id: "challenge-communication-001",
  slug: "professional-customer-message",
  title: "Write a Clear Professional Message",
  category: "Communication",
  duration: "15–20 min",
  description: "A customer needs an update because a project will be delayed by two days. Write a message that explains the situation, takes responsibility, proposes a solution, and maintains a professional tone.",
  rubric: [
    { name: "Clarity", points: 25 },
    { name: "Structure", points: 25 },
    { name: "Professional Tone", points: 25 },
    { name: "Actionability", points: 25 }
  ]
}];

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.method === "OPTIONS") return new Response(null, { headers: {
      "access-control-allow-origin": "*",
      "access-control-allow-methods": "GET, POST, OPTIONS",
      "access-control-allow-headers": "Content-Type"
    }});

    if (url.pathname === "/api/health") {
      return json({ ok: true, service: "SKILLPROOF API", mode: env.DB ? "database-configured" : "demo" });
    }

    if (url.pathname === "/api/challenges" && request.method === "GET") {
      if (!env.DB) return json({ challenges: demoChallenges });
      const { results } = await env.DB.prepare(
        "SELECT id, slug, title, category, description FROM challenges WHERE status = 'published' ORDER BY title"
      ).all();
      return json({ challenges: results });
    }

    if (url.pathname === "/api/candidates" && request.method === "GET") {
      // Public directory only. Production must add authentication, authorization,
      // consent checks, pagination, rate limiting, and abuse protection.
      if (!env.DB) return json({ candidates: [], note: "Connect D1 and seed demo records." });
      const { results } = await env.DB.prepare(
        "SELECT id, display_name, headline, location, bio FROM candidates WHERE visibility = 'public' ORDER BY display_name LIMIT 50"
      ).all();
      return json({ candidates: results });
    }

    if (url.pathname === "/api/submissions" && request.method === "POST") {
      // Deliberately disabled until real authentication and ownership checks exist.
      return json({
        error: "Submissions are disabled in this prototype. Authentication and authorization must be implemented first."
      }, 501);
    }

if (env.ASSETS && (request.method === "GET" || request.method === "HEAD")) {
  return env.ASSETS.fetch(request);
}

return json({ error: "Not found" }, 404);
    
