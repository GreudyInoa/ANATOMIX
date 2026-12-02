import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import {
  ApiError,
  api,
  type CatalogoAnatomiaDocente,
  type FichaDocenteDetalle,
  type FichaDocenteResumen,
  type Pagina,
} from '../../lib/api'
import { extraerTextoPlanoApunte, sanitizarHtmlApunte } from '../apuntes/sanitizarHtmlApunte'

type Props = {
  inscripcionId: string
  estudianteNombre: string
  estudianteEmail: string
  cursoNombre: string
  inscripcionActiva: boolean
  onAvisoGlobal?: (mensaje: string) => void
  onSubmodalAbiertoChange?: (abierto: boolean) => void
}

const formatearFechaHora = (valor: string | null) => {
  if (!valor) return '—'
  const fecha = new Date(valor)
  return Number.isNaN(fecha.getTime())
    ? valor
    : new Intl.DateTimeFormat('es-CL', {
        dateStyle: 'medium',
        timeStyle: 'short',
        timeZone: 'America/Santiago',
      }).format(fecha)
}

const ETIQUETA_ACCION_AUDITORIA: Record<string, string> = {
  CREADA: 'Creada en borrador',
  EDITADA: 'Editada',
  PUBLICADA: 'Publicada al estudiante',
  DESPUBLICADA: 'Retirada a borrador',
  ELIMINADA_LOGICA: 'Enviada a papelera de fichas',
  RESTAURADA_BORRADOR: 'Restaurada como borrador',
}

function textoError(err: unknown): string {
  return err instanceof Error ? err.message : 'No se pudo completar la operación.'
}

