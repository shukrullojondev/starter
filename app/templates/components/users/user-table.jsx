import { DataTable, TableAction } from "../table/data-table";

export function UserTable({
  users,
  roles,
  organizations,
  copy,
  ariaLabel,
  empty,
  pending,
  onDelete,
  onOpenForm,
}) {
  return (
    <DataTable
      label={ariaLabel.list}
      columns={[
        copy.name,
        copy.login,
        ...(organizations ? [copy.organization] : []),
        copy.roles,
        copy.actions,
      ]}
      empty={empty && copy.empty}
      bodyId="users-rows"
    >
      {users.map((user) => (
        <tr key={user.uuid} class="hover:bg-slate-50">
          <th
            scope="row"
            class="wrap-break-words min-w-28 px-4 py-3 font-semibold"
          >
            {user.name}
          </th>
          <td class="min-w-24 px-4 py-3 break-all text-slate-600">
            {user.login}
          </td>
          {organizations && (
            <td class="px-4 py-3 text-slate-600">
              {organizations
                .filter(({ uuid }) =>
                  user.memberships.some(
                    ({ organizationUuid }) => organizationUuid === uuid,
                  ),
                )
                .map(({ name }) => name)
                .join(", ") || "—"}
            </td>
          )}
          <td
            data-user-roles
            class="wrap-break-words min-w-24 px-4 py-3 text-slate-600"
          >
            {roles
              .filter(({ uuid }) => user.roleUuids.includes(uuid))
              .map(({ name }) => name)
              .join(", ") || copy.noRoles}
          </td>
          <td class="px-4 py-2">
            {user.editable ? (
              <div class="inline-flex gap-1 align-middle">
                {["edit", "reset", "delete"].map((kind) => (
                  <TableAction
                    key={kind}
                    data-user-action={kind}
                    disabled={pending}
                    aria-label={ariaLabel[kind].replace(
                      "{name}",
                      () => user.name,
                    )}
                    destructive={kind === "delete"}
                    onClick={() =>
                      kind === "delete"
                        ? onDelete(user)
                        : onOpenForm(kind, user)
                    }
                  >
                    {copy[kind]}
                  </TableAction>
                ))}
              </div>
            ) : (
              <span data-user-protected class="text-sm text-slate-600">
                {copy.protected}
              </span>
            )}
          </td>
        </tr>
      ))}
    </DataTable>
  );
}
