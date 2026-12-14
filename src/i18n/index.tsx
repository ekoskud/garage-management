// Ledger Suite i18n for Garasi: English (default) and Indonesian.
// - Never auto-detected. The choice lives in localStorage "suite-lang" ("en" / "id"), shared by every app
//   on the same origin, and follows changes made in other tabs/apps through the `storage` event.
// - `<html lang>` follows the language. Dates use Intl with en-US / id-ID; money formatting never changes.
// - Components read strings with useT(); non-React code (PDF export, API errors) uses the module-level t().
import { Fragment, createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { en, type Key, type Messages, type Msg } from './en'
import { id } from './id'
import { serverMessage } from './server'

export type { Key } from './en'
export type Lang = 'en' | 'id'
export type Vars = Record<string, string | number>

const STORAGE_KEY = 'suite-lang'
const LANGS: Lang[] = ['en', 'id']
const LOCALES: Record<Lang, string> = { en: 'en-US', id: 'id-ID' }
const DICTS: Record<Lang, Messages> = { en, id }

function read(): Lang {
  try {
    const v = localStorage.getItem(STORAGE_KEY)
    return v === 'id' ? 'id' : 'en'
  } catch {
    return 'en'
  }
}

let current: Lang = read()
const listeners = new Set<(l: Lang) => void>()
document.documentElement.lang = current

function emit() {
  document.documentElement.lang = current
  listeners.forEach((fn) => fn(current))
}

export function setLang(l: Lang) {
  if (l === current) return
  current = l
  try {
    localStorage.setItem(STORAGE_KEY, l)
  } catch {
    // Storage can be unavailable (private mode); the choice still applies to this page.
  }
  emit()
}

// Another tab, or another suite app on this origin, changed the language.
window.addEventListener('storage', (e) => {
  if (e.key !== STORAGE_KEY && e.key !== null) return
  const l = read()
  if (l !== current) {
    current = l
    emit()
  }
})

export const getLang = () => current
export const getLocale = () => LOCALES[current]

function pick(forms: Exclude<Msg, string>, lang: Lang, n: unknown) {
  const cat = new Intl.PluralRules(LOCALES[lang]).select(Number(n))
  return (cat === 'one' && forms.one) || forms.other
}

export function translate(lang: Lang, key: Key, vars?: Vars): string {
  const m = DICTS[lang][key] ?? en[key]
  const s = typeof m === 'string' ? m : pick(m, lang, vars?.count)
  return vars ? s.replace(/\{(\w+)\}/g, (all, k: string) => (vars[k] != null ? String(vars[k]) : all)) : s
}

/** Translates with the current language (for code outside React components). */
export const t = (key: Key, vars?: Vars) => translate(current, key, vars)

/** Maps a known English server error message to the current language. */
export const srv = (msg: string) => serverMessage(msg, current)

/** Like t(), but placeholders can be React nodes (e.g. bold numbers inside a sentence). */
function richTranslate(lang: Lang, key: Key, nodes: Record<string, ReactNode>): ReactNode {
  const template = translate(lang, key, typeof nodes.count === 'number' ? { count: nodes.count } : undefined)
  return template.split(/(\{\w+\})/).map((part, i) => {
    const name = /^\{(\w+)\}$/.exec(part)?.[1]
    return <Fragment key={i}>{name && name in nodes ? nodes[name] : part}</Fragment>
  })
}

export interface I18n {
  lang: Lang
  /** Intl locale for dates: "en-US" or "id-ID". */
  locale: string
  t: (key: Key, vars?: Vars) => string
  rich: (key: Key, nodes: Record<string, ReactNode>) => ReactNode
  /** Display label for a stored expense category; unknown (custom) categories are shown as stored. */
  cat: (category: string) => string
  /** Display label for a stored vehicle type or powertrain value. */
  vehicleType: (type: string) => string
  powertrain: (p: string) => string
  setLang: (l: Lang) => void
  toggle: () => void
}

function make(lang: Lang): I18n {
  const tr = (key: Key, vars?: Vars) => translate(lang, key, vars)
  const label = (prefix: string, value: string) => {
    const k = `${prefix}.${value}` as Key
    return k in en ? tr(k) : value
  }
  return {
    lang,
    locale: LOCALES[lang],
    t: tr,
    rich: (key, nodes) => richTranslate(lang, key, nodes),
    cat: (c) => label('cat', c),
    vehicleType: (v) => label('type', v),
    powertrain: (p) => label('power', p),
    setLang,
    toggle: () => setLang(LANGS[(LANGS.indexOf(lang) + 1) % LANGS.length]),
  }
}

/** Category label with the current language (for code outside React components). */
export const catLabel = (c: string) => make(current).cat(c)

const I18nContext = createContext<I18n>(make(current))

/** Re-renders the app instantly when the language changes (no reload). */
export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, set] = useState(current)
  useEffect(() => {
    listeners.add(set)
    set(current)
    return () => {
      listeners.delete(set)
    }
  }, [])
  const value = useMemo(() => make(lang), [lang])
  useEffect(() => {
    document.title = translate(lang, 'app.title')
  }, [lang])
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>
}

export const useT = () => useContext(I18nContext)
