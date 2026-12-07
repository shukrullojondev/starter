export function Profile({ account, translations }) {
  return (
    <dl class="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white px-4 shadow-xs">
      <div class="grid gap-1 py-3 sm:grid-cols-3">
        <dt class="text-sm font-medium text-slate-600">
          {translations.users.name}
        </dt>
        <dd class="wrap-break-words min-w-0 sm:col-span-2">{account.name}</dd>
      </div>
      <div class="grid gap-1 py-3 sm:grid-cols-3">
        <dt class="text-sm font-medium text-slate-600">
          {translations.login.username}
        </dt>
        <dd class="wrap-break-words min-w-0 sm:col-span-2">{account.login}</dd>
      </div>
    </dl>
  );
}
