export function createPagination(form, { pageSize, onPageChange }) {
  if (!Number.isSafeInteger(pageSize) || pageSize < 1) {
    throw new RangeError("pageSize must be a positive integer");
  }

  const buttons = form.querySelectorAll("[data-page-target]");
  const input = form.querySelector("[data-page-input]");
  const status = form.querySelector("[data-page-status]");
  const summary = form.dataset.pageSummary;
  let currentPage = 1;

  form.addEventListener("click", (event) => {
    const button = event.target.closest("[data-page-target]");
    if (!button || button.disabled) return;
    onPageChange(Number(button.value));
    if (button.disabled) input.focus();
  });

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    if (Number.isInteger(input.valueAsNumber)) onPageChange(input.valueAsNumber);
  });

  return function pageItems(items, requestedPage = currentPage) {
    const pageCount = Math.max(1, Math.ceil(items.length / pageSize));
    currentPage = Math.min(Math.max(1, requestedPage), pageCount);
    form.hidden = items.length === 0;
    status.textContent = summary
      .replace("{page}", currentPage)
      .replace("{total}", pageCount);
    input.value = String(currentPage);
    input.max = String(pageCount);

    const targets = {
      first: 1,
      previous: currentPage - 1,
      next: currentPage + 1,
      last: pageCount,
    };
    for (const button of buttons) {
      const target = targets[button.dataset.pageTarget];
      button.value = String(target);
      button.disabled = target < 1 || target > pageCount || target === currentPage;
    }

    const offset = (currentPage - 1) * pageSize;
    return items.slice(offset, offset + pageSize);
  };
}
