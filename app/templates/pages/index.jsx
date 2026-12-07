import { Island } from "../components/island";
import { MainLayout } from "../layouts/main";
import Chats from "./chats.island";
import { Contacts } from "./contacts";
import Dashboard from "./dashboard.island";
import Organizations from "./organizations.island";
import { Profile } from "./profile";
import { Settings } from "./settings";
import SupportChat from "./support-chat.island";
import Users from "./users.island";
export { Login } from "./login";
export { ErrorPage } from "./error";

export function Page({
  name,
  lang,
  currentViewPath,
  translations,
  account,
  settings,
  chats,
  chat,
}) {
  const title =
    name === "supportChat"
      ? translations.contacts.chat
      : (translations[name]?.title ?? translations[name]);

  return (
    <MainLayout
      lang={lang}
      title={title}
      currentViewPath={currentViewPath}
      translations={translations}
      account={account}
    >
      {name === "home" ? (
        account?.isSuper || account?.organizationId ? (
          <Island component={Dashboard} props={{ lang }} />
        ) : (
          <p class="rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-700">
            {translations.organizations.noAssignedOrganization}
          </p>
        )
      ) : name === "users" ? (
        <Island
          component={Users}
          props={{
            lang,
            isSuper: account?.isSuper,
            organizationUuid: account?.organizationUuid,
          }}
          class="flex flex-1 flex-col"
        />
      ) : name === "organizations" ? (
        <Island
          component={Organizations}
          props={{ lang }}
          class="flex flex-1 flex-col"
        />
      ) : name === "profile" ? (
        <Profile account={account} translations={translations} />
      ) : name === "contacts" ? (
        <Contacts lang={lang} copy={translations.contacts} />
      ) : name === "chats" ? (
        <Island component={Chats} props={{ lang, chats }} />
      ) : name === "supportChat" ? (
        <Island
          component={SupportChat}
          props={{
            lang,
            isSuper: account.isSuper,
            organizationId: chat?.uuid ?? account.organizationUuid,
            organizationName: chat?.name ?? account.organizationName,
          }}
        />
      ) : name === "settings" ? (
        <Settings
          account={account}
          lang={lang}
          translations={translations}
          settings={settings}
        />
      ) : (
        title
      )}
    </MainLayout>
  );
}
