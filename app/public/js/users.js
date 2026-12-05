import { createPagination } from "./pagination.js";

const usersPage = document.getElementById("users-page");
const usersCopy = JSON.parse(usersPage.dataset.copy);
const usersApi = "/api/users";
const usersRows = document.getElementById("users-rows");
const userRow = document.getElementById("users-row");
const usersEmpty = document.getElementById("users-empty");
const usersStatus = document.getElementById("users-status");
const usersPagination = document.getElementById("users-pagination");
const usersPerPage = 10;
const pageUsers = createPagination(usersPagination, {
  pageSize: usersPerPage,
  onPageChange: renderUsers,
});
const userDialog = document.getElementById("user-dialog");
const userDialogTitle = document.getElementById("user-dialog-title");
const userForm = document.getElementById("user-form");
const userName = document.getElementById("user-name");
const userLogin = document.getElementById("user-login");
const userDetails = document.getElementById("user-details");
const roleOptions = document.getElementById("user-role-options");
const passwordField = document.getElementById("user-password-field");
const passwordLabel = document.getElementById("user-password-label");
const userPassword = document.getElementById("user-password");
const userFormError = document.getElementById("user-form-error");
const createButton = usersPage.querySelector('[data-user-action="create"]');
const saveButton = userForm.querySelector('button[type="submit"]');
let users = [];
let roles = [];
let pending = false;
let editingUserId;
let formAction;

async function requestUsers(path = "", options) {
  const response = await fetch(`${usersApi}${path}`, options).catch(() => {
    throw new Error(usersCopy.requestError);
  });
  if (response.ok) {
    if (response.status !== 204) return response.json();
    return;
  }

  if (response.status === 401)
    window.location.assign(usersPage.dataset.loginUrl);
  if (response.status === 400) {
    const error = await response.json().catch(() => ({}));
    if (error.code === "INVALID_PASSWORD")
      throw new Error(usersCopy.passwordLength);
    if (error.code === "INVALID_ROLES") throw new Error(usersCopy.invalidRoles);
  }
  const messages = {
    400: usersCopy.invalid,
    403: usersCopy.protected,
    404: usersCopy.missing,
    409: usersCopy.duplicate,
  };
  throw new Error(messages[response.status] ?? usersCopy.requestError);
}

function showUserMessage(element, message) {
  element.textContent = message;
  element.hidden = !message;
}

function renderUsers(requestedPage) {
  const rows = pageUsers(users, requestedPage).map((user) => {
    const row = userRow.content.firstElementChild.cloneNode(true);
    row.querySelector("[data-user-name]").textContent = user.name;
    row.querySelector("[data-user-login]").textContent = user.login;
    row.querySelector("[data-user-roles]").textContent =
      roles
        .filter(({ id }) => user.roleIds.includes(id))
        .map(({ name }) => name)
        .join(", ") || usersCopy.noRoles;
    row.querySelector("[data-user-protected]").hidden = user.editable;
    for (const action of ["edit", "reset", "delete"]) {
      const button = row.querySelector(`[data-user-action="${action}"]`);
      button.hidden = !user.editable;
      button.dataset.userId = user.id;
      button.setAttribute(
        "aria-label",
        usersCopy.ariaLabel[action].replace("{name}", () => user.name),
      );
    }
    return row;
  });
  usersRows.replaceChildren(...rows);
  usersEmpty.hidden = users.length > 0;
}

async function refreshUsers(message = "", showLastPage = false) {
  try {
    [users, roles] = await Promise.all([
      requestUsers(),
      requestUsers("/roles"),
    ]);
    renderUsers(
      showLastPage ? Math.ceil(users.length / usersPerPage) : undefined,
    );
    showUserMessage(usersStatus, message);
    createButton.disabled = false;
  } catch {
    showUserMessage(usersStatus, usersCopy.requestError);
  }
}

