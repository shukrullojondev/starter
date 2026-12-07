const {
  allowsRequestOrigin,
  authenticateSession,
} = require("../../utils/auth/session");

module.exports = async function (fastify) {
  const basicAuth = fastify.auth([fastify.basicAuth]);

  fastify.addHook("onRequest", async (request, reply) => {
    if (request.routeOptions.config.websocketSession) {
      if (!request.headers.origin || !allowsRequestOrigin(request))
        return reply.code(403).send();
      if (!(await authenticateSession(request))) return reply.code(401).send();
      return;
    }
    if (request.routeOptions.config.browserSession) {
      reply.header("Cache-Control", "no-store");
      if (
        request.method !== "GET" &&
        request.method !== "HEAD" &&
        !allowsRequestOrigin(request)
      ) {
        return reply.code(403).send({ message: "Invalid request origin" });
      }
      if (await authenticateSession(request)) return;
      if (
        !request.headers.authorization &&
        request.headers["sec-fetch-site"] === "same-origin"
      ) {
        return reply.code(401).send({ message: "Authentication required" });
      }
    }
    await new Promise((resolve, reject) =>
      basicAuth(request, reply, (error) => (error ? reject(error) : resolve())),
    );
  });
};
