const { checkCredentials } = require("../../auth/credentials");
const { hasSession, setSessionCookie } = require("../../auth/session");

const formType = "application/x-www-form-urlencoded";
const publicView = { publicView: true };

function returnPath(langPrefix, value) {
  const home = `${langPrefix}/`;
  if (typeof value !== "string" || !value.startsWith(home)) return home;

  const { pathname, search } = new URL(value, "http://localhost");
  if (!pathname.startsWith(home) || pathname.replace(/\/$/, "") === `${langPrefix}/login`) return home;
  return pathname + search;
}

module.exports = async function (fastify) {
  fastify.addContentTypeParser(formType, { parseAs: "string" }, (request, body, done) => {
    done(null, new URLSearchParams(body));
  });

  fastify.get("/login", { config: publicView }, async (request, reply) => {
    const next = returnPath(reply.locals.langPrefix, request.query.next);
    if (hasSession(request)) return reply.redirect(next);
    return reply.viewAsync("pages/login.ejs", { next, invalid: false });
  });

  fastify.post("/login", { config: publicView, bodyLimit: 8192 }, async (request, reply) => {
    const { origin, "sec-fetch-site": fetchSite } = request.headers;
    if (
      fetchSite === "cross-site" ||
      (origin && origin !== `http://${request.host}` && origin !== `https://${request.host}`)
    ) {
      throw Object.assign(new Error("Invalid login origin"), { statusCode: 403 });
    }

    if (!(request.body instanceof URLSearchParams)) return reply.code(415).send();
    const next = returnPath(reply.locals.langPrefix, request.body.get("next"));
    if (!(await checkCredentials(request.body.get("username"), request.body.get("password")))) {
      return reply.code(401).viewAsync("pages/login.ejs", { next, invalid: true });
    }

    return setSessionCookie(request, reply).redirect(next, 303);
  });
};
