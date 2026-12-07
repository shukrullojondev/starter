import { useEffect, useRef } from "preact/hooks";

const focus =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600";
const item = `block w-full rounded-lg px-3 py-2 text-left text-sm font-medium text-slate-800 hover:bg-slate-100 ${focus}`;

export function AccountMenu({ lang, name, copy }) {
  const details = useRef();
  const trigger = useRef();
  const initials = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => Array.from(word)[0])
    .join("")
    .toLocaleUpperCase(lang);

  useEffect(() => {
    function closeOutside(event) {
      if (details.current?.open && !details.current.contains(event.target)) {
        details.current.open = false;
      }
    }
    document.addEventListener("pointerdown", closeOutside);
    return () => document.removeEventListener("pointerdown", closeOutside);
  }, []);

  return (
    <details
      ref={details}
      class="relative"
      onKeyDown={(event) => {
        if (event.key === "Escape" && event.currentTarget.open) {
          event.preventDefault();
          event.currentTarget.open = false;
          trigger.current.focus();
        }
      }}
      onFocusOut={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget))
          event.currentTarget.open = false;
      }}
    >
      <summary
        ref={trigger}
        aria-label={copy.menu}
        class={`flex size-10 cursor-pointer list-none items-center justify-center rounded-lg bg-slate-900 text-sm font-semibold text-white hover:bg-slate-700 ${focus}`}
      >
        <span aria-hidden="true">{initials}</span>
      </summary>
      <div class="absolute right-0 z-20 mt-2 w-40 rounded-xl border border-slate-200 bg-white p-1 shadow-lg">
        <a href={`/${lang}/profile`} class={item}>
          {copy.title}
        </a>
        <form
          action={`/${lang}/logout`}
          method="post"
          encType="multipart/form-data"
        >
          <button type="submit" class={item}>
            {copy.logout}
          </button>
        </form>
      </div>
    </details>
  );
}
