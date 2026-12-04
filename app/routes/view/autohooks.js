const dictionaries = require("../../i18n");
const { hasSession } = require("../../auth/session");

module.exports = async function (fastify) {
  const basicAuth = fastify.auth([fastify.basicAuth]);

  fastify.addHook("onRequest", (request, reply, done) => {
    const { lang } = request.params;
    if (!Object.hasOwn(dictionaries, lang)) return done();

    reply.header("Cache-Control", "no-store");
    if (request.routeOptions.config.publicView || hasSession(request)) return done();

    basicAuth(request, reply, (error) => {
      if (!error || error.statusCode !== 401) return done(error);

      const query = new URLSearchParams({ next: request.url });
      reply.removeHeader("WWW-Authenticate").redirect(`/${lang}/login?${query}`, 302);
    });
  });
};
