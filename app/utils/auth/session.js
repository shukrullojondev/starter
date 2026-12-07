const { randomBytes } = require("node:crypto");

const organizationCookie = "active_organization";
const cookieName = "fastify_session";
const sessionSeconds = 8 * 60 * 60;

function allowsRequestOrigin(request) {
  const { origin, "sec-fetch-site": fetchSite } = request.headers;
  return (
    fetchSite !== "cross-site" &&
    (!origin ||
      origin === `http://${request.host}` ||
      origin === `https://${request.host}`)
  );
}

function sessionCookieOptions(request) {
  return {
    path: "/",
    httpOnly: true,
    sameSite: "lax",
    secure:
      request.protocol === "https" || process.env.NODE_ENV === "production",
  };
}

function setSessionCookie(request, reply, account) {
  const expires = Math.floor(Date.now() / 1000) + sessionSeconds;
  const payload = `${account.id}.${expires}.${randomBytes(16).toString("hex")}.${account.sessionVersion}`;
  return reply.setCookie(cookieName, payload, {
    ...sessionCookieOptions(request),
    signed: true,
    maxAge: sessionSeconds,
  });
}

function clearSessionCookie(request, reply) {
  const options = sessionCookieOptions(request);
  return reply
    .clearCookie(cookieName, options)
    .clearCookie(organizationCookie, options);
}

async function authenticateSession(request) {
  const cookie = request.cookies[cookieName];
  if (!cookie || typeof request.unsignCookie !== "function") return false;
  const { valid, value } = request.unsignCookie(cookie);
  if (!valid) return false;
  const [, id, expires, version] =
    /^(\d{1,10})\.(\d{1,12})\.[a-f0-9]{32}\.([a-f0-9]{64})$/.exec(value) ?? [];
  if (!id || Number(expires) <= Math.floor(Date.now() / 1000)) return false;
  const account = await request.server.adminAuth.sessionAccount(
    Number(id),
    version,
    request.cookies[organizationCookie],
  );
  if (!account) return false;
  request.account = account;
  return true;
}

function setActiveOrganization(request, reply, id) {
  return reply.setCookie(organizationCookie, String(id), {
    ...sessionCookieOptions(request),
    maxAge: sessionSeconds,
  });
}

module.exports = {
  organizationCookie,
  setActiveOrganization,
  allowsRequestOrigin,
  authenticateSession,
  clearSessionCookie,
  setSessionCookie,
};
