const { h } = require("preact");
const { Login } = require("../../.build/pages.cjs");
const {
  allowsRequestOrigin,
  clearSessionCookie,
  authenticateSession,
  setSessionCookie,
} = require("../../utils/auth/session");
const { readMultipartFields } = require("../../utils/multipart-fields");

const formType = "application/x-www-form-urlencoded";
const publicView = { publicView: true };

function returnPath(langPrefix, value) {
  const home = `${langPrefix}/`;
  if (typeof value !== "string" || !value.startsWith(home)) return home;

  const { pathname, search } = new URL(value, "http://localhost");
  if (
    !pathname.startsWith(home) ||
    pathname.replace(/\/$/, "") === `${langPrefix}/login`
  )
    return home;
  return pathname + search;
}

module.exports = async function (fastify) {
  fastify.addContentTypeParser(
    formType,
    { parseAs: "string" },
    (request, body, done) => {
      done(null, new URLSearchParams(body));
    },
  );

  fastify.get("/login", { config: publicView }, async (request, reply) => {
    const next = returnPath(reply.locals.langPrefix, request.query.next);
    if (await authenticateSession(request)) return reply.redirect(next);
    return reply.preact(h(Login, { ...reply.locals, next, invalid: false }), {
      document: true,
    });
  });

  fastify.post(
    "/logout",
    { config: publicView, bodyLimit: 8192 },
    async (request, reply) => {
      if (!allowsRequestOrigin(request)) {
        throw Object.assign(new Error("Invalid logout origin"), {
          statusCode: 403,
        });
      }
      if (request.isMultipart()) await readMultipartFields(request);
      return clearSessionCookie(request, reply).redirect(
        `${reply.locals.langPrefix}/login`,
        303,
      );
    },
  );

  fastify.post(
    "/login",
    { config: publicView, bodyLimit: 8192 },
    async (request, reply) => {
      if (!allowsRequestOrigin(request)) {
        throw Object.assign(new Error("Invalid login origin"), {
          statusCode: 403,
        });
      }

      const form = request.isMultipart()
        ? new URLSearchParams(await readMultipartFields(request))
        : request.body;
      if (!(form instanceof URLSearchParams)) return reply.code(415).send();
      const next = returnPath(reply.locals.langPrefix, form.get("next"));
      const account = await fastify.adminAuth.verify(
        form.get("username"),
        form.get("password"),
      );
      if (!account) {
        return reply
          .code(401)
          .preact(h(Login, { ...reply.locals, next, invalid: true }), {
            document: true,
          });
      }

      return setSessionCookie(request, reply, account).redirect(next, 303);
    },
  );
};
