import { useEffect, useMemo, useRef, useState } from 'react'
import type { CatalogoAnatomia, SeleccionAnatomica } from '../../lib/api'
import ojoImg from '../../assets/catalogo/ojo.png'
import corazonImg from '../../assets/catalogo/corazon.png'
import oidoImg from '../../assets/catalogo/oido.png'
import pulmonesImg from '../../assets/catalogo/pulmones.png'
import craneoImg from '../../assets/catalogo/craneo.png'
import iconoCandado from '../../assets/docente/candado.svg'

export type EstructuraCatalogo = CatalogoAnatomia['unidades'][number]['modelos'][number]['estructuras'][number]

export type ItemCatalogo = {
  clave: string
  modeloId: string | null
  nombre: string
  slug: string
  sistema: string
  imagen: string
  disponible: boolean
  versionActivo?: string
  revision?: string
  autor?: string
  licencia?: string
  estructuras: EstructuraCatalogo[]
}

const PLACEHOLDERS_UI: Omit<ItemCatalogo, 'disponible' | 'modeloId' | 'estructuras'>[] = [
  { clave: 'placeholder-corazon', nombre: 'Corazón', slug: 'corazon', sistema: 'Sistema cardiovascular', imagen: corazonImg },
  { clave: 'placeholder-oido', nombre: 'Oído', slug: 'oido', sistema: 'Sistema sensorial', imagen: oidoImg },
  { clave: 'placeholder-pulmones', nombre: 'Pulmones', slug: 'pulmones', sistema: 'Sistema respiratorio', imagen: pulmonesImg },
  { clave: 'placeholder-craneo', nombre: 'Cráneo', slug: 'craneo', sistema: 'Sistema óseo', imagen: craneoImg },
]

function normalizarTexto(valor: string): string {
  return valor.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()
}

function metadatosVisuales(slug: string, nombre: string): { sistema: string; imagen: string; claveCanon: string } {
  const norm = normalizarTexto(`${slug} ${nombre}`)
  if (norm.includes('ojo')) return { sistema: 'Sistema sensorial', imagen: ojoImg, claveCanon: 'ojo' }
  if (norm.includes('coraz')) return { sistema: 'Sistema cardiovascular', imagen: corazonImg, claveCanon: 'corazon' }
  if (norm.includes('oido')) return { sistema: 'Sistema sensorial', imagen: oidoImg, claveCanon: 'oido' }
  if (norm.includes('pulm') || norm.includes('respirat')) return { sistema: 'Sistema respiratorio', imagen: pulmonesImg, claveCanon: 'pulmones' }
  if (norm.includes('cran') || norm.includes('oseo')) return { sistema: 'Sistema óseo', imagen: craneoImg, claveCanon: 'craneo' }
  return { sistema: 'Anatomía general', imagen: ojoImg, claveCanon: normalizarTexto(slug || nombre) }
}

export function construirItemsCatalogo(catalogo: CatalogoAnatomia | null): ItemCatalogo[] {
  const reales: ItemCatalogo[] = []
  const clavesReales = new Set<string>()
  for (const unidad of catalogo?.unidades ?? []) {
    const meta = metadatosVisuales(unidad.slug, unidad.nombre)
    clavesReales.add(meta.claveCanon)
    for (const modelo of unidad.modelos) {
      reales.push({
        clave: modelo.id,
        modeloId: modelo.id,
        nombre: unidad.nombre,
        slug: unidad.slug,
        sistema: meta.sistema,
        imagen: meta.imagen,
        disponible: true,
        versionActivo: modelo.versionActivo,
        revision: modelo.revision,
        autor: modelo.autor,
        licencia: modelo.licencia,
        estructuras: [...modelo.estructuras].sort((a, b) => a.orden - b.orden),
      })
    }
  }
  const futuros: ItemCatalogo[] = PLACEHOLDERS_UI
    .filter(p => !clavesReales.has(p.slug))
    .map(p => ({ ...p, modeloId: null, disponible: false, estructuras: [] }))
  return [...reales, ...futuros]
}

function IconoModelos() {
  return <span className="anatomiaSubtituloIcono" aria-hidden="true">
    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 2 3 7l9 5 9-5-9-5Z" />
      <path d="m3 12 9 5 9-5" />
      <path d="m3 17 9 5 9-5" />
    </svg>
  </span>
}

