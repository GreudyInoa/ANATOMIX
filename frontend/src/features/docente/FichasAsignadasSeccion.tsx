import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import {
  ApiError,
  api,
  type CatalogoAnatomiaDocente,
  type FichaDocenteDetalle,
  type FichaDocenteResumen,
  type Pagina,
} from '../../lib/api'
import { textoError } from '../../lib/errores'
import { useNotificaciones } from '../../components/Notificaciones'
import { EditorEducativoVisual } from '../../components/EditorEducativoVisual'
import { SelectorBuscable } from '../../components/SelectorBuscable'
import { formatearFechaHora } from '../../lib/formato'
import { extraerTextoPlanoApunte, sanitizarHtmlApunte } from '../apuntes/sanitizarHtmlApunte'
import { IconoDocumento, IconoPapelera } from './estudiantesUi'

type Props = {
  inscripcionId: string
  estudianteNombre: string
  estudianteEmail: string
  cursoNombre: string
  inscripcionActiva: boolean
  ocultarTitulo?: boolean
  onTotalActivasChange?: (total: number) => void
  onAvisoGlobal?: (mensaje: string) => void
  onSubmodalAbiertoChange?: (abierto: boolean) => void
}

const ETIQUETA_ACCION_AUDITORIA: Record<string, string> = {
  CREADA: 'Creada como borrador',
  EDITADA: 'Editada',
  PUBLICADA: 'Publicada al estudiante',
  DESPUBLICADA: 'Retirada a borrador',
  ELIMINADA_LOGICA: 'Enviada a la papelera',
  RESTAURADA_BORRADOR: 'Restaurada como borrador',
}

