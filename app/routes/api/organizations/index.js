const { v7 } = require("uuid");
const { resolveId } = require("../../../utils/entity-id");
const { inOrganization } = require("../../../utils/organizations/members");
const { setActiveOrganization } = require("../../../utils/auth/session");
const { organizationFields } = require("../../../utils/organizations/fields");
const {
  logoType,
  logoUpload,
  organizationLogoUrl,
} = require("../../../utils/organizations/logo");
const { readMultipartFields } = require("../../../utils/multipart-fields");

const options = { config: { browserSession: true } };
const byId = {
  ...options,
  schema: {
    params: {
      type: "object",
      required: ["id"],
      properties: { id: { type: "string", maxLength: 36 } },
    },
  },
};

function invalidOwner() {
  return Object.assign(new Error("Choose an existing owner"), {
    statusCode: 400,
    code: "INVALID_OWNER",
  });
}

function publicOrganization(row) {
  const { hasLogoFile, ...organization } = row;
  return { ...organization, logoUrl: organizationLogoUrl(row) };
}

module.exports = async function (fastify) {
  const db = fastify.knex;

  function list() {
    return db("organizations")
      .join("users", "users.id", "organizations.owner_id")
      .select(
        "organizations.id",
        "organizations.uuid",
        "organizations.name",
        "logo_url as logoUrl",
        db.raw("organizations.logo_data is not null as ??", ["hasLogoFile"]),
        "owner_id as ownerId",
        "users.uuid as ownerUuid",
        "users.name as ownerName",
        "users.login as ownerLogin",
      );
  }

  fastify.setErrorHandler((error, request, reply) => {
    if (
      error.code === "ER_ROW_IS_REFERENCED_2" ||
      (error.code === "SQLITE_CONSTRAINT" &&
        error.message.includes("FOREIGN KEY constraint failed"))
    ) {
      return reply.code(409).send({
        code: "ORGANIZATION_NOT_EMPTY",
        message: "The organization still has users",
      });
    }
    if (error.statusCode >= 400 && error.statusCode < 500)
      return reply.send(error);
    request.log.error({ code: error.code }, "Organizations API request failed");
    return reply
      .code(500)
      .send({ message: "Could not process the organizations request" });
  });

  fastify.get("/", options, async (request) => {
    const organizations = list();
    if (!request.account.isSuper)
      organizations.where("organizations.id", request.account.organizationId);
    return (await organizations.orderBy("organizations.id")).map(
      publicOrganization,
    );
  });

  fastify.get("/:id/logo", byId, async (request, reply) => {
    const id = await resolveId(db("organizations"), request.params.id);
    if (!id) return reply.code(404).send();
    const { account } = request;
    if (
      !account.isSuper &&
      !account.organizations.some((org) => org.id === id)
    ) {
      return reply.code(404).send();
    }
    const organization = await db("organizations")
      .where({ id })
      .first("logo_data");
    const type = logoType(organization?.logo_data);
    if (!type) return reply.code(404).send();
    return reply
      .type(type)
      .header("X-Content-Type-Options", "nosniff")
      .header("Content-Security-Policy", "default-src 'none'; sandbox")
      .send(organization.logo_data);
  });

  fastify.post(
    "/active",
    { ...options, bodyLimit: 1024 },
    async (request, reply) => {
      const { organizationId, organizationUuid } =
        (await readMultipartFields(request, ["organizationId"])) ?? {};
      const organization = request.account.organizations.find(({ id, uuid }) =>
        organizationUuid === undefined
          ? id === organizationId
          : uuid === organizationUuid,
      );
      if (!organization) {
        return reply.code(403).send({ message: "Access denied" });
      }
      return setActiveOrganization(request, reply, organization.id)
        .code(204)
        .send();
    },
  );

  fastify.register(async (admin) => {
    admin.addHook("preHandler", async (request, reply) => {
      if (!request.account.isSuper)
        return reply.code(403).send({ message: "Access denied" });
    });

    admin.get(
      "/owners",
      {
        ...options,
        schema: {
          querystring: {
            type: "object",
            properties: { q: { type: "string", maxLength: 340 } },
          },
        },
      },
      async (request) => {
        const term = request.query.q?.trim();
        const candidates = db("users");
        if (term) {
          candidates.whereRaw(
            "(instr(lower(??), lower(?)) > 0 or instr(lower(??), lower(?)) > 0)",
            ["name", term, "login", term],
          );
        }
        return candidates
          .select("id", "uuid", "name", "login")
          .orderBy("name")
          .orderBy("id")
          .limit(20);
      },
    );

    admin.get("/:id/owners", byId, async (request, reply) => {
      const id = await resolveId(db("organizations"), request.params.id);
      if (!id) return reply.code(404).send();
      const organization = await db("organizations")
        .where({ id })
        .first("owner_id");
      if (!organization) return reply.code(404).send();
      return db("users")
        .whereExists(inOrganization(db, id).select("user_id"))
        .orWhereIn("id", [request.account.id, organization.owner_id])
        .select("id", "uuid", "name", "login")
        .orderBy("name");
    });

    async function validateOwner(identifier) {
      const ownerId = await resolveId(db("users"), identifier);
      if (!ownerId) throw invalidOwner();
      return ownerId;
    }

    admin.post("/", { ...options, bodyLimit: 4096 }, async (request, reply) => {
      const body = await readMultipartFields(request, ["ownerId"], logoUpload);
      const fields = organizationFields(body);
      const owner = body.ownerUuid ?? body.ownerId;
      const ownerId =
        owner === undefined ? request.account.id : await validateOwner(owner);
      const [id] = await db("organizations").insert({
        ...fields,
        uuid: v7(),
        owner_id: ownerId,
      });
      const created = await list().where("organizations.id", id).first();
      return reply.code(201).send(publicOrganization(created));
    });

    admin.put("/:id", { ...byId, bodyLimit: 4096 }, async (request, reply) => {
      const id = await resolveId(db("organizations"), request.params.id);
      if (!id) return reply.code(404).send();
      const body = await readMultipartFields(request, ["ownerId"], logoUpload);
      const fields = organizationFields(body);
      const owner = body.ownerUuid ?? body.ownerId;
      if (owner !== undefined) fields.owner_id = await validateOwner(owner);
      const updated = await db("organizations").where({ id }).update(fields);
      if (!updated && !(await db("organizations").where({ id }).first("id")))
        return reply.code(404).send();
      return reply.code(204).send();
    });

    admin.delete("/:id", byId, async (request, reply) => {
      const id = await resolveId(db("organizations"), request.params.id);
      if (!id) return reply.code(404).send();
      const deleted = await db("organizations").where({ id }).delete();
      return reply.code(deleted ? 204 : 404).send();
    });
  });
};