function TarjetaModelo({
  item,
  seleccionado,
  onAlternar,
  compacta = false,
}: {
  item: ItemCatalogo
  seleccionado: boolean
  onAlternar: (modeloId: string) => void
  compacta?: boolean
}) {
  if (!item.disponible || !item.modeloId) {
    return <button
      type="button"
      className={`anatomiaCard bloqueada${compacta ? ' compacta' : ''}`}
      disabled
      aria-label={`${item.nombre}, ${item.sistema}, próximamente`}
    >
      <div className="anatomiaCardTop">
        <span className="anatomiaEstadoBadge futuro">Próximamente</span>
        <span className="anatomiaCardCandado" aria-hidden="true"><img src={iconoCandado} alt="" /></span>
      </div>
      <div className="anatomiaCardThumb">
        <img src={item.imagen} alt="" draggable="false" />
      </div>
      <div className="anatomiaCardInfo">
        <strong className="anatomiaCardNombre">{item.nombre}</strong>
        <span className="anatomiaCardSistema">{item.sistema}</span>
      </div>
    </button>
  }

  const modeloId = item.modeloId
  return <button
    type="button"
    className={`anatomiaCard disponible${seleccionado ? ' seleccionada' : ''}${compacta ? ' compacta' : ''}`}
    aria-pressed={seleccionado}
    aria-label={`${item.nombre}, ${item.sistema}, ${item.estructuras.length} estructuras${seleccionado ? ', seleccionado' : ''}`}
    onClick={() => onAlternar(modeloId)}
  >
    <div className="anatomiaCardTop">
      <span className={`anatomiaEstadoBadge ${seleccionado ? 'seleccionada' : 'disponible'}`}>
        {seleccionado ? 'Seleccionado' : 'Disponible'}
      </span>
      <span className={`anatomiaCardCheck${seleccionado ? ' activo' : ''}`} aria-hidden="true">
        {seleccionado ? '✓' : ''}
      </span>
    </div>
    <div className="anatomiaCardThumb">
      <img src={item.imagen} alt="" draggable="false" />
    </div>
    <div className="anatomiaCardInfo">
      <strong className="anatomiaCardNombre">{item.nombre}</strong>
      <span className="anatomiaCardMeta">{item.sistema} · {item.estructuras.length} est.</span>
    </div>
  </button>
}

