import { useState } from "preact/hooks";
import { OwnerAutocomplete } from "./owner-autocomplete";
import { OrganizationFields } from "./fields";
import { focus, primary } from "../control-classes";

export function OrganizationForm({
  organization,
  copy,
  pending,
  error,
  onSearchOwners,
  onSave,
  onCancel,
}) {
  const [ownerUuid, setOwnerUuid] = useState();

  return (
    <>
      <h2
        id="organization-dialog-title"
        class="text-xl font-semibold tracking-tight"
      >
        {organization ? copy.edit : copy.create}
      </h2>
      <form
        id="organization-form"
        class="mt-5 space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          if (ownerUuid !== undefined) form.set("ownerUuid", ownerUuid);
          onSave(form);
        }}
      >
        <OrganizationFields
          copy={copy}
          name={organization?.name}
          logoUrl={organization?.logoUrl}
          autoFocus
        />
        <OwnerAutocomplete
          copy={copy}
          onSearch={onSearchOwners}
          onSelect={setOwnerUuid}
          disabled={pending}
          initialOwner={
            organization && {
              uuid: organization.ownerUuid,
              name: organization.ownerName,
              login: organization.ownerLogin,
            }
          }
        />
        <p role="alert" class="text-sm text-red-700" hidden={!error}>
          {error}
        </p>
        <div class="flex flex-wrap justify-end gap-2 border-t border-slate-100 pt-4">
          <button
            type="button"
            class={`min-h-10 rounded-lg px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100 ${focus}`}
            disabled={pending}
            onClick={onCancel}
          >
            {copy.cancel}
          </button>
          <button type="submit" class={primary} disabled={pending}>
            {copy.save}
          </button>
        </div>
      </form>
    </>
  );
}