export function FichasAsignadasSeccion({
  inscripcionId,
  estudianteNombre,
  estudianteEmail,
  cursoNombre,
  inscripcionActiva,
  onAvisoGlobal,
  onSubmodalAbiertoChange,
}: Props) {
  const [vista, setVista] = useState<'ACTIVAS' | 'PAPELERA'>('ACTIVAS')
  const [paginaActivas, setPaginaActivas] = useState<Pagina<FichaDocenteResumen> | null>(null)
  const [paginaEliminadas, setPaginaEliminadas] = useState<Pagina<FichaDocenteResumen> | null>(null)
  const [paginacion, setPaginacion] = useState<{ inscripcionId: string; activas: number; eliminadas: number }>({
    inscripcionId,
    activas: 0,
    eliminadas: 0,
  })
  const numPaginaActivas = paginacion.inscripcionId === inscripcionId ? paginacion.activas : 0
  const numPaginaEliminadas = paginacion.inscripcionId === inscripcionId ? paginacion.eliminadas : 0
  const activas = paginaActivas?.items ?? []
  const eliminadas = paginaEliminadas?.items ?? []
  const totalActivas = paginaActivas?.totalElements ?? 0
  const totalEliminadas = paginaEliminadas?.totalElements ?? 0
  const [catalogo, setCatalogo] = useState<CatalogoAnatomiaDocente | null>(null)
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState('')
  const [avisoLocal, setAvisoLocal] = useState('')
  const [operandoId, setOperandoId] = useState<string | null>(null)
  const [confirmarEliminar, setConfirmarEliminar] = useState<FichaDocenteResumen | null>(null)

  const [fichaConsultada, setFichaConsultada] = useState<FichaDocenteDetalle | null>(null)
  const [cargandoDetalle, setCargandoDetalle] = useState(false)

  const [editorAbierto, setEditorAbierto] = useState(false)
  const [fichaEditando, setFichaEditando] = useState<FichaDocenteDetalle | null>(null)
  const [titulo, setTitulo] = useState('')
  const [unidadId, setUnidadId] = useState('')
  const [estructuraId, setEstructuraId] = useState('')
  const [contenido, setContenido] = useState('')
  const [erroresCampo, setErroresCampo] = useState<Record<string, string>>({})
  const [errorEditor, setErrorEditor] = useState('')
  const [guardandoEditor, setGuardandoEditor] = useState(false)
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  const haySubmodal = Boolean(editorAbierto || fichaConsultada)

  useEffect(() => {
    onSubmodalAbiertoChange?.(haySubmodal)
  }, [haySubmodal, onSubmodalAbiertoChange])

  const cargarListas = useCallback(async () => {
    setCargando(true)
    setError('')
    try {
      const [listaActivas, listaEliminadas] = await Promise.all([
        api<Pagina<FichaDocenteResumen>>(`/api/docente/estudiantes/${inscripcionId}/fichas?page=${numPaginaActivas}&size=10`),
        api<Pagina<FichaDocenteResumen>>(`/api/docente/estudiantes/${inscripcionId}/fichas/papelera?page=${numPaginaEliminadas}&size=10`),
      ])
      if (listaActivas.items.length === 0 && numPaginaActivas > 0 && listaActivas.totalPages > 0) {
        setPaginacion({ inscripcionId, activas: listaActivas.totalPages - 1, eliminadas: numPaginaEliminadas })
        return
      }
      if (listaEliminadas.items.length === 0 && numPaginaEliminadas > 0 && listaEliminadas.totalPages > 0) {
        setPaginacion({ inscripcionId, activas: numPaginaActivas, eliminadas: listaEliminadas.totalPages - 1 })
        return
      }
      setPaginaActivas(listaActivas)
      setPaginaEliminadas(listaEliminadas)
    } catch (err) {
      setError(textoError(err))
    } finally {
      setCargando(false)
    }
  }, [inscripcionId, numPaginaActivas, numPaginaEliminadas])

  useEffect(() => {
    void cargarListas()
  }, [cargarListas])

  useEffect(() => {
    let vigente = true
    api<CatalogoAnatomiaDocente>('/api/docente/catalogo-anatomia')
      .then(datos => { if (vigente) setCatalogo(datos) })
      .catch(() => { if (vigente) setCatalogo({ unidades: [] }) })
    return () => { vigente = false }
  }, [])

  useEffect(() => {
    if (!haySubmodal) return
    const alEscape = (ev: KeyboardEvent) => {
      if (ev.key !== 'Escape') return
      ev.stopPropagation()
      if (editorAbierto && !guardandoEditor) {
        setEditorAbierto(false)
      } else if (fichaConsultada) {
        setFichaConsultada(null)
      }
    }
    document.addEventListener('keydown', alEscape, true)
    return () => document.removeEventListener('keydown', alEscape, true)
  }, [haySubmodal, editorAbierto, guardandoEditor, fichaConsultada])

  const estructurasDisponibles = useMemo(() => {
    if (!catalogo || !unidadId) return []
    const unidad = catalogo.unidades.find(u => u.id === unidadId)
    if (!unidad) return []
    const mapa = new Map<string, { id: string; nombre: string; orden: number }>()
    for (const mod of unidad.modelos) {
      for (const est of mod.estructuras) {
        if (!mapa.has(est.id)) {
          mapa.set(est.id, { id: est.id, nombre: est.nombre, orden: est.orden })
        }
      }
    }
    return Array.from(mapa.values()).sort((a, b) => a.orden - b.orden || a.nombre.localeCompare(b.nombre, 'es'))
  }, [catalogo, unidadId])

  function abrirNuevaFicha() {
    setFichaEditando(null)
    setTitulo('')
    setUnidadId('')
    setEstructuraId('')
    setContenido('')
    setErroresCampo({})
    setErrorEditor('')
    setEditorAbierto(true)
  }

  async function abrirEditarFicha(resumen: FichaDocenteResumen) {
    setOperandoId(resumen.id)
    setError('')
    try {
      const detalle = await api<FichaDocenteDetalle>(`/api/docente/fichas/${resumen.id}`)
      setFichaEditando(detalle)
      setTitulo(detalle.titulo)
      setUnidadId(detalle.unidadId ?? '')
      setEstructuraId(detalle.estructuraId ?? '')
      setContenido(detalle.contenido)
      setErroresCampo({})
      setErrorEditor('')
      setEditorAbierto(true)
    } catch (err) {
      setError(textoError(err))
    } finally {
      setOperandoId(null)
    }
  }

  async function abrirDetalleFicha(resumen: FichaDocenteResumen) {
    setCargandoDetalle(true)
    setOperandoId(resumen.id)
    setError('')
    try {
      const detalle = await api<FichaDocenteDetalle>(`/api/docente/fichas/${resumen.id}`)
      setFichaConsultada(detalle)
    } catch (err) {
      setError(textoError(err))
    } finally {
      setCargandoDetalle(false)
      setOperandoId(null)
    }
  }

  function aplicarFormatoTexto(prefijo: string, sufijo: string, ejemplo: string) {
    const el = textareaRef.current
    if (!el) return
    const ini = el.selectionStart
    const fin = el.selectionEnd
    const sel = contenido.slice(ini, fin) || ejemplo
    const nuevo = contenido.slice(0, ini) + prefijo + sel + sufijo + contenido.slice(fin)
    setContenido(nuevo)
    setTimeout(() => {
      el.focus()
      el.setSelectionRange(ini + prefijo.length, ini + prefijo.length + sel.length)
    }, 0)
  }

  function validarCliente(): boolean {
    const nuevos: Record<string, string> = {}
    const t = titulo.trim()
    if (t.length < 3 || t.length > 200) {
      nuevos.titulo = 'El título debe tener entre 3 y 200 caracteres.'
    }
    const limpio = sanitizarHtmlApunte(contenido)
    const visible = extraerTextoPlanoApunte(limpio)
    if (visible.length < 5) {
      nuevos.contenido = 'Ingresa al menos 5 caracteres visibles de contenido educativo.'
    } else if (visible.length > 12000) {
      nuevos.contenido = 'El contenido supera el máximo de 12.000 caracteres visibles.'
    }
    if (estructuraId && !unidadId) {
      nuevos.estructuraId = 'Selecciona primero una unidad anatómica.'
    }
    setErroresCampo(nuevos)
    return Object.keys(nuevos).length === 0
  }

  async function guardarFicha(publicarAlGuardar: boolean) {
    if (guardandoEditor) return
    if (!validarCliente()) return

    setGuardandoEditor(true)
    setErrorEditor('')
    try {
      const htmlLimpio = sanitizarHtmlApunte(contenido)
      if (!fichaEditando) {
        await api<FichaDocenteDetalle>(`/api/docente/estudiantes/${inscripcionId}/fichas`, {
          method: 'POST',
          body: JSON.stringify({
            titulo: titulo.trim(),
            contenido: htmlLimpio,
            unidadId: unidadId || null,
            estructuraId: unidadId && estructuraId ? estructuraId : null,
            publicar: publicarAlGuardar,
          }),
        })
        const msg = publicarAlGuardar
          ? `Ficha creada y publicada para ${estudianteNombre}.`
          : `Ficha guardada como borrador para ${estudianteNombre}.`
        setAvisoLocal(msg)
        onAvisoGlobal?.(msg)
      } else {
        let actualizada = await api<FichaDocenteDetalle>(`/api/docente/fichas/${fichaEditando.id}`, {
          method: 'PUT',
          body: JSON.stringify({
            titulo: titulo.trim(),
            contenido: htmlLimpio,
            unidadId: unidadId || null,
            estructuraId: unidadId && estructuraId ? estructuraId : null,
            version: fichaEditando.version,
          }),
        })
        if (publicarAlGuardar && actualizada.estado !== 'PUBLICADA') {
          actualizada = await api<FichaDocenteDetalle>(`/api/docente/fichas/${actualizada.id}/publicacion`, {
            method: 'PATCH',
            body: JSON.stringify({ publicar: true, version: actualizada.version }),
          })
        }
        const msg = publicarAlGuardar
          ? `Ficha «${actualizada.titulo}» actualizada y publicada.`
          : `Ficha «${actualizada.titulo}» actualizada.`
        setAvisoLocal(msg)
        onAvisoGlobal?.(msg)
      }
      setEditorAbierto(false)
      await cargarListas()
    } catch (err) {
      if (err instanceof ApiError && err.problema.fieldErrors?.length) {
        const mapa: Record<string, string> = {}
        for (const fe of err.problema.fieldErrors) mapa[fe.field] = fe.message
        setErroresCampo(mapa)
      }
      setErrorEditor(textoError(err))
    } finally {
      setGuardandoEditor(false)
    }
  }

  async function alternarPublicacion(ficha: FichaDocenteResumen) {
    if (operandoId) return
    setOperandoId(ficha.id)
    setError('')
    try {
      const publicar = ficha.estado !== 'PUBLICADA'
      await api<FichaDocenteDetalle>(`/api/docente/fichas/${ficha.id}/publicacion`, {
        method: 'PATCH',
        body: JSON.stringify({ publicar, version: ficha.version }),
      })
      const msg = publicar
        ? `Ficha «${ficha.titulo}» publicada para ${estudianteNombre}.`
        : `Ficha «${ficha.titulo}» retirada a borrador.`
      setAvisoLocal(msg)
      onAvisoGlobal?.(msg)
      await cargarListas()
    } catch (err) {
      setError(textoError(err))
    } finally {
      setOperandoId(null)
    }
  }

  async function confirmarEliminacionLogica() {
    if (!confirmarEliminar || operandoId) return
    const objetivo = confirmarEliminar
    setOperandoId(objetivo.id)
    setError('')
    try {
      await api<void>(`/api/docente/fichas/${objetivo.id}?version=${objetivo.version}`, {
        method: 'DELETE',
      })
      setConfirmarEliminar(null)
      const msg = `Ficha «${objetivo.titulo}» enviada a la papelera de fichas.`
      setAvisoLocal(msg)
      onAvisoGlobal?.(msg)
      await cargarListas()
    } catch (err) {
      setError(textoError(err))
      setConfirmarEliminar(null)
    } finally {
      setOperandoId(null)
    }
  }

  async function restaurarFicha(ficha: FichaDocenteResumen) {
    if (operandoId) return
    setOperandoId(ficha.id)
    setError('')
    try {
      await api<FichaDocenteDetalle>(`/api/docente/fichas/${ficha.id}/restaurar`, {
        method: 'POST',
        body: JSON.stringify({ version: ficha.version }),
      })
      const msg = `Ficha «${ficha.titulo}» restaurada como borrador.`
      setAvisoLocal(msg)
      onAvisoGlobal?.(msg)
      setVista('ACTIVAS')
      await cargarListas()
    } catch (err) {
      setError(textoError(err))
    } finally {
      setOperandoId(null)
    }
  }

  return (
    <section className="estDocModalBloque fichaSeccionBloque" aria-label="Fichas educativas asignadas">
      <div className="fichaCabeceraSeccion">
        <div>
          <h3>Fichas asignadas</h3>
          <p className="fichaSubtituloSeccion">
            Recursos educativos personalizados creados por ti para este estudiante (independientes de sus apuntes privados).
          </p>
        </div>
        <button
          type="button"
          className="estDocBtnPrimario fichaBtnNueva"
          disabled={!inscripcionActiva}
          title={!inscripcionActiva ? 'Reactiva la inscripción para crear nuevas fichas' : undefined}
          onClick={abrirNuevaFicha}
        >
          + Nueva ficha
        </button>
      </div>

      <div className="fichaPestanasBarra" role="tablist" aria-label="Vista de fichas asignadas">
        <button
          type="button"
          role="tab"
          aria-selected={vista === 'ACTIVAS'}
          className={`fichaPestanaBtn${vista === 'ACTIVAS' ? ' activa' : ''}`}
          onClick={() => setVista('ACTIVAS')}
        >
          <span>Fichas activas</span>
          <span className="fichaPestanaConteo">{totalActivas}</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={vista === 'PAPELERA'}
          className={`fichaPestanaBtn${vista === 'PAPELERA' ? ' activa' : ''}`}
          onClick={() => setVista('PAPELERA')}
        >
          <span>Papelera de fichas</span>
          <span className="fichaPestanaConteo">{totalEliminadas}</span>
        </button>
      </div>

      {vista === 'PAPELERA' && (
        <p className="fichaNotaPapelera">
          Papelera exclusiva de fichas asignadas (separada de la papelera de cursos D18). Al restaurar una ficha, regresa siempre a estado <strong>Borrador</strong>.
        </p>
      )}

      {avisoLocal && (
        <div className="estDocAviso fichaAvisoCompacto" role="status">
          <span>{avisoLocal}</span>
          <button type="button" aria-label="Cerrar aviso" onClick={() => setAvisoLocal('')}>×</button>
        </div>
      )}

      {error && <p className="docenteAlerta estDocModalError" role="alert">{error}</p>}

      {cargando ? (
        <p className="estDocVacioLinea" role="status">Cargando fichas asignadas…</p>
      ) : vista === 'ACTIVAS' ? (
        activas.length === 0 ? (
          <div className="fichaVacioBox">
            <strong>Sin fichas asignadas</strong>
            <p>Todavía no has registrado fichas de apoyo para {estudianteNombre} en este curso.</p>
          </div>
        ) : (
          <ul className="fichaListaDocente">
            {activas.map(f => {
              const ocupado = operandoId === f.id
              return (
                <li key={f.id} className="fichaItemDocente">
                  <div className="fichaItemPrincipal">
                    <div className="fichaItemTop">
                      <strong>{f.titulo}</strong>
                      <span className={`fichaEstadoBadge ${f.estado === 'PUBLICADA' ? 'publicada' : 'borrador'}`}>
                        {f.estado === 'PUBLICADA' ? 'Publicada' : 'Borrador'}
                      </span>
                      {(f.unidadNombre || f.estructuraNombre) && (
                        <span className="fichaAnatBadge">
                          {[f.unidadNombre, f.estructuraNombre].filter(Boolean).join(' · ')}
                        </span>
                      )}
                    </div>
                    <p className="fichaItemResumen">{f.resumen}</p>
                    <small className="fichaItemFecha">
                      Actualizada: {formatearFechaHora(f.actualizadoEn)}
                    </small>
                  </div>
                  <div className="fichaItemAcciones">
                    <button
                      type="button"
                      className="fichaBtnAccion"
                      disabled={ocupado}
                      onClick={() => abrirDetalleFicha(f)}
                    >
                      Consultar
                    </button>
                    <button
                      type="button"
                      className="fichaBtnAccion"
                      disabled={ocupado}
                      onClick={() => abrirEditarFicha(f)}
                    >
                      Editar
                    </button>
                    <button
                      type="button"
                      className="fichaBtnAccion destacar"
                      disabled={ocupado || (!inscripcionActiva && f.estado !== 'PUBLICADA')}
                      onClick={() => alternarPublicacion(f)}
                    >
                      {f.estado === 'PUBLICADA' ? 'Retirar' : 'Publicar'}
                    </button>
                    <button
                      type="button"
                      className="fichaBtnAccion peligro"
                      disabled={ocupado}
                      onClick={() => setConfirmarEliminar(f)}
                    >
                      Eliminar
                    </button>
                  </div>
                </li>
              )
            })}
          </ul>
        )
      ) : eliminadas.length === 0 ? (
        <div className="fichaVacioBox">
          <strong>Papelera de fichas vacía</strong>
          <p>No existen fichas eliminadas para este estudiante.</p>
        </div>
      ) : (
        <ul className="fichaListaDocente">
          {eliminadas.map(f => {
            const ocupado = operandoId === f.id
            return (
              <li key={f.id} className="fichaItemDocente eliminada">
                <div className="fichaItemPrincipal">
                  <div className="fichaItemTop">
                    <strong>{f.titulo}</strong>
                    <span className="fichaEstadoBadge eliminada">Eliminada</span>
                  </div>
                  <small className="fichaItemFecha">
                    Eliminada: {formatearFechaHora(f.eliminadoEn)}
                  </small>
                </div>
                <div className="fichaItemAcciones">
                  <button
                    type="button"
                    className="fichaBtnAccion"
                    disabled={ocupado}
                    onClick={() => abrirDetalleFicha(f)}
                  >
                    Historial
                  </button>
                  <button
                    type="button"
                    className="fichaBtnAccion destacar"
                    disabled={ocupado}
                    onClick={() => restaurarFicha(f)}
                  >
                    Restaurar a borrador
                  </button>
                </div>
              </li>
            )
          })}
        </ul>
      )}

      {!cargando && vista === 'ACTIVAS' && paginaActivas && paginaActivas.totalPages > 1 && (
        <footer className="estDocPaginacion">
          <span className="estDocPaginacionInfo">
            Página {paginaActivas.page + 1} de {paginaActivas.totalPages} ({paginaActivas.totalElements} fichas)
          </span>
          <nav className="estDocPaginacionBotones" aria-label="Paginación de fichas activas">
            <button
              type="button"
              className="estDocPagBtn"
              disabled={paginaActivas.page === 0}
              onClick={() => setPaginacion({ inscripcionId, activas: Math.max(0, numPaginaActivas - 1), eliminadas: numPaginaEliminadas })}
            >
              Anterior
            </button>
            <button
              type="button"
              className="estDocPagBtn"
              disabled={paginaActivas.page + 1 >= paginaActivas.totalPages}
              onClick={() => setPaginacion({ inscripcionId, activas: numPaginaActivas + 1, eliminadas: numPaginaEliminadas })}
            >
              Siguiente
            </button>
          </nav>
        </footer>
      )}

      {!cargando && vista === 'PAPELERA' && paginaEliminadas && paginaEliminadas.totalPages > 1 && (
        <footer className="estDocPaginacion">
          <span className="estDocPaginacionInfo">
            Página {paginaEliminadas.page + 1} de {paginaEliminadas.totalPages} ({paginaEliminadas.totalElements} en papelera)
          </span>
          <nav className="estDocPaginacionBotones" aria-label="Paginación de papelera de fichas">
            <button
              type="button"
              className="estDocPagBtn"
              disabled={paginaEliminadas.page === 0}
              onClick={() => setPaginacion({ inscripcionId, activas: numPaginaActivas, eliminadas: Math.max(0, numPaginaEliminadas - 1) })}
            >
              Anterior
            </button>
            <button
              type="button"
              className="estDocPagBtn"
              disabled={paginaEliminadas.page + 1 >= paginaEliminadas.totalPages}
              onClick={() => setPaginacion({ inscripcionId, activas: numPaginaActivas, eliminadas: numPaginaEliminadas + 1 })}
            >
              Siguiente
            </button>
          </nav>
        </footer>
      )}

      {confirmarEliminar && (
        <div className="estDocConfirmacionInline" role="region" aria-label="Confirmar eliminación lógica de ficha">
          <p>
            ¿Enviar la ficha <strong>«{confirmarEliminar.titulo}»</strong> a la papelera de fichas? Dejará de ser visible para el estudiante y podrás restaurarla posteriormente como borrador.
          </p>
          <div className="estDocConfirmacionAcciones">
            <button
              type="button"
              className="estDocBtnSecundario"
              disabled={Boolean(operandoId)}
              onClick={() => setConfirmarEliminar(null)}
            >
              Cancelar
            </button>
            <button
              type="button"
              className="estDocBtnPeligro"
              disabled={Boolean(operandoId)}
              onClick={confirmarEliminacionLogica}
            >
              {operandoId ? 'Eliminando…' : 'Eliminar ficha'}
            </button>
          </div>
        </div>
      )}

      {editorAbierto && createPortal(
        <div
          className="estDocModalFondo fichaSubmodalFondo"
          role="presentation"
          onClick={ev => { if (ev.target === ev.currentTarget && !guardandoEditor) setEditorAbierto(false) }}
        >
          <div
            className="estDocModal fichaFormModal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="fichaEditorTit"
          >
            <header className="estDocModalCabecera">
              <div className="estDocModalPersona">
                <h2 id="fichaEditorTit">{fichaEditando ? 'Editar ficha asignada' : 'Nueva ficha asignada'}</h2>
                <p>Recurso docente personalizado a nombre del estudiante</p>
              </div>
              <button
                type="button"
                className="estDocModalCerrar"
                aria-label="Cerrar editor de ficha"
                disabled={guardandoEditor}
                onClick={() => setEditorAbierto(false)}
              >
                ×
              </button>
            </header>

            <div className="estDocModalCuerpo">
              <div className="fichaContextoDestinatario">
                <div>
                  <span className="estDocMetaEtiqueta">Estudiante titular</span>
                  <strong>{estudianteNombre}</strong>
                  <small>{estudianteEmail}</small>
                </div>
                <div>
                  <span className="estDocMetaEtiqueta">Curso</span>
                  <strong>{cursoNombre}</strong>
                </div>
              </div>

              {errorEditor && <p className="docenteAlerta estDocModalError" role="alert">{errorEditor}</p>}

              <div className="fichaCampoGrupo">
                <label htmlFor="fichaInputTitulo">Título de la ficha *</label>
                <input
                  id="fichaInputTitulo"
                  type="text"
                  className="fichaInput"
                  maxLength={200}
                  placeholder="Ej.: Guía de refuerzo sobre refracción en córnea y cristalino"
                  value={titulo}
                  onChange={e => setTitulo(e.target.value)}
                />
                {erroresCampo.titulo && <small className="fichaErrorCampo">{erroresCampo.titulo}</small>}
              </div>

              <div className="fichaGridAnatomia">
                <div className="fichaCampoGrupo">
                  <label htmlFor="fichaSelectUnidad">Categoría anatómica (opcional)</label>
                  <select
                    id="fichaSelectUnidad"
                    className="fichaSelect"
                    value={unidadId}
                    onChange={e => {
                      setUnidadId(e.target.value)
                      setEstructuraId('')
                    }}
                  >
                    <option value="">Sin categoría específica</option>
                    {catalogo?.unidades.map(u => (
                      <option key={u.id} value={u.id}>{u.nombre}</option>
                    ))}
                  </select>
                </div>

                <div className="fichaCampoGrupo">
                  <label htmlFor="fichaSelectEstructura">Estructura asociada (opcional)</label>
                  <select
                    id="fichaSelectEstructura"
                    className="fichaSelect"
                    disabled={!unidadId || estructurasDisponibles.length === 0}
                    value={estructuraId}
                    onChange={e => setEstructuraId(e.target.value)}
                  >
                    <option value="">Todas / Sin estructura específica</option>
                    {estructurasDisponibles.map(est => (
                      <option key={est.id} value={est.id}>{est.nombre}</option>
                    ))}
                  </select>
                  {erroresCampo.estructuraId && <small className="fichaErrorCampo">{erroresCampo.estructuraId}</small>}
                </div>
              </div>

              <div className="fichaCampoGrupo">
                <div className="fichaBarraEditorTop">
                  <label htmlFor="fichaInputContenido">Contenido educativo *</label>
                  <div className="fichaToolbarMini" role="toolbar" aria-label="Formato básico seguro">
                    <button type="button" onClick={() => aplicarFormatoTexto('<strong>', '</strong>', 'concepto clave')}>
                      <strong>B</strong>
                    </button>
                    <button type="button" onClick={() => aplicarFormatoTexto('<em>', '</em>', 'énfasis')}>
                      <em>I</em>
                    </button>
                    <button type="button" onClick={() => aplicarFormatoTexto('<h3>', '</h3>', 'Subtítulo')}>
                      H3
                    </button>
                    <button type="button" onClick={() => aplicarFormatoTexto('<ul>\n<li>', '</li>\n</ul>', 'Punto importante')}>
                      • Lista
                    </button>
                  </div>
                </div>
                <textarea
                  ref={textareaRef}
                  id="fichaInputContenido"
                  className="fichaTextarea"
                  rows={7}
                  placeholder="Escribe las indicaciones, síntesis conceptual o retroalimentación personalizada para el estudiante…"
                  value={contenido}
                  onChange={e => setContenido(e.target.value)}
                />
                {erroresCampo.contenido && <small className="fichaErrorCampo">{erroresCampo.contenido}</small>}
              </div>
            </div>

            <footer className="estDocModalPie fichaModalPie">
              <button
                type="button"
                className="estDocBtnSecundario"
                disabled={guardandoEditor}
                onClick={() => setEditorAbierto(false)}
              >
                Cancelar
              </button>
              <div className="fichaModalPieDer">
                <button
                  type="button"
                  className="estDocBtnSecundario"
                  disabled={guardandoEditor}
                  onClick={() => guardarFicha(false)}
                >
                  {guardandoEditor ? 'Guardando…' : fichaEditando ? 'Guardar cambios' : 'Guardar borrador'}
                </button>
                {(!fichaEditando || fichaEditando.estado !== 'PUBLICADA') && inscripcionActiva && (
                  <button
                    type="button"
                    className="estDocBtnPrimario"
                    disabled={guardandoEditor}
                    onClick={() => guardarFicha(true)}
                  >
                    {guardandoEditor ? 'Publicando…' : fichaEditando ? 'Guardar y publicar' : 'Publicar ficha'}
                  </button>
                )}
              </div>
            </footer>
          </div>
        </div>,
        document.body,
      )}

      {(fichaConsultada || cargandoDetalle) && fDetallePortal(fichaConsultada, cargandoDetalle, () => setFichaConsultada(null))}
    </section>
  )
}

