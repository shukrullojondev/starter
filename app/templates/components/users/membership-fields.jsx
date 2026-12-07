export function MembershipFields({
  organizations,
  current,
  selected,
  onSelected,
  roles,
  copy,
}) {
  return (
    <fieldset class="space-y-2 text-sm">
      <legend class="font-medium">{copy.organizationMemberships}</legend>
      {organizations.map(({ uuid, name }) => {
        const enabled = selected.includes(uuid);
        const existing = current.find(
          ({ organizationUuid }) => organizationUuid === uuid,
        );
        return (
          <div key={uuid} class="rounded-lg border border-slate-200 p-2">
            <label class="flex min-h-8 items-center gap-2 font-medium">
              <input
                type="checkbox"
                checked={enabled}
                onChange={(event) => {
                  onSelected(
                    event.currentTarget.checked
                      ? [...selected, uuid]
                      : selected.filter((value) => value !== uuid),
                  );
                }}
              />
              {name}
            </label>
            {enabled && (
              <fieldset class="space-y-1 pl-6">
                <legend>{copy.roles}</legend>
                {roles
                  .filter(({ assignable }) => assignable)
                  .map((role) => (
                    <label
                      key={role.uuid}
                      class="flex min-h-8 items-center gap-2"
                    >
                      <input
                        type="checkbox"
                        name={`roles-${uuid}`}
                        value={role.uuid}
                        defaultChecked={existing?.roleUuids.includes(role.uuid)}
                      />
                      {role.name}
                    </label>
                  ))}
              </fieldset>
            )}
          </div>
        );
      })}
    </fieldset>
  );
}
