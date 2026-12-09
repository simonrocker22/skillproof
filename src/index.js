
const json = (data, status = 200, extraHeaders = {}) => {
  const headers = new Headers({
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
    ...extraHeaders
  });

  return new Response(JSON.stringify(data), { status, headers });
};

const COOKIE_NAME = "__Host-skillproof_session";
const SESSION_DAYS = 7;
const PBKDF2_ITERATIONS = 310000;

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

function base64url(bytes) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);

  return btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

function randomToken() {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return base64url(bytes);
}

async function sha256(value) {
  const data = new TextEncoder().encode(value);
  const hash = await crypto.subtle.digest("SHA-256", data);
  return base64url(new Uint8Array(hash));
}

async function hashPassword(password) {
  const salt = crypto.getRandomValues(new Uint8Array(16));

  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(password),
    "PBKDF2",
    false,
    ["deriveBits"]
  );

  const bits = await crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      salt,
      iterations: PBKDF2_ITERATIONS,
      hash: "SHA-256"
    },
    key,
    256
  );

  return [
    "pbkdf2",
    PBKDF2_ITERATIONS,
    base64url(salt),
    base64url(new Uint8Array(bits))
  ].join("$");
}

async function verifyPassword(password, storedHash) {
  try {
    const [algorithm, iterationsText, saltText, expected] =
      storedHash.split("$");

    if (algorithm !== "pbkdf2") return false;

    const iterations = Number(iterationsText);

    if (
      !Number.isInteger(iterations) ||
      iterations < 100000 ||
      iterations > 1000000
    ) return false;

    const salt = Uint8Array.from(
      atob(saltText.replace(/-/g, "+").replace(/_/g, "/") +
        "=".repeat((4 - saltText.length % 4) % 4)),
      c => c.charCodeAt(0)
    );

    const key = await crypto.subtle.importKey(
      "raw",
      new TextEncoder().encode(password),
      "PBKDF2",
      false,
      ["deriveBits"]
    );

    const bits = await crypto.subtle.deriveBits(
      {
        name: "PBKDF2",
        salt,
        iterations,
        hash: "SHA-256"
      },
      key,
      256
    );

    return base64url(new Uint8Array(bits)) === expected;
  } catch {
    return false;
  }
}

function getCookie(request, name) {
  const cookieHeader = request.headers.get("Cookie") || "";

  for (const part of cookieHeader.split(";")) {
    const [key, ...value] = part.trim().split("=");

    if (key === name) return value.join("=");
  }

  return null;
}

function sessionCookie(token, maxAge = SESSION_DAYS * 86400) {
  return `${COOKIE_NAME}=${token}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAge}`;
}

function clearSessionCookie() {
  return `${COOKIE_NAME}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`;
}

function isSameOrigin(request) {
  const origin = request.headers.get("Origin");

  if (!origin) return true;

  try {
    return new URL(origin).origin === new URL(request.url).origin;
  } catch {
    return false;
  }
}

async function readJson(request) {
  const contentType = request.headers.get("Content-Type") || "";

  if (!contentType.toLowerCase().includes("application/json")) {
    throw new Error("Content-Type must be application/json");
  }

  const text = await request.text();

  if (text.length > 10000) {
    throw new Error("Request body too large");
  }

  return JSON.parse(text);
}

async function createSession(env, userId) {
  const token = randomToken();
  const tokenHash = await sha256(token);
  const id = crypto.randomUUID();

  const expiresAt = new Date(
    Date.now() + SESSION_DAYS * 86400000
  ).toISOString();

  await env.DB.prepare(
    `INSERT INTO sessions (id, user_id, token_hash, expires_at)
     VALUES (?, ?, ?, ?)`
  ).bind(id, userId, tokenHash, expiresAt).run();

  return token;
}