function fDetallePortal(
  detalle: FichaDocenteDetalle | null,
  cargando: boolean,
  cerrar: () => void,
) {
  if (!detalle && !cargando) return null
  return createPortal(
    <div
      className="estDocModalFondo fichaSubmodalFondo"
      role="presentation"
      onClick={ev => { if (ev.target === ev.currentTarget) cerrar() }}
    >
      <div
        className="estDocModal fichaDetalleModal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="fichaDetTit"
      >
        <header className="estDocModalCabecera">
          <div className="estDocModalPersona">
            <h2 id="fichaDetTit">{detalle?.titulo ?? 'Cargando ficha…'}</h2>
            {detalle && (
              <p>
                Estudiante titular: {detalle.titularNombre} · Curso: {detalle.cursoNombre}
              </p>
            )}
          </div>
          <button type="button" className="estDocModalCerrar" aria-label="Cerrar lectura de ficha" onClick={cerrar}>
            ×
          </button>
        </header>

        <div className="estDocModalCuerpo">
          {cargando || !detalle ? (
            <p className="estDocModalCarga" role="status">Cargando detalle de la ficha…</p>
          ) : (
            <>
              <div className="fichaItemTop">
                <span className={`fichaEstadoBadge ${detalle.estado === 'PUBLICADA' ? 'publicada' : detalle.estado === 'ELIMINADA' ? 'eliminada' : 'borrador'}`}>
                  {detalle.estado === 'PUBLICADA' ? 'Publicada' : detalle.estado === 'ELIMINADA' ? 'Eliminada' : 'Borrador'}
                </span>
                {(detalle.unidadNombre || detalle.estructuraNombre) && (
                  <span className="fichaAnatBadge">
                    {[detalle.unidadNombre, detalle.estructuraNombre].filter(Boolean).join(' · ')}
                  </span>
                )}
                <small className="fichaItemFecha">Versión #{detalle.version} · Docente: {detalle.docenteNombre}</small>
              </div>

              <article
                className="fichaContenidoRender"
                dangerouslySetInnerHTML={{ __html: sanitizarHtmlApunte(detalle.contenido) }}
              />

              <section className="fichaHistorialBox" aria-label="Historial de auditoría de la ficha">
                <h4>Registro de auditoría ({detalle.historial.length})</h4>
                <ul className="fichaHistorialLista">
                  {detalle.historial.map(item => (
                    <li key={item.id}>
                      <div>
                        <strong>{ETIQUETA_ACCION_AUDITORIA[item.accion] ?? item.accion}</strong>
                        <span> · por {item.actorNombre}</span>
                      </div>
                      <p>{item.detalleCambio}</p>
                      <small>{formatearFechaHora(item.ocurridoEn)}</small>
                    </li>
                  ))}
                </ul>
              </section>
            </>
          )}
        </div>

        <footer className="estDocModalPie">
          <button type="button" className="estDocBtnSecundario estDocModalBtnDerecha" onClick={cerrar}>
            Cerrar
          </button>
        </footer>
      </div>
    </div>,
    document.body,
  )
}
