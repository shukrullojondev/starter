import { field } from "../control-classes";

export function UserDetails({ user, copy, roles, disabled }) {
  return (
    <fieldset
      id="user-details"
      class="space-y-4"
      disabled={disabled}
      hidden={disabled}
    >
      <label class="block space-y-1.5 text-sm font-medium">
        <span>{copy.name}</span>
        <input
          id="user-name"
          name="name"
          type="text"
          defaultValue={user?.name}
          required
          maxLength={80}
          autoFocus={!disabled}
          class={field}
        />
      </label>
      <label class="block space-y-1.5 text-sm font-medium">
        <span>{copy.login}</span>
        <input
          id="user-login"
          name="login"
          type="text"
          defaultValue={user?.login}
          required
          maxLength={40}
          autoCapitalize="off"
          spellcheck={false}
          class={field}
        />
      </label>
      {roles && (
        <fieldset class="space-y-1.5 text-sm">
          <legend class="font-medium">{copy.roles}</legend>
          <div id="user-role-options" class="space-y-1">
            {roles.length
              ? roles.map(({ uuid, name }) => (
                  <label key={uuid} class="flex min-h-8 items-center gap-2">
                    <input
                      type="checkbox"
                      name="roleUuids"
                      value={uuid}
                      defaultChecked={user?.roleUuids.includes(uuid)}
                    />
                    {name}
                  </label>
                ))
              : copy.noAssignableRoles}
          </div>
        </fieldset>
      )}
    </fieldset>
  );
}
