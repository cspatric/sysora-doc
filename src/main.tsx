import '@fontsource-variable/jetbrains-mono/index.css'
import '@fontsource-variable/sora/index.css'
import '@fontsource/instrument-sans/latin-400.css'
import '@fontsource/instrument-sans/latin-500.css'
import '@fontsource/instrument-sans/latin-600.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { App } from './App'
import { entryRedirect } from './i18n/preference'
import './styles/tokens.css'
import './styles/base.css'
import './styles/glass.css'
import './styles/header.css'
import './styles/layout.css'
import './styles/prose.css'
import './styles/components.css'
import './styles/landing.css'
import './styles/pitch.css'
import './styles/footer.css'
import './styles/setup.css'
import './styles/highlight.css'

const root = document.getElementById('root')
if (!root) throw new Error('The root element is missing from index.html')

const basename = import.meta.env.BASE_URL.replace(/\/$/, '')
const redirect = entryRedirect(window.location, basename)
if (redirect) window.history.replaceState(null, '', redirect)

createRoot(root).render(
  <StrictMode>
    <BrowserRouter basename={basename}>
      <App />
    </BrowserRouter>
  </StrictMode>,
)
