export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === "/favicon.ico" && request.method === "GET") {
      return serveFavicon(request);
    }
    if (url.pathname === "/api/upload" && request.method === "POST") {
      return upload(request, env);
    }
    if (url.pathname.startsWith("/api/file/") && request.method === "GET") {
      return serveFile(url, env);
    }
    if (url.pathname.startsWith("/api/")) {
      return new Response("Not found", { status: 404 });
    }
    return env.ASSETS.fetch(request);
  },
};

async function serveFavicon(request) {
  const upstream = await fetch("https://raw.githubusercontent.com/opensoftware-official/SoftNest/main/favicon.ico", {
    headers: { "user-agent": "SoftNest-Cloudflare-Worker" },
    cf: { cacheEverything: true, cacheTtl: 3600 },
  });
  if (!upstream.ok) return new Response("Favicon not found", { status: 404 });
  const headers = new Headers(upstream.headers);
  headers.set("content-type", "image/x-icon");
  headers.set("cache-control", "public, max-age=3600");
  headers.set("x-content-type-options", "nosniff");
  return new Response(request.method === "HEAD" ? null : upstream.body, { status: 200, headers });
}

const MAX_FILE_BYTES = 90 * 1024 * 1024;
const MAX_LOGO_BYTES = 2 * 1024 * 1024;
const ALLOWED_FILE_EXTENSIONS = new Set(["zip", "exe", "msi", "deb", "dmg", "appimage"]);
const ALLOWED_IMAGE_EXTENSIONS = new Set(["png", "jpg", "jpeg", "webp", "gif"]);

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });
}

async function authenticate(request, env) {
  const authorization = request.headers.get("authorization") || "";
  const match = authorization.match(/^Bearer\s+(.+)$/i);
  if (!match) throw new Error("Connexion requise.");

  // Identity Toolkit validates the Firebase ID token's signature, audience and expiry.
  const lookup = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(env.FIREBASE_API_KEY)}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ idToken: match[1] }),
  });
  if (!lookup.ok) throw new Error("Session Firebase invalide ou expirée.");
  const payload = await lookup.json();
  const user = payload.users?.[0];
  if (!user?.localId || user.disabled) throw new Error("Compte invalide ou suspendu.");

  const providers = user.providerUserInfo || [];
  const isPasswordAccount = providers.some((provider) => provider.providerId === "password");
  if (isPasswordAccount && user.emailVerified !== true) throw new Error("Vérifiez votre adresse e-mail avant de publier.");

  // Read the caller's own profile using their ID token; Firestore rules deny other users' profiles.
  const profileUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(env.FIREBASE_PROJECT_ID)}/databases/(default)/documents/users/${encodeURIComponent(user.localId)}`;
  const profileResponse = await fetch(profileUrl, { headers: { authorization: `Bearer ${match[1]}` } });
  if (profileResponse.ok) {
    const profile = await profileResponse.json();
    if (profile.fields?.suspended?.booleanValue === true) throw new Error("Ce compte est suspendu.");
  } else if (profileResponse.status !== 404) {
    throw new Error("Impossible de vérifier l’état du compte.");
  }
  return user.localId;
}

function safePath(path, uid) {
  if (typeof path !== "string" || path.length > 500) return false;
  const match = path.match(/^softwares\/([A-Za-z0-9_-]+)\/([A-Za-z0-9_-]{20,40})\/(logo|file)\/([A-Za-z0-9_. ()-]{1,180})$/);
  if (!match || match[1] !== uid) return false;
  const ext = match[4].split(".").pop().toLowerCase();
  return match[3] === "logo" ? ALLOWED_IMAGE_EXTENSIONS.has(ext) : ALLOWED_FILE_EXTENSIONS.has(ext);
}

async function toBase64(bytes) {
  // Avoid spreading a large byte array into a single function call.
  let binary = "";
  const chunkSize = 0x8000;
  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(offset, Math.min(offset + chunkSize, bytes.length)));
  }
  return btoa(binary);
}

async function upload(request, env) {
  if (request.headers.get("origin") !== new URL(request.url).origin) return json({ error: "Origine refusée." }, 403);
  if (!env.GITHUB_TOKEN || !env.GITHUB_OWNER || !env.GITHUB_REPO || !env.GITHUB_BRANCH || !env.FIREBASE_API_KEY || !env.FIREBASE_PROJECT_ID) {
    return json({ error: "Configuration serveur incomplète." }, 503);
  }

  try {
    const uid = await authenticate(request, env);
    const path = request.headers.get("x-storage-path") || "";
    if (!safePath(path, uid)) return json({ error: "Chemin de stockage invalide." }, 400);
    const kind = path.split("/")[3];
    const limit = kind === "logo" ? MAX_LOGO_BYTES : MAX_FILE_BYTES;
    const declaredLength = Number(request.headers.get("content-length") || 0);
    if (declaredLength > limit) return json({ error: `Fichier trop volumineux (limite ${Math.floor(limit / 1048576)} Mo).` }, 413);
    const bytes = new Uint8Array(await request.arrayBuffer());
    if (!bytes.length || bytes.length > limit) return json({ error: `Fichier vide ou trop volumineux (limite ${Math.floor(limit / 1048576)} Mo).` }, 413);

    const encodedPath = path.split("/").map(encodeURIComponent).join("/");
    const githubUrl = `https://api.github.com/repos/${encodeURIComponent(env.GITHUB_OWNER)}/${encodeURIComponent(env.GITHUB_REPO)}/contents/${encodedPath}`;
    const githubResponse = await fetch(githubUrl, {
      method: "PUT",
      headers: {
        authorization: `Bearer ${env.GITHUB_TOKEN}`,
        accept: "application/vnd.github+json",
        "content-type": "application/json",
        "user-agent": "SoftNest-Cloudflare-Worker",
        "x-github-api-version": "2022-11-28",
      },
      body: JSON.stringify({
        message: `SoftNest: upload ${path.split("/").at(-1)}`,
        content: await toBase64(bytes),
        branch: env.GITHUB_BRANCH,
      }),
    });
    if (!githubResponse.ok) {
      const responseBody = await githubResponse.text().catch(() => "");
      // GitHub's error response contains the actionable reason (for example policy, permission, or branch rules).
      // Do not log request headers or secrets.
      console.error("GitHub upload failed", githubResponse.status, responseBody.slice(0, 1000));
      return json({ error: githubResponse.status === 401 || githubResponse.status === 403
        ? "Le token GitHub est invalide ou n’a pas les droits Contents: write sur le dépôt de stockage."
        : "Échec de l’envoi vers le dépôt de stockage." }, 502);
    }

    const publicPath = path.split("/").map(encodeURIComponent).join("/");
    return json({ path, url: `${new URL(request.url).origin}/api/file/${publicPath}` });
  } catch (error) {
    const status = /Connexion|Session|Vérifiez|suspendu|compte invalide/i.test(error.message) ? 401 : 500;
    return json({ error: error.message || "Erreur interne." }, status);
  }
}

