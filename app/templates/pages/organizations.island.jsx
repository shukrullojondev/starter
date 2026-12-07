import { useEffect, useRef, useState } from "preact/hooks";
import dictionaries from "../../i18n";
import { primary } from "../components/control-classes";
import { EditorDialog } from "../components/editor-dialog";
import { OrganizationForm } from "../components/organizations/form";
import { OrganizationTable } from "../components/organizations/table";
import { tablePageSize as pageSize } from "../components/table/data-table";
import { Pagination } from "../components/table/pagination";
import { TablePanel } from "../components/table/table-panel";

export default function Organizations({ lang }) {
  const translations = dictionaries[lang];
  const copy = translations.organizations;
  const [organizations, setOrganizations] = useState(null);
  const [page, setPage] = useState(1);
  const [editor, setEditor] = useState(null);
  const [status, setStatus] = useState("");
  const [formError, setFormError] = useState("");
  const [pending, setPending] = useState(false);
  const createButton = useRef();
  const dialog = useRef();

  async function request(path = "", options) {
    const response = await fetch("/api/organizations" + path, options).catch(
      () => {
        throw new Error(copy.requestError);
      },
    );
    if (response.ok)
      return response.status === 204 ? undefined : response.json();
    if (response.status === 401)
      location.assign(`/${lang}/login?next=%2F${lang}%2Forganizations`);
    if (response.status === 409) throw new Error(copy.notEmpty);
    if (response.status === 413) throw new Error(copy.logoTooLarge);
    if (response.status === 400) {
      const error = await response.json().catch(() => ({}));
      if (error.code === "INVALID_LOGO_FILE")
        throw new Error(copy.invalidLogoFile);
      throw new Error(
        error.code === "INVALID_OWNER" ? copy.ownerUnavailable : copy.invalid,
      );
    }
    throw new Error(copy.requestError);
  }

  useEffect(() => {
    request()
      .then(setOrganizations)
      .catch((error) => setStatus(error.message));
  }, []);

  function edit(organization) {
    setStatus("");
    setFormError("");
    setEditor({ organization });
  }

  async function mutate(method, path, body) {
    if (pending) return;
    setPending(true);
    setStatus("");
    setFormError("");
    try {
      await request(path, { method, body });
      if (dialog.current.open) dialog.current.close();
      createButton.current.focus();
      const rows = await request();
      const maxPage = Math.max(1, Math.ceil(rows.length / pageSize));
      setOrganizations(rows);
      setPage((current) =>
        method === "POST" ? maxPage : Math.min(current, maxPage),
      );
      setStatus(method === "DELETE" ? copy.deleted : copy.saved);
    } catch (error) {
      if (dialog.current.open) setFormError(error.message);
      else setStatus(error.message);
    } finally {
      setPending(false);
    }
  }

  const rows = organizations ?? [];
  const pageCount = Math.max(1, Math.ceil(rows.length / pageSize));

  return (
    <TablePanel
      name="organizations"
      label={copy.title}
      status={status}
      action={
        <button
          ref={createButton}
          type="button"
          class={primary}
          disabled={!organizations}
          aria-disabled={pending}
          onClick={() => {
            if (pending) return;
            setStatus("");
            setFormError("");
            setEditor({});
          }}
        >
          <span class="material-symbols-outlined" aria-hidden="true">
            add_business
          </span>
          {copy.create}
        </button>
      }
    >
      <OrganizationTable
        organizations={rows.slice((page - 1) * pageSize, page * pageSize)}
        empty={Boolean(organizations) && !rows.length}
        copy={copy}
        pending={pending}
        onEdit={edit}
        onDelete={(organization) => {
          if (
            window.confirm(
              copy.confirmDelete.replace("{name}", () => organization.name),
            )
          ) {
            mutate("DELETE", `/${organization.uuid}`);
          }
        }}
      />
      {rows.length > 0 && (
        <Pagination
          id="organizations-pagination"
          copy={translations.pagination}
          label={copy.pagination}
          page={page}
          pageCount={pageCount}
          onPage={setPage}
        />
      )}
      <EditorDialog
        id="organization-dialog"
        dialog={dialog}
        open={Boolean(editor)}
        pending={pending}
        onClose={() => setEditor(null)}
      >
        {editor && (
          <OrganizationForm
            organization={editor.organization}
            copy={copy}
            pending={pending}
            error={formError}
            onSearchOwners={(query, signal) =>
              request(`/owners?${new URLSearchParams({ q: query })}`, {
                signal,
              })
            }
            onCancel={() => dialog.current.close()}
            onSave={(form) =>
              mutate(
                editor.organization ? "PUT" : "POST",
                editor.organization ? `/${editor.organization.uuid}` : "",
                form,
              )
            }
          />
        )}
      </EditorDialog>
    </TablePanel>
  );
}
