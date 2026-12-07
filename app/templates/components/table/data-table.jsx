import { focus } from "../control-classes";

export const tablePageSize = 10;

export function DataTable({ label, columns, bodyId, empty, children }) {
  return (
    <div class="flex flex-1 flex-col">
      <div class="overflow-x-auto border-b border-slate-100">
        <table
          aria-label={label}
          class="w-full text-left text-sm [&_tr>*:last-child]:w-px [&_tr>*:last-child]:text-right [&_tr>*:last-child]:whitespace-nowrap"
        >
          <thead class="border-b border-slate-200 bg-slate-50 text-slate-600">
            <tr>
              {columns.map((column) => (
                <th key={column} scope="col" class="px-4 py-3 font-semibold">
                  {column}
                </th>
              ))}
            </tr>
          </thead>
          <tbody id={bodyId} class="divide-y divide-slate-100">
            {children}
          </tbody>
        </table>
      </div>
      {empty && (
        <p class="m-auto px-4 py-10 text-center text-sm text-slate-600">
          {empty}
        </p>
      )}
    </div>
  );
}

export function TableAction({ destructive, children, ...props }) {
  const color = destructive
    ? "text-red-700 hover:bg-red-50"
    : "text-blue-700 hover:bg-blue-50";
  return (
    <button
      type="button"
      class={`cursor-pointer rounded-lg px-2 py-1.5 font-medium ${color} ${focus}`}
      {...props}
    >
      {children}
    </button>
  );
}
