export function toFormData(fields) {
  const form = new FormData();
  for (const [name, value] of Object.entries(fields)) {
    if (value !== undefined) {
      form.set(name, typeof value === "string" ? value : JSON.stringify(value));
    }
  }
  return form;
}
