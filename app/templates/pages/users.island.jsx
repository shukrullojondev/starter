import { useEffect, useRef, useState } from "preact/hooks";
import dictionaries from "../../i18n";
import { primary } from "../components/control-classes";
import { toFormData } from "../components/form-data";
import { Pagination } from "../components/table/pagination";
import { tablePageSize as pageSize } from "../components/table/data-table";
import { TablePanel } from "../components/table/table-panel";
import { UserDialog } from "../components/users/user-dialog";
import { UserTable } from "../components/users/user-table";

export default function Users({ lang, isSuper, organizationUuid }) {
  const translations = dictionaries[lang];
  const copy = translations.users;
  const ariaLabel = translations.ariaLabel.users;
  const [data, setData] = useState(null);
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState("");
  const [pending, setPending] = useState(false);
  const [action, setAction] = useState(null);
  const dialog = useRef();
  const createButton = useRef();

  async function request(path = "", options) {
    const headers = { ...options?.headers };
    if (!isSuper && organizationUuid)
      headers["X-Organization-UUID"] = organizationUuid;
    const response = await fetch("/api/users" + path, {
      ...options,
      headers,
    }).catch(() => {
      throw new Error(copy.requestError);
    });
    if (response.ok)
      return response.status === 204 ? undefined : response.json();
    if (response.status === 401) {
      location.assign(
        `/${lang}/login?next=${encodeURIComponent(`/${lang}/users`)}`,
      );
    }
    if (response.status === 400 || response.status === 409) {
      const error = await response.json().catch(() => ({}));
      if (error.code === "ORGANIZATION_CHANGED")
        throw new Error(copy.organizationChanged);
      if (error.code === "INVALID_PASSWORD")
        throw new Error(copy.passwordLength);
      if (error.code === "INVALID_ROLES") throw new Error(copy.invalidRoles);
      if (error.code === "INVALID_ORGANIZATION")
        throw new Error(copy.chooseOrganization);
      if (error.code === "ORGANIZATION_CONFLICT")
        throw new Error(copy.organizationConflict);
    }
    const messages = {
      400: copy.invalid,
      403: copy.protected,
      404: copy.missing,
      409: copy.duplicate,
    };
    throw new Error(messages[response.status] ?? copy.requestError);
  }

  async function reload(message = "", lastPage = false) {
    try {
      const [users, roles, organizations] = await Promise.all([
        request(),
        request("/roles"),
        isSuper
          ? fetch("/api/organizations").then((response) => {
              if (!response.ok) throw new Error(copy.requestError);
              return response.json();
            })
          : [],
      ]);
      const maxPage = Math.max(1, Math.ceil(users.length / pageSize));
      setData({ users, roles, organizations });
      setPage((current) => (lastPage ? maxPage : Math.min(current, maxPage)));
      setStatus(message);
    } catch {
      setStatus(copy.requestError);
    }
  }

  useEffect(() => {
    reload();
  }, []);

  const users = data?.users ?? [];
  const roles = data?.roles ?? [];
  const organizations = data?.organizations ?? [];
  const pageCount = Math.max(1, Math.ceil(users.length / pageSize));
  const visibleUsers = users.slice((page - 1) * pageSize, page * pageSize);

  function openForm(kind, user) {
    if (pending) return;
    setAction({ kind, user });
  }

  async function removeUser(user) {
    if (
      pending ||
      !window.confirm(copy.confirmDelete.replace("{name}", () => user.name))
    )
      return;
    setPending(true);
    try {
      await request(`/${user.uuid}`, { method: "DELETE" });
      await reload(copy.deleted);
      createButton.current.focus();
    } catch (error) {
      setStatus(error.message);
    } finally {
      setPending(false);
    }
  }

  async function saveUser(fields) {
    if (pending) return;
    const { kind, user } = action;
    const resetting = kind === "reset";
    const creating = kind === "create";
    const path = creating ? "" : `/${user.uuid}${resetting ? "/password" : ""}`;
    setPending(true);
    try {
      await request(path, {
        method: creating ? "POST" : resetting ? "PATCH" : "PUT",
        body: toFormData(fields),
      });
      dialog.current.close();
      createButton.current.focus();
      if (resetting) setStatus(copy.passwordReset);
      else await reload(copy.saved, creating);
    } finally {
      setPending(false);
    }
  }

  return (
    <TablePanel
      name="users"
      label={ariaLabel.list}
      status={status}
      action={
        <button
          ref={createButton}
          type="button"
          data-user-action="create"
          class={primary}
          disabled={!data}
          aria-disabled={pending}
          onClick={() => openForm("create")}
        >
          <span class="material-symbols-outlined" aria-hidden="true">
            person_add
          </span>
          {copy.create}
        </button>
      }
    >
      <UserTable
        users={visibleUsers}
        roles={roles}
        organizations={isSuper ? organizations : null}
        copy={copy}
        ariaLabel={ariaLabel}
        empty={Boolean(data) && users.length === 0}
        pending={pending}
        onDelete={removeUser}
        onOpenForm={openForm}
      />
      {users.length > 0 && (
        <Pagination
          id="users-pagination"
          copy={translations.pagination}
          label={ariaLabel.pagination}
          page={page}
          pageCount={pageCount}
          onPage={setPage}
        />
      )}
      <UserDialog
        dialog={dialog}
        action={action}
        roles={roles}
        organizations={isSuper ? organizations : null}
        copy={copy}
        pending={pending}
        onSave={saveUser}
        onClose={() => setAction(null)}
      />
    </TablePanel>
  );
}
