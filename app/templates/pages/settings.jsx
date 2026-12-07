import { primary } from "../components/control-classes";
import { OrganizationFields } from "../components/organizations/fields";

export function Settings({ account, lang, translations, settings = {} }) {
  if (!account?.canEditOrganization) return translations.settings;

  const copy = translations.organizations;
  const { input, error, organizationChanged, saved } = settings;
  return (
    <section
      aria-labelledby="organization-settings-title"
      class="w-full max-w-xl rounded-xl border border-slate-200 bg-white p-4 shadow-xs sm:p-6"
    >
      <h2 id="organization-settings-title" class="text-lg font-semibold">
        {copy.settings}
      </h2>
      <form
        id="organization-settings-form"
        method="post"
        encType="multipart/form-data"
        action={`/${lang}/settings`}
        class="mt-4 space-y-4"
      >
        <input
          type="hidden"
          name="activeOrganizationUuid"
          value={account.organizationUuid}
        />
        <OrganizationFields
          copy={copy}
          name={input?.name ?? account.organizationName}
          logoUrl={account.organizationLogo}
        />
        {organizationChanged && (
          <p role="alert" class="text-sm text-red-700">
            {translations.users.organizationChanged}
          </p>
        )}
        {error && (
          <p role="alert" class="text-sm text-red-700">
            {copy[error]}
          </p>
        )}
        {saved && (
          <p role="status" class="text-sm text-slate-700">
            {copy.saved}
          </p>
        )}
        <div class="flex justify-end">
          <button type="submit" class={primary}>
            {copy.save}
          </button>
        </div>
      </form>
    </section>
  );
}
