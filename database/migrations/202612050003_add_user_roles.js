exports.up = async function (knex) {
  if (!(await knex.schema.hasColumn("users", "role_ids"))) {
    // shortcut: JSON role IDs have no foreign keys. Use a join table if the database must enforce them.
    await knex.schema.alterTable("users", (table) => table.json("role_ids"));
  }

  if (!(await knex.schema.hasColumn("users", "role_id"))) return;
  await knex("users")
    .whereNotNull("role_id")
    .update({ role_ids: knex.raw("json_array(??)", ["role_id"]) });

  if (knex.client.config.client === "sqlite3") {
    await knex.schema.alterTable("users", (table) => table.dropColumn("role_id"));
  } else {
    await knex.raw("alter table ?? drop foreign key ??, drop column ??", [
      "users",
      "users_role_id_foreign",
      "role_id",
    ]);
  }
};

exports.down = async function (knex) {
  if (!(await knex.schema.hasColumn("users", "role_ids"))) return;
  const sqlite = knex.client.config.client === "sqlite3";
  const arrayLength = sqlite ? "json_array_length" : "json_length";
  if (await knex("users").whereRaw(`${arrayLength}(??) > 1`, ["role_ids"]).first("id")) {
    throw new Error("Cannot roll back while a user has multiple roles.");
  }

  if (!(await knex.schema.hasColumn("users", "role_id"))) {
    if (sqlite) {
      await knex.schema.alterTable("users", (table) => {
        table.integer("role_id").references("id").inTable("roles");
      });
    } else {
      await knex.raw("alter table ?? add column ?? int unsigned, add constraint ?? foreign key (??) references ?? (??)", [
        "users",
        "role_id",
        "users_role_id_foreign",
        "role_id",
        "roles",
        "id",
      ]);
    }
  }

  await knex("users").update({ role_id: knex.raw("json_extract(??, '$[0]')", ["role_ids"]) });
  await knex.schema.alterTable("users", (table) => table.dropColumn("role_ids"));
};
