export function TablePanel({ name, label, action, status, children }) {
  return (
    <section
      id={`${name}-page`}
      aria-label={label}
      class="flex flex-1 flex-col rounded-xl border border-slate-200 bg-white shadow-xs"
    >
      <div class="flex flex-wrap justify-end gap-3 border-b border-slate-200 px-4 py-3">
        {action}
      </div>
      <p
        id={`${name}-status`}
        role="status"
        class="px-4 py-2 text-sm text-slate-700"
        hidden={!status}
      >
        {status}
      </p>
      {children}
    </section>
  );
}
