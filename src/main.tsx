import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import { AuthGate } from './auth/AuthGate'
import { UpdateBanner } from './components/UpdateBanner'
import { I18nProvider } from './i18n'
import './index.css'

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <I18nProvider>
      <AuthGate>
        <App />
      </AuthGate>
      <UpdateBanner />
    </I18nProvider>
  </React.StrictMode>,
)
