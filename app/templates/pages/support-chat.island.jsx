import dictionaries from "../../i18n";
import {
  ConnectionStatus,
  useSupportConnection,
} from "../components/support/connection";
import { SupportThread } from "../components/support/thread";

export default function SupportChat({
  lang,
  isSuper,
  organizationId,
  organizationName,
}) {
  const copy = dictionaries[lang].contacts;
  const canChat = Boolean(organizationId);
  const { client, status, reconnect } = useSupportConnection(canChat);

  return (
    <section
      aria-label={copy.chat}
      class="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm"
    >
      {organizationName && (
        <p class="border-b border-slate-200 px-4 py-3 text-sm font-semibold">
          {organizationName}
        </p>
      )}
      {!canChat ? (
        <p class="p-4 text-sm text-slate-600">{copy.noOrganization}</p>
      ) : (
        <>
          <ConnectionStatus copy={copy} status={status} reconnect={reconnect} />
          {client && (
            <SupportThread
              organizationId={String(organizationId)}
              client={client}
              connected={status === "connected"}
              isSuper={isSuper}
              lang={lang}
              copy={copy}
            />
          )}
        </>
      )}
    </section>
  );
}
