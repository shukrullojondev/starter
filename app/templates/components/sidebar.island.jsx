import { useEffect, useState } from "preact/hooks";
import dictionaries from "../../i18n";
import { OrganizationSwitcher } from "./organization-switcher";

export default function Sidebar({
  lang,
  currentViewPath,
  canManageUsers,
  isSuper,
  organizations,
  organizationUuid,
  organizationName,
  organizationLogo,
}) {
  const translations = dictionaries[lang];
  const [open, setOpen] = useState(true);

  useEffect(() => {
    let opened = true;
    try {
      opened = localStorage.getItem("sidebar-state") !== "closed";
    } catch {
      // Storage may be unavailable while the sidebar is still usable.
    }

    function sync() {
      setOpen(opened);
      window.dispatchEvent(
        new CustomEvent("sidebar:state", { detail: opened }),
      );
    }
    function toggle() {
      opened = !opened;
      sync();
      try {
        localStorage.setItem("sidebar-state", opened ? "opened" : "closed");
      } catch {
        // Keep the current state for this page.
      }
    }

    window.addEventListener("sidebar:toggle", toggle);
    window.addEventListener("sidebar:query", sync);
    sync();
    return () => {
      window.removeEventListener("sidebar:toggle", toggle);
      window.removeEventListener("sidebar:query", sync);
    };
  }, []);

  const links = [
    { path: "/", icon: "home", label: translations.home },
    ...(canManageUsers
      ? [{ path: "/users", icon: "group", label: translations.users.title }]
      : []),
    ...(isSuper
      ? [
          {
            path: "/organizations",
            icon: "corporate_fare",
            label: translations.organizations.title,
          },
          { path: "/chats", icon: "chat", label: translations.chats },
        ]
      : [
          {
            path: "/contacts",
            icon: "call",
            label: translations.contacts.title,
          },
        ]),
    { path: "/settings", icon: "settings", label: translations.settings },
  ];

  return (
    <aside
      id="sidebar"
      aria-hidden={!open}
      inert={!open}
      class={`${open ? "w-60" : "w-0"} overflow-hidden transition-[width] duration-300 motion-reduce:transition-none`}
    >
      <div class="h-dvh w-60 py-2 pr-0.5 pl-2">
        <div class="flex h-full flex-col rounded-xl bg-slate-900 p-3 text-slate-100 shadow-sm">
          <OrganizationSwitcher
            lang={lang}
            copy={translations.organizations}
            organizations={organizations}
            organizationUuid={organizationUuid}
            name={organizationName}
            logoUrl={organizationLogo}
          />
          <nav class="flex-1 overflow-y-auto">
            <ul class="space-y-1">
              {links.map(({ path, icon, label }) => (
                <li key={path}>
                  <a
                    href={`/${lang}${path}`}
                    aria-current={currentViewPath === path ? "page" : undefined}
                    class="flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-medium text-slate-200 hover:bg-slate-800 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-blue-300 aria-[current=page]:bg-blue-950 aria-[current=page]:font-semibold aria-[current=page]:text-blue-100"
                  >
                    <span class="material-symbols-outlined" aria-hidden="true">
                      {icon}
                    </span>
                    {label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      </div>
    </aside>
  );
}
