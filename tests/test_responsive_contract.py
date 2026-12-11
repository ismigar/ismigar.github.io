"""Static contract tests for the public site's responsive shell."""

from pathlib import Path
import unittest


ROOT = Path(__file__).resolve().parents[1]
LOCALIZED_PAGES = {
    "index.html": "Open navigation",
    "index.ca.html": "Obre la navegació",
    "index.es.html": "Abrir la navegación",
    "index.fr.html": "Ouvrir la navigation",
}


class ResponsiveContractTests(unittest.TestCase):
    """Protect the shared mobile navigation and fluid layout primitives."""

    def test_localized_pages_share_accessible_mobile_navigation(self):
        for filename, accessible_name in LOCALIZED_PAGES.items():
            source = (ROOT / "gnosi" / filename).read_text(encoding="utf-8")
            with self.subTest(filename=filename):
                self.assertIn('src="/navigation.js" defer', source)
                self.assertIn('href="/shell.css"', source)
                self.assertIn('class="nav-toggle"', source)
                self.assertIn('aria-expanded="false"', source)
                self.assertIn('aria-controls="site-navigation"', source)
                self.assertIn(f'aria-label="{accessible_name}"', source)
                self.assertIn('data-label-close=', source)
                self.assertIn('id="site-navigation"', source)

    def test_navigation_script_supports_keyboard_and_viewport_changes(self):
        source = (ROOT / "navigation.js").read_text(encoding="utf-8")

        self.assertIn('event.key === "Escape"', source)
        self.assertIn('matchMedia("(min-width: 769px)")', source)
        self.assertIn('toggle.setAttribute("aria-expanded"', source)
        self.assertIn('toggle.dataset.labelClose', source)

    def test_styles_define_fluid_grids_and_touch_targets(self):
        page_styles = (ROOT / "styles.css").read_text(encoding="utf-8")
        shell_styles = (ROOT / "shell.css").read_text(encoding="utf-8")

        self.assertIn("minmax(min(100%, 18rem), 1fr)", page_styles)
        self.assertIn("--gnosi-shell-width: 1100px", shell_styles)
        self.assertIn("min-height: 44px", shell_styles)
        self.assertIn("max-height: calc(100dvh - 78px)", shell_styles)
        self.assertIn("@media (prefers-reduced-motion: reduce)", shell_styles)

    def test_locales_share_language_order_and_active_state_contract(self):
        names = {"ca": "Català", "en": "English", "es": "Español", "fr": "Français"}
        for site in ("gnosi", "tracacad"):
            for locale, name in names.items():
                filename = "index.html" if locale == "en" else f"index.{locale}.html"
                source = (ROOT / site / filename).read_text(encoding="utf-8")
                picker = source.split('<details class="locale-picker', 1)[1].split(
                    "</details>", 1
                )[0]
                with self.subTest(site=site, locale=locale):
                    self.assertIn(f'<span lang="{locale}">{name}</span>', picker)
                    self.assertEqual(picker.count('aria-current="page"'), 1)
                    self.assertIn(f'aria-current="page">{name}</a>', picker)
                    option_positions = []
                    for option, label in names.items():
                        target = "index.html" if option == "en" else f"index.{option}.html"
                        active = ' aria-current="page"' if option == locale else ""
                        option_positions.append(picker.index(
                            f'<a href="{target}" hreflang="{option}" lang="{option}"{active}>{label}</a>'
                        ))
                    self.assertEqual(option_positions, sorted(option_positions))

    def test_research_first_download_contract_is_localized(self):
        expected_headlines = {
            "index.html": "From source to manuscript, with your knowledge always yours.",
            "index.ca.html": "De la font al manuscrit, amb el coneixement sempre teu.",
            "index.es.html": "De la fuente al manuscrito, con el conocimiento siempre tuyo.",
            "index.fr.html": "De la source au manuscrit, avec vos connaissances toujours à vous.",
        }

        for filename, headline in expected_headlines.items():
            source = (ROOT / "gnosi" / filename).read_text(encoding="utf-8")
            locale = "en" if filename == "index.html" else filename[6:8]
            with self.subTest(filename=filename):
                self.assertIn(f"<h1>{headline}</h1>", source)
                self.assertIn('href="#workflow"', source)
                self.assertIn('href="#download"', source)
                self.assertIn('id="community"', source)
                self.assertIn('class="product-shot"', source)
                self.assertIn('assets/gnosi-app-dashboard-ca.png', source)
                self.assertIn('href="/gnosi/download/', source)
                self.assertIn('data-download-kind="desktop"', source)
                self.assertIn(f'data-locale="{locale}"', source)
                self.assertLess(
                    source.index('class="download-card featured"'),
                    source.index("docker compose up -d --build"),
                )

    def test_localized_video_uses_lightweight_accessible_playback(self):
        expected_assets = {
            "index.html": "gnosi-teaser-en.mp4",
            "index.ca.html": "gnosi-teaser-ca.mp4",
            "index.es.html": "gnosi-teaser-es.mp4",
            "index.fr.html": "gnosi-teaser-en.mp4",
        }

        for filename, video_asset in expected_assets.items():
            source = (ROOT / "gnosi" / filename).read_text(encoding="utf-8")
            with self.subTest(filename=filename):
                self.assertIn('id="demo"', source)
                self.assertIn('href="#demo"', source)
                self.assertIn('class="video-section"', source)
                self.assertIn('controls playsinline preload="metadata"', source)
                self.assertNotIn("<video autoplay", source)
                self.assertIn(f'assets/video/{video_asset}', source)
                self.assertIn(
                    f'assets/video/{video_asset.replace(".mp4", ".jpg").replace("teaser-", "teaser-cover-")}',
                    source,
                )

    def test_analytics_distinguishes_desktop_downloads(self):
        source = (ROOT / "analytics.js").read_text(encoding="utf-8")

        self.assertIn("link.dataset.downloadKind === 'desktop'", source)
        self.assertIn("eventName = 'desktop_download_click'", source)
        self.assertIn("eventName = 'installer_download_click'", source)
        self.assertIn("download_platform", source)
        self.assertIn("content_locale", source)
        self.assertIn("eventParameters.event_callback", source)
        self.assertIn("eventParameters.event_timeout = 600", source)

    def test_download_chooser_is_localized_and_platform_specific(self):
        for filename in ("index.html", "index.ca.html", "index.es.html", "index.fr.html"):
            source = (ROOT / "gnosi" / "download" / filename).read_text(encoding="utf-8")
            with self.subTest(filename=filename):
                self.assertIn('data-release-asset="mac-arm"', source)
                self.assertIn('data-release-asset="mac-intel"', source)
                self.assertIn('data-release-asset="windows"', source)
                self.assertIn('data-release-asset="linux"', source)
                self.assertIn('data-release-asset="linux-x64"', source)
                self.assertEqual(source.count('data-download-kind="installer"'), 5)
                self.assertIn('id="release-status"', source)

        script = (ROOT / "download.js").read_text(encoding="utf-8")
        self.assertIn("api.github.com/repos/ismigar/Gnosi/releases/latest", script)
        self.assertIn("browser_download_url", script)

    def test_navigation_tracks_the_visible_section(self):
        source = (ROOT / "navigation.js").read_text(encoding="utf-8")

        self.assertIn("IntersectionObserver", source)
        self.assertIn('link.classList.toggle("active"', source)
        self.assertIn('link.setAttribute("aria-current", "page")', source)


if __name__ == "__main__":
    unittest.main()
