// Ledger Suite chrome shared by the app shell and the lock screen: brand, theme and language toggles, hub link.
// The hide-amounts toggle is for the app shell only.
import { Eye, EyeOff, Monitor, Moon, Sun } from 'lucide-react'
import { THEMES, setTheme, useTheme } from '../theme'
import { setHidden, useHidden } from '../privacy'
import { useHubUrl } from '../hub'
import { useT } from '../i18n'

export function BrandMark() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true" className="flex-none">
      <rect width="28" height="28" rx="8" fill="var(--ds-ink)" />
      <path d="M6.5 12.2 14 7.5l7.5 4.7V21h-15z" fill="var(--accent)" />
      <rect x="9.5" y="14" width="9" height="1.7" rx="0.5" fill="var(--ds-ink)" />
      <rect x="9.5" y="17.1" width="9" height="1.7" rx="0.5" fill="var(--ds-ink)" />
    </svg>
  )
}

export function BrandName() {
  const { t } = useT()
  return (
    <span className="brand-name">
      Garasi<span>{t('app.tagline')}</span>
    </span>
  )
}

/** Cycles System → Light → Dark, like the other Ledger Suite apps. */
export function ThemeButton() {
  const theme = useTheme()
  const { t } = useT()
  const next = THEMES[(THEMES.indexOf(theme) + 1) % THEMES.length]
  const Icon = theme === 'system' ? Monitor : theme === 'light' ? Sun : Moon
  return (
    <button
      type="button"
      className="iconbtn"
      onClick={() => setTheme(next)}
      title={t('theme.title', { name: t(`theme.${theme}`) })}
      aria-label={t('theme.aria', { name: t(`theme.${theme}`), next: t(`theme.${next}`).toLowerCase() })}
    >
      <Icon />
    </button>
  )
}

/** EN / ID switch, placed right after the theme toggle. The choice is shared by every suite app on this origin. */
export function LangButton() {
  const { lang, t, toggle } = useT()
  return (
    <button type="button" className="iconbtn lang-btn" onClick={toggle} title={t('lang.label')} aria-label={t('lang.label')}>
      {lang.toUpperCase()}
    </button>
  )
}

/** Shows or hides every amount, in all suite apps on this origin. Not on the lock screen (it shows no amounts). */
export function PrivacyButton() {
  const hidden = useHidden()
  const { t } = useT()
  return (
    <button
      type="button"
      className="iconbtn privacy-btn"
      onClick={() => setHidden(!hidden)}
      aria-pressed={hidden}
      title={t(hidden ? 'privacy.show' : 'privacy.hide')}
      aria-label={t('privacy.hide')}
    >
      {hidden ? <EyeOff /> : <Eye />}
    </button>
  )
}

/** Suite 2x2 grid icon (rounded squares, stroke 1.75). */
export function HubIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="4" y="4" width="6.5" height="6.5" rx="1.5" />
      <rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5" />
      <rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5" />
      <rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5" />
    </svg>
  )
}

/** Link back to the hub dashboard; only rendered when the server sets HUB_URL. */
export function HubLink() {
  const hubUrl = useHubUrl()
  const { t } = useT()
  if (!hubUrl) return null
  return (
    <a className="iconbtn hublink" href={hubUrl} aria-label={t('hub.label')} title={t('hub.label')}>
      <HubIcon />
      <span className="hublink-l">{t('hub.label')}</span>
    </a>
  )
}
