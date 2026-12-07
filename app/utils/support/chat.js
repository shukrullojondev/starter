const { EventEmitter, once } = require("node:events");
const { buildSchema, GraphQLError } = require("graphql");
const { v7 } = require("uuid");
const { resolveId } = require("../entity-id");
const { authenticateSession } = require("../auth/session");

const schema = buildSchema(`
  type SupportThread {
    id: ID!
    uuid: ID!
    name: String!
    lastMessageId: ID
  }

  type SupportMessage {
    id: ID!
    uuid: ID!
    authorName: String!
    fromSupport: Boolean!
    body: String!
    createdAt: String!
  }

  type SupportMessagePage {
    messages: [SupportMessage!]!
    hasMore: Boolean!
  }

  type SupportNotification {
    uuid: ID!
    organizationUuid: ID!
    organizationName: String!
    preview: String!
  }

  type Query {
    supportHistory(organizationId: ID!, before: ID!): SupportMessagePage!
  }

  type Mutation {
    sendSupportMessage(organizationId: ID!, body: String!, clientId: ID!): SupportMessage!
  }

  type Subscription {
    supportNotifications: [SupportNotification!]!
    supportThreads: [SupportThread!]!
    supportMessages(organizationId: ID!): SupportMessagePage!
  }
`);

const pageSize = 50;

function accessDenied() {
  return new GraphQLError("Access denied", {
    extensions: { code: "FORBIDDEN" },
  });
}

function requireOrganization(account, id) {
  if (!account.isSuper && account.organizationId !== id) throw accessDenied();
}

function messageFields(row) {
  return {
    id: row.id,
    uuid: row.uuid,
    authorName: row.author_name,
    fromSupport: Boolean(row.from_support),
    body: row.body,
    createdAt: new Date(Number(row.created_at)).toISOString(),
  };
}

function snapshots(updates, channel, load) {
  const controller = new AbortController();
  const { signal } = controller;
  const items = (async function* () {
    let previous;
    while (!signal.aborted) {
      // Refresh from the database as well when clients use different app instances.
      const wake = once(updates, channel, {
        signal: AbortSignal.any([signal, AbortSignal.timeout(5000)]),
      }).catch((error) => {
        if (error.name !== "AbortError") throw error;
      });
      const value = await load();
      const serialized = JSON.stringify(value);
      if (!signal.aborted && serialized !== previous) {
        previous = serialized;
        yield value;
      }
      await wake;
    }
  })();
  return {
    [Symbol.asyncIterator]() {
      return this;
    },
    next: () => items.next(),
    return() {
      controller.abort();
      return items.return();
    },
  };
}

function listSupportThreads(db) {
  const lastMessageId = db("support_messages")
    .whereColumn("organization_id", "organizations.id")
    .max("id")
    .as("lastMessageId");
  return db("organizations")
    .select("id", "uuid", "name", lastMessageId)
    .orderBy("lastMessageId", "desc")
    .orderBy("name")
    .orderBy("id");
}

function chatResolvers(db) {
  const updates = new EventEmitter().setMaxListeners(0);

  function notificationChannel(account) {
    return account.isSuper
      ? "notification:support"
      : `notification:${account.organizationId}`;
  }

  async function notifications(account) {
    const query = db("support_messages")
      .join(
        "organizations",
        "organizations.id",
        "support_messages.organization_id",
      )
      .where("from_support", !account.isSuper);
    if (!account.isSuper)
      query.where("organization_id", account.organizationId);
    const rows = await query
      .select(
        "support_messages.uuid",
        "organizations.uuid as organizationUuid",
        "organizations.name as organizationName",
        "support_messages.body",
      )
      .orderBy("support_messages.id", "desc")
      .limit(20);
    return rows.map(({ body, ...item }) => ({
      ...item,
      preview: Array.from(body).slice(0, 120).join(""),
    }));
  }

  async function organizationIdFor(account, value) {
    const id = await resolveId(db("organizations"), value);
    if (!id) throw accessDenied();
    requireOrganization(account, id);
    return id;
  }

  async function history(id, before) {
    const query = db("support_messages").where({ organization_id: id });
    if (before !== undefined) query.where("id", "<", before);
    const rows = await query.orderBy("id", "desc").limit(pageSize + 1);
    return {
      messages: rows.slice(0, pageSize).reverse().map(messageFields),
      hasMore: rows.length > pageSize,
    };
  }

  return {
    async supportHistory({ organizationId, before }, { account }) {
      const id = await organizationIdFor(account, organizationId);
      const cursor = await resolveId(
        db("support_messages").where({ organization_id: id }),
        before,
      );
      if (!cursor) throw new GraphQLError("Invalid history cursor");
      return history(id, cursor);
    },

    async sendSupportMessage({ organizationId, body, clientId }, { account }) {
      const id = await organizationIdFor(account, organizationId);
      const text = body.trim();
      if (!text || text.length > 2000 || !/^[a-f0-9-]{36}$/.test(clientId)) {
        throw new GraphQLError("Invalid message");
      }
      const key = {
        organization_id: id,
        author_id: account.id,
        client_id: clientId,
      };
      const uuid = v7();
      await db("support_messages")
        .insert({
          ...key,
          uuid,
          author_name: account.name || account.login,
          from_support: account.isSuper,
          body: text,
          created_at: Date.now(),
        })
        .onConflict(["organization_id", "author_id", "client_id"])
        .ignore();
      const message = messageFields(
        await db("support_messages").where(key).first(),
      );
      if (message.uuid === uuid) {
        updates.emit(String(id));
        updates.emit("threads");
        updates.emit(
          account.isSuper ? `notification:${id}` : "notification:support",
        );
      }
      return message;
    },

    supportNotifications(_args, { account, request }) {
      const channel = notificationChannel(account);
      return snapshots(updates, channel, async () => {
        if (
          !(await authenticateSession(request)) ||
          notificationChannel(request.account) !== channel
        )
          throw accessDenied();
        return { supportNotifications: await notifications(request.account) };
      });
    },

    supportThreads(_args, { account, request }) {
      if (!account.isSuper) throw accessDenied();
      return snapshots(updates, "threads", async () => {
        if (!(await authenticateSession(request)) || !request.account.isSuper) {
          throw accessDenied();
        }
        return { supportThreads: await listSupportThreads(db) };
      });
    },

    async supportMessages({ organizationId }, { account, request }) {
      const id = await organizationIdFor(account, organizationId);
      return snapshots(updates, String(id), async () => {
        if (!(await authenticateSession(request))) throw accessDenied();
        requireOrganization(request.account, id);
        return { supportMessages: await history(id) };
      });
    },
  };
}

module.exports = { chatResolvers, schema, accessDenied, listSupportThreads };
