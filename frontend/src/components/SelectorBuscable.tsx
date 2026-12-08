import { useCallback, useEffect, useId, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent as ReactKeyboardEvent } from 'react'
import { createPortal } from 'react-dom'
import './selector-buscable.css'

export type OpcionSelectorBuscable = {
  valor: string
  etiqueta: string
}

type Props = {
  id?: string
  valor: string
  opciones: OpcionSelectorBuscable[]
  etiquetaVacia: string
  etiquetaValorHistorico?: string | null
  deshabilitado?: boolean
  buscable?: boolean
  placeholderBusqueda?: string
  ariaLabel?: string
  onChange: (valor: string) => void
}

function normalizar(texto: string): string {
  return texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()
}

export function SelectorBuscable({
  id,
  valor,
  opciones,
  etiquetaVacia,
  etiquetaValorHistorico,
  deshabilitado = false,
  buscable = true,
  placeholderBusqueda = 'Buscar…',
  ariaLabel,
  onChange,
}: Props) {
  const autoId = useId()
  const listaId = `${id ?? autoId}-lista`
  const [abierto, setAbierto] = useState(false)
  const [devolverFoco, setDevolverFoco] = useState(false)
  const [busqueda, setBusqueda] = useState('')
  const [indiceActivo, setIndiceActivo] = useState(0)
  const [posicion, setPosicion] = useState<{
    top?: number
    bottom?: number
    left: number
    width: number
    maxHeight: number
  }>({ top: 0, left: 0, width: 260, maxHeight: 260 })

  const disparadorRef = useRef<HTMLButtonElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const buscadorRef = useRef<HTMLInputElement>(null)

  const opcionesCompletas = useMemo(() => {
    const lista: OpcionSelectorBuscable[] = [{ valor: '', etiqueta: etiquetaVacia }, ...opciones]
    if (valor && !lista.some(op => op.valor === valor)) {
      lista.push({
        valor,
        etiqueta: etiquetaValorHistorico?.trim() || 'Asociación conservada',
      })
    }
    return lista
  }, [opciones, etiquetaVacia, valor, etiquetaValorHistorico])

  const filtradas = useMemo(() => {
    const q = normalizar(busqueda)
    if (!q) return opcionesCompletas
    return opcionesCompletas.filter(op => normalizar(op.etiqueta).includes(q))
  }, [opcionesCompletas, busqueda])

  const etiquetaSeleccionada = useMemo(() => {
    const encontrada = opcionesCompletas.find(op => op.valor === valor)
    return encontrada ? encontrada.etiqueta : etiquetaVacia
  }, [opcionesCompletas, valor, etiquetaVacia])

  const mostrarBuscador = buscable && opcionesCompletas.length > 5

  useEffect(() => {
    if (!abierto) return

    const posicionar = () => {
      const rect = disparadorRef.current?.getBoundingClientRect()
      if (!rect) return
      const margen = 12
      const espacioInferior = window.innerHeight - rect.bottom - margen
      const espacioSuperior = rect.top - margen
      const abrirAbajo = espacioInferior >= 220 || espacioInferior >= espacioSuperior
      const disponible = abrirAbajo ? espacioInferior : espacioSuperior
      const maxHeight = Math.min(280, Math.max(140, disponible - 8))
      const width = Math.min(Math.max(rect.width, 220), window.innerWidth - margen * 2)
      const left = Math.min(Math.max(margen, rect.left), window.innerWidth - width - margen)

      if (abrirAbajo) {
        setPosicion({ top: rect.bottom + 6, left, width, maxHeight })
      } else {
        setPosicion({ bottom: window.innerHeight - rect.top + 6, left, width, maxHeight })
      }
    }

    posicionar()
    const raf = requestAnimationFrame(() => {
      if (mostrarBuscador) {
        buscadorRef.current?.focus()
      }
    })

    const alClickFuera = (ev: PointerEvent) => {
      const target = ev.target as Node
      if (disparadorRef.current?.contains(target) || panelRef.current?.contains(target)) return
      setAbierto(false)
    }

    const alEscape = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        ev.preventDefault()
        ev.stopPropagation()
        setAbierto(false)
        disparadorRef.current?.focus()
      }
    }

    document.addEventListener('pointerdown', alClickFuera, true)
    document.addEventListener('keydown', alEscape, true)
    window.addEventListener('resize', posicionar)
    window.addEventListener('scroll', posicionar, true)

    return () => {
      cancelAnimationFrame(raf)
      document.removeEventListener('pointerdown', alClickFuera, true)
      document.removeEventListener('keydown', alEscape, true)
      window.removeEventListener('resize', posicionar)
      window.removeEventListener('scroll', posicionar, true)
    }
  }, [abierto, mostrarBuscador])

  function abrir() {
    if (deshabilitado) return
    setDevolverFoco(false)
    setBusqueda('')
    const idx = Math.max(0, opcionesCompletas.findIndex(op => op.valor === valor))
    setIndiceActivo(idx)
    setAbierto(true)
  }

  useEffect(() => {
    if (!abierto && devolverFoco) {
      disparadorRef.current?.focus()
    }
  }, [abierto, devolverFoco])

  const seleccionar = useCallback((nuevoValor: string) => {
    onChange(nuevoValor)
    setDevolverFoco(true)
    setAbierto(false)
  }, [onChange])

  function manejarTeclado(ev: ReactKeyboardEvent) {
    if (!abierto) {
      if (ev.key === 'ArrowDown' || ev.key === 'Enter' || ev.key === ' ') {
        ev.preventDefault()
        abrir()
      }
      return
    }
    if (ev.key === 'ArrowDown') {
      ev.preventDefault()
      setIndiceActivo(actual => (filtradas.length === 0 ? 0 : (actual + 1) % filtradas.length))
    } else if (ev.key === 'ArrowUp') {
      ev.preventDefault()
      setIndiceActivo(actual => (filtradas.length === 0 ? 0 : (actual - 1 + filtradas.length) % filtradas.length))
    } else if (ev.key === 'Home') {
      ev.preventDefault()
      setIndiceActivo(0)
    } else if (ev.key === 'End') {
      ev.preventDefault()
      setIndiceActivo(Math.max(0, filtradas.length - 1))
    } else if (ev.key === 'Enter') {
      ev.preventDefault()
      const op = filtradas[indiceActivo]
      if (op) seleccionar(op.valor)
    }
  }

  const estiloPanel: CSSProperties = {
    left: `${posicion.left}px`,
    width: `${posicion.width}px`,
    maxHeight: `${posicion.maxHeight}px`,
    ...(posicion.top !== undefined ? { top: `${posicion.top}px` } : { bottom: `${posicion.bottom}px` }),
  }

  return (
    <div className="axSelWrap">
      <button
        ref={disparadorRef}
        id={id}
        type="button"
        role="combobox"
        aria-expanded={abierto}
        aria-haspopup="listbox"
        aria-controls={abierto ? listaId : undefined}
        aria-label={ariaLabel}
        disabled={deshabilitado}
        className={`axSelDisparador${abierto ? ' abierto' : ''}${!valor ? ' vacio' : ''}`}
        onClick={() => (abierto ? setAbierto(false) : abrir())}
        onKeyDown={manejarTeclado}
      >
        <span className="axSelValorTexto">{etiquetaSeleccionada}</span>
        <svg className="axSelChevron" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>

      {abierto && createPortal(
        <div
          ref={panelRef}
          className="axSelPanel"
          style={estiloPanel}
          onKeyDown={manejarTeclado}
        >
          {mostrarBuscador && (
            <div className="axSelBuscadorBox">
              <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <circle cx="11" cy="11" r="7" />
                <path d="m20 20-3.6-3.6" />
              </svg>
              <input
                ref={buscadorRef}
                type="search"
                className="axSelBuscadorInput"
                value={busqueda}
                placeholder={placeholderBusqueda}
                aria-label={placeholderBusqueda}
                onChange={ev => {
                  setBusqueda(ev.target.value)
                  setIndiceActivo(0)
                }}
              />
            </div>
          )}

          <ul id={listaId} role="listbox" className="axSelLista">
            {filtradas.length === 0 ? (
              <li className="axSelSinResultados" role="presentation">
                Sin coincidencias para tu búsqueda.
              </li>
            ) : (
              filtradas.map((op, idx) => {
                const elegida = op.valor === valor
                const activa = idx === indiceActivo
                return (
                  <li
                    key={op.valor || '__vacio__'}
                    role="option"
                    aria-selected={elegida}
                    className={`axSelOpcion${elegida ? ' elegida' : ''}${activa ? ' activa' : ''}`}
                    onMouseEnter={() => setIndiceActivo(idx)}
                    onMouseDown={ev => ev.preventDefault()}
                    onClick={() => seleccionar(op.valor)}
                  >
                    <span>{op.etiqueta}</span>
                    {elegida && <span className="axSelCheck" aria-hidden="true">✓</span>}
                  </li>
                )
              })
            )}
          </ul>
        </div>,
        document.body,
      )}
    </div>
  )
}
