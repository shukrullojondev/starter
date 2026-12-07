import { useEffect, useState } from "preact/hooks";
import { field } from "../control-classes";

function ownerLabel({ name, login }) {
  return `${name} (${login})`;
}

export function OwnerAutocomplete({
  copy,
  onSearch,
  onSelect,
  disabled,
  initialOwner,
}) {
  const [query, setQuery] = useState(
    initialOwner ? ownerLabel(initialOwner) : "",
  );
  const [owners, setOwners] = useState(initialOwner ? [initialOwner] : []);
  const [selected, setSelected] = useState(initialOwner ?? null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (selected) return;
    const controller = new AbortController();
    const delay = setTimeout(async () => {
      try {
        const matches = await onSearch(query.trim(), controller.signal);
        if (!controller.signal.aborted) {
          setOwners(matches);
          setFailed(false);
        }
      } catch {
        if (!controller.signal.aborted) {
          setFailed(true);
          setOwners([]);
        }
      }
    }, 150);
    return () => {
      clearTimeout(delay);
      controller.abort();
    };
  }, [query, selected]);

  return (
    <div class="space-y-1.5 text-sm">
      <label class="block space-y-1.5 font-medium">
        <span>{copy.owner}</span>
        <input
          type="search"
          defaultValue={initialOwner ? ownerLabel(initialOwner) : ""}
          required={Boolean(initialOwner)}
          list="organization-owner-options"
          autocomplete="off"
          class={field}
          placeholder={copy.ownerSearch}
          aria-describedby="organization-owner-hint"
          maxLength={340}
          disabled={disabled}
          onInput={(event) => {
            const input = event.currentTarget;
            const owner = owners.find(
              (candidate) => ownerLabel(candidate) === input.value,
            );
            setQuery(input.value);
            setSelected(owner ?? null);
            onSelect(owner?.uuid);
            input.setCustomValidity(
              input.value.trim() && !owner ? copy.ownerChoose : "",
            );
          }}
        />
      </label>
      <datalist id="organization-owner-options">
        {owners.map((owner) => (
          <option key={owner.uuid} value={ownerLabel(owner)} />
        ))}
      </datalist>
      <p id="organization-owner-hint" class="text-slate-600">
        {copy.ownerHint}
      </p>
      {failed && (
        <p role="alert" class="text-red-700">
          {copy.requestError}
        </p>
      )}
    </div>
  );
}