export function PasoAnatomia({
  catalogo,
  errorCatalogo,
  reintentarCatalogo,
  items,
  selecciones,
  onCambiarSelecciones,
  onAbrirCatalogoCompleto,
}: {
  catalogo: CatalogoAnatomia | null
  errorCatalogo: string
  reintentarCatalogo: () => void
  items: ItemCatalogo[]
  selecciones: SeleccionAnatomica[]
  onCambiarSelecciones: (updater: (prev: SeleccionAnatomica[]) => SeleccionAnatomica[]) => void
  onAbrirCatalogoCompleto: () => void
}) {
  const [busqueda, setBusqueda] = useState('')
  const [sistema, setSistema] = useState('')
  const [expandidos, setExpandidos] = useState<Record<string, boolean>>({})
  const [busquedaEstructuras, setBusquedaEstructuras] = useState<Record<string, string>>({})

  const sistemas = useMemo(
    () => Array.from(new Set(items.map(i => i.sistema))).sort((a, b) => a.localeCompare(b, 'es')),
    [items],
  )

  const porModeloId = useMemo(() => {
    const mapa = new Map<string, ItemCatalogo>()
    for (const item of items) {
      if (item.modeloId) mapa.set(item.modeloId, item)
    }
    return mapa
  }, [items])

  const filtrados = useMemo(() => {
    const q = normalizarTexto(busqueda)
    return items.filter(item => {
      if (sistema && item.sistema !== sistema) return false
      if (!q) return true
      return normalizarTexto(item.nombre).includes(q) || normalizarTexto(item.sistema).includes(q)
    })
  }, [items, busqueda, sistema])

  const hayFiltro = Boolean(busqueda.trim() || sistema)
  const visibles = hayFiltro ? filtrados : filtrados.slice(0, 5)
  const disponiblesCount = items.filter(i => i.disponible).length
  const seleccionadosSet = useMemo(() => new Set(selecciones.map(s => s.modeloId)), [selecciones])

  useEffect(() => {
    setExpandidos(prev => {
      const claves = Object.keys(prev)
      if (!claves.some(id => !seleccionadosSet.has(id))) return prev
      const siguiente: Record<string, boolean> = {}
      for (const id of claves) {
        if (seleccionadosSet.has(id)) siguiente[id] = prev[id]
      }
      return siguiente
    })
    setBusquedaEstructuras(prev => {
      const claves = Object.keys(prev)
      if (!claves.some(id => !seleccionadosSet.has(id))) return prev
      const siguiente: Record<string, string> = {}
      for (const id of claves) {
        if (seleccionadosSet.has(id)) siguiente[id] = prev[id]
      }
      return siguiente
    })
  }, [seleccionadosSet])

  function alternarModelo(modeloId: string) {
    if (seleccionadosSet.has(modeloId)) {
      retirarModelo(modeloId)
      return
    }
    onCambiarSelecciones(prev => prev.some(s => s.modeloId === modeloId) ? prev : [...prev, { modeloId, estructuraIds: [] }])
  }

  function retirarModelo(modeloId: string) {
    onCambiarSelecciones(prev => prev.filter(s => s.modeloId !== modeloId))
    setExpandidos(prev => {
      if (!(modeloId in prev)) return prev
      const copia = { ...prev }
      delete copia[modeloId]
      return copia
    })
    setBusquedaEstructuras(prev => {
      if (!(modeloId in prev)) return prev
      const copia = { ...prev }
      delete copia[modeloId]
      return copia
    })
  }

  function alternarExpandido(modeloId: string) {
    setExpandidos(prev => ({ ...prev, [modeloId]: !prev[modeloId] }))
  }

  function alternarEstructura(modeloId: string, estructuraId: string) {
    onCambiarSelecciones(prev => prev.map(sel => {
      if (sel.modeloId !== modeloId) return sel
      const existe = sel.estructuraIds.includes(estructuraId)
      return {
        ...sel,
        estructuraIds: existe
          ? sel.estructuraIds.filter(id => id !== estructuraId)
          : [...sel.estructuraIds, estructuraId],
      }
    }))
  }

  function seleccionarTodas(modeloId: string, ids: string[]) {
    onCambiarSelecciones(prev => prev.map(sel => sel.modeloId === modeloId ? { ...sel, estructuraIds: [...ids] } : sel))
  }

  function deseleccionarTodas(modeloId: string) {
    onCambiarSelecciones(prev => prev.map(sel => sel.modeloId === modeloId ? { ...sel, estructuraIds: [] } : sel))
  }

  return <div className="cursosFormEtapa anatomiaPaso" role="region" aria-label="Paso 2: Anatomía">
    <div className="cursosFormPanelCabeza anatomiaPasoCabeza">
      <div>
        <h2>Paso 2 · Anatomía</h2>
        <p>Selecciona uno o más modelos disponibles y despliega cada modelo para elegir sus estructuras.</p>
      </div>
      <div className="anatomiaCabezaAcciones">
        <span className="anatomiaBadgeCantidad" aria-live="polite">
          {disponiblesCount} {disponiblesCount === 1 ? 'disponible' : 'disponibles'} · {selecciones.length} {selecciones.length === 1 ? 'seleccionado' : 'seleccionados'}
        </span>
        <button type="button" className="anatomiaVerCatalogo" onClick={onAbrirCatalogoCompleto}>
          Catálogo completo <span aria-hidden="true">→</span>
        </button>
      </div>
    </div>

    {errorCatalogo && <div className="docenteAlerta cursosFormAlerta anatomiaErrorFila" role="alert">
      <span>{errorCatalogo}</span>
      <button type="button" className="cursosEnlaceBoton" onClick={reintentarCatalogo}>Reintentar</button>
    </div>}

    {!catalogo && !errorCatalogo && <p className="docenteCarga" role="status">Cargando catálogo anatómico…</p>}

    {catalogo && <>
      <div className="anatomiaToolbar">
        <div className="anatomiaSubtitulo">
          <IconoModelos />
          <h3>Modelos anatómicos</h3>
        </div>
        <div className="anatomiaControles">
          <label className="anatomiaControlCampo">
            <span className="sr-only">Buscar modelo anatómico</span>
            <input
              type="search"
              value={busqueda}
              onChange={e => setBusqueda(e.target.value)}
              placeholder="Buscar modelo..."
              aria-label="Buscar modelo anatómico"
            />
          </label>
          <label className="anatomiaControlCampo">
            <span className="sr-only">Filtrar por sistema</span>
            <select
              value={sistema}
              onChange={e => setSistema(e.target.value)}
              aria-label="Filtrar por sistema"
            >
              <option value="">Todos los sistemas</option>
              {sistemas.map(s => <option key={s} value={s}>{s}</option>)}
            </select>
          </label>
        </div>
      </div>

      {visibles.length > 0 ? <div className="anatomiaGridCompacto" role="group" aria-label="Modelos anatómicos del catálogo">
        {visibles.map(item => <TarjetaModelo
          key={item.clave}
          item={item}
          compacta
          seleccionado={Boolean(item.modeloId && seleccionadosSet.has(item.modeloId))}
          onAlternar={alternarModelo}
        />)}
      </div> : <div className="anatomiaFiltroVacio" role="status">
        <p>Ningún modelo coincide con los filtros actuales.</p>
        <button type="button" className="cursosEnlaceBoton" onClick={() => { setBusqueda(''); setSistema('') }}>
          Limpiar filtros
        </button>
      </div>}

      <section className="anatomiaSeleccionados" aria-labelledby="anatomiaSeleccionadosTitulo">
        <div className="anatomiaSeleccionadosCabeza">
          <h3 id="anatomiaSeleccionadosTitulo">Modelos seleccionados y estructuras</h3>
          <span className="anatomiaNotaFuturos">Haz clic en un modelo seleccionado para desplegar sus estructuras.</span>
        </div>

        {selecciones.length === 0 ? <p className="anatomiaSeleccionVacia">
          Aún no has seleccionado modelos anatómicos. Haz clic en una tarjeta disponible o guarda y configúralo después.
        </p> : <ul className="anatomiaSeleccionLista">
          {selecciones.map(sel => {
            const item = porModeloId.get(sel.modeloId)
            const nombreModelo = item?.nombre ?? 'Modelo anatómico'
            const totalEstructuras = item?.estructuras.length ?? 0
            const cantidadSeleccionada = sel.estructuraIds.length
            const expandido = Boolean(expandidos[sel.modeloId])
            const panelId = `estructuras-panel-${sel.modeloId}`
            const filtroEst = busquedaEstructuras[sel.modeloId] ?? ''
            const filtroNorm = normalizarTexto(filtroEst)
            const estructurasFiltradas = (item?.estructuras ?? []).filter(e =>
              !filtroNorm || normalizarTexto(e.nombre).includes(filtroNorm) || normalizarTexto(e.meshKey).includes(filtroNorm),
            )
            const todasSeleccionadas = totalEstructuras > 0 && cantidadSeleccionada === totalEstructuras
            const tieneScrollEstructuras = estructurasFiltradas.length > 15

            return <li key={sel.modeloId} className={`anatomiaFila${expandido ? ' expandida' : ''}`}>
              <div className="anatomiaFilaCabeza">
                <button
                  type="button"
                  className="anatomiaFilaToggle"
                  aria-expanded={expandido}
                  aria-controls={panelId}
                  onClick={() => alternarExpandido(sel.modeloId)}
                >
                  <span className="anatomiaFilaThumb" aria-hidden="true">
                    <img src={item?.imagen ?? ojoImg} alt="" draggable="false" />
                  </span>
                  <span className="anatomiaFilaTexto">
                    <strong>{nombreModelo}</strong>
                    <small>{item ? item.sistema : 'Cargando…'}</small>
                  </span>
                  <span className="anatomiaFilaConteo" aria-live="polite">
                    {cantidadSeleccionada}/{totalEstructuras} estructuras
                  </span>
                  <span className={`anatomiaChevron${expandido ? ' abierto' : ''}`} aria-hidden="true">
                    <svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="m5 7.5 5 5 5-5" />
                    </svg>
                  </span>
                </button>
                <button
                  type="button"
                  className="anatomiaFilaRetirar"
                  onClick={() => retirarModelo(sel.modeloId)}
                  aria-label={`Retirar ${nombreModelo}`}
                >
                  Retirar
                </button>
              </div>

              {expandido && <div id={panelId} className="anatomiaFilaPanel">
                <div className="anatomiaFilaHerramientas">
                  <label className="anatomiaControlCampo anatomiaBuscarEstructura">
                    <span className="sr-only">Buscar estructura en {nombreModelo}</span>
                    <input
                      type="search"
                      value={filtroEst}
                      onChange={e => setBusquedaEstructuras(prev => ({ ...prev, [sel.modeloId]: e.target.value }))}
                      placeholder="Filtrar estructuras..."
                      aria-label={`Buscar estructura en ${nombreModelo}`}
                    />
                  </label>
                  <div className="anatomiaFilaBotones">
                    <button
                      type="button"
                      className="cursosEnlaceBoton"
                      disabled={todasSeleccionadas || totalEstructuras === 0}
                      onClick={() => seleccionarTodas(sel.modeloId, (item?.estructuras ?? []).map(e => e.id))}
                    >
                      Seleccionar todas
                    </button>
                    <button
                      type="button"
                      className="cursosEnlaceBoton"
                      disabled={cantidadSeleccionada === 0}
                      onClick={() => deseleccionarTodas(sel.modeloId)}
                    >
                      Ninguna
                    </button>
                  </div>
                </div>

                {estructurasFiltradas.length === 0 ? <p className="cursosFormNota">
                  No se encontraron estructuras para «{filtroEst}».
                </p> : <ul className={`anatomiaEstructurasGrid${tieneScrollEstructuras ? ' conScroll' : ''}`}>
                  {estructurasFiltradas.map(estructura => {
                    const marcada = sel.estructuraIds.includes(estructura.id)
                    return <li key={estructura.id}>
                      <label className={`cursosEstructura${marcada ? ' activa' : ''}`}>
                        <input
                          type="checkbox"
                          checked={marcada}
                          onChange={() => alternarEstructura(sel.modeloId, estructura.id)}
                        />
                        <span>{estructura.nombre}</span>
                      </label>
                    </li>
                  })}
                </ul>}
              </div>}
            </li>
          })}
        </ul>}
      </section>
    </>}
  </div>
}

