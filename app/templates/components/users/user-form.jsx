import { useState } from "preact/hooks";
import { field, focus, primary } from "../control-classes";
import { MembershipFields } from "./membership-fields";
import { UserDetails } from "./user-details";

export function UserForm({
  action: { kind, user },
  roles,
  organizations,
  copy,
  pending,
  onSave,
  onCancel,
}) {
  const [error, setError] = useState("");
  const resetting = kind === "reset";
  const creating = kind === "create";
  const [organizationUuid, setOrganizationUuid] = useState(
    user?.organizationUuid ??
      (creating && organizations?.length === 1 ? organizations[0].uuid : ""),
  );
  const chooseOrganization = organizations && creating;
  const manageMemberships = organizations && kind === "edit";
  const currentMemberships = user?.memberships ?? [];
  const [selected, setSelected] = useState(
    currentMemberships.map(({ organizationUuid }) => organizationUuid),
  );
  const assignable = roles.filter(
    (role) =>
      role.assignable &&
      (role.name !== "admin" || !organizations || organizationUuid),
  );
  const titles = {
    create: copy.create,
    edit: copy.editTitle,
    reset: copy.resetTitle,
  };

  async function submit(event) {
    event.preventDefault();
    if (pending) return;
    const form = new FormData(event.currentTarget);
    const password = form.get("password");
    let fields = { password };

    if (!resetting) {
      const name = form.get("name").trim();
      const login = form.get("login").trim();
      if (
        !name ||
        !login ||
        /\s/.test(login) ||
        name.length > 80 ||
        login.length > 40
      ) {
        setError(copy.invalid);
        return;
      }
      fields = { name, login };
      if (chooseOrganization && form.get("organizationUuid"))
        fields.organizationUuid = form.get("organizationUuid");
      if (creating && password) fields.password = password;
      if (manageMemberships) {
        fields.memberships = selected.map((organizationUuid) => ({
          organizationUuid,
          roleIds: form.getAll(`roles-${organizationUuid}`),
        }));
      }

      const roleUuids = form.getAll("roleUuids");
      const previous = assignable.filter(({ uuid }) =>
        user?.roleUuids.includes(uuid),
      );
      if (
        !manageMemberships &&
        (creating ||
          roleUuids.length !== previous.length ||
          previous.some(({ uuid }) => !roleUuids.includes(uuid)))
      ) {
        fields.roleIds = roleUuids;
      }
    }

    setError("");
    try {
      await onSave(fields);
    } catch (error) {
      setError(error.message);
    }
  }

  return (
    <>
      <h2 id="user-dialog-title" class="text-xl font-semibold tracking-tight">
        {titles[kind].replace("{name}", () => user?.name)}
      </h2>
      <form id="user-form" class="mt-5 space-y-4" onSubmit={submit}>
        {chooseOrganization && (
          <label class="block space-y-1.5 text-sm font-medium">
            <span>{copy.organization}</span>
            <select
              name="organizationUuid"
              class={field}
              value={organizationUuid}
              onChange={(event) => setOrganizationUuid(event.currentTarget.value)}
            >
              <option value="">{copy.noOrganization}</option>
              {organizations.map(({ uuid, name }) => (
                <option key={uuid} value={uuid}>
                  {name}
                </option>
              ))}
            </select>
          </label>
        )}
        <UserDetails
          user={user}
          copy={copy}
          roles={manageMemberships ? null : assignable}
          disabled={resetting}
        />
        {manageMemberships && (
          <MembershipFields
            organizations={organizations}
            current={currentMemberships}
            selected={selected}
            onSelected={setSelected}
            roles={roles}
            copy={copy}
          />
        )}
        <label
          id="user-password-field"
          class="block space-y-1.5 text-sm font-medium"
          hidden={kind === "edit"}
        >
          <span>{resetting ? copy.newPassword : copy.password}</span>
          <input
            id="user-password"
            name="password"
            type="password"
            autoComplete="new-password"
            minLength={12}
            maxLength={128}
            required={resetting}
            disabled={kind === "edit"}
            aria-describedby="user-password-hint"
            class={field}
          />
          <span
            id="user-password-hint"
            class="block text-sm font-normal text-slate-600"
          >
            {copy.passwordLength}
          </span>
        </label>
        <p
          id="user-form-error"
          role="alert"
          class="text-sm text-red-700"
          hidden={!error}
        >
          {error}
        </p>
        <div class="flex flex-wrap justify-end gap-2 border-t border-slate-100 pt-4">
          <button
            type="button"
            data-user-action="cancel"
            disabled={pending}
            onClick={onCancel}
            class={`min-h-10 rounded-lg px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100 ${focus}`}
          >
            {copy.cancel}
          </button>
          <button type="submit" disabled={pending} class={primary}>
            {resetting ? copy.reset : copy.save}
          </button>
        </div>
      </form>
    </>
  );
}
