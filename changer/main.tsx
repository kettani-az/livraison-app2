import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import Admin from './Admin.tsx'
import Livreur from './Livreur.tsx'
import Suivi from './Suivi.tsx'
import Boutique from './Boutique.tsx'

const chemin = window.location.pathname.replace(/\/$/, '')

let page = <App />
if (chemin === '/admin') page = <Admin />
if (chemin === '/suivi') page = <Suivi />
if (chemin === '/boutique') page = <Boutique />
if (chemin.startsWith('/livreur/')) page = <Livreur />

createRoot(document.getElementById('root')!).render(
  <StrictMode>{page}</StrictMode>,
)