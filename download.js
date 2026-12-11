(() => {
  const links = [...document.querySelectorAll("a[data-release-asset]")];
  const status = document.getElementById("release-status");
  if (!links.length || !status) return;

  const copies = {
    en: ["Latest release", "Download installer", "No installer for this platform in the latest release", "Installer lookup unavailable. Use the GitHub release links below."],
    ca: ["Darrera versió", "Descarrega l’instal·lador", "La darrera versió no té instal·lador per a aquesta plataforma", "No s’han pogut consultar els instal·ladors. Fes servir els enllaços a GitHub."],
    es: ["Última versión", "Descargar instalador", "La última versión no tiene instalador para esta plataforma", "No se han podido consultar los instaladores. Usa los enlaces a GitHub."],
    fr: ["Dernière version", "Télécharger l’installateur", "Aucun installateur pour cette plateforme dans la dernière version", "Impossible de trouver les installateurs. Utilisez les liens GitHub."],
  };
  const [latest, download, missing, fallback] = copies[document.documentElement.lang] || copies.en;
  const patterns = {
    "mac-arm": /^arm64\.dmg$/i,
    "mac-intel": /^(?:x64|x86_64)\.dmg$/i,
    windows: /^(?:x64-)?Setup\.exe$/i,
    linux: /^arm64\.AppImage$/i,
    "linux-x64": /^(?:x64|x86_64|amd64)\.AppImage$/i,
  };
  const api = "https://api.github.com/repos/ismigar/Gnosi/releases/latest";
  const downloadRoot = "https://github.com/ismigar/Gnosi/releases/download/";
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);
  fetch(api, { signal: controller.signal, headers: { Accept: "application/vnd.github+json" } })
    .then((response) => {
      if (!response.ok) throw new Error("Cannot fetch release metadata");
      return response.json();
    })
    .then((release) => {
      if (!/^v?\d+\.\d+\.\d+$/.test(release?.tag_name) || !Array.isArray(release.assets)
          || release.draft || release.prerelease) throw new Error("No stable release");
      status.textContent = latest + ": " + release.tag_name;
      for (const link of links) {
        const pattern = patterns[link.dataset.releaseAsset];
        const prefix = "Gnosi-" + release.tag_name.replace(/^v/, "") + "-";
        const asset = release.assets.find(({ name, browser_download_url: href }) =>
          typeof name === "string" && name.startsWith(prefix) && pattern?.test(name.slice(prefix.length))
          && href === downloadRoot + release.tag_name + "/" + encodeURIComponent(name));
        if (asset) {
          link.href = asset.browser_download_url;
          link.textContent = download;
        } else {
          const availability = document.createElement("p");
          availability.textContent = missing;
          link.before(availability);
        }
      }
    })
    .catch(() => { status.textContent = fallback; })
    .finally(() => clearTimeout(timeout));
})();
