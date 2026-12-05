const { allowsRequestOrigin, hasSession } = require("../../auth/session");

module.exports = async function (fastify) {
  const basicAuth = fastify.auth([fastify.basicAuth]);

  fastify.addHook("onRequest", (request, reply, done) => {
    if (request.routeOptions.config.browserSession) {
      reply.header("Cache-Control", "no-store");
      if (
        request.method !== "GET" &&
        request.method !== "HEAD" &&
        !allowsRequestOrigin(request)
      ) {
        return reply.code(403).send({ message: "Invalid request origin" });
      }
      if (hasSession(request)) return done();
      if (
        !request.headers.authorization &&
        request.headers["sec-fetch-site"] === "same-origin"
      ) {
        return reply.code(401).send({ message: "Authentication required" });
      }
    }

    basicAuth(request, reply, done);
  });
};
