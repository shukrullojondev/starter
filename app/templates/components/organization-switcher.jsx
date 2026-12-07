import { useState } from "preact/hooks";
import { toFormData } from "./form-data";

export function OrganizationSwitcher({
  lang,
  copy,
  organizations = [],
  organizationUuid,
  name,
  logoUrl,
}) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(false);
  const displayName = name?.trim() || "Название";
  const initial = Array.from(displayName)[0].toLocaleUpperCase(lang);

  async function change(event) {
    const selected = event.currentTarget.value;
    event.currentTarget.value = organizationUuid;
    if (selected === organizationUuid || pending) return;
    setPending(true);
    setError(false);
    try {
      const response = await fetch("/api/organizations/active", {
        method: "POST",
        body: toFormData({ organizationUuid: selected }),
      });
      if (!response.ok) throw new Error();
      location.assign(`/${lang}/`);
    } catch {
      setError(true);
      setPending(false);
    }
  }

  return (
    <div class="mb-3 min-w-0 border-b border-slate-700 pt-2 pb-4 pl-1.5">
      <div class="flex min-w-0 items-center gap-2 text-sm font-bold">
        {logoUrl ? (
          <img
            src={logoUrl}
            alt=""
            referrerPolicy="no-referrer"
            class="size-10 shrink-0 rounded-lg object-contain"
          />
        ) : (
          <span
            aria-hidden="true"
            class="grid size-10 shrink-0 place-items-center rounded-lg bg-slate-700 text-slate-100"
          >
            {initial}
          </span>
        )}
        {organizations.length > 1 ? (
          <select
            aria-label={copy.switchOrganization}
            class="h-10 min-w-0 flex-1 rounded-lg bg-slate-800 px-2 text-sm font-semibold text-slate-100 focus-visible:outline-2 focus-visible:outline-blue-300"
            value={organizationUuid}
            disabled={pending}
            onChange={change}
          >
            {organizations.map(({ uuid, name }) => (
              <option key={uuid} value={uuid}>
                {name}
              </option>
            ))}
          </select>
        ) : (
          <span class="truncate">{displayName}</span>
        )}
      </div>
      {error && (
        <p role="alert" class="mt-2 text-xs text-slate-200">
          {copy.requestError}
        </p>
      )}
    </div>
  );
}
