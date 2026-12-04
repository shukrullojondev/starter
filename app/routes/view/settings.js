/**
 *
 * @param {import('fastify').FastifyInstance} fastify
 * @param {Record<string, string>} options
 */
module.exports = async function (fastify, options) {
  fastify.get("/settings", async (request, reply) => {
    return await reply.viewAsync(
      "pages/settings.ejs",
      { title: reply.locals.translations.settings },
      { layout: "layouts/main.ejs" },
    );
  });
};
