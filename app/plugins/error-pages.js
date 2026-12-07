const { h } = require("preact");
const { ErrorPage } = require("../.build/pages.cjs");
const dictionaries = require("../i18n");

function renderErrorPage(reply, lang, statusCode) {
  return reply
    .code(statusCode)
    .removeHeader("content-length")
    .header("cache-control", "no-store")
    .preact(
      h(ErrorPage, {
        lang,
        statusCode,
        copy: dictionaries[lang].errors[statusCode],
        homeLink: dictionaries[lang].errors.homeLink,
      }),
      { document: true },
    );
}

module.exports = async function errorPages(fastify, { defaultLang }) {
  function errorPageLanguage(request) {
    const [, prefix] = request.url.split(/[/?]/, 2);
    if (prefix === "api" || prefix === "assets") return;
    return Object.hasOwn(dictionaries, prefix) ? prefix : defaultLang;
  }

  fastify.setNotFoundHandler((request, reply) => {
    const lang = errorPageLanguage(request);
    if (lang) return renderErrorPage(reply, lang, 404);

    return reply.code(404).send({
      message: `Route ${request.method}:${request.url} not found`,
      error: "Not Found",
      statusCode: 404,
    });
  });

  fastify.setErrorHandler((error, request, reply) => {
    const lang = errorPageLanguage(request);
    const statusCode = Number(
      error.statusCode ?? error.status ?? reply.statusCode,
    );
    if (!lang || !Object.hasOwn(dictionaries[lang].errors, statusCode)) {
      return reply.send(error);
    }

    if (error.headers) reply.headers(error.headers);
    if (statusCode === 503)
      request.log.error({ err: error }, "Service unavailable");
    return renderErrorPage(reply, lang, statusCode);
  });
};

// Apply these handlers in the root context so API and view routes inherit them.
module.exports[Symbol.for("skip-override")] = true;
