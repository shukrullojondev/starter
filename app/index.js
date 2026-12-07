const path = require("node:path");
const autoload = require("@fastify/autoload");
const dictionaries = require("./i18n");

const defaultLang = process.env.DEFAULT_LANG ?? "uz";
if (!Object.hasOwn(dictionaries, defaultLang)) {
  throw new Error("DEFAULT_LANG must match a language in app/i18n");
}

const fastify = require("fastify")({
  logger: true,
});

fastify.register(autoload, {
  dir: path.join(__dirname, "plugins"),
  options: { defaultLang },
});

fastify.register(autoload, {
  dir: path.join(__dirname, "routes", "api"),
  dirNameRoutePrefix: true,
  autoHooks: true,
  cascadeHooks: true,
  options: {
    prefix: "/api",
  },
});

fastify.get("/", async (request, reply) => reply.redirect(`/${defaultLang}/`));

fastify.register(async function (view) {
  view.addHook("preHandler", async (request, reply) => {
    const { lang } = request.params;
    if (!Object.hasOwn(dictionaries, lang)) return reply.callNotFound();

    const [pathname] = request.url.split("?", 1);
    const [, , ...viewSegments] = pathname.split("/");

    reply.locals = {
      lang,
      langPrefix: `/${lang}`,
      currentViewPath: `/${viewSegments.join("/")}`,
      translations: dictionaries[lang],
      account: request.account,
    };
  });

  view.register(autoload, {
    dir: path.join(__dirname, "routes", "view"),
    autoHooks: true,
    cascadeHooks: true,
    options: { prefix: "/:lang(^[a-z]{2}$)" },
  });
});

async function start() {
  if ((process.env.NODE_ENV || "development") === "development") {
    await require("../scripts/build")();
  }

  await fastify.listen({ host: "127.0.0.1", port: 3300 });
}

start().catch((err) => {
  fastify.log.error(err);
  process.exitCode = 1;
});
