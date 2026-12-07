const { h } = require("preact");
const { Page } = require("../../.build/pages.cjs");
const { allowsRequestOrigin } = require("../../utils/auth/session");
const { organizationFields } = require("../../utils/organizations/fields");
const { logoUpload } = require("../../utils/organizations/logo");
const { readMultipartFields } = require("../../utils/multipart-fields");

function renderSettings(reply, settings) {
  return reply.preact(
    h(Page, { ...reply.locals, name: "settings", settings }),
    {
      document: true,
    },
  );
}

module.exports = async function (fastify) {
  fastify.addContentTypeParser(
    "application/x-www-form-urlencoded",
    { parseAs: "string" },
    (request, body, done) => {
      done(null, new URLSearchParams(body));
    },
  );

  fastify.get("/settings", async (request, reply) =>
    renderSettings(reply, { saved: request.query.organizationSaved === "1" }),
  );

  fastify.post("/settings", { bodyLimit: 16384 }, async (request, reply) => {
    const account = request.account;
    if (!account.canEditOrganization || !allowsRequestOrigin(request)) {
      throw Object.assign(new Error("Access denied"), { statusCode: 403 });
    }
    let input;
    let fields;
    try {
      const body = await readMultipartFields(request, [], logoUpload);
      if (!request.isMultipart() && !(body instanceof URLSearchParams)) {
        return reply.code(415).send();
      }
      const form =
        body instanceof URLSearchParams ? Object.fromEntries(body) : body;
      const { name, logoFile, removeLogo } = form;
      const expected = form.activeOrganizationUuid ?? form.activeOrganizationId;
      if (
        expected !== undefined &&
        expected !== account.organizationUuid &&
        expected !== String(account.organizationId)
      ) {
        return renderSettings(reply.code(409), { organizationChanged: true });
      }
      input = { name };
      fields = organizationFields({ ...input, logoFile, removeLogo });
    } catch (error) {
      if (error.statusCode === 413)
        return renderSettings(reply.code(413), { error: "logoTooLarge" });
      if (error.statusCode !== 400) throw error;
      return renderSettings(reply.code(400), {
        input,
        error:
          error.code === "INVALID_LOGO_FILE"
            ? "invalidLogoFile"
            : "invalidDetails",
      });
    }

    const ownedOrganization = () =>
      fastify.knex("organizations").where({
        id: account.organizationId,
        owner_id: account.id,
      });
    const updated = await ownedOrganization().update(fields);
    if (!updated && !(await ownedOrganization().first("id"))) {
      throw Object.assign(new Error("Access denied"), { statusCode: 403 });
    }

    return reply.redirect(
      `${reply.locals.langPrefix}/settings?organizationSaved=1`,
      303,
    );
  });
};
