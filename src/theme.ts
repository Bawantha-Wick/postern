// Centralized theme handling for Postern.
// Themes switch the `data-theme` attribute on <html>; App.css re-points every
// design token from there. `system` resolves to the OS preference at runtime.

export type Theme = 'dark' | 'light' | 'hc' | 'system';

export const THEME_OPTIONS: { value: Theme; label: string }[] = [
  { value: 'dark', label: 'Dark' },
  { value: 'light', label: 'Light' },
  { value: 'hc', label: 'High contrast' },
  { value: 'system', label: 'System' },
];

const prefersDark = () =>
  typeof window !== 'undefined' &&
  window.matchMedia &&
  window.matchMedia('(prefers-color-scheme: dark)').matches;

/** Resolve `system` to a concrete `data-theme` value. */
export const resolveTheme = (theme: Theme): 'dark' | 'light' | 'hc' => {
  if (theme === 'system') return prefersDark() ? 'dark' : 'light';
  return theme;
};

/** Apply the theme to the document root. Safe to call repeatedly. */
export const applyTheme = (theme: Theme) => {
  if (typeof document === 'undefined') return;
  document.documentElement.dataset.theme = resolveTheme(theme);
};
