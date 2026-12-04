/**
 *
 * @param {import('fastify').FastifyInstance} fastify
 * @param {Record<string, string>} options
 */
module.exports = async function (fastify, options) {
  fastify.get("/about", async (request, reply) => {
    return await reply.viewAsync(
      "pages/about.ejs",
      { title: reply.locals.translations.about },
      { layout: "layouts/main.ejs" },
    );
  });
};