export function CatalogoCompletoAnatomia({
  items,
  seleccionesActuales,
  onCambioSucio,
  onCancelar,
  onConfirmar,
}: {
  items: ItemCatalogo[]
  seleccionesActuales: SeleccionAnatomica[]
  onCambioSucio?: (sucio: boolean) => void
  onCancelar: () => void
  onConfirmar: (nuevas: SeleccionAnatomica[]) => void
}) {
  const respaldoEstructuras = useRef<Map<string, string[]>>(
    new Map(seleccionesActuales.map(s => [s.modeloId, [...s.estructuraIds]])),
  )
  const idsIniciales = useMemo(
    () => seleccionesActuales.map(s => s.modeloId).sort().join(','),
    [seleccionesActuales],
  )
  const [borrador, setBorrador] = useState<SeleccionAnatomica[]>(() =>
    seleccionesActuales.map(s => ({ modeloId: s.modeloId, estructuraIds: [...s.estructuraIds] })),
  )
  const [busqueda, setBusqueda] = useState('')
  const [sistema, setSistema] = useState('')
  const [disponibilidad, setDisponibilidad] = useState<'todos' | 'disponibles' | 'proximamente'>('todos')

  useEffect(() => {
    if (!onCambioSucio) return
    const actuales = borrador.map(s => s.modeloId).sort().join(',')
    onCambioSucio(actuales !== idsIniciales)
  }, [borrador, idsIniciales, onCambioSucio])

  const sistemas = useMemo(
    () => Array.from(new Set(items.map(i => i.sistema))).sort((a, b) => a.localeCompare(b, 'es')),
    [items],
  )

  const porModeloId = useMemo(() => {
    const mapa = new Map<string, ItemCatalogo>()
    for (const item of items) {
      if (item.modeloId) mapa.set(item.modeloId, item)
    }
    return mapa
  }, [items])

  const filtrados = useMemo(() => {
    const q = normalizarTexto(busqueda)
    return items.filter(item => {
      if (sistema && item.sistema !== sistema) return false
      if (disponibilidad === 'disponibles' && !item.disponible) return false
      if (disponibilidad === 'proximamente' && item.disponible) return false
      if (!q) return true
      return normalizarTexto(item.nombre).includes(q) || normalizarTexto(item.sistema).includes(q)
    })
  }, [items, busqueda, sistema, disponibilidad])

  const borradorSet = useMemo(() => new Set(borrador.map(s => s.modeloId)), [borrador])
  const hayFiltros = Boolean(busqueda.trim() || sistema || disponibilidad !== 'todos')

  function alternarEnBorrador(modeloId: string) {
    setBorrador(prev => {
      if (prev.some(s => s.modeloId === modeloId)) {
        return prev.filter(s => s.modeloId !== modeloId)
      }
      const previas = respaldoEstructuras.current.get(modeloId) ?? []
      return [...prev, { modeloId, estructuraIds: [...previas] }]
    })
  }

  return <section className="cursosFormPanel anatomiaCatalogoPanel" aria-label="Catálogo completo de modelos anatómicos">
    <div className="anatomiaCatalogoTop">
      <div className="anatomiaCatalogoTituloGrupo">
        <button type="button" className="cursosFormVolver" onClick={onCancelar}>
          ← Regresar a Anatomía
        </button>
        <div>
          <h2>Catálogo completo de modelos anatómicos</h2>
          <p>Selecciona o deselecciona modelos disponibles y confirma para aplicarlos al curso.</p>
        </div>
      </div>
      <div className="anatomiaCatalogoContadores" aria-live="polite">
        <span className="anatomiaBadgeCantidad">{filtrados.length} de {items.length}</span>
        <span className="anatomiaBadgeSeleccion">{borrador.length} {borrador.length === 1 ? 'seleccionado' : 'seleccionados'}</span>
      </div>
    </div>

    <div className="anatomiaCatalogoFiltros">
      <label className="anatomiaControlCampo anatomiaCatalogoBuscar">
        <span className="sr-only">Buscar por órgano o sistema</span>
        <input
          type="search"
          value={busqueda}
          onChange={e => setBusqueda(e.target.value)}
          placeholder="Buscar por órgano o sistema..."
          aria-label="Buscar por órgano o sistema"
        />
      </label>
      <label className="anatomiaControlCampo">
        <span className="sr-only">Sistema anatómico</span>
        <select value={sistema} onChange={e => setSistema(e.target.value)} aria-label="Sistema anatómico">
          <option value="">Todos los sistemas</option>
          {sistemas.map(s => <option key={s} value={s}>{s}</option>)}
        </select>
      </label>
      <label className="anatomiaControlCampo">
        <span className="sr-only">Disponibilidad</span>
        <select
          value={disponibilidad}
          onChange={e => setDisponibilidad(e.target.value as 'todos' | 'disponibles' | 'proximamente')}
          aria-label="Disponibilidad"
        >
          <option value="todos">Todos los estados</option>
          <option value="disponibles">Disponibles</option>
          <option value="proximamente">Próximamente</option>
        </select>
      </label>
      {hayFiltros && <button
        type="button"
        className="docenteBoton secundario anatomiaLimpiarFiltros"
        onClick={() => { setBusqueda(''); setSistema(''); setDisponibilidad('todos') }}
      >
        Limpiar filtros
      </button>}
    </div>

    <div className="anatomiaResumenBox" aria-live="polite">
      <span className="anatomiaResumenTitulo">Selección temporal ({borrador.length}):</span>
      {borrador.length === 0 ? <span className="anatomiaResumenVacio">
        Ningún modelo seleccionado. Haz clic en una tarjeta disponible.
      </span> : <ul className="anatomiaResumenChips">
        {borrador.map(sel => {
          const item = porModeloId.get(sel.modeloId)
          const nombre = item?.nombre ?? 'Modelo anatómico'
          return <li key={sel.modeloId} className="anatomiaChip">
            <img src={item?.imagen ?? ojoImg} alt="" aria-hidden="true" />
            <span>{nombre}</span>
            <small>{sel.estructuraIds.length}/{item?.estructuras.length ?? 0}</small>
            <button
              type="button"
              onClick={() => alternarEnBorrador(sel.modeloId)}
              aria-label={`Quitar ${nombre} de la selección`}
            >
              ×
            </button>
          </li>
        })}
      </ul>}
    </div>

    {filtrados.length > 0 ? <div className="anatomiaGridCompleto" role="group" aria-label="Todos los modelos del catálogo">
      {filtrados.map(item => <TarjetaModelo
        key={item.clave}
        item={item}
        compacta
        seleccionado={Boolean(item.modeloId && borradorSet.has(item.modeloId))}
        onAlternar={alternarEnBorrador}
      />)}
    </div> : <div className="anatomiaFiltroVacio" role="status">
      <p>No encontramos modelos anatómicos con los filtros seleccionados.</p>
      <button
        type="button"
        className="cursosEnlaceBoton"
        onClick={() => { setBusqueda(''); setSistema(''); setDisponibilidad('todos') }}
      >
        Restablecer filtros
      </button>
    </div>}

    <div className="cursosFormAcciones anatomiaCatalogoAcciones">
      <button type="button" className="docenteBoton secundario cursosFormBotonSecundario cursosFormCancelar" onClick={onCancelar}>
        Cancelar
      </button>
      <button type="button" className="docenteBoton cursosFormBotonPrimario" onClick={() => onConfirmar(borrador)}>
        Confirmar selección ({borrador.length})
      </button>
    </div>
  </section>
}
