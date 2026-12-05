const { randomBytes } = require("node:crypto");

const cookieName = "fastify_session";
const sessionSeconds = 8 * 60 * 60;

function allowsRequestOrigin(request) {
  const { origin, "sec-fetch-site": fetchSite } = request.headers;
  return (
    fetchSite !== "cross-site" &&
    (!origin || origin === `http://${request.host}` || origin === `https://${request.host}`)
  );
}

function setSessionCookie(request, reply) {
  const expires = Math.floor(Date.now() / 1000) + sessionSeconds;
  const payload = `${expires}.${randomBytes(16).toString("hex")}`;
  return reply.setCookie(cookieName, payload, {
    signed: true,
    path: "/",
    httpOnly: true,
    sameSite: "lax",
    maxAge: sessionSeconds,
    secure: request.protocol === "https" || process.env.NODE_ENV === "production",
  });
}

function hasSession(request) {
  const cookie = request.cookies[cookieName];
  if (!cookie || typeof request.unsignCookie !== "function") return false;

  // Convert the previous Base64URL signature to the plugin's Base64 format.
  const { valid, value } = request.unsignCookie(cookie.replaceAll("-", "+").replaceAll("_", "/"));
  if (!valid) return false;
  const [, expires] = /^(\d{1,12})\.[a-f0-9]{32}$/.exec(value) ?? [];
  return Number(expires) > Math.floor(Date.now() / 1000);
}

module.exports = { allowsRequestOrigin, hasSession, setSessionCookie };
