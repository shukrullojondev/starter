import { useEffect, useRef, useState } from "preact/hooks";
import dictionaries from "../../../i18n";
import operations from "../../../utils/support/operations";
import { ConnectionStatus, useSupportConnection } from "./connection";
import { useNotificationSound } from "./notification-sound";

function readNotifications(value) {
  try {
    const uuids = JSON.parse(value);
    return Array.isArray(uuids) ? uuids : [];
  } catch {
    return [];
  }
}

export function Notifications({
  lang,
  accountUuid,
  isSuper,
  organizationUuid,
  iconButton,
}) {
  const { ariaLabel, contacts, notifications: copy } = dictionaries[lang];
  const enabled = Boolean(isSuper || organizationUuid);
  const storageKey = `support-notifications:${accountUuid}:${isSuper ? "support" : organizationUuid}`;
  const playSound = useNotificationSound(enabled);
  const { client, status, reconnect } = useSupportConnection(enabled);
  const [messages, setMessages] = useState([]);
  const [read, setRead] = useState([]);
  const [failed, setFailed] = useState(false);
  const details = useRef();
  const trigger = useRef();
  const previousNotifications = useRef(null);

  useEffect(() => {
    function closeOutside(event) {
      const menu = details.current;
      if (menu?.open && !menu.contains(event.target)) menu.open = false;
    }
    document.addEventListener("pointerdown", closeOutside);
    return () => document.removeEventListener("pointerdown", closeOutside);
  }, []);

  useEffect(() => {
    previousNotifications.current = null;
    try {
      setRead(readNotifications(localStorage.getItem(storageKey)));
    } catch {
      // Keep read state in memory when browser storage is unavailable.
    }
    const sync = (event) => {
      if (event.key === storageKey) setRead(readNotifications(event.newValue));
    };
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, [storageKey]);

  useEffect(() => {
    if (!client) return;
    return client.subscribe(
      { query: operations.notifications },
      {
        next({ data }) {
          const received = data?.supportNotifications;
          setFailed(!received);
          if (!received) return;

          const previous = previousNotifications.current;
          if (previous && received.some(({ uuid }) => !previous.has(uuid))) {
            playSound();
          }
          previousNotifications.current = new Set(
            received.map(({ uuid }) => uuid),
          );
          setMessages(received);
        },
        error() {
          setFailed(true);
        },
        complete() {},
      },
    );
  }, [client, playSound, storageKey]);

  const unread = messages.filter(({ uuid }) => !read.includes(uuid));

  function markRead(uuids) {
    const next = [...new Set([...uuids, ...read])].slice(0, 40);
    setRead(next);
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
    } catch {
      // The current page still reflects the updated read state.
    }
  }

  return (
    <div class="relative">
      <span class="sr-only" role="status">
        {unread.length > 0
          ? `${ariaLabel.notifications} (${unread.length})`
          : ""}
      </span>
      <details
        ref={details}
        onFocusOut={(event) => {
          if (
            event.relatedTarget &&
            !event.currentTarget.contains(event.relatedTarget)
          ) {
            event.currentTarget.open = false;
          }
        }}
        onKeyDown={(event) => {
          if (event.key === "Escape" && event.currentTarget.open) {
            event.preventDefault();
            event.currentTarget.open = false;
            trigger.current.focus();
          }
        }}
      >
        <summary
          ref={trigger}
          aria-label={
            unread.length
              ? `${ariaLabel.notifications} (${unread.length})`
              : ariaLabel.notifications
          }
          class={`${iconButton} relative list-none`}
        >
          <span class="material-symbols-outlined" aria-hidden="true">
            notifications
          </span>
          {unread.length > 0 && (
            <span
              aria-hidden="true"
              class="absolute top-0.5 right-0.5 rounded-full bg-blue-700 px-1 text-[10px] font-semibold text-white"
            >
              {unread.length}
            </span>
          )}
        </summary>
        <div class="absolute right-0 z-30 mt-2 w-72 max-w-[80vw] overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lg">
          <div class="flex items-center justify-between gap-2 border-b border-slate-200 px-3 py-2">
            <span class="text-sm font-semibold">{ariaLabel.notifications}</span>
            {unread.length > 0 && (
              <button
                type="button"
                class="rounded text-xs text-blue-700 underline focus-visible:outline-2 focus-visible:outline-blue-600"
                onClick={() => markRead(unread.map(({ uuid }) => uuid))}
              >
                {copy.markRead}
              </button>
            )}
          </div>
          {enabled && (
            <ConnectionStatus
              copy={contacts}
              status={failed ? "connectionError" : status}
              reconnect={() => {
                setFailed(false);
                reconnect();
              }}
            />
          )}
          {messages.length === 0 &&
            (!enabled || (status === "connected" && !failed)) && (
              <p class="px-3 py-2 text-sm text-slate-600">{copy.empty}</p>
            )}
          {messages.length > 0 && (
            <ul class="max-h-80 divide-y divide-slate-100 overflow-y-auto">
              {messages.map(
                ({ uuid, organizationUuid, organizationName, preview }) => (
                  <li key={uuid}>
                    <a
                      href={
                        isSuper
                          ? `/${lang}/chats/${organizationUuid}`
                          : `/${lang}/contacts/chat`
                      }
                      class={`block px-3 py-2 hover:bg-slate-50 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-blue-600 ${read.includes(uuid) ? "" : "bg-blue-50"}`}
                      onClick={() => markRead([uuid])}
                    >
                      <span class="block truncate text-sm font-semibold">
                        {isSuper ? organizationName : contacts.support}
                      </span>
                      <span class="block truncate text-sm text-slate-600">
                        {preview}
                      </span>
                    </a>
                  </li>
                ),
              )}
            </ul>
          )}
        </div>
      </details>
    </div>
  );
}
