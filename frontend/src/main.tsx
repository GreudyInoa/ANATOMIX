import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './app/App'
import { NotificacionesProvider } from './components/Notificaciones'
import './app/styles.css'
import './app/escritorio-original.css'
import './app/como-original.css'

const raiz = document.getElementById('root')
if (!raiz) throw new Error('Falta el contenedor principal de la interfaz.')

createRoot(raiz).render(
  <StrictMode>
    <NotificacionesProvider>
      <App />
    </NotificacionesProvider>
  </StrictMode>,
)
