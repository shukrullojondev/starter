import { useEffect, useState } from "preact/hooks";
import dictionaries from "../../i18n";
import { AccountMenu } from "./account-menu";
import { Notifications } from "./support/notifications";

const iconButton =
  "flex size-10 cursor-pointer items-center justify-center overflow-hidden rounded-lg bg-blue-50 text-blue-700 hover:bg-blue-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600";

export default function Header({
  lang,
  currentViewPath,
  accountName,
  accountUuid,
  isSuper,
  organizationUuid,
}) {
  const { ariaLabel, profile } = dictionaries[lang];
  const [open, setOpen] = useState(true);

  useEffect(() => {
    const sync = (event) => setOpen(event.detail);
    window.addEventListener("sidebar:state", sync);
    window.dispatchEvent(new Event("sidebar:query"));
    return () => window.removeEventListener("sidebar:state", sync);
  }, []);

  return (
    <header class="p-2">
      <div class="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 shadow-xs">
        <button
          id="sidebar-toggler"
          type="button"
          aria-label={ariaLabel.menu}
          aria-controls="sidebar"
          aria-expanded={open}
          class={iconButton}
          onClick={() => window.dispatchEvent(new Event("sidebar:toggle"))}
        >
          <span class="material-symbols-outlined" aria-hidden="true">
            menu
          </span>
        </button>
        <span class="flex-1" />
        <select
          id="language-select"
          aria-label={ariaLabel.language}
          value={lang}
          onChange={(event) => {
            const language = event.currentTarget.value;
            event.currentTarget.value = lang;
            location.assign(
              `/${language}${currentViewPath}${location.search}${location.hash}`,
            );
          }}
          class="h-10 max-w-full cursor-pointer rounded-lg bg-blue-50 px-2 text-sm font-semibold text-blue-700 hover:bg-blue-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
        >
          <option lang="uz" value="uz">
            O‘zbekcha
          </option>
          <option lang="ru" value="ru">
            Русский
          </option>
        </select>
        {accountUuid && (
          <Notifications
            lang={lang}
            accountUuid={accountUuid}
            isSuper={isSuper}
            organizationUuid={organizationUuid}
            iconButton={iconButton}
          />
        )}
        {accountName && (
          <AccountMenu lang={lang} name={accountName} copy={profile} />
        )}
      </div>
    </header>
  );
}
