const uuidV7 =
  /^[a-f0-9]{8}-[a-f0-9]{4}-7[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;

function numericId(value) {
  if (
    (typeof value !== "string" && typeof value !== "number") ||
    !/^[1-9]\d{0,9}$/.test(value)
  )
    return;
  const id = Number(value);
  if (id <= 4294967295) return id;
}

function whereEntity(query, value) {
  if (typeof value === "string" && uuidV7.test(value)) {
    return query.where({ uuid: value.toLowerCase() });
  }
  return query.where({ id: numericId(value) ?? 0 });
}

async function resolveId(query, value) {
  return (await whereEntity(query, value).first("id"))?.id;
}

module.exports = { whereEntity, resolveId, uuidV7 };
