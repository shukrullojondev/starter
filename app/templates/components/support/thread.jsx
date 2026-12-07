import { useEffect, useRef, useState } from "preact/hooks";
import { v7 as uuidv7 } from "uuid";
import operations from "../../../utils/support/operations";
import { field, primary } from "../control-classes";

function merge(earlier, later) {
  return [
    ...new Map(
      [...earlier, ...later].map((message) => [message.uuid, message]),
    ).values(),
  ];
}

async function request(client, query, variables) {
  const stream = client.iterate({ query, variables });
  try {
    const { value } = await stream.next();
    if (!value?.data || value.errors?.length)
      throw new Error("Chat request failed");
    return value.data;
  } finally {
    await stream.return();
  }
}

export function SupportThread({
  client,
  connected,
  organizationId,
  isSuper,
  lang,
  copy,
}) {
  const [page, setPage] = useState(null);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [loadingEarlier, setLoadingEarlier] = useState(false);
  const [error, setError] = useState("");
  const log = useRef();
  const timeFormat = new Intl.DateTimeFormat(lang, {
    dateStyle: "short",
    timeStyle: "short",
  });

  useEffect(() => {
    return client.subscribe(
      { query: operations.messages, variables: { organizationId } },
      {
        next(result) {
          const incoming = result.data?.supportMessages;
          if (!incoming) {
            setError(copy.historyError);
            return;
          }
          setPage((current) => {
            const last = current?.messages.at(-1)?.uuid;
            if (!last || !incoming.messages.some(({ uuid }) => uuid === last))
              return incoming;
            return {
              messages: merge(current.messages, incoming.messages),
              hasMore: current.hasMore,
            };
          });
        },
        error() {
          setError(copy.historyError);
        },
        complete() {},
      },
    );
  }, [client, organizationId, copy]);

  const latest = page?.messages.at(-1)?.uuid;
  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [latest]);

  async function loadEarlier() {
    if (loadingEarlier || !connected || !page?.messages.length) return;
    setLoadingEarlier(true);
    setError("");
    try {
      const { supportHistory } = await request(client, operations.history, {
        organizationId,
        before: page.messages[0].uuid,
      });
      setPage((current) => ({
        messages: merge(supportHistory.messages, current.messages),
        hasMore: supportHistory.hasMore,
      }));
    } catch {
      setError(copy.historyError);
    } finally {
      setLoadingEarlier(false);
    }
  }

  async function send(event) {
    event.preventDefault();
    if (sending || !connected || !page || !draft.trim()) return;
    setSending(true);
    setError("");
    try {
      await request(client, operations.send, {
        organizationId,
        body: draft,
        clientId: uuidv7(),
      });
      setDraft("");
    } catch {
      setError(copy.sendError);
    } finally {
      setSending(false);
    }
  }

  return (
    <>
      <div
        class="h-96 overflow-y-auto p-4"
        ref={log}
        role="log"
        aria-label={copy.chat}
      >
        {page?.hasMore && (
          <button
            type="button"
            class="mx-auto mb-4 block rounded text-sm text-blue-700 underline focus-visible:outline-2 focus-visible:outline-blue-600"
            disabled={loadingEarlier || !connected}
            onClick={loadEarlier}
          >
            {copy.earlier}
          </button>
        )}
        {page?.messages.length === 0 && (
          <p class="text-sm text-slate-600">{copy.noMessages}</p>
        )}
        <ul class="flex flex-col gap-3">
          {page?.messages.map(
            ({ uuid, authorName, fromSupport, body, createdAt }) => (
              <li
                key={uuid}
                class={`max-w-[85%] rounded-xl px-3 py-2 text-sm ${fromSupport === isSuper ? "self-end bg-blue-50 text-blue-950" : "self-start bg-slate-100 text-slate-900"}`}
              >
                <div class="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600">
                  <span class="font-semibold">
                    {fromSupport ? copy.support : authorName}
                  </span>
                  <time dateTime={createdAt}>
                    {timeFormat.format(new Date(createdAt))}
                  </time>
                </div>
                <p class="mt-1 wrap-anywhere whitespace-pre-wrap">{body}</p>
              </li>
            ),
          )}
        </ul>
      </div>
      <form class="grid gap-2 border-t border-slate-200 p-4" onSubmit={send}>
        {error && (
          <p role="alert" class="text-sm text-red-700">
            {error}
          </p>
        )}
        <label class="text-sm font-medium" for="support-message">
          {copy.message}
        </label>
        <textarea
          id="support-message"
          class={`resize-y ${field}`}
          rows={2}
          maxLength={2000}
          value={draft}
          readOnly={sending}
          onInput={(event) => setDraft(event.currentTarget.value)}
        />
        <button
          type="submit"
          class={`justify-self-end ${primary}`}
          disabled={!connected || !page || sending || !draft.trim()}
        >
          {copy.send}
        </button>
      </form>
    </>
  );
}
