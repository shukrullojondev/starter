const languageSelect = document.getElementById("language-select");
const currentLanguagePath = languageSelect.value;

languageSelect.addEventListener("change", () => {
  const nextPath = languageSelect.value;
  languageSelect.value = currentLanguagePath;
  location.assign(nextPath + location.search + location.hash);
});
