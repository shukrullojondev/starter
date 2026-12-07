exports.up = (knex) =>
  knex.schema
    .createTable("roles", (table) => {
      table.increments("id");
      table.uuid("uuid").notNullable().unique();
      table.string("name", 80).notNullable().unique();
    })
    .createTable("users", (table) => {
      table.increments("id");
      table.uuid("uuid").notNullable().unique();
      table.string("name", 80).notNullable();
      table.string("login", 255).notNullable().unique();
      table.string("password_hash", 255);
      table.json("role_ids");
    })
    .createTable("organizations", (table) => {
      table.increments("id");
      table.uuid("uuid").notNullable().unique();
      table.string("name", 120).notNullable();
      table.string("logo_url", 2048);
      table.specificType(
        "logo_data",
        knex.client.config.client === "mysql2" ? "mediumblob" : "blob",
      );
      table
        .integer("owner_id")
        .unsigned()
        .notNullable()
        .references("id")
        .inTable("users");
    })
    .createTable("organization_members", (table) => {
      table.uuid("uuid").notNullable().unique();
      table
        .integer("user_id")
        .unsigned()
        .notNullable()
        .references("id")
        .inTable("users")
        .onDelete("CASCADE");
      table
        .integer("organization_id")
        .unsigned()
        .notNullable()
        .references("id")
        .inTable("organizations");
      table.json("role_ids");
      table.primary(["user_id", "organization_id"]);
      table.index(["organization_id", "user_id"]);
    })
    .createTable("support_messages", (table) => {
      table.increments("id");
      table.uuid("uuid").notNullable().unique();
      table
        .integer("organization_id")
        .unsigned()
        .notNullable()
        .references("id")
        .inTable("organizations")
        .onDelete("CASCADE");
      table.string("author_name", 80).notNullable();
      table.integer("author_id").unsigned().notNullable();
      table.string("client_id", 36).notNullable();
      table.boolean("from_support").notNullable();
      table.text("body").notNullable();
      table.bigInteger("created_at").notNullable();
      table.index(["organization_id", "id"]);
      table.unique(["organization_id", "author_id", "client_id"]);
    });

exports.down = (knex) =>
  knex.schema
    .dropTable("support_messages")
    .dropTable("organization_members")
    .dropTable("organizations")
    .dropTable("users")
    .dropTable("roles");
