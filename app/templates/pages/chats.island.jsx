import { useEffect, useState } from "preact/hooks";
import dictionaries from "../../i18n";
import operations from "../../utils/support/operations";
import {
  ConnectionStatus,
  useSupportConnection,
} from "../components/support/connection";

export default function Chats({ lang, chats }) {
  const copy = dictionaries[lang].contacts;
  const { client, status, reconnect } = useSupportConnection();
  const [threads, setThreads] = useState(chats);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!client) return;
    return client.subscribe(
      { query: operations.threads },
      {
        next(result) {
          const available = result.data?.supportThreads;
          setFailed(!available);
          if (available) setThreads(available);
        },
        error() {
          setFailed(true);
        },
        complete() {},
      },
    );
  }, [client]);

  return (
    <section
      aria-label={dictionaries[lang].chats}
      class="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm"
    >
      <ConnectionStatus
        copy={copy}
        status={failed ? "connectionError" : status}
        reconnect={() => {
          setFailed(false);
          reconnect();
        }}
      />
      {threads.length === 0 ? (
        <p class="p-4 text-sm text-slate-600">{copy.noOrganizations}</p>
      ) : (
        <ul class="divide-y divide-slate-200">
          {threads.map(({ uuid, name }) => (
            <li key={uuid}>
              <a
                href={`/${lang}/chats/${uuid}`}
                class="flex min-w-0 items-center gap-3 px-4 py-3 text-sm font-medium hover:bg-slate-50 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-blue-600"
              >
                <span
                  class="material-symbols-outlined text-blue-700"
                  aria-hidden="true"
                >
                  chat
                </span>
                <span class="min-w-0 flex-1 break-words">{name}</span>
                <span
                  class="material-symbols-outlined text-slate-500"
                  aria-hidden="true"
                >
                  chevron_right
                </span>
              </a>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
