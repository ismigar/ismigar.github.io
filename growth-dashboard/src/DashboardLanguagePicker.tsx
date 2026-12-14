import { useEffect, useRef } from 'react';
import { dashboardLocales, translate, type DashboardLocale } from './i18n';

const languageNames: Record<DashboardLocale, string> = {
  ca: 'Català',
  en: 'English',
  es: 'Español',
  fr: 'Français',
};

export function DashboardLanguagePicker({ locale, onChange }: {
  locale: DashboardLocale;
  onChange: (locale: DashboardLocale) => void;
}) {
  const picker = useRef<HTMLDetailsElement>(null);
  const summary = useRef<HTMLElement>(null);

  function closeAndFocus() {
    if (picker.current) picker.current.open = false;
    summary.current?.focus();
  }

  useEffect(() => {
    function closeOutside(event: PointerEvent) {
      if (picker.current && !event.composedPath().includes(picker.current)) {
        picker.current.open = false;
      }
    }
    document.addEventListener('pointerdown', closeOutside);
    return () => document.removeEventListener('pointerdown', closeOutside);
  }, []);

  return (
    <details className="locale-picker dashboard-locale-picker" ref={picker} onKeyDown={(event) => {
      if (event.key === 'Escape' && event.currentTarget.open) {
        event.preventDefault();
        event.stopPropagation();
        closeAndFocus();
      }
    }}>
      <summary ref={summary} aria-label={`${translate(locale, 'top.language')}: ${languageNames[locale]}`}>
        <span lang={locale}>{languageNames[locale]}</span>
      </summary>
      <ul>
        {dashboardLocales.map((item) => (
          <li key={item}>
            <button type="button" lang={item} aria-current={locale === item ? 'true' : undefined} onClick={() => {
              onChange(item);
              closeAndFocus();
            }}>
              {languageNames[item]}
            </button>
          </li>
        ))}
      </ul>
    </details>
  );
}