export function FichasAsignadasSeccion({
  inscripcionId,
  estudianteNombre,
  cursoNombre,
  inscripcionActiva,
  ocultarTitulo = false,
  onTotalActivasChange,
  onAvisoGlobal,
  onSubmodalAbiertoChange,
}: Props) {
  const { notificar } = useNotificaciones()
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
  const totalEliminadas = paginaEliminadas?.totalElements ?? 0
  const [catalogo, setCatalogo] = useState<CatalogoAnatomiaDocente | null>(null)
  const [recarga, setRecarga] = useState(0)
  const [claveCargada, setClaveCargada] = useState('')
  const [error, setError] = useState('')
  const [operandoId, setOperandoId] = useState<string | null>(null)
  const [confirmarEliminar, setConfirmarEliminar] = useState<FichaDocenteResumen | null>(null)
  const [errorEliminar, setErrorEliminar] = useState('')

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
  const [claveEditor, setClaveEditor] = useState('nueva-0')
  const onTotalActivasChangeRef = useRef(onTotalActivasChange)
  useEffect(() => {
    onTotalActivasChangeRef.current = onTotalActivasChange
  }, [onTotalActivasChange])

  const haySubmodal = Boolean(editorAbierto || fichaConsultada || confirmarEliminar)

  useEffect(() => {
    onSubmodalAbiertoChange?.(haySubmodal)
  }, [haySubmodal, onSubmodalAbiertoChange])

  const claveConsulta = `${inscripcionId}|${numPaginaActivas}|${numPaginaEliminadas}|${recarga}`
  const cargando = claveCargada !== claveConsulta

  useEffect(() => {
    let vigente = true
    Promise.all([
      api<Pagina<FichaDocenteResumen>>(`/api/docente/estudiantes/${inscripcionId}/fichas?page=${numPaginaActivas}&size=10`),
      api<Pagina<FichaDocenteResumen>>(`/api/docente/estudiantes/${inscripcionId}/fichas/papelera?page=${numPaginaEliminadas}&size=10`),
    ])
      .then(([listaActivas, listaEliminadas]) => {
        if (!vigente) return
        setError('')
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
        onTotalActivasChangeRef.current?.(listaActivas.totalElements)
      })
      .catch(err => {
        if (vigente) setError(textoError(err))
      })
      .finally(() => {
        if (vigente) setClaveCargada(claveConsulta)
      })
    return () => { vigente = false }
  }, [inscripcionId, numPaginaActivas, numPaginaEliminadas, claveConsulta])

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
      if (confirmarEliminar && !operandoId) {
        setConfirmarEliminar(null)
        setErrorEliminar('')
      } else if (editorAbierto && !guardandoEditor) {
        setEditorAbierto(false)
      } else if (fichaConsultada) {
        setFichaConsultada(null)
      }
    }
    document.addEventListener('keydown', alEscape, true)
    return () => document.removeEventListener('keydown', alEscape, true)
  }, [haySubmodal, editorAbierto, guardandoEditor, fichaConsultada, confirmarEliminar, operandoId])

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

  const opcionesUnidades = useMemo(
    () => (catalogo?.unidades ?? []).map(u => ({ valor: u.id, etiqueta: u.nombre })),
    [catalogo],
  )

  const opcionesEstructuras = useMemo(
    () => estructurasDisponibles.map(est => ({ valor: est.id, etiqueta: est.nombre })),
    [estructurasDisponibles],
  )

  function avisarExito(mensaje: string) {
    notificar({ tipo: 'exito', mensaje })
    onAvisoGlobal?.(mensaje)
  }

  function abrirNuevaFicha() {
    setFichaEditando(null)
    setTitulo('')
    setUnidadId('')
    setEstructuraId('')
    setContenido('')
    setErroresCampo({})
    setErrorEditor('')
    setClaveEditor(`nueva-${Date.now()}`)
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
      setContenido(sanitizarHtmlApunte(detalle.contenido))
      setErroresCampo({})
      setErrorEditor('')
      setClaveEditor(`editar-${detalle.id}-${detalle.version}-${Date.now()}`)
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
        avisarExito(publicarAlGuardar ? 'Ficha publicada para el estudiante.' : 'Ficha guardada como borrador.')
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
        avisarExito(publicarAlGuardar ? 'Ficha actualizada y publicada.' : 'Cambios guardados en la ficha.')
      }
      setEditorAbierto(false)
      setVista('ACTIVAS')
      setRecarga(actual => actual + 1)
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
      avisarExito(publicar ? 'Ficha publicada para el estudiante.' : 'Ficha retirada a borrador.')
      setRecarga(actual => actual + 1)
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
    setErrorEliminar('')
    try {
      await api<void>(`/api/docente/fichas/${objetivo.id}?version=${objetivo.version}`, {
        method: 'DELETE',
      })
      setConfirmarEliminar(null)
      avisarExito('Ficha enviada a la papelera.')
      setRecarga(actual => actual + 1)
    } catch (err) {
      setErrorEliminar(textoError(err))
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
      avisarExito('Ficha restaurada como borrador.')
      setVista('ACTIVAS')
      setRecarga(actual => actual + 1)
    } catch (err) {
      setError(textoError(err))
    } finally {
      setOperandoId(null)
    }
  }

  return (
    <section className={`fichaSeccionBloque${ocultarTitulo ? ' fichaSeccionIntegrada' : ''}`} aria-label="Material de refuerzo">
      <div className={`fichaCabeceraSeccion${ocultarTitulo ? ' soloAcciones' : ''}`}>
        {!ocultarTitulo && (
          <h2 className="estDetSeccionTitulo">
            {vista === 'PAPELERA' ? 'Material de refuerzo · Papelera' : 'Material de refuerzo'}
          </h2>
        )}
        {ocultarTitulo && vista === 'PAPELERA' && (
          <span className="fichaVistaEtiqueta">Papelera</span>
        )}
        <div className="fichaCabeceraAcciones">
          <button
            type="button"
            className="estDocBtnPrimario estDocBtnPeq fichaBtnNueva"
            disabled={!inscripcionActiva}
            title={!inscripcionActiva ? 'Reactiva la inscripción para crear nuevo material de refuerzo' : undefined}
            onClick={abrirNuevaFicha}
          >
            <span aria-hidden="true">+</span>
            <span>Nueva ficha</span>
          </button>
          <button
            type="button"
            className={`estDocBtnSecundario estDocBtnPeq fichaBtnPapelera${vista === 'PAPELERA' ? ' activa' : ''}`}
            aria-pressed={vista === 'PAPELERA'}
            onClick={() => setVista(actual => actual === 'PAPELERA' ? 'ACTIVAS' : 'PAPELERA')}
          >
            <IconoPapelera />
            <span>{vista === 'PAPELERA' ? 'Ver activas' : 'Papelera'}</span>
            {vista === 'ACTIVAS' && totalEliminadas > 0 && (
              <span className="fichaPapeleraConteo">{totalEliminadas}</span>
            )}
          </button>
        </div>
      </div>

      {vista === 'PAPELERA' && eliminadas.length > 0 && (
        <p className="fichaNotaPapelera">
          Las fichas restauradas vuelven a estado <strong>Borrador</strong> antes de ser visibles para el estudiante.
        </p>
      )}

      {error && <p className="docenteAlerta estDocModalError" role="alert">{error}</p>}

      {cargando ? (
        <p className="estDocVacioLinea" role="status">Cargando material de refuerzo…</p>
      ) : vista === 'ACTIVAS' ? (
        activas.length === 0 ? (
          <p className="fichaVacioCompacto">Sin material asignado.</p>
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
                      Ver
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
                      onClick={() => {
                        setErrorEliminar('')
                        setConfirmarEliminar(f)
                      }}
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
        <p className="fichaVacioCompacto">Papelera vacía.</p>
      ) : (
        <ul className="fichaListaDocente">
          {eliminadas.map(f => {
            const ocupado = operandoId === f.id
            return (
              <li key={f.id} className="fichaItemDocente eliminada">
                <div className="fichaItemPrincipal">
                  <div className="fichaItemTop">
                    <strong>{f.titulo}</strong>
                    <span className="fichaEstadoBadge eliminada">En papelera</span>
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
                    Ver
                  </button>
                  <button
                    type="button"
                    className="fichaBtnAccion destacar"
                    disabled={ocupado}
                    onClick={() => restaurarFicha(f)}
                  >
                    Restaurar
                  </button>
                </div>
              </li>
            )
          })}
        </ul>
      )}

      {!cargando && vista === 'ACTIVAS' && paginaActivas && paginaActivas.totalPages > 1 && (
        <footer className="estDocPaginacion fichaPaginacion">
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
        <footer className="estDocPaginacion fichaPaginacion">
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

      {confirmarEliminar && createPortal(
        <div
          className="estDocModalFondo estDocSubmodalFondo"
          role="presentation"
          onClick={ev => {
            if (ev.target === ev.currentTarget && !operandoId) {
              setConfirmarEliminar(null)
              setErrorEliminar('')
            }
          }}
        >
          <div
            className="editorCurso079 axDocModal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="fichaEliminarTit"
          >
            <div className="axDocModalTop">
              <span className="axDocModalIcono peligro" aria-hidden="true">
                <IconoPapelera />
              </span>
              <button
                type="button"
                className="axDocModalCerrar"
                aria-label="Cerrar ventana"
                disabled={Boolean(operandoId)}
                onClick={() => {
                  setConfirmarEliminar(null)
                  setErrorEliminar('')
                }}
              >
                ×
              </button>
            </div>

            <h2 id="fichaEliminarTit" className="axDocModalTitulo">Eliminar ficha</h2>

            <div className="axDocModalRecurso">
              <span className="axDocModalRecursoEtiqueta">Ficha seleccionada</span>
              <strong className="axDocModalRecursoNombre">{confirmarEliminar.titulo}</strong>
            </div>

            <p className="axDocModalCuerpo">
              Dejará de estar disponible para el estudiante y pasará a la papelera, donde podrás restaurarla como borrador.
            </p>

            {errorEliminar && <p className="axDocModalError" role="alert">{errorEliminar}</p>}

            <hr className="axDocModalDivisor" />
            <div className="axDocModalAcciones">
              <button
                type="button"
                className="docenteBoton secundario"
                disabled={Boolean(operandoId)}
                onClick={() => {
                  setConfirmarEliminar(null)
                  setErrorEliminar('')
                }}
              >
                Cancelar
              </button>
              <button
                type="button"
                className="docenteBoton cursosPeligro"
                disabled={Boolean(operandoId)}
                aria-busy={Boolean(operandoId)}
                onClick={confirmarEliminacionLogica}
              >
                {operandoId ? 'Eliminando…' : 'Eliminar ficha'}
              </button>
            </div>
          </div>
        </div>,
        document.body,
      )}

      {editorAbierto && createPortal(
        <div
          className="estDocModalFondo estDocSubmodalFondo"
          role="presentation"
          onClick={ev => { if (ev.target === ev.currentTarget && !guardandoEditor) setEditorAbierto(false) }}
        >
          <div
            className="editorCurso079 axDocModal fichaFormModal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="fichaEditorTit"
          >
            <div className="axDocModalTop">
              <span className="axDocModalIcono violeta" aria-hidden="true">
                <IconoDocumento />
              </span>
              <button
                type="button"
                className="axDocModalCerrar"
                aria-label="Cerrar editor de ficha"
                disabled={guardandoEditor}
                onClick={() => setEditorAbierto(false)}
              >
                ×
              </button>
            </div>

            <h2 id="fichaEditorTit" className="axDocModalTitulo">
              {fichaEditando ? 'Editar ficha' : 'Nueva ficha'}
            </h2>
            <p className="fichaModalSub">
              Para <strong>{estudianteNombre}</strong> · {cursoNombre}
            </p>

            <div className="fichaFormCuerpo">
              {errorEditor && <p className="axDocModalError" role="alert">{errorEditor}</p>}

              <div className="fichaCampoGrupo">
                <label htmlFor="fichaInputTitulo">Título *</label>
                <input
                  id="fichaInputTitulo"
                  type="text"
                  className="fichaInput"
                  maxLength={200}
                  placeholder="Ej.: Guía de refuerzo sobre estructuras y funciones principales"
                  value={titulo}
                  onChange={e => setTitulo(e.target.value)}
                />
                {erroresCampo.titulo && <small className="fichaErrorCampo">{erroresCampo.titulo}</small>}
              </div>

              <div className="fichaGridAnatomia">
                <div className="fichaCampoGrupo">
                  <label htmlFor="fichaSelectUnidad">Unidad anatómica (opcional)</label>
                  <SelectorBuscable
                    id="fichaSelectUnidad"
                    valor={unidadId}
                    opciones={opcionesUnidades}
                    etiquetaVacia="Sin unidad específica"
                    etiquetaValorHistorico={fichaEditando?.unidadNombre}
                    deshabilitado={guardandoEditor}
                    buscable
                    placeholderBusqueda="Buscar unidad anatómica…"
                    ariaLabel="Unidad anatómica (opcional)"
                    onChange={nuevoValor => {
                      setUnidadId(nuevoValor)
                      setEstructuraId('')
                    }}
                  />
                </div>

                <div className="fichaCampoGrupo">
                  <label htmlFor="fichaSelectEstructura">Estructura anatómica (opcional)</label>
                  <SelectorBuscable
                    id="fichaSelectEstructura"
                    valor={estructuraId}
                    opciones={opcionesEstructuras}
                    etiquetaVacia="Sin estructura específica"
                    etiquetaValorHistorico={fichaEditando?.estructuraNombre}
                    deshabilitado={guardandoEditor || !unidadId || estructurasDisponibles.length === 0}
                    buscable
                    placeholderBusqueda="Buscar estructura…"
                    ariaLabel="Estructura anatómica (opcional)"
                    onChange={nuevoValor => setEstructuraId(nuevoValor)}
                  />
                  {erroresCampo.estructuraId && <small className="fichaErrorCampo">{erroresCampo.estructuraId}</small>}
                </div>
              </div>

              <div className="fichaCampoGrupo">
                <span id="fichaLabelContenido" className="fichaLabelTexto">Contenido educativo *</span>
                <EditorEducativoVisual
                  id="fichaInputContenido"
                  claveEdicion={claveEditor}
                  valorHtml={contenido}
                  deshabilitado={guardandoEditor}
                  ariaLabelledBy="fichaLabelContenido"
                  placeholder="Escribe indicaciones, síntesis conceptual o retroalimentación personalizada para este estudiante…"
                  onChange={htmlLimpio => setContenido(htmlLimpio)}
                />
                {erroresCampo.contenido && <small className="fichaErrorCampo">{erroresCampo.contenido}</small>}
              </div>
            </div>

            <hr className="axDocModalDivisor" />
            <div className="axDocModalAcciones tres">
              <button
                type="button"
                className="docenteBoton secundario"
                disabled={guardandoEditor}
                onClick={() => setEditorAbierto(false)}
              >
                Cancelar
              </button>
              <button
                type="button"
                className="docenteBoton secundario"
                disabled={guardandoEditor}
                aria-busy={guardandoEditor}
                onClick={() => guardarFicha(false)}
              >
                {guardandoEditor ? 'Guardando…' : fichaEditando ? 'Guardar cambios' : 'Guardar borrador'}
              </button>
              {(!fichaEditando || fichaEditando.estado !== 'PUBLICADA') && inscripcionActiva && (
                <button
                  type="button"
                  className="docenteBoton"
                  disabled={guardandoEditor}
                  aria-busy={guardandoEditor}
                  onClick={() => guardarFicha(true)}
                >
                  {guardandoEditor ? 'Publicando…' : fichaEditando ? 'Guardar y publicar' : 'Publicar ficha'}
                </button>
              )}
            </div>
          </div>
        </div>,
        document.body,
      )}

      {(fichaConsultada || cargandoDetalle) && renderDetalleFicha(fichaConsultada, cargandoDetalle, () => setFichaConsultada(null))}
    </section>
  )
}

function renderDetalleFicha(
  detalle: FichaDocenteDetalle | null,
  cargando: boolean,
  cerrar: () => void,
) {
  if (!detalle && !cargando) return null
  return createPortal(
    <div
      className="estDocModalFondo estDocSubmodalFondo"
      role="presentation"
      onClick={ev => { if (ev.target === ev.currentTarget) cerrar() }}
    >
      <div
        className="editorCurso079 axDocModal fichaDetalleModal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="fichaDetTit"
      >
        <div className="axDocModalTop">
          <span className="axDocModalIcono violeta" aria-hidden="true">
            <IconoDocumento />
          </span>
          <button type="button" className="axDocModalCerrar" aria-label="Cerrar lectura de ficha" onClick={cerrar}>
            ×
          </button>
        </div>

        <h2 id="fichaDetTit" className="axDocModalTitulo">{detalle?.titulo ?? 'Cargando ficha…'}</h2>

        <div className="fichaFormCuerpo">
          {cargando || !detalle ? (
            <p className="estDocModalCarga" role="status">Cargando contenido de la ficha…</p>
          ) : (
            <>
              <div className="fichaItemTop">
                <span className={`fichaEstadoBadge ${detalle.estado === 'PUBLICADA' ? 'publicada' : detalle.estado === 'ELIMINADA' ? 'eliminada' : 'borrador'}`}>
                  {detalle.estado === 'PUBLICADA' ? 'Publicada' : detalle.estado === 'ELIMINADA' ? 'En papelera' : 'Borrador'}
                </span>
                {(detalle.unidadNombre || detalle.estructuraNombre) && (
                  <span className="fichaAnatBadge">
                    {[detalle.unidadNombre, detalle.estructuraNombre].filter(Boolean).join(' · ')}
                  </span>
                )}
              </div>

              <article
                className="fichaContenidoRender"
                dangerouslySetInnerHTML={{ __html: sanitizarHtmlApunte(detalle.contenido) }}
              />

              {detalle.historial.length > 0 && (
                <section className="fichaHistorialBox" aria-label="Historial de cambios">
                  <h4>Historial de cambios ({detalle.historial.length})</h4>
                  <ul className="fichaHistorialLista">
                    {detalle.historial.map(item => (
                      <li key={item.id}>
                        <div>
                          <strong>{ETIQUETA_ACCION_AUDITORIA[item.accion] ?? item.accion}</strong>
                          <span> · {item.actorNombre}</span>
                        </div>
                        {item.detalleCambio && <p>{item.detalleCambio}</p>}
                        <small>{formatearFechaHora(item.ocurridoEn)}</small>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </>
          )}
        </div>

        <hr className="axDocModalDivisor" />
        <div className="axDocModalAcciones">
          <button type="button" className="docenteBoton secundario" onClick={cerrar}>
            Cerrar
          </button>
        </div>
      </div>
    </div>,
    document.body,
  )
}
