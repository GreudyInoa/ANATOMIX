import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import './notificaciones.css'

export type TipoNotificacion = 'exito' | 'error' | 'advertencia' | 'info'

export type OpcionesNotificacion = {
  mensaje: string
  tipo?: TipoNotificacion
  duracionMs?: number
  clave?: string
}

type NotificacionActiva = {
  id: string
  clave: string
  tipo: TipoNotificacion
  mensaje: string
  duracionMs: number
  saliendo: boolean
  version: number
}

type ContextoNotificaciones = {
  notificar: (opciones: OpcionesNotificacion) => string
  cerrar: (id: string) => void
  limpiar: () => void
}

const DURACION_PREDETERMINADA = 4000
const DURACION_SALIDA = 180
const MAX_VISIBLES = 4

const noopContexto: ContextoNotificaciones = {
  notificar: () => '',
  cerrar: () => undefined,
  limpiar: () => undefined,
}

const NotificacionesContext = createContext<ContextoNotificaciones>(noopContexto)

function IconoNotificacion({ tipo }: { tipo: TipoNotificacion }) {
  if (tipo === 'exito') {
    return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <path d="m9 12 2 2 4-4" />
    </svg>
  }
  if (tipo === 'error') {
    return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <path d="m15 9-6 6" />
      <path d="m9 9 6 6" />
    </svg>
  }
  if (tipo === 'advertencia') {
    return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0Z" />
      <path d="M12 9v4" />
      <path d="M12 17h.01" />
    </svg>
  }
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="12" cy="12" r="9" />
    <path d="M12 16v-4" />
    <path d="M12 8h.01" />
  </svg>
}

export function NotificacionesProvider({ children }: { children: ReactNode }) {
  const [lista, setLista] = useState<NotificacionActiva[]>([])
  const listaRef = useRef<NotificacionActiva[]>([])
  const timersAuto = useRef<Map<string, number>>(new Map())
  const timersSalida = useRef<Map<string, number>>(new Map())
  const contador = useRef(0)

  const actualizarLista = useCallback((siguiente: NotificacionActiva[]) => {
    listaRef.current = siguiente
    setLista(siguiente)
  }, [])

  const cancelarTimers = useCallback((id: string) => {
    const tAuto = timersAuto.current.get(id)
    if (tAuto !== undefined) {
      window.clearTimeout(tAuto)
      timersAuto.current.delete(id)
    }
    const tSal = timersSalida.current.get(id)
    if (tSal !== undefined) {
      window.clearTimeout(tSal)
      timersSalida.current.delete(id)
    }
  }, [])

  const cerrar = useCallback((id: string) => {
    const tAuto = timersAuto.current.get(id)
    if (tAuto !== undefined) {
      window.clearTimeout(tAuto)
      timersAuto.current.delete(id)
    }
    if (timersSalida.current.has(id)) return

    actualizarLista(listaRef.current.map(item => (item.id === id ? { ...item, saliendo: true } : item)))
    const tSal = window.setTimeout(() => {
      timersSalida.current.delete(id)
      actualizarLista(listaRef.current.filter(item => item.id !== id))
    }, DURACION_SALIDA)
    timersSalida.current.set(id, tSal)
  }, [actualizarLista])

  const programarCierre = useCallback((id: string, duracionMs: number) => {
    const previo = timersAuto.current.get(id)
    if (previo !== undefined) window.clearTimeout(previo)
    if (duracionMs <= 0) return
    const timer = window.setTimeout(() => {
      timersAuto.current.delete(id)
      cerrar(id)
    }, duracionMs)
    timersAuto.current.set(id, timer)
  }, [cerrar])

  const notificar = useCallback((opciones: OpcionesNotificacion) => {
    const mensaje = opciones.mensaje.trim()
    if (!mensaje) return ''
    const tipo: TipoNotificacion = opciones.tipo ?? 'info'
    const duracionMs = opciones.duracionMs ?? DURACION_PREDETERMINADA
    const clave = opciones.clave ?? `${tipo}:${mensaje}`

    const actual = listaRef.current
    const existente = actual.find(item => item.clave === clave && !item.saliendo)
    if (existente) {
      const siguiente = actual.map(item =>
        item.id === existente.id
          ? { ...item, mensaje, duracionMs, version: item.version + 1 }
          : item,
      )
      actualizarLista(siguiente)
      programarCierre(existente.id, duracionMs)
      return existente.id
    }

    contador.current += 1
    const idAsignado = `ax-toast-${contador.current}`
    const nueva: NotificacionActiva = {
      id: idAsignado,
      clave,
      tipo,
      mensaje,
      duracionMs,
      saliendo: false,
      version: 1,
    }
    let siguiente = [...actual, nueva]
    if (siguiente.length > MAX_VISIBLES) {
      const descartadas = siguiente.slice(0, siguiente.length - MAX_VISIBLES)
      descartadas.forEach(item => cancelarTimers(item.id))
      siguiente = siguiente.slice(siguiente.length - MAX_VISIBLES)
    }
    actualizarLista(siguiente)
    programarCierre(idAsignado, duracionMs)
    return idAsignado
  }, [actualizarLista, cancelarTimers, programarCierre])

  const limpiar = useCallback(() => {
    timersAuto.current.forEach(t => window.clearTimeout(t))
    timersAuto.current.clear()
    timersSalida.current.forEach(t => window.clearTimeout(t))
    timersSalida.current.clear()
    actualizarLista([])
  }, [actualizarLista])

  useEffect(() => () => {
    timersAuto.current.forEach(t => window.clearTimeout(t))
    timersAuto.current.clear()
    timersSalida.current.forEach(t => window.clearTimeout(t))
    timersSalida.current.clear()
  }, [])

  const valor = useMemo(() => ({ notificar, cerrar, limpiar }), [notificar, cerrar, limpiar])

  return <NotificacionesContext.Provider value={valor}>
    {children}
    <div className="axToastRegion" aria-label="Notificaciones">
      {lista.map(item => (
        <div
          key={item.id}
          className={`axToast axToast-${item.tipo}${item.saliendo ? ' saliendo' : ''}`}
          role={item.tipo === 'error' ? 'alert' : 'status'}
          aria-live={item.tipo === 'error' ? 'assertive' : 'polite'}
        >
          <span className="axToastIcono"><IconoNotificacion tipo={item.tipo} /></span>
          <p className="axToastMensaje">{item.mensaje}</p>
          <button
            type="button"
            className="axToastCerrar"
            aria-label="Cerrar notificación"
            onClick={() => cerrar(item.id)}
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
              <path d="M18 6 6 18" />
              <path d="m6 6 12 12" />
            </svg>
          </button>
          {item.duracionMs > 0 && (
            <span
              key={item.version}
              className="axToastProgreso"
              style={{ animationDuration: `${item.duracionMs}ms` }}
              aria-hidden="true"
            />
          )}
        </div>
      ))}
    </div>
  </NotificacionesContext.Provider>
}

export function useNotificaciones() {
  return useContext(NotificacionesContext)
}
