const usersPage = document.getElementById("users-page");
const usersCopy = JSON.parse(usersPage.dataset.copy);
const usersStorageKey = "fastify-starter.users";
const usersRows = document.getElementById("users-rows");
const userRow = document.getElementById("users-row");
const usersEmpty = document.getElementById("users-empty");
const usersStatus = document.getElementById("users-status");
const usersPagination = document.getElementById("users-pagination");
const usersPerPage = 10;
const pageUsers = createPagination(usersPagination, {
  pageSize: usersPerPage,
  onPageChange: refreshUsers,
});
const userDialog = document.getElementById("user-dialog");
const userDialogTitle = document.getElementById("user-dialog-title");
const userForm = document.getElementById("user-form");
const userName = document.getElementById("user-name");
const userLogin = document.getElementById("user-login");
const userFormError = document.getElementById("user-form-error");
let editingUserId;

function readUsers() {
  const users = JSON.parse(localStorage.getItem(usersStorageKey) ?? "[]");
  if (
    !Array.isArray(users) ||
    !users.every((user) =>
      [user?.id, user?.name, user?.login].every((value) => typeof value === "string"),
    )
  ) {
    throw new Error("Invalid user data");
  }
  return users;
}

function showUserMessage(element, message) {
  element.textContent = message;
  element.hidden = !message;
}

function renderUsers(users, requestedPage) {
  const rows = pageUsers(users, requestedPage).map((user) => {
    const row = userRow.content.firstElementChild.cloneNode(true);
    row.querySelector("[data-user-name]").textContent = user.name;
    row.querySelector("[data-user-login]").textContent = user.login;
    for (const action of ["edit", "delete"]) {
      const button = row.querySelector(`[data-user-action="${action}"]`);
      button.dataset.userId = user.id;
      button.setAttribute("aria-label", usersCopy.ariaLabel[action].replace("{name}", () => user.name));
    }
    return row;
  });
  usersRows.replaceChildren(...rows);
  usersEmpty.hidden = users.length > 0;
}

function refreshUsers(requestedPage) {
  try {
    renderUsers(readUsers(), requestedPage);
    showUserMessage(usersStatus, "");
  } catch {
    usersEmpty.hidden = true;
    usersPagination.hidden = true;
    showUserMessage(usersStatus, usersCopy.storageError);
  }
}

function openUserForm(user) {
  editingUserId = user?.id;
  userForm.reset();
  userName.value = user?.name ?? "";
  userLogin.value = user?.login ?? "";
  userDialogTitle.textContent = user ? usersCopy.editTitle : usersCopy.create;
  showUserMessage(userFormError, "");
  userDialog.showModal();
}

usersPage.addEventListener("click", (event) => {
  const button = event.target.closest("[data-user-action]");
  if (!button) return;
  const { userAction, userId } = button.dataset;
  if (userAction === "cancel") {
    userDialog.close();
    return;
  }
  if (userAction === "create") {
    openUserForm();
    return;
  }

  try {
    const users = readUsers();
    const user = users.find(({ id }) => id === userId);
    if (!user) {
      renderUsers(users);
      showUserMessage(usersStatus, usersCopy.missing);
      return;
    }
    if (userAction === "edit") {
      openUserForm(user);
      return;
    }
    if (!window.confirm(usersCopy.confirmDelete.replace("{name}", () => user.name))) return;

    const remaining = readUsers().filter(({ id }) => id !== userId);
    localStorage.setItem(usersStorageKey, JSON.stringify(remaining));
    renderUsers(remaining);
    usersPage.querySelector('[data-user-action="create"]').focus();
    showUserMessage(usersStatus, usersCopy.deleted);
  } catch {
    showUserMessage(usersStatus, usersCopy.storageError);
  }
});

userForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const name = userName.value.trim();
  const login = userLogin.value.trim();
  if (!name || !login || /\s/.test(login) || name.length > 80 || login.length > 40) {
    showUserMessage(userFormError, usersCopy.invalid);
    return;
  }

  try {
    const users = readUsers();
    const index = users.findIndex(({ id }) => id === editingUserId);
    if (editingUserId && index === -1) {
      showUserMessage(userFormError, usersCopy.missing);
      return;
    }
    if (
      users.some((user) => user.id !== editingUserId && user.login.toLowerCase() === login.toLowerCase())
    ) {
      showUserMessage(userFormError, usersCopy.duplicate);
      return;
    }

    const user = { id: editingUserId ?? crypto.randomUUID(), name, login };
    if (index === -1) users.push(user);
    else users[index] = user;
    localStorage.setItem(usersStorageKey, JSON.stringify(users));
    userDialog.close();
    renderUsers(users, index === -1 ? Math.ceil(users.length / usersPerPage) : undefined);
    usersPage.querySelector('[data-user-action="create"]').focus();
    showUserMessage(usersStatus, usersCopy.saved);
  } catch {
    showUserMessage(userFormError, usersCopy.storageError);
  }
});

window.addEventListener("storage", (event) => {
  if (event.key === usersStorageKey || event.key === null) refreshUsers();
});

refreshUsers();
import { createPagination } from "./pagination.js";

