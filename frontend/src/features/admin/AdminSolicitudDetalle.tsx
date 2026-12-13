import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { api, type AdminResumenSolicitudes, type AdminSolicitud } from '../../lib/api'
import { textoError } from '../../lib/errores'
import { formatearFechaHora } from '../../lib/formato'
import { CargaDiferida } from '../../components/CargaDiferida'
import { useNotificaciones } from '../../components/Notificaciones'
import { VisorRecurso } from '../../components/VisorRecurso'
import { AdminEncabezado } from './AdminEncabezado'
import { etiquetaEstadoSolicitud } from './AdminSolicitudes'
import { limpiarInstitucion, limpiarNombrePersona, limpiarTextoAuditoria } from './formatoAdmin'
import './admin-solicitudes.css'

type AccionDecision = 'aprobar' | 'correccion' | 'rechazar'

export function AdminSolicitudDetalle({
  solicitudId,
  ir,
  onPendientesActualizadas,
}: {
  solicitudId: string
  ir: (destino: string) => void
  onPendientesActualizadas?: (n: number) => void
}) {
  const { notificar } = useNotificaciones()
  const [detalle, setDetalle] = useState<AdminSolicitud | null>(null)
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState('')
  const [recarga, setRecarga] = useState(0)
  const [visorAbierto, setVisorAbierto] = useState(false)
  const [accionModal, setAccionModal] = useState<AccionDecision | null>(null)
  const [motivo, setMotivo] = useState('')
  const [errorCampo, setErrorCampo] = useState('')
  const [errorModal, setErrorModal] = useState('')
  const [procesando, setProcesando] = useState(false)

  useEffect(() => {
    let vigente = true
    api<AdminSolicitud>(`/api/admin/solicitudes-docente/${solicitudId}`)
      .then(datos => {
        if (!vigente) return
        setDetalle(datos)
        setError('')
      })
      .catch(fallo => {
        if (vigente) {
          setDetalle(null)
          setError(textoError(fallo, 'No se pudo cargar el expediente de la solicitud docente.'))
        }
      })
      .finally(() => {
        if (vigente) setCargando(false)
      })
    return () => { vigente = false }
  }, [solicitudId, recarga])

  function reintentar() {
    setCargando(true)
    setError('')
    setRecarga(actual => actual + 1)
  }

  function abrirModal(accion: AccionDecision) {
    setAccionModal(accion)
    setMotivo('')
    setErrorCampo('')
    setErrorModal('')
  }

  function cerrarModal() {
    if (procesando) return
    setAccionModal(null)
    setErrorCampo('')
    setErrorModal('')
  }

  async function confirmarDecision() {
    if (!detalle || !accionModal || procesando) return
    const texto = motivo.trim()
    if (accionModal !== 'aprobar' && !texto) {
      setErrorCampo(
        accionModal === 'rechazar'
          ? 'Ingresa el motivo del rechazo antes de confirmar.'
          : 'Indica qué debe corregir o adjuntar el solicitante.',
      )
      return
    }

    setProcesando(true)
    setErrorCampo('')
    setErrorModal('')
    try {
      const actualizada = await api<AdminSolicitud>(
        `/api/admin/solicitudes-docente/${detalle.id}/${accionModal}`,
        {
          method: 'POST',
          body: JSON.stringify({ motivo: texto || null }),
        },
      )
      setDetalle(actualizada)
      setAccionModal(null)
      setMotivo('')

      const nombre = limpiarNombrePersona(actualizada.solicitanteNombre, 'el solicitante')
      if (accionModal === 'aprobar') {
        notificar({ tipo: 'exito', mensaje: `Solicitud aprobada. Se habilitó el acceso docente para ${nombre}.` })
      } else if (accionModal === 'correccion') {
        notificar({ tipo: 'info', mensaje: 'Se solicitó corrección documental al solicitante.' })
      } else {
        notificar({ tipo: 'advertencia', mensaje: 'Solicitud rechazada y registrada en el historial.' })
      }

      api<AdminResumenSolicitudes>('/api/admin/solicitudes-docente/resumen')
        .then(resumen => onPendientesActualizadas?.(resumen.pendientes))
        .catch(() => {})
    } catch (fallo) {
      setErrorModal(textoError(fallo, 'No se pudo registrar la decisión administrativa.'))
    } finally {
      setProcesando(false)
    }
  }

  const badge = detalle ? etiquetaEstadoSolicitud(detalle.estado) : null
  const urlDocumentoInline = detalle ? `/api/admin/solicitudes-docente/${detalle.id}/documento?inline=true` : null
  const urlDocumentoDescarga = detalle ? `/api/admin/solicitudes-docente/${detalle.id}/documento` : null

  return <section className="admSolPagina" aria-label="Detalle de solicitud docente">
    <AdminEncabezado
      titulo="Solicitud docente"
      accion={
        <button type="button" className="admSolVolverBtn" onClick={() => ir('/admin/solicitudes')}>
          ← Volver
        </button>
      }
    />

    {cargando && (
      <div className="admSolExpediente" role="status">
        <p className="admSolModalTexto"><CargaDiferida>Cargando expediente…</CargaDiferida></p>
      </div>
    )}

    {!cargando && error && (
      <div className="adminAlerta error" role="alert">
        <span>{error}</span>
        <button type="button" className="adminBtn secundario compacto" onClick={reintentar}>
          Reintentar
        </button>
      </div>
    )}

    {!cargando && detalle && badge && (
      <article className="admSolExpediente">
        <header className="admSolExpCabecera">
          <div className="admSolExpIdentidad">
            <h2>{limpiarNombrePersona(detalle.solicitanteNombre, 'Solicitante')}</h2>
            <span className={`admSolBadge ${badge.clase}`}>{badge.texto}</span>
          </div>
          <time className="admSolExpFecha" dateTime={detalle.creadoEn}>
            {formatearFechaHora(detalle.creadoEn)}
          </time>
        </header>

        <dl className="admSolExpGrid">
          <div className="admSolExpCampo">
            <dt>Correo de cuenta</dt>
            <dd>{detalle.solicitanteEmail ?? '—'}</dd>
          </div>
          <div className="admSolExpCampo">
            <dt>Institución educativa</dt>
            <dd>{limpiarInstitucion(detalle.institucion)}</dd>
          </div>
          <div className="admSolExpCampo">
            <dt>Correo institucional</dt>
            <dd>{detalle.correoInstitucional || '—'}</dd>
          </div>
          <div className="admSolExpCampo ancho">
            <dt>Motivo de la solicitud</dt>
            <dd className="admSolMotivoTexto">{limpiarTextoAuditoria(detalle.motivo) || '—'}</dd>
          </div>
        </dl>

        <div className="admSolComprobante">
          <div className="admSolComprobanteInfo">
            <span className="admSolComprobanteIcono" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                <rect x="3" y="3" width="18" height="18" rx="2.5" />
                <circle cx="8.5" cy="8.5" r="1.5" />
                <polyline points="21 15 16 10 5 21" />
              </svg>
            </span>
            <div className="admSolComprobanteTexto">
              <strong>Comprobante adjunto</strong>
              <span>Imagen PNG</span>
            </div>
          </div>
          <div className="admSolComprobanteAcciones">
            <button
              type="button"
              className="admSolBtnSecundario"
              onClick={() => setVisorAbierto(true)}
            >
              <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" />
                <circle cx="12" cy="12" r="3" />
              </svg>
              Previsualizar
            </button>
            {urlDocumentoDescarga && (
              <a
                href={urlDocumentoDescarga}
                className="admSolBtnSecundario"
                aria-label="Descargar comprobante PNG"
              >
                <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                  <polyline points="7 10 12 15 17 10" />
                  <line x1="12" y1="15" x2="12" y2="3" />
                </svg>
                Descargar
              </a>
            )}
          </div>
        </div>

        {detalle.decididoEn && (
          <section className="admSolResolucion" aria-label="Resolución de la solicitud">
            <h3>Resolución</h3>
            <dl className="admSolExpGrid">
              <div className="admSolExpCampo">
                <dt>Responsable</dt>
                <dd>{limpiarNombrePersona(detalle.decididoPorNombre, 'Administrador')}</dd>
              </div>
              <div className="admSolExpCampo">
                <dt>Fecha y hora de decisión</dt>
                <dd>{formatearFechaHora(detalle.decididoEn)}</dd>
              </div>
              {limpiarTextoAuditoria(detalle.motivoDecision) && (
                <div className="admSolExpCampo ancho">
                  <dt>Observación registrada</dt>
                  <dd className="admSolMotivoTexto">{limpiarTextoAuditoria(detalle.motivoDecision)}</dd>
                </div>
              )}
            </dl>
          </section>
        )}

        {detalle.historialPrevio && detalle.historialPrevio.length > 0 && (
          <section className="admSolHistorial" aria-label="Solicitudes anteriores del mismo usuario">
            <h3>Historial previo</h3>
            <ul className="admSolHistorialLista">
              {detalle.historialPrevio.map(h => {
                const st = etiquetaEstadoSolicitud(h.estado)
                return (
                  <li key={h.id} className="admSolHistorialItem">
                    <div className="admSolHistorialMeta">
                      <strong>{limpiarInstitucion(h.institucion)}</strong>
                      <span>
                        {formatearFechaHora(h.creadoEn)}
                        {limpiarTextoAuditoria(h.motivoDecision) ? ` · ${limpiarTextoAuditoria(h.motivoDecision)}` : ''}
                      </span>
                    </div>
                    <span className={`admSolBadge ${st.clase}`}>{st.texto}</span>
                  </li>
                )
              })}
            </ul>
          </section>
        )}

        {detalle.estado === 'PENDIENTE' && (
          <footer className="admSolDecisionesBarra">
            <button
              type="button"
              className="admSolBtnDecision correccion"
              onClick={() => abrirModal('correccion')}
            >
              Solicitar corrección
            </button>
            <button
              type="button"
              className="admSolBtnDecision rechazar"
              onClick={() => abrirModal('rechazar')}
            >
              Rechazar
            </button>
            <button
              type="button"
              className="admSolBtnDecision aprobar"
              onClick={() => abrirModal('aprobar')}
            >
              Aprobar docente
            </button>
          </footer>
        )}
      </article>
    )}

    {visorAbierto && detalle && urlDocumentoInline && (
      <VisorRecurso
        recurso={{
          subtipo: 'ARCHIVO',
          titulo: 'Comprobante adjunto',
          descripcion: '',
          mimeType: 'image/png',
          youtubeVideoId: null,
          urlExterna: null,
        }}
        urlArchivo={urlDocumentoInline}
        urlDescarga={urlDocumentoDescarga}
        onCerrar={() => setVisorAbierto(false)}
      />
    )}

    {accionModal && detalle && (
      <ModalDecisionSolicitud
        accion={accionModal}
        nombreSolicitante={limpiarNombrePersona(detalle.solicitanteNombre, 'esta cuenta')}
        motivo={motivo}
        onCambiarMotivo={valor => {
          setMotivo(valor)
          if (errorCampo) setErrorCampo('')
        }}
        errorCampo={errorCampo}
        errorGeneral={errorModal}
        procesando={procesando}
        onCerrar={cerrarModal}
        onConfirmar={() => void confirmarDecision()}
      />
    )}
  </section>
}

