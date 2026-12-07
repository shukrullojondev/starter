import { Island } from "../components/island";
import Header from "../components/header.island";
import Sidebar from "../components/sidebar.island";
import { Document } from "./document";

export function MainLayout({
  lang,
  title,
  currentViewPath,
  translations,
  account,
  children,
}) {
  const view = { lang, currentViewPath };
  const parentPath =
    "/" + currentViewPath.split("/").filter(Boolean).slice(0, -1).join("/");

  return (
    <Document lang={lang} title={title} application>
      <div class="mx-auto flex min-h-screen max-w-1000">
        <Island
          component={Sidebar}
          props={{
            ...view,
            canManageUsers: account?.canManageUsers,
            isSuper: account?.isSuper,
            organizations: account?.organizations.map(({ uuid, name }) => ({
              uuid,
              name,
            })),
            organizationUuid: account?.organizationUuid,
            organizationName: account?.organizationName,
            organizationLogo: account?.organizationLogo,
          }}
          class="sticky top-0 shrink-0 self-start"
        />
        <div class="flex min-w-0 flex-1 flex-col">
          <Island
            component={Header}
            props={{
              ...view,
              accountName: account?.name || account?.login,
              accountUuid: account?.uuid,
              isSuper: account?.isSuper,
              organizationUuid: account?.organizationUuid,
            }}
          />
          {currentViewPath !== "/" && (
            <div class="p-2">
              <div class="flex flex-wrap items-center gap-3 px-3">
                <a
                  href={`/${lang}${parentPath}`}
                  aria-label={translations.ariaLabel.back}
                  class="flex size-10 shrink-0 items-center justify-center rounded-lg text-slate-700 hover:bg-slate-200 hover:text-blue-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
                >
                  <span class="material-symbols-outlined" aria-hidden="true">
                    arrow_back
                  </span>
                </a>
                <h1 class="text-lg font-semibold text-slate-900">{title}</h1>
              </div>
            </div>
          )}
          <main class="flex flex-1 flex-col p-2">{children}</main>
          <footer class="p-2">
            <div class="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-600 shadow-xs">
              {translations.footer}
            </div>
          </footer>
        </div>
      </div>
    </Document>
  );
}
