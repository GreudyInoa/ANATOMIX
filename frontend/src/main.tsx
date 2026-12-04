import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './app/App'
import './app/styles.css'
import './app/escritorio-original.css'
import './app/como-original.css'

const raiz = document.getElementById('root')
if (!raiz) throw new Error('Falta el contenedor principal de la interfaz.')

createRoot(raiz).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
