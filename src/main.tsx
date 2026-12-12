import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import Admin from './Admin.tsx'

const chemin = window.location.pathname

let page = <App />
if (chemin === '/admin') {
  page = <Admin />
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>{page}</StrictMode>,
)