function ModalDecisionSolicitud({
  accion,
  nombreSolicitante,
  motivo,
  onCambiarMotivo,
  errorCampo,
  errorGeneral,
  procesando,
  onCerrar,
  onConfirmar,
}: {
  accion: AccionDecision
  nombreSolicitante: string
  motivo: string
  onCambiarMotivo: (valor: string) => void
  errorCampo: string
  errorGeneral: string
  procesando: boolean
  onCerrar: () => void
  onConfirmar: () => void
}) {
  const dialogoRef = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const dialogo = dialogoRef.current
    if (!dialogo) return
    if (!dialogo.open) {
      if (typeof dialogo.showModal === 'function') dialogo.showModal()
      else dialogo.setAttribute('open', '')
    }
    return () => {
      if (dialogo.open) {
        if (typeof dialogo.close === 'function') dialogo.close()
        else dialogo.removeAttribute('open')
      }
    }
  }, [])

  const titulo = accion === 'aprobar'
    ? 'Aprobar docente'
    : accion === 'correccion'
      ? 'Solicitar corrección'
      : 'Rechazar solicitud'

  const textoConfirmar = accion === 'aprobar'
    ? 'Aprobar docente'
    : accion === 'correccion'
      ? 'Solicitar corrección'
      : 'Rechazar solicitud'

  const etiquetaCampo = accion === 'aprobar'
    ? 'Observación administrativa (opcional)'
    : accion === 'correccion'
      ? 'Observaciones para el solicitante (obligatorio)'
      : 'Motivo del rechazo (obligatorio)'

  const placeholderCampo = accion === 'aprobar'
    ? 'Ej.: Antecedentes y comprobante verificados.'
    : accion === 'correccion'
      ? 'Indica qué debe corregir o adjuntar nuevamente...'
      : 'Indica el motivo del rechazo...'

  return createPortal(
    <dialog
      ref={dialogoRef}
      className="admSolModalDialog"
      aria-labelledby="admSolModalTitulo"
      onCancel={evento => {
        evento.preventDefault()
        if (!procesando) onCerrar()
      }}
      onClick={evento => {
        if (evento.target === evento.currentTarget && !procesando) onCerrar()
      }}
    >
      <div className="admSolModalCaja">
        <header className="admSolModalCabeza">
          <div className="admSolModalTituloBloque">
            <span className={`admSolModalIcono ${accion}`} aria-hidden="true">
              {accion === 'aprobar' ? (
                <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M20 6 9 17l-5-5" />
                </svg>
              ) : accion === 'correccion' ? (
                <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="12" r="9" />
                  <line x1="12" y1="8" x2="12" y2="12" />
                  <line x1="12" y1="16" x2="12.01" y2="16" />
                </svg>
              ) : (
                <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="12" r="9" />
                  <line x1="15" y1="9" x2="9" y2="15" />
                  <line x1="9" y1="9" x2="15" y2="15" />
                </svg>
              )}
            </span>
            <h2 id="admSolModalTitulo">{titulo}</h2>
          </div>
          <button
            type="button"
            className="admSolModalCerrar"
            aria-label="Cerrar diálogo"
            disabled={procesando}
            onClick={onCerrar}
          >
            ×
          </button>
        </header>

        <div className="admSolModalCuerpo">
          <p className="admSolModalTexto">
            {accion === 'aprobar' ? (
              <>
                Se habilitará el acceso docente en la cuenta de <strong>{nombreSolicitante}</strong>, conservando su identidad y rol estudiantil.
              </>
            ) : accion === 'correccion' ? (
              <>
                La solicitud pasará a estado <strong>En corrección</strong> para que <strong>{nombreSolicitante}</strong> pueda reenviar sus antecedentes desde Mi solicitud.
              </>
            ) : (
              <>
                No se habilitará el acceso docente para <strong>{nombreSolicitante}</strong> y la decisión quedará registrada en el historial de solicitudes.
              </>
            )}
          </p>

          {errorGeneral && (
            <div className="adminAlerta error" role="alert">
              <span>{errorGeneral}</span>
            </div>
          )}

          <label className="admSolModalCampo">
            <span>{etiquetaCampo}</span>
            <textarea
              className="admSolModalTextarea"
              value={motivo}
              maxLength={2000}
              disabled={procesando}
              placeholder={placeholderCampo}
              onChange={e => onCambiarMotivo(e.target.value)}
            />
            {errorCampo && (
              <span className="admSolModalErrorCampo" role="alert">{errorCampo}</span>
            )}
          </label>
        </div>

        <footer className="admSolModalPie">
          <button
            type="button"
            className="admSolBtnSecundario"
            disabled={procesando}
            onClick={onCerrar}
          >
            Cancelar
          </button>
          <button
            type="button"
            className={`admSolBtnDecision ${accion}`}
            disabled={procesando}
            aria-busy={procesando ? 'true' : undefined}
            onClick={onConfirmar}
          >
            {procesando ? 'Guardando…' : textoConfirmar}
          </button>
        </footer>
      </div>
    </dialog>,
    document.body,
  )
}
