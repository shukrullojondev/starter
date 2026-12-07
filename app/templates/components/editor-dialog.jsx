import { useLayoutEffect } from "preact/hooks";

export function EditorDialog({
  id,
  dialog,
  open,
  initialFocus,
  pending,
  onClose,
  children,
}) {
  useLayoutEffect(() => {
    if (!open) return;
    dialog.current.showModal();
    if (initialFocus) dialog.current.querySelector(initialFocus)?.focus();
  }, [open, initialFocus]);

  return (
    <dialog
      ref={dialog}
      id={id}
      aria-labelledby={`${id}-title`}
      class="fixed inset-0 m-auto max-h-[90dvh] w-11/12 max-w-md overflow-y-auto rounded-xl border border-slate-200 bg-white p-5 text-slate-900 shadow-xl backdrop:bg-slate-950/50 sm:p-6"
      onClose={() => {
        if (!dialog.current.open) onClose();
      }}
      onCancel={(event) => {
        if (pending) event.preventDefault();
      }}
    >
      {children}
    </dialog>
  );
}
