const dictionaries = require("../../i18n");
const { authenticateSession } = require("../../utils/auth/session");

module.exports = async function (fastify) {
  const basicAuth = fastify.auth([fastify.basicAuth]);

  fastify.addHook("onRequest", async (request, reply) => {
    const { lang } = request.params;
    if (!Object.hasOwn(dictionaries, lang)) return;

    reply.header("Cache-Control", "no-store");
    if (
      request.routeOptions.config.publicView ||
      (await authenticateSession(request))
    )
      return;

    try {
      await new Promise((resolve, reject) =>
        basicAuth(request, reply, (error) =>
          error ? reject(error) : resolve(),
        ),
      );
    } catch (error) {
      if (error.statusCode !== 401) throw error;
      const query = new URLSearchParams({ next: request.url });
      return reply
        .removeHeader("WWW-Authenticate")
        .redirect(`/${lang}/login?${query}`, 302);
    }
  });
};
