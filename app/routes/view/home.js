/**
 *
 * @param {import('fastify').FastifyInstance} fastify
 * @param {Record<string, string>} options
 */
module.exports = async function (fastify, options) {
  fastify.get("/", async (request, reply) => {
    return await reply.viewAsync(
      "pages/index.ejs",
      { title: reply.locals.translations.home },
      { layout: "layouts/main.ejs" },
    );
  });
};
