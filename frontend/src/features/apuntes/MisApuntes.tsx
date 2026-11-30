import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { createPortal } from 'react-dom'
import { api, ApiError, type Apunte, type ApunteIn, type Pagina } from '../../lib/api'
import { extraerTextoPlanoApunte, sanitizarHtmlApunte } from './sanitizarHtmlApunte'
import './mis-apuntes.css'

export const CATEGORIAS_ANATOMICAS = [
  'Ojo humano',
  'Corazón',
  'Oído',
  'Sistema respiratorio',
  'Sistema óseo',
  'Sistema nervioso',
  'Sistema digestivo',
  'Anatomía general',
] as const

const CLAVE_BORRADOR_EXPLORADOR = 'anatomix-apunte-contextual'

export function prepararApunteDesdeExplorador(datos: {
  titulo: string
  categoriaAnatomica: string
  contenido?: string
}) {
  sessionStorage.setItem(CLAVE_BORRADOR_EXPLORADOR, JSON.stringify(datos))
}

const textoError = (error: unknown) => error instanceof Error ? error.message : 'No se pudo completar la operación.'
const fechaCorta = (valor: string | null) => valor
  ? new Intl.DateTimeFormat('es-CL', { dateStyle: 'medium', timeZone: 'America/Santiago' }).format(new Date(valor))
  : '—'

type ModoPanel = 'crear' | 'ver' | 'editar'
type ModalEstado =
  | { tipo: 'cerrado' }
  | { tipo: 'guardado'; apunte: Apunte; esEdicion: boolean }
  | { tipo: 'confirmar_eliminar'; apunte: Apunte }
  | { tipo: 'eliminado' }

