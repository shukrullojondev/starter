import { createClient } from "graphql-ws/client";
import { useEffect, useState } from "preact/hooks";
import { v7 as uuidv7 } from "uuid";

export function useSupportConnection(enabled = true) {
  const [client, setClient] = useState(null);
  const [status, setStatus] = useState("connecting");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!enabled) return;
    const url = new URL("/api/support-chat", location.href);
    url.protocol = location.protocol === "https:" ? "wss:" : "ws:";
    let active = true;
    const update = (value) => () => {
      if (active) setStatus(value);
    };
    const connection = createClient({
      url: url.href,
      generateID: () => uuidv7(),
      connectionAckWaitTimeout: 5000,
      on: {
        connecting: update("connecting"),
        connected: update("connected"),
        closed: update("connectionError"),
        error: update("connectionError"),
      },
    });
    setClient(connection);
    return () => {
      active = false;
      void connection.dispose().catch(() => {});
    };
  }, [enabled, attempt]);

  function reconnect() {
    setStatus("connecting");
    setAttempt((value) => value + 1);
  }

  return { client, status, reconnect };
}

export function ConnectionStatus({ copy, status, reconnect }) {
  if (status === "connected") return null;

  return (
    <div class="flex flex-wrap items-center gap-3 border-b border-slate-200 px-4 py-2 text-sm text-slate-700">
      <p role="status">{copy[status]}</p>
      {status === "connectionError" && (
        <button
          type="button"
          class="rounded text-blue-700 underline focus-visible:outline-2 focus-visible:outline-blue-600"
          onClick={reconnect}
        >
          {copy.reconnect}
        </button>
      )}
    </div>
  );
}
