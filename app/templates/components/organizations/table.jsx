import { DataTable, TableAction } from "../table/data-table";

export function OrganizationTable({
  organizations,
  copy,
  empty,
  pending,
  onEdit,
  onDelete,
}) {
  return (
    <DataTable
      label={copy.title}
      columns={[copy.name, copy.owner, copy.actions]}
      bodyId="organizations-rows"
      empty={empty && copy.empty}
    >
      {organizations.map((organization) => (
        <tr key={organization.uuid} class="hover:bg-slate-50">
          <th
            scope="row"
            class="wrap-break-words min-w-28 px-4 py-3 font-semibold"
          >
            <div class="flex items-center gap-2">
              {organization.logoUrl && (
                <img
                  src={organization.logoUrl}
                  alt=""
                  referrerPolicy="no-referrer"
                  class="size-8 shrink-0 rounded-lg object-contain"
                />
              )}
              <span>{organization.name}</span>
            </div>
          </th>
          <td class="wrap-break-words min-w-24 px-4 py-3 text-slate-600">
            {organization.ownerName}
          </td>
          <td class="px-4 py-2">
            <div class="inline-flex gap-1 align-middle">
              <TableAction
                disabled={pending}
                aria-label={`${copy.edit} — ${organization.name}`}
                onClick={() => onEdit(organization)}
              >
                {copy.edit}
              </TableAction>
              <TableAction
                destructive
                disabled={pending}
                aria-label={`${copy.delete} — ${organization.name}`}
                onClick={() => onDelete(organization)}
              >
                {copy.delete}
              </TableAction>
            </div>
          </td>
        </tr>
      ))}
    </DataTable>
  );
}