async function getCurrentUser(request, env) {
  const token = getCookie(request, COOKIE_NAME);

  if (!token || !env.DB) return null;

  const tokenHash = await sha256(token);

  const session = await env.DB.prepare(
    `SELECT users.id, users.email, users.role, users.email_verified,
            sessions.id AS session_id
     FROM sessions
     JOIN users ON users.id = sessions.user_id
     WHERE sessions.token_hash = ?
       AND sessions.expires_at > ?
     LIMIT 1`
  ).bind(tokenHash, new Date().toISOString()).first();

  return session || null;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;

    if (request.method === "OPTIONS") {
      return new Response(null, {
        status: 204,
        headers: {
          "access-control-allow-origin": url.origin,
          "access-control-allow-methods": "GET, POST, OPTIONS",
          "access-control-allow-headers": "Content-Type",
          "vary": "Origin"
        }
      });
    }

    if (path.startsWith("/api/") && !env.DB) {
      if (path === "/api/health") {
        return json({
          ok: true,
          service: "SKILLPROOF API",
          mode: "demo"
        });
      }

      return json({ error: "Database is not configured" }, 503);
    }

    try {
      // HEALTH
      if (path === "/api/health" && request.method === "GET") {
        return json({
          ok: true,
          service: "SKILLPROOF API",
          mode: "database-configured"
        });
      }

      // REGISTER
      if (path === "/api/auth/register" && request.method === "POST") {
        if (!isSameOrigin(request)) {
          return json({ error: "Invalid request origin" }, 403);
        }

        let body;

        try {
          body = await readJson(request);
        } catch (error) {
          return json({ error: error.message }, 400);
        }

        const email = String(body.email || "").trim().toLowerCase();
        const password = String(body.password || "");

        if (email.length > 254 ||
            !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
          return json({ error: "Please enter a valid email address." }, 400);
        }

        if (password.length < 12 || password.length > 128) {
          return json({
            error: "Password must be between 12 and 128 characters."
          }, 400);
        }

        const existing = await env.DB.prepare(
          "SELECT id FROM users WHERE email = ? LIMIT 1"
        ).bind(email).first();

        if (existing) {
          return json({ error: "Unable to create account with this email." }, 409);
        }

        const userId = crypto.randomUUID();
        const passwordHash = await hashPassword(password);

        await env.DB.prepare(
          `INSERT INTO users (id, email, password_hash, role)
           VALUES (?, ?, ?, 'candidate')`
        ).bind(userId, email, passwordHash).run();

        const token = await createSession(env, userId);

        return json({
          ok: true,
          message: "Account created successfully.",
          user: {
            id: userId,
            email,
            role: "candidate"
          }
        }, 201, {
          "set-cookie": sessionCookie(token)
        });
      }

      // LOGIN
      if (path === "/api/auth/login" && request.method === "POST") {
        if (!isSameOrigin(request)) {
          return json({ error: "Invalid request origin" }, 403);
        }

        let body;

        try {
          body = await readJson(request);
        } catch (error) {
          return json({ error: error.message }, 400);
        }

        const email = String(body.email || "").trim().toLowerCase();
        const password = String(body.password || "");

        if (!email || !password || password.length > 128) {
          return json({ error: "Invalid email or password." }, 400);
        }

        const user = await env.DB.prepare(
          `SELECT id, email, password_hash, role
           FROM users WHERE email = ? LIMIT 1`
        ).bind(email).first();

        if (!user || !(await verifyPassword(password, user.password_hash))) {
          return json({ error: "Invalid email or password." }, 401);
        }

        const token = await createSession(env, user.id);

        return json({
          ok: true,
          message: "Login successful.",
          user: {
            id: user.id,
            email: user.email,
            role: user.role
          }
        }, 200, {
          "set-cookie": sessionCookie(token)
        });
      }

      // CURRENT USER
      if (path === "/api/auth/me" && request.method === "GET") {
        const user = await getCurrentUser(request, env);

        if (!user) {
          return json({ authenticated: false }, 401);
        }

        return json({
          authenticated: true,
          user: {
            id: user.id,
            email: user.email,
            role: user.role,
            email_verified: Boolean(user.email_verified)
          }
        });
      }

      // LOGOUT
      if (path === "/api/auth/logout" && request.method === "POST") {
        if (!isSameOrigin(request)) {
          return json({ error: "Invalid request origin" }, 403);
        }

        const token = getCookie(request, COOKIE_NAME);

        if (token) {
          const tokenHash = await sha256(token);

          await env.DB.prepare(
            "DELETE FROM sessions WHERE token_hash = ?"
          ).bind(tokenHash).run();
        }

        return json({
          ok: true,
          message: "Logged out successfully."
        }, 200, {
          "set-cookie": clearSessionCookie()
        });
      }

      // CHALLENGES
      if (path === "/api/challenges" && request.method === "GET") {
        const { results } = await env.DB.prepare(
          `SELECT id, slug, title, category, description
           FROM challenges
           WHERE status = 'published'
           ORDER BY title`
        ).all();

        return json({ challenges: results });
      }

      // CANDIDATES - DEMO DIRECTORY
      if (path === "/api/candidates" && request.method === "GET") {
        const { results } = await env.DB.prepare(
          `SELECT id, display_name, headline, location, bio
           FROM candidates
           WHERE visibility = 'public'
           ORDER BY display_name
           LIMIT 50`
        ).all();

        return json({ candidates: results });
      }

      // SUBMISSIONS - NOT ENABLED YET
      if (path === "/api/submissions" && request.method === "POST") {
        return json({
          error: "Submissions are disabled until authorization and assessment safeguards are implemented."
        }, 501);
      }

      return json({ error: "Not found" }, 404);

    } catch (error) {
      console.error("SKILLPROOF API error:", error);

      return json({
        error: "Internal server error"
      }, 500);
    }
  }
};
