const phone = "+998934371770";
const telegram = "shukrullojondev";
const card =
  "flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-4 hover:border-blue-400 focus-visible:outline-2 focus-visible:outline-blue-600";
const icon = "material-symbols-outlined text-blue-700";

export function Contacts({ lang, copy }) {
  return (
    <div class="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      <a href={`tel:${phone}`} class={card}>
        <span class={icon} aria-hidden="true">
          call
        </span>
        <span class="min-w-0">
          <span class="block text-sm font-semibold">{copy.phone}</span>
          <span class="block text-sm text-slate-600">+998 93 437 17 70</span>
        </span>
      </a>
      <a
        href={`https://t.me/${telegram}`}
        target="_blank"
        rel="noreferrer"
        class={card}
      >
        <span class={icon} aria-hidden="true">
          send
        </span>
        <span class="min-w-0">
          <span class="block text-sm font-semibold">Telegram</span>
          <span class="block text-sm text-slate-600">@{telegram}</span>
        </span>
      </a>
      <a href={`/${lang}/contacts/chat`} class={card}>
        <span class={icon} aria-hidden="true">
          chat
        </span>
        <span class="text-sm font-semibold">{copy.chat}</span>
      </a>
    </div>
  );
}
