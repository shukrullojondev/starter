const sidebar = document.getElementById("sidebar");
const sidebarToggler = document.getElementById("sidebar-toggler");
const sidebarStateKey = "sidebar-state";

sidebarToggler.addEventListener("click", () => {
  const shouldOpen = sidebar.getAttribute("aria-opened") !== "true";
  sidebar.setAttribute("aria-opened", String(shouldOpen));
  localStorage.setItem(sidebarStateKey, shouldOpen ? "opened" : "closed");
});

const savedState = localStorage.getItem(sidebarStateKey);
if (savedState === "opened" || savedState === "closed") {
  sidebar.setAttribute("aria-opened", String(savedState === "opened"));
}