export function MisApuntes() {
  const [modo, setModo] = useState<ModoPanel>('crear')
  const [seleccionado, setSeleccionado] = useState<Apunte | null>(null)
  const [titulo, setTitulo] = useState('')
  const [contenidoHtml, setContenidoHtml] = useState('')
  const [categoria, setCategoria] = useState('')
  const [estiloBloque, setEstiloBloque] = useState('p')
  const [formatosActivos, setFormatosActivos] = useState({ bold: false, italic: false, underline: false, ul: false, ol: false })

  const [vistaPapelera, setVistaPapelera] = useState(false)
  const [busqueda, setBusqueda] = useState('')
  const [busquedaAplicada, setBusquedaAplicada] = useState('')
  const [filtroCat, setFiltroCat] = useState('')
  const [numero, setNumero] = useState(0)
  const [categoriasConNotas, setCategoriasConNotas] = useState<string[]>([])

  const [pagina, setPagina] = useState<Pagina<Apunte> | null>(null)
  const [cargando, setCargando] = useState(true)
  const [errorLista, setErrorLista] = useState('')
  const [errorEditor, setErrorEditor] = useState('')
  const [guardando, setGuardando] = useState(false)
  const [eliminando, setEliminando] = useState(false)
  const [modal, setModal] = useState<ModalEstado>({ tipo: 'cerrado' })

  const editorRef = useRef<HTMLDivElement>(null)

  const sincronizarEditorDom = useCallback((htmlSeguro: string) => {
    const el = editorRef.current
    if (el && el.innerHTML !== htmlSeguro) {
      el.innerHTML = htmlSeguro
    }
  }, [])

  useEffect(() => {
    const crudo = sessionStorage.getItem(CLAVE_BORRADOR_EXPLORADOR)
    if (!crudo) return
    sessionStorage.removeItem(CLAVE_BORRADOR_EXPLORADOR)
    try {
      const borrador = JSON.parse(crudo) as { titulo?: string; categoriaAnatomica?: string; contenido?: string }
      setModo('crear')
      setSeleccionado(null)
      if (borrador.titulo) setTitulo(borrador.titulo)
      if (borrador.categoriaAnatomica) setCategoria(borrador.categoriaAnatomica)
      if (borrador.contenido) {
        const html = sanitizarHtmlApunte(borrador.contenido)
        setContenidoHtml(html)
        requestAnimationFrame(() => sincronizarEditorDom(html))
      }
    } catch {
      // Ignorar borrador mal formado
    }
  }, [sincronizarEditorDom])

  useEffect(() => {
    const t = setTimeout(() => {
      setBusquedaAplicada(busqueda.trim())
      setNumero(0)
    }, 240)
    return () => clearTimeout(t)
  }, [busqueda])

  const actualizarCategoriasDesdeItems = useCallback((items: Apunte[]) => {
    const presentes = new Set<string>()
    for (const item of items) {
      if (item.categoriaAnatomica?.trim()) presentes.add(item.categoriaAnatomica.trim())
    }
    const conocidas = CATEGORIAS_ANATOMICAS.filter(c => presentes.has(c))
    const extras = Array.from(presentes)
      .filter(c => !(CATEGORIAS_ANATOMICAS as readonly string[]).includes(c))
      .sort((a, b) => a.localeCompare(b, 'es'))
    setCategoriasConNotas([...conocidas, ...extras])
  }, [])

  const refrescarCategoriasActivas = useCallback(async () => {
    try {
      const todas = await api<Pagina<Apunte>>('/api/me/apuntes?page=0&size=50&sort=actualizadoEn,desc&eliminados=false')
      actualizarCategoriasDesdeItems(todas.items)
    } catch {
      // Mantiene las categorías previas si falla la actualización secundaria
    }
  }, [actualizarCategoriasDesdeItems])

  const cargarApuntes = useCallback(async () => {
    setCargando(true)
    setErrorLista('')
    const params = new URLSearchParams({
      page: String(numero),
      size: '20',
      sort: 'actualizadoEn,desc',
      eliminados: String(vistaPapelera),
    })
    if (busquedaAplicada) params.set('q', busquedaAplicada)
    if (!vistaPapelera && filtroCat) params.set('categoria', filtroCat)
    try {
      const datos = await api<Pagina<Apunte>>(`/api/me/apuntes?${params.toString()}`)
      setPagina(datos)
      if (!vistaPapelera && !filtroCat && !busquedaAplicada && numero === 0) {
        actualizarCategoriasDesdeItems(datos.items)
      }
    } catch (fallo) {
      setErrorLista(textoError(fallo))
    } finally {
      setCargando(false)
    }
  }, [numero, vistaPapelera, busquedaAplicada, filtroCat, actualizarCategoriasDesdeItems])

  useEffect(() => {
    void cargarApuntes()
  }, [cargarApuntes])

  useEffect(() => {
    void refrescarCategoriasActivas()
  }, [refrescarCategoriasActivas])

  useEffect(() => {
    if (modal.tipo === 'cerrado') return
    const alEscape = (evento: KeyboardEvent) => {
      if (evento.key === 'Escape' && !eliminando) setModal({ tipo: 'cerrado' })
    }
    document.addEventListener('keydown', alEscape)
    return () => document.removeEventListener('keydown', alEscape)
  }, [modal.tipo, eliminando])

  const actualizarEstadoFormato = useCallback(() => {
    if (modo === 'ver') return
    try {
      const bloque = (document.queryCommandValue('formatBlock') || 'p').toLowerCase().replace(/[<>]/g, '')
      setEstiloBloque(['h2', 'h3', 'h4'].includes(bloque) ? bloque : 'p')
      setFormatosActivos({
        bold: document.queryCommandState('bold'),
        italic: document.queryCommandState('italic'),
        underline: document.queryCommandState('underline'),
        ul: document.queryCommandState('insertUnorderedList'),
        ol: document.queryCommandState('insertOrderedList'),
      })
    } catch {
      // Compatibilidad con navegadores sin queryCommandState
    }
  }, [modo])

  function aplicarComando(comando: string, valor?: string) {
    if (modo === 'ver') return
    editorRef.current?.focus()
    document.execCommand(comando, false, valor)
    if (editorRef.current) {
      setContenidoHtml(sanitizarHtmlApunte(editorRef.current.innerHTML))
    }
    actualizarEstadoFormato()
  }

  function aplicarEstiloBloque(tag: string) {
    setEstiloBloque(tag)
    aplicarComando('formatBlock', `<${tag}>`)
  }

  function iniciarNuevaNota() {
    setVistaPapelera(false)
    setModo('crear')
    setSeleccionado(null)
    setTitulo('')
    setContenidoHtml('')
    setCategoria(filtroCat && filtroCat !== 'SIN_CATEGORIA' ? filtroCat : '')
    setErrorEditor('')
    requestAnimationFrame(() => sincronizarEditorDom(''))
  }

  function abrirApunte(apunte: Apunte, paraEditar = false) {
    const htmlSeguro = sanitizarHtmlApunte(apunte.contenido)
    setSeleccionado(apunte)
    setTitulo(apunte.titulo)
    setContenidoHtml(htmlSeguro)
    setCategoria(apunte.categoriaAnatomica ?? '')
    setErrorEditor('')
    setModo(paraEditar ? 'editar' : 'ver')
    requestAnimationFrame(() => sincronizarEditorDom(htmlSeguro))
  }

  async function guardarFormulario(evento: FormEvent) {
    evento.preventDefault()
    if (guardando || modo === 'ver') return
    setErrorEditor('')

    const htmlActual = editorRef.current ? sanitizarHtmlApunte(editorRef.current.innerHTML) : sanitizarHtmlApunte(contenidoHtml)
    if (!titulo.trim()) {
      setErrorEditor('Ingresa un título para tu nota.')
      return
    }
    if (!extraerTextoPlanoApunte(htmlActual)) {
      setErrorEditor('Escribe el contenido de tu nota antes de guardar.')
      return
    }

    setGuardando(true)
    try {
      const payload: ApunteIn = {
        titulo: titulo.trim(),
        contenido: htmlActual,
        categoriaAnatomica: categoria || null,
        estructuraId: seleccionado?.estructuraId ?? null,
        version: modo === 'editar' && seleccionado ? seleccionado.version : undefined,
      }
      const esEdicion = modo === 'editar' && Boolean(seleccionado)
      const resultado = esEdicion && seleccionado
        ? await api<Apunte>(`/api/me/apuntes/${seleccionado.id}`, { method: 'PUT', body: JSON.stringify(payload) })
        : await api<Apunte>('/api/me/apuntes', { method: 'POST', body: JSON.stringify(payload) })

      setSeleccionado(resultado)
      setContenidoHtml(sanitizarHtmlApunte(resultado.contenido))
      setModo('ver')
      setModal({ tipo: 'guardado', apunte: resultado, esEdicion })
      await Promise.all([cargarApuntes(), refrescarCategoriasActivas()])
    } catch (fallo) {
      setErrorEditor(fallo instanceof ApiError && fallo.status === 409
        ? 'El apunte cambió en otra sesión. Recarga y vuelve a guardar.'
        : textoError(fallo))
    } finally {
      setGuardando(false)
    }
  }

  async function confirmarEliminacion() {
    if (modal.tipo !== 'confirmar_eliminar' || eliminando) return
    setEliminando(true)
    try {
      await api(`/api/me/apuntes/${modal.apunte.id}?version=${modal.apunte.version}`, { method: 'DELETE' })
      setModal({ tipo: 'eliminado' })
      if (seleccionado?.id === modal.apunte.id) {
        setSeleccionado(null)
        setModo('crear')
        setTitulo('')
        setContenidoHtml('')
        setCategoria('')
        requestAnimationFrame(() => sincronizarEditorDom(''))
      }
      await Promise.all([cargarApuntes(), refrescarCategoriasActivas()])
    } catch (fallo) {
      setErrorEditor(textoError(fallo))
      setModal({ tipo: 'cerrado' })
    } finally {
      setEliminando(false)
    }
  }

  async function restaurarApunte(apunte: Apunte) {
    try {
      const restaurado = await api<Apunte>(`/api/me/apuntes/${apunte.id}/restaurar?version=${apunte.version}`, { method: 'POST' })
      setVistaPapelera(false)
      abrirApunte(restaurado, false)
      await Promise.all([cargarApuntes(), refrescarCategoriasActivas()])
    } catch (fallo) {
      setErrorLista(textoError(fallo))
    }
  }

  const hayApuntes = (pagina?.items.length ?? 0) > 0
  const mostrarBtnNuevaNota = hayApuntes || modo !== 'crear' || vistaPapelera
  const esLectura = modo === 'ver'
  const textoContenidoVisible = extraerTextoPlanoApunte(contenidoHtml)

  return <section className="apViewport" aria-label="Mis apuntes personales">
    <div className="apCurvaDecorativa izq" aria-hidden="true" />
    <div className="apCurvaDecorativa der" aria-hidden="true" />

    <div className="apContenedor">
      <header className="apHeader">
        <div className="apHeaderIzq">
          <div className="apIconoHero" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z" />
              <polyline points="14 2 14 8 20 8" />
              <line x1="8" y1="13" x2="16" y2="13" />
              <line x1="8" y1="17" x2="13" y2="17" />
            </svg>
          </div>
          <span className="apSepVertical" aria-hidden="true" />
          <div>
            <h1>Mis apuntes</h1>
            <p>Organiza lo que aprendes, a tu ritmo.</p>
          </div>
        </div>

        <div className="apHeaderDer">
          <button
            type="button"
            className={`apPapeleraBtn${vistaPapelera ? ' activa' : ''}`}
            title={vistaPapelera ? 'Ver apuntes activos' : 'Papelera de apuntes eliminados'}
            onClick={() => { setVistaPapelera(v => !v); setNumero(0) }}
          >
            <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <polyline points="3 6 5 6 21 6" />
              <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6" />
              <path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
            </svg>
            <span>{vistaPapelera ? 'Ver activos' : 'Papelera'}</span>
          </button>

          {mostrarBtnNuevaNota && (
            <button type="button" className="apBtnVioleta" onClick={iniciarNuevaNota}>
              <span aria-hidden="true">+</span> Nueva nota
            </button>
          )}
        </div>
      </header>

      <div className="apPanelesGrid">
        <aside className="apPanelIzq" aria-label="Categorías y listado de apuntes">
          <div className="apBuscarWrap">
            <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <circle cx="11" cy="11" r="7" />
              <line x1="20" y1="20" x2="16.65" y2="16.65" />
            </svg>
            <input
              type="search"
              className="apBuscarInput"
              aria-label="Buscar apuntes"
              value={busqueda}
              onChange={e => setBusqueda(e.target.value)}
              placeholder="Buscar apuntes…"
            />
          </div>

          {!vistaPapelera && (
            <div className="apCategoriasBloque">
              <div className="apCatHeader">
                <h2>Categorías</h2>
              </div>
              <ul className="apCatLista">
                <li>
                  <button
                    type="button"
                    className={`apCatBtn${filtroCat === '' ? ' activa' : ''}`}
                    onClick={() => { setFiltroCat(''); setNumero(0) }}
                  >
                    <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
                      <rect x="3" y="3" width="7" height="7" rx="1.5" />
                      <rect x="14" y="3" width="7" height="7" rx="1.5" />
                      <rect x="3" y="14" width="7" height="7" rx="1.5" />
                      <rect x="14" y="14" width="7" height="7" rx="1.5" />
                    </svg>
                    <span>Todas</span>
                  </button>
                </li>
                {categoriasConNotas.map(cat => (
                  <li key={cat}>
                    <button
                      type="button"
                      className={`apCatBtn${filtroCat === cat ? ' activa' : ''}`}
                      onClick={() => { setFiltroCat(cat); setNumero(0) }}
                    >
                      {cat === 'Ojo humano' ? (
                        <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
                          <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z" />
                          <circle cx="12" cy="12" r="3" />
                        </svg>
                      ) : (
                        <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
                          <circle cx="12" cy="12" r="7" />
                        </svg>
                      )}
                      <span>{cat}</span>
                    </button>
                  </li>
                ))}
                <li>
                  <button
                    type="button"
                    className={`apCatBtn${filtroCat === 'SIN_CATEGORIA' ? ' activa' : ''}`}
                    onClick={() => { setFiltroCat('SIN_CATEGORIA'); setNumero(0) }}
                  >
                    <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
                      <path d="M20.59 13.41 13.42 20.58a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82Z" />
                      <line x1="7" y1="7" x2="7.01" y2="7" />
                    </svg>
                    <span>Sin categoría</span>
                  </button>
                </li>
              </ul>
            </div>
          )}

          {vistaPapelera && (
            <div className="apPapeleraAviso">
              <strong>Papelera de apuntes</strong>
              <span>Restaura notas eliminadas cuando las necesites.</span>
            </div>
          )}

          <div className="apListaScroll">
            {errorLista && <p className="estErrorCampo" role="alert">{errorLista}</p>}
            {cargando && !pagina && <p className="apEstadoNota">Cargando apuntes…</p>}

            {pagina && pagina.items.length === 0 && !cargando && (
              <div className="apVacioIzq">
                <svg className="apLibretaSvg" viewBox="0 0 88 96" width="74" height="80" fill="none" aria-hidden="true">
                  <ellipse cx="44" cy="88" rx="28" ry="5" fill="rgba(136, 62, 255, 0.25)" />
                  <g transform="rotate(-7 44 48)">
                    <rect x="18" y="14" width="52" height="68" rx="8" fill="#131c48" stroke="#9e5cff" strokeWidth="2.2" />
                    <path d="M27 10v9M38 10v9M49 10v9M60 10v9" stroke="#c084fc" strokeWidth="2.6" strokeLinecap="round" />
                    <line x1="28" y1="34" x2="58" y2="34" stroke="#7c8cc4" strokeWidth="2.2" strokeLinecap="round" />
                    <line x1="28" y1="45" x2="56" y2="45" stroke="#7c8cc4" strokeWidth="2.2" strokeLinecap="round" />
                    <line x1="28" y1="56" x2="52" y2="56" stroke="#7c8cc4" strokeWidth="2.2" strokeLinecap="round" />
                    <line x1="28" y1="67" x2="45" y2="67" stroke="#7c8cc4" strokeWidth="2.2" strokeLinecap="round" />
                  </g>
                </svg>
                <strong>
                  {vistaPapelera ? 'Papelera vacía.' : 'Todavía no hay apuntes guardados.'}
                </strong>
                <p>
                  {vistaPapelera
                    ? 'No tienes apuntes eliminados en este momento.'
                    : busquedaAplicada || filtroCat
                      ? 'No hay apuntes que coincidan con el filtro actual.'
                      : 'Crea tu primera nota y organiza tus ideas de aprendizaje.'}
                </p>
              </div>
            )}

            {pagina && pagina.items.length > 0 && (
              <ul className="apNotasLista">
                {pagina.items.map(item => {
                  const activa = seleccionado?.id === item.id && modo !== 'crear'
                  const extracto = extraerTextoPlanoApunte(item.contenido)
                  return (
                    <li key={item.id}>
                      {vistaPapelera ? (
                        <div className="apNotaFila papelera">
                          <div className="apNotaFilaTexto">
                            <strong>{item.titulo}</strong>
                            <span className="apNotaCat">Categoría: {item.categoriaAnatomica ?? 'Sin categoría'}</span>
                            <small>{fechaCorta(item.eliminadoEn)}</small>
                          </div>
                          <button
                            type="button"
                            className="estBtnSecundario estBtnChico"
                            onClick={() => void restaurarApunte(item)}
                          >
                            Restaurar
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          className={`apNotaFila${activa ? ' activa' : ''}`}
                          onClick={() => abrirApunte(item, false)}
                        >
                          <strong>{item.titulo}</strong>
                          <span className="apNotaCat">Categoría: {item.categoriaAnatomica ?? 'Sin categoría'}</span>
                          <small>{extracto.slice(0, 62) || fechaCorta(item.actualizadoEn)}</small>
                        </button>
                      )}
                    </li>
                  )
                })}
              </ul>
            )}

            {pagina && pagina.totalPages > 1 && (
              <div className="apPagMini">
                <button type="button" disabled={pagina.page === 0} onClick={() => setNumero(pagina.page - 1)}>‹</button>
                <span>{pagina.page + 1}/{pagina.totalPages}</span>
                <button type="button" disabled={pagina.page + 1 >= pagina.totalPages} onClick={() => setNumero(pagina.page + 1)}>›</button>
              </div>
            )}
          </div>
        </aside>

        <section className="apPanelDer" aria-label="Editor de apuntes">
          <form className="apEditorForm" onSubmit={guardarFormulario} noValidate>
            <div className="apEditorCabeza">
              <div className="apEditorTituloWrap">
                <span className="apIconoEditor" aria-hidden="true">
                  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M12 20h9" />
                    <path d="M16.5 3.5a2.12 2.12 0 1 1 3 3L7 19l-4 1 1-4Z" />
                  </svg>
                </span>
                <h2>
                  {modo === 'crear' ? 'Nueva nota' : modo === 'editar' ? 'Editar apunte' : (seleccionado?.titulo ?? 'Apunte')}
                </h2>
              </div>

              {modo === 'ver' && seleccionado && (
                <button
                  type="button"
                  className="apBtnEliminarTop"
                  onClick={() => setModal({ tipo: 'confirmar_eliminar', apunte: seleccionado })}
                >
                  Eliminar apunte
                </button>
              )}
            </div>

            <label className="apCampoLabel">
              <span>Título de la nota</span>
              <input
                type="text"
                className="apInputTitulo"
                value={titulo}
                readOnly={esLectura}
                onChange={e => { setTitulo(e.target.value); setErrorEditor('') }}
                placeholder="Ej: Resumen de una clase"
                maxLength={200}
              />
            </label>

            <div className={`apToolbar${esLectura ? ' soloLectura' : ''}`} role="toolbar" aria-label="Formato de texto">
              <button
                type="button"
                className={formatosActivos.bold ? 'activo' : ''}
                disabled={esLectura}
                title="Negrita (Ctrl+B)"
                onMouseDown={e => { e.preventDefault(); aplicarComando('bold') }}
              >
                <strong>B</strong>
              </button>
              <button
                type="button"
                className={formatosActivos.italic ? 'activo' : ''}
                disabled={esLectura}
                title="Cursiva (Ctrl+I)"
                onMouseDown={e => { e.preventDefault(); aplicarComando('italic') }}
              >
                <em>I</em>
              </button>
              <button
                type="button"
                className={formatosActivos.underline ? 'activo' : ''}
                disabled={esLectura}
                title="Subrayado (Ctrl+U)"
                onMouseDown={e => { e.preventDefault(); aplicarComando('underline') }}
              >
                <span style={{ textDecoration: 'underline' }}>U</span>
              </button>

              <span className="apToolSep" aria-hidden="true" />

              <button
                type="button"
                className={formatosActivos.ul ? 'activo' : ''}
                disabled={esLectura}
                title="Lista con viñetas"
                aria-label="Lista con viñetas"
                onMouseDown={e => { e.preventDefault(); aplicarComando('insertUnorderedList') }}
              >
                <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                  <line x1="9" y1="6" x2="20" y2="6" />
                  <line x1="9" y1="12" x2="20" y2="12" />
                  <line x1="9" y1="18" x2="20" y2="18" />
                  <circle cx="4.5" cy="6" r="1.2" fill="currentColor" />
                  <circle cx="4.5" cy="12" r="1.2" fill="currentColor" />
                  <circle cx="4.5" cy="18" r="1.2" fill="currentColor" />
                </svg>
              </button>
              <button
                type="button"
                className={formatosActivos.ol ? 'activo' : ''}
                disabled={esLectura}
                title="Lista numerada"
                aria-label="Lista numerada"
                onMouseDown={e => { e.preventDefault(); aplicarComando('insertOrderedList') }}
              >
                <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                  <line x1="10" y1="6" x2="20" y2="6" />
                  <line x1="10" y1="12" x2="20" y2="12" />
                  <line x1="10" y1="18" x2="20" y2="18" />
                  <path d="M4 6h1.5v4" />
                  <path d="M4 10h2" />
                  <path d="M6 18H4c0-1 2-2 2-3s-1-1.5-2-1" />
                </svg>
              </button>

              <span className="apToolSep" aria-hidden="true" />

              <select
                className="apEstiloSelect"
                aria-label="Estilo de texto"
                disabled={esLectura}
                value={estiloBloque}
                onChange={e => aplicarEstiloBloque(e.target.value)}
              >
                <option value="p">Normal</option>
                <option value="h2">Título principal</option>
                <option value="h3">Subtítulo</option>
                <option value="h4">Encabezado breve</option>
              </select>
            </div>

            <div className="apEditorAreaWrap">
              {esLectura ? (
                <div
                  className="apEditorArea lectura"
                  dangerouslySetInnerHTML={{ __html: sanitizarHtmlApunte(contenidoHtml) }}
                />
              ) : (
                <div
                  ref={editorRef}
                  className={`apEditorArea${!textoContenidoVisible ? ' vacio' : ''}`}
                  contentEditable
                  suppressContentEditableWarning
                  role="textbox"
                  aria-multiline="true"
                  aria-label="Contenido de la nota"
                  data-placeholder="Escribe aquí lo que aprendiste…"
                  onInput={() => {
                    if (editorRef.current) {
                      setContenidoHtml(sanitizarHtmlApunte(editorRef.current.innerHTML))
                      setErrorEditor('')
                    }
                  }}
                  onKeyUp={actualizarEstadoFormato}
                  onMouseUp={actualizarEstadoFormato}
                  onPaste={e => {
                    e.preventDefault()
                    const htmlPegado = e.clipboardData.getData('text/html')
                    const textoPegado = e.clipboardData.getData('text/plain')
                    const seguro = sanitizarHtmlApunte(htmlPegado || textoPegado)
                    document.execCommand('insertHTML', false, seguro)
                    if (editorRef.current) {
                      setContenidoHtml(sanitizarHtmlApunte(editorRef.current.innerHTML))
                    }
                  }}
                />
              )}
            </div>

            {errorEditor && <small className="estErrorCampo" role="alert">{errorEditor}</small>}

            <div className="apEditorPie">
              <label className="apCampoCatInferior">
                <span>Categoría anatómica (opcional)</span>
                <select
                  className="apSelectInferior"
                  disabled={esLectura}
                  value={categoria}
                  onChange={e => setCategoria(e.target.value)}
                >
                  <option value="">Sin categoría</option>
                  {CATEGORIAS_ANATOMICAS.map(cat => (
                    <option key={cat} value={cat}>{cat}</option>
                  ))}
                </select>
              </label>

              <div className="apPieAcciones">
                {modo === 'ver' && seleccionado && (
                  <button
                    type="button"
                    className="apBtnVioleta"
                    onClick={() => abrirApunte(seleccionado, true)}
                  >
                    <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                      <path d="M12 20h9" />
                      <path d="M16.5 3.5a2.12 2.12 0 1 1 3 3L7 19l-4 1 1-4Z" />
                    </svg>
                    Editar apunte
                  </button>
                )}

                {modo === 'editar' && seleccionado && (
                  <>
                    <button
                      type="button"
                      className="estBtnSecundario"
                      disabled={guardando}
                      onClick={() => abrirApunte(seleccionado, false)}
                    >
                      Cancelar
                    </button>
                    <button type="submit" className="apBtnVioleta" disabled={guardando}>
                      <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                        <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2Z" />
                        <polyline points="17 21 17 13 7 13 7 21" />
                        <polyline points="7 3 7 8 15 8" />
                      </svg>
                      {guardando ? 'Guardando…' : 'Guardar cambios'}
                    </button>
                  </>
                )}

                {modo === 'crear' && (
                  <button type="submit" className="apBtnVioleta" disabled={guardando}>
                    <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                      <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2Z" />
                      <polyline points="17 21 17 13 7 13 7 21" />
                      <polyline points="7 3 7 8 15 8" />
                    </svg>
                    {guardando ? 'Guardando…' : 'Guardar nota'}
                  </button>
                )}
              </div>
            </div>
          </form>
        </section>
      </div>
    </div>

    {modal.tipo === 'guardado' && createPortal(
      <div className="estModalFondo" role="presentation" onClick={e => { if (e.target === e.currentTarget) setModal({ tipo: 'cerrado' }) }}>
        <div className="estModalCaja apModalCentro" role="dialog" aria-modal="true" aria-labelledby="apModalGuardadoTit">
          <button type="button" className="apModalX" aria-label="Cerrar" onClick={() => setModal({ tipo: 'cerrado' })}>×</button>
          <span className="apModalIcono cian" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="10" />
              <path d="m9 12 2 2 4-4" />
            </svg>
          </span>
          <h2 id="apModalGuardadoTit">
            {modal.esEdicion ? 'Cambios guardados correctamente' : 'Apunte guardado correctamente'}
          </h2>
          <p>Tu apunte está disponible en Mis apuntes.</p>
          <button
            type="button"
            className="apBtnVioleta"
            onClick={() => {
              const ap = modal.apunte
              setModal({ tipo: 'cerrado' })
              abrirApunte(ap, false)
            }}
          >
            Ver apunte
          </button>
        </div>
      </div>,
      document.body,
    )}

    {modal.tipo === 'confirmar_eliminar' && createPortal(
      <div className="estModalFondo" role="presentation" onClick={e => { if (e.target === e.currentTarget && !eliminando) setModal({ tipo: 'cerrado' }) }}>
        <div className="estModalCaja apModalCentro" role="dialog" aria-modal="true" aria-labelledby="apModalElimTit">
          <button type="button" className="apModalX" aria-label="Cerrar" disabled={eliminando} onClick={() => setModal({ tipo: 'cerrado' })}>×</button>
          <span className="apModalIcono rojo" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="3 6 5 6 21 6" />
              <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6" />
              <path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
            </svg>
          </span>
          <h2 id="apModalElimTit">¿Eliminar este apunte?</h2>
          <p>
            Se quitará de tus apuntes activos y quedará disponible en la papelera si necesitas recuperarlo más adelante.
          </p>
          <div className="apModalBtns">
            <button type="button" className="estBtnSecundario" disabled={eliminando} onClick={() => setModal({ tipo: 'cerrado' })}>
              Cancelar
            </button>
            <button type="button" className="apBtnEliminarTop" disabled={eliminando} onClick={() => void confirmarEliminacion()}>
              {eliminando ? 'Eliminando…' : 'Eliminar apunte'}
            </button>
          </div>
        </div>
      </div>,
      document.body,
    )}

    {modal.tipo === 'eliminado' && createPortal(
      <div className="estModalFondo" role="presentation" onClick={e => { if (e.target === e.currentTarget) setModal({ tipo: 'cerrado' }) }}>
        <div className="estModalCaja apModalCentro" role="dialog" aria-modal="true" aria-labelledby="apModalElimOkTit">
          <button type="button" className="apModalX" aria-label="Cerrar" onClick={() => setModal({ tipo: 'cerrado' })}>×</button>
          <span className="apModalIcono cian" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="10" />
              <path d="m9 12 2 2 4-4" />
            </svg>
          </span>
          <h2 id="apModalElimOkTit">Apunte eliminado correctamente</h2>
          <p>La nota ya no aparece en tus apuntes activos.</p>
          <button type="button" className="apBtnVioleta" onClick={() => setModal({ tipo: 'cerrado' })}>
            Volver a Mis apuntes
          </button>
        </div>
      </div>,
      document.body,
    )}
  </section>
}
