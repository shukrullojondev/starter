import { EditorDialog } from "../editor-dialog";
import { UserForm } from "./user-form";

export function UserDialog({
  dialog,
  action,
  roles,
  organizations,
  copy,
  pending,
  onSave,
  onClose,
}) {
  return (
    <EditorDialog
      id="user-dialog"
      dialog={dialog}
      open={Boolean(action)}
      initialFocus={action?.kind === "reset" ? "#user-password" : undefined}
      pending={pending}
      onClose={onClose}
    >
      {action && (
        <UserForm
          action={action}
          roles={roles}
          organizations={organizations}
          copy={copy}
          pending={pending}
          onSave={onSave}
          onCancel={() => dialog.current.close()}
        />
      )}
    </EditorDialog>
  );
}
