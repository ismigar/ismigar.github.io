(() => {
  const picker = document.querySelector(".locale-picker");
  if (!picker) return;

  const links = [...picker.querySelectorAll("a[hreflang]")];
  const home = new URL("./", location.href);
  const preferenceKey = `site-language:${home.pathname}`;

  for (const link of links) {
    const target = new URL(link.href);
    target.search = location.search;
    target.hash = location.hash;
    link.href = target.href;
    link.addEventListener("click", () => {
      try {
        localStorage.setItem(preferenceKey, link.hreflang);
      } catch {
        // Language links still work when storage is disabled.
      }
    });
  }

  picker.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && picker.open) {
      event.stopPropagation();
      picker.open = false;
      picker.querySelector("summary").focus();
    }
  });

  document.addEventListener("click", (event) => {
    if (!picker.contains(event.target)) picker.open = false;
  });

  // Canonical entry points negotiate the language. Explicit locale URLs stay put.
  if (location.pathname !== home.pathname) return;

  let savedLanguage;
  try {
    savedLanguage = localStorage.getItem(preferenceKey);
  } catch {
    // When storage is disabled, use the browser's preferred languages.
  }

  const preferences = [savedLanguage, ...(navigator.languages || []), navigator.language, "en"];
  for (const preference of preferences) {
    const locale = preference?.toLowerCase().split("-")[0];
    const target = links.find((link) => link.hreflang === locale);
    if (!target) continue;
    if (locale !== document.documentElement.lang) location.replace(target.href);
    return;
  }
})();