async function serveFile(url, env) {
  if (!env.GITHUB_TOKEN || !env.GITHUB_OWNER || !env.GITHUB_REPO || !env.GITHUB_BRANCH) {
    return new Response("Storage is not configured", { status: 503 });
  }
  let path;
  try {
    path = url.pathname.slice("/api/file/".length).split("/").map(decodeURIComponent).join("/");
  } catch {
    return new Response("Invalid path", { status: 400 });
  }
  if (!/^softwares\/[A-Za-z0-9_-]+\/[A-Za-z0-9_-]{20,40}\/(logo|file)\/[A-Za-z0-9_. ()-]{1,180}$/.test(path)) {
    return new Response("Not found", { status: 404 });
  }
  const encodedPath = path.split("/").map(encodeURIComponent).join("/");
  const githubUrl = `https://api.github.com/repos/${encodeURIComponent(env.GITHUB_OWNER)}/${encodeURIComponent(env.GITHUB_REPO)}/contents/${encodedPath}?ref=${encodeURIComponent(env.GITHUB_BRANCH)}`;
  const upstream = await fetch(githubUrl, {
    headers: {
      authorization: `Bearer ${env.GITHUB_TOKEN}`,
      accept: "application/vnd.github.raw+json",
      "user-agent": "SoftNest-Cloudflare-Worker",
      "x-github-api-version": "2022-11-28",
    },
  });
  if (!upstream.ok) return new Response("File not found", { status: upstream.status === 404 ? 404 : 502 });
  const ext = path.split(".").pop().toLowerCase();
  const types = { png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", webp: "image/webp", gif: "image/gif" };
  const headers = new Headers({
    "cache-control": "public, max-age=3600",
    "x-content-type-options": "nosniff",
    "content-type": types[ext] || "application/octet-stream",
  });
  return new Response(upstream.body, { status: 200, headers });
}
