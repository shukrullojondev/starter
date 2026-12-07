import { field } from "../control-classes";

export function OrganizationFields({ copy, name, logoUrl, autoFocus }) {
  return (
    <>
      <label class="block space-y-1.5 text-sm font-medium">
        <span>{copy.name}</span>
        <input
          name="name"
          class={field}
          defaultValue={name}
          autoFocus={autoFocus}
          maxLength={120}
          required
        />
      </label>
      {logoUrl && (
        <div class="flex items-center gap-3">
          <img
            src={logoUrl}
            alt={copy.currentLogo}
            referrerPolicy="no-referrer"
            class="size-12 rounded object-contain"
          />
          <label class="flex items-center gap-2 text-sm">
            <input name="removeLogo" type="checkbox" value="1" />
            {copy.removeLogo}
          </label>
        </div>
      )}
      <label class="block space-y-1.5 text-sm font-medium">
        <span>{copy.logoFile}</span>
        <input
          name="logoFile"
          type="file"
          accept="image/png,image/jpeg,image/webp"
          class={field}
        />
        <span class="block text-xs font-normal text-slate-600">
          {copy.logoFileHint}
        </span>
      </label>
    </>
  );
}