function openUserForm(action, user) {
  formAction = action;
  editingUserId = user?.id;
  userForm.reset();
  const resetting = action === "reset";
  userDetails.disabled = resetting;
  userDetails.hidden = resetting;
  passwordField.hidden = action === "edit";
  userPassword.disabled = action === "edit";
  userPassword.required = resetting;
  passwordLabel.textContent = resetting
    ? usersCopy.newPassword
    : usersCopy.password;
  saveButton.textContent = resetting ? usersCopy.reset : usersCopy.save;
  userName.value = user?.name ?? "";
  userLogin.value = user?.login ?? "";
  const choices = roles
    .filter(({ assignable }) => assignable)
    .map(({ id, name }) => {
      const checkbox = document.createElement("input");
      checkbox.type = "checkbox";
      checkbox.value = id;
      checkbox.defaultChecked = user?.roleIds.includes(id) ?? false;
      const label = document.createElement("label");
      label.className = "flex min-h-8 items-center gap-2";
      label.append(checkbox, name);
      return label;
    });
  roleOptions.replaceChildren(...choices);
  if (!choices.length) roleOptions.textContent = usersCopy.noAssignableRoles;
  const titles = {
    create: usersCopy.create,
    edit: usersCopy.editTitle,
    reset: usersCopy.resetTitle,
  };
  userDialogTitle.textContent = titles[action].replace(
    "{name}",
    () => user?.name,
  );
  showUserMessage(userFormError, "");
  userDialog.showModal();
  if (resetting) userPassword.focus();
}

usersPage.addEventListener("click", async (event) => {
  const button = event.target.closest("[data-user-action]");
  if (!button || pending) return;
  const { userAction, userId } = button.dataset;
  if (userAction === "cancel") {
    userDialog.close();
    return;
  }
  if (userAction === "create") {
    openUserForm(userAction);
    return;
  }

  const user = users.find(({ id }) => String(id) === userId);
  if (!user?.editable) return;
  if (userAction === "edit" || userAction === "reset") {
    openUserForm(userAction, user);
    return;
  }
  if (
    !window.confirm(usersCopy.confirmDelete.replace("{name}", () => user.name))
  )
    return;

  pending = true;
  button.disabled = true;
  try {
    await requestUsers(`/${userId}`, { method: "DELETE" });
    await refreshUsers(usersCopy.deleted);
    createButton.focus();
  } catch (error) {
    showUserMessage(usersStatus, error.message);
  } finally {
    button.disabled = false;
    pending = false;
  }
});

userDialog.addEventListener("cancel", (event) => {
  if (pending) event.preventDefault();
});

userDialog.addEventListener("close", () => {
  userPassword.value = "";
});

userForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (pending) return;
  const name = userName.value.trim();
  const login = userLogin.value.trim();
  const password = userPassword.value;
  const creating = formAction === "create";
  const resetting = formAction === "reset";
  if (
    !resetting &&
    (!name ||
      !login ||
      /\s/.test(login) ||
      name.length > 80 ||
      login.length > 40)
  ) {
    showUserMessage(userFormError, usersCopy.invalid);
    return;
  }

  const path = resetting
    ? `/${editingUserId}/password`
    : creating
      ? ""
      : `/${editingUserId}`;
  const method = resetting ? "PATCH" : creating ? "POST" : "PUT";
  const fields = resetting ? { password } : { name, login };
  if (creating && password) fields.password = password;
  if (!resetting) {
    const choices = Array.from(roleOptions.querySelectorAll("input"));
    if (
      creating ||
      choices.some(({ checked, defaultChecked }) => checked !== defaultChecked)
    ) {
      fields.roleIds = choices
        .filter(({ checked }) => checked)
        .map(({ value }) => Number(value));
    }
  }
  pending = true;
  saveButton.disabled = true;
  showUserMessage(userFormError, "");
  try {
    await requestUsers(path, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(fields),
    });
    userDialog.close();
    createButton.focus();
    if (resetting) showUserMessage(usersStatus, usersCopy.passwordReset);
    else await refreshUsers(usersCopy.saved, creating);
  } catch (error) {
    showUserMessage(userFormError, error.message);
  } finally {
    saveButton.disabled = false;
    pending = false;
  }
});

refreshUsers();
