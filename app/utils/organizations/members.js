function memberships(db) {
  return db("organization_members").whereColumn(
    "organization_members.user_id",
    "users.id",
  );
}

function inOrganization(db, organizationId) {
  return memberships(db).where(
    "organization_members.organization_id",
    organizationId,
  );
}

module.exports = { memberships, inOrganization };
