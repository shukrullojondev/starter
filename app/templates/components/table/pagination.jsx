import { useLayoutEffect, useRef } from "preact/hooks";
import { focus, primary } from "../control-classes";

export function Pagination({ id, copy, label, page, pageCount, onPage }) {
  const input = useRef();
  useLayoutEffect(() => {
    input.current.value = page;
  }, [page]);
  const targets = {
    first: 1,
    previous: page - 1,
    next: page + 1,
    last: pageCount,
  };
  return (
    <form
      id={id}
      aria-label={label}
      class="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 px-4 py-3"
      onSubmit={(event) => {
        event.preventDefault();
        onPage(input.current.valueAsNumber);
      }}
    >
      <p role="status" class="text-sm text-slate-600">
        {copy.summary.replace("{page}", page).replace("{total}", pageCount)}
      </p>
      <div class="flex flex-wrap items-center gap-2">
        {Object.entries(targets).map(([direction, target]) => (
          <button
            key={direction}
            type="button"
            disabled={target < 1 || target > pageCount || target === page}
            class={`min-h-10 rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-blue-700 enabled:hover:bg-blue-50 disabled:opacity-50 ${focus}`}
            onClick={() => {
              onPage(target);
              input.current.focus();
            }}
          >
            {copy[direction]}
          </button>
        ))}
      </div>
      <div class="flex flex-wrap items-center gap-2">
        <label class="flex flex-wrap items-center gap-2 text-sm text-slate-700">
          {copy.pageNumber}
          <input
            ref={input}
            type="number"
            inputMode="numeric"
            min={1}
            max={pageCount}
            step={1}
            defaultValue={page}
            required
            class={`h-10 w-20 rounded-lg border border-slate-300 px-2 ${focus}`}
          />
        </label>
        <button type="submit" class={primary}>
          {copy.go}
        </button>
      </div>
    </form>
  );
}
