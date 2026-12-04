module.exports = async function (fastify) {
  fastify.get("/users", async (request, reply) => {
    return await reply.viewAsync(
      "pages/users.ejs",
      { title: reply.locals.translations.users.title },
      { layout: "layouts/main.ejs" },
    );
  });
};
