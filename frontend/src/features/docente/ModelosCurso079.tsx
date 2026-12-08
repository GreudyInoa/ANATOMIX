import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import type { CatalogoAnatomia, SeleccionAnatomica } from '../../lib/api'
import type { ItemCatalogo } from './AnatomiaCurso'

type Props = {
  catalogo: CatalogoAnatomia | null
  errorCatalogo: string
  reintentarCatalogo: () => void
  items: ItemCatalogo[]
  selecciones: SeleccionAnatomica[]
  onCambiarSelecciones: (updater: (prev: SeleccionAnatomica[]) => SeleccionAnatomica[]) => void
  protegido?: boolean
  onAccionBloqueada?: () => void
}

const normalizar = (texto: string) => texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

export function ModelosCurso079({ catalogo, errorCatalogo, reintentarCatalogo, items, selecciones, onCambiarSelecciones, protegido = false, onAccionBloqueada }: Props) {
  const [abierto, setAbierto] = useState(false)
  const [busqueda, setBusqueda] = useState('')
  const [sistema, setSistema] = useState('')
  const [limite, setLimite] = useState(30)
  const [posicion, setPosicion] = useState({ top: 12, right: 12, maxHeight: 480 })
  const contenedor = useRef<HTMLDivElement>(null)
  const buscador = useRef<HTMLInputElement>(null)
  const disparador = useRef<HTMLButtonElement>(null)
  const porId = useMemo(() => new Map(items.filter(item => item.modeloId).map(item => [item.modeloId, item])), [items])
  const sistemas = useMemo(() => [...new Set(items.map(item => item.sistema))].sort((a, b) => a.localeCompare(b, 'es')), [items])
  const seleccionados = useMemo(() => new Set(selecciones.map(item => item.modeloId)), [selecciones])
  const filtrados = useMemo(() => items.filter(item => (!sistema || item.sistema === sistema) && (!busqueda || normalizar(`${item.nombre} ${item.sistema}`).includes(normalizar(busqueda)))), [items, busqueda, sistema])

  useEffect(() => {
    if (!abierto) return
    const posicionar = () => {
      const rect = disparador.current?.getBoundingClientRect()
      if (!rect) return
      const espacioInferior = window.innerHeight - rect.bottom - 20
      const espacioSuperior = rect.top - 20
      const colocarAbajo = espacioInferior >= 260 || espacioInferior >= espacioSuperior
      const maxHeight = Math.min(480, Math.max(180, colocarAbajo ? espacioInferior : espacioSuperior))
      setPosicion({
        top: colocarAbajo ? rect.bottom + 8 : Math.max(12, rect.top - 8 - maxHeight),
        right: Math.max(12, window.innerWidth - rect.right),
        maxHeight,
      })
    }
    posicionar()
    buscador.current?.focus()
    const cerrar = (evento: KeyboardEvent) => {
      if (evento.key === 'Escape') {
        setAbierto(false)
        disparador.current?.focus()
      }
    }
    const clickFuera = (evento: PointerEvent) => {
      if (contenedor.current && !contenedor.current.contains(evento.target as Node)) setAbierto(false)
    }
    document.addEventListener('keydown', cerrar)
    document.addEventListener('pointerdown', clickFuera)
    window.addEventListener('resize', posicionar)
    window.addEventListener('scroll', posicionar, true)
    return () => {
      document.removeEventListener('keydown', cerrar)
      document.removeEventListener('pointerdown', clickFuera)
      window.removeEventListener('resize', posicionar)
      window.removeEventListener('scroll', posicionar, true)
    }
  }, [abierto])

  function alternar(item: ItemCatalogo) {
    if (!item.modeloId || !item.disponible) return
    const modeloId = item.modeloId
    onCambiarSelecciones(prev => prev.some(sel => sel.modeloId === modeloId)
      ? prev.filter(sel => sel.modeloId !== modeloId)
      : [...prev, { modeloId, estructuraIds: item.estructuras.map(estructura => estructura.id) }])
  }

  return <div className="editorModelos" role="region" aria-label="Modelos anatómicos del curso">
    <div className="editorModelosEncabezado">
      <div><h2>Modelos anatómicos</h2><p>Elige los modelos que formarán parte del curso.</p></div>
      <div className="editorModeloSelector" ref={contenedor}>
        <button
          ref={disparador}
          type="button"
          className={`docenteBoton editorModeloAgregar${protegido ? ' accionBloqueadaInfo' : ''}`}
          aria-expanded={protegido ? false : abierto}
          aria-controls={protegido ? undefined : 'editorCatalogoModelos'}
          aria-disabled={protegido ? 'true' : undefined}
          onClick={() => {
            if (protegido) {
              onAccionBloqueada?.()
              return
            }
            setAbierto(valor => !valor)
          }}
        >＋ Añadir modelo</button>
        {abierto && <div id="editorCatalogoModelos" className="editorCatalogoModelos" role="dialog" aria-label="Añadir modelo anatómico" style={{ '--catalogo-top': `${posicion.top}px`, '--catalogo-right': `${posicion.right}px`, '--catalogo-max-height': `${posicion.maxHeight}px` } as CSSProperties}>
          <button type="button" className="editorCatalogoCerrar" aria-label="Cerrar selector" onClick={() => { setAbierto(false); disparador.current?.focus() }}>×</button>
          <label className="editorCatalogoBuscar"><span className="sr-only">Buscar modelo</span><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 5 5"/></svg><input ref={buscador} type="search" value={busqueda} onChange={evento => { setBusqueda(evento.target.value); setLimite(30) }} placeholder="Buscar modelo..." /></label>
          <label className="sr-only" htmlFor="editorSistema">Sistema corporal</label>
          <select id="editorSistema" className="axSelectControl" value={sistema} onChange={evento => { setSistema(evento.target.value); setLimite(30) }}><option value="">Todos los sistemas</option>{sistemas.map(valor => <option key={valor} value={valor}>{valor}</option>)}</select>
          <div className="editorCatalogoLista" role="group" aria-label="Catálogo de modelos">
            {filtrados.slice(0, limite).map(item => <button key={item.clave} type="button" className={`editorCatalogoItem${item.modeloId && seleccionados.has(item.modeloId) ? ' elegido' : ''}`} disabled={!item.disponible} aria-pressed={Boolean(item.modeloId && seleccionados.has(item.modeloId))} onClick={() => alternar(item)}>
              <img src={item.imagen} alt="" /><span className="editorCatalogoTexto"><strong>{item.nombre}</strong><small>{item.sistema}</small></span><span className={`editorCatalogoMarca${item.disponible ? '' : ' futuro'}`} aria-hidden="true">{item.disponible ? (item.modeloId && seleccionados.has(item.modeloId) ? '✓' : '') : 'Próximamente'}</span>
            </button>)}
            {filtrados.length === 0 && <p className="editorCatalogoVacio">No hay modelos para esta búsqueda.</p>}
            {filtrados.length > limite && <button type="button" className="editorCatalogoMas" onClick={() => setLimite(valor => valor + 30)}>Ver más modelos</button>}
          </div>
        </div>}
      </div>
    </div>
    {errorCatalogo && <p className="docenteAlerta" role="alert">{errorCatalogo} <button type="button" className="cursosEnlaceBoton" onClick={reintentarCatalogo}>Reintentar</button></p>}
    {!catalogo && !errorCatalogo && <p className="docenteCarga" role="status">Cargando catálogo anatómico…</p>}
    {catalogo && (selecciones.length ? <ul className="editorModelosLista">{selecciones.map(sel => {
      const item = porId.get(sel.modeloId)
      return <li key={sel.modeloId} className="editorModeloFila"><div className="editorModeloImagen">{item?.imagen && <img src={item.imagen} alt="" />}</div><div className="editorModeloDatos"><div className="editorModeloTitulo"><div><h3>{item?.nombre ?? 'Modelo anatómico'}</h3><p>{item?.sistema ?? 'Modelo del curso'}</p></div><button type="button" className={protegido ? 'accionBloqueadaInfo' : undefined} aria-disabled={protegido ? 'true' : undefined} aria-label={`Retirar ${item?.nombre ?? 'modelo anatómico'}`} title={protegido ? 'Modelo bloqueado por protección académica' : 'Retirar modelo'} onClick={() => { if (protegido) { onAccionBloqueada?.(); return } onCambiarSelecciones(prev => prev.filter(actual => actual.modeloId !== sel.modeloId)) }}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3m3 0-1 13H7L6 7m4 4v6m4-6v6" /></svg></button></div><span className="editorModeloIncluido">✓ Modelo incluido en el curso</span><ul className="editorModeloBeneficios"><li>Visualización completa del modelo</li><li>Exploración libre para el estudiante</li><li>Disponible para actividades y examen final</li></ul></div></li>
    })}</ul> : <p className="editorModelosVacio">Aún no has añadido modelos a este curso.</p>)}
  </div>
}
