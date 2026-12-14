import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import '../../language-picker.css';
import './styles.css';
import './tracacad-theme.css';
import tracaLogo from '../../tracacad/app-icon.png?inline';

if (import.meta.env.MODE === 'tracacad') {
  document.documentElement.dataset.dashboardBrand = 'tracacad';
  const icon = document.createElement('link');
  icon.rel = 'icon';
  icon.type = 'image/png';
  icon.href = tracaLogo;
  document.head.append(icon);
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', '#0c111b');
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
