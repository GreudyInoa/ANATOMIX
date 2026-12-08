import { useEffect, useState, type FormEvent } from 'react'
import { createPortal } from 'react-dom'
import { api, type EstudianteDetalle, type SolicitudAmpliacion } from '../../lib/api'
import { textoError } from '../../lib/errores'
import { formatearFechaHora } from '../../lib/formato'
import {
  SelectorFechaHora,
  segmentosDesdeFecha,
  validarSegmentosFechaHora,
  type FechaHoraSegmentos,
  type PeriodoHorario,
} from '../../components/SelectorFechaHora'
import './editor-curso-079.css'

function sugerirSegmentos(
  baseIso: string | null | undefined,
  diasExtras = 7,
  conservarHora?: { hora: string; minuto: string; periodo: PeriodoHorario },
): FechaHoraSegmentos {
  const ahora = Date.now()
  const baseMs = baseIso ? Math.max(ahora, new Date(baseIso).getTime()) : ahora
  const sugerida = new Date(baseMs + diasExtras * 24 * 60 * 60 * 1000)
  sugerida.setSeconds(0, 0)
  const seg = segmentosDesdeFecha(sugerida)
  if (conservarHora) {
    const h = Number(conservarHora.hora)
    const m = Number(conservarHora.minuto)
    if (
      /^\d{1,2}$/.test(conservarHora.hora)
      && /^\d{1,2}$/.test(conservarHora.minuto)
      && h >= 1 && h <= 12 && m >= 0 && m <= 59
      && (conservarHora.periodo === 'AM' || conservarHora.periodo === 'PM')
    ) {
      return {
        ...seg,
        hora: String(h).padStart(2, '0'),
        minuto: String(m).padStart(2, '0'),
        periodo: conservarHora.periodo,
      }
    }
  }
  return seg
}

export function validarPlazoAmpliacion(
  seg: FechaHoraSegmentos,
  fechaActualIso: string | null | undefined,
  ahoraMs = Date.now(),
): { valida: true; iso: string } | { valida: false; error: string } {
  const res = validarSegmentosFechaHora(seg)
  if (!res.valida) return res
  const nuevaMs = res.fechaLocal.getTime()
  if (nuevaMs <= ahoraMs) {
    return { valida: false, error: 'La fecha límite no puede estar en el pasado.' }
  }
  if (fechaActualIso && nuevaMs <= new Date(fechaActualIso).getTime()) {
    return { valida: false, error: 'El nuevo plazo debe ser posterior al plazo vigente.' }
  }
  return { valida: true, iso: res.iso }
}

type PropsSolicitud = {
  modo: 'solicitud'
  solicitud: SolicitudAmpliacion
  onCerrar: () => void
  onResuelto: (mensaje: string) => void
}

type PropsDirecta = {
  modo: 'directa'
  detalle: EstudianteDetalle
  onCerrar: () => void
  onResuelto: (mensaje: string, detalleActualizado: EstudianteDetalle) => void
}

export function ModalAmpliacionDocente(props: PropsSolicitud | PropsDirecta) {
  const esSolicitud = props.modo === 'solicitud'
  const fechaActualIso = esSolicitud
    ? (props.solicitud.fechaLimiteActual ?? props.solicitud.fechaLimiteAnterior)
    : props.detalle.fechaLimiteEfectiva
  const estudianteNombre = esSolicitud ? props.solicitud.estudianteNombre : props.detalle.nombre
  const estudianteEmail = esSolicitud ? props.solicitud.estudianteEmail : props.detalle.email
  const cursoNombre = esSolicitud ? props.solicitud.cursoNombre : props.detalle.cursoNombre

  const [accion, setAccion] = useState<'aprobar' | 'rechazar'>('aprobar')
  const [segmentos, setSegmentos] = useState<FechaHoraSegmentos>(() => sugerirSegmentos(fechaActualIso, 7))
  const [comentario, setComentario] = useState('')
  const [guardando, setGuardando] = useState(false)
  const [errorServidor, setErrorServidor] = useState('')

  useEffect(() => {
    const alTecla = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape' && !guardando) props.onCerrar()
    }
    document.addEventListener('keydown', alTecla)
    return () => document.removeEventListener('keydown', alTecla)
  }, [guardando, props])

  const requiereFecha = !esSolicitud || accion === 'aprobar'
  const [ahoraReferencia] = useState(() => Date.now())
  const fechaMinimaMs = fechaActualIso
    ? Math.max(ahoraReferencia, new Date(fechaActualIso).getTime())
    : ahoraReferencia
  const validacionPlazo = validarPlazoAmpliacion(segmentos, fechaActualIso, ahoraReferencia)
  const validacionSintaxis = validarSegmentosFechaHora(segmentos)
  const plazoInvalido = requiereFecha && !validacionPlazo.valida

  function aplicarAtajoDias(dias: number) {
    setSegmentos(actual => sugerirSegmentos(fechaActualIso, dias, {
      hora: actual.hora,
      minuto: actual.minuto,
      periodo: actual.periodo,
    }))
    setErrorServidor('')
  }

  async function enviar(ev: FormEvent) {
    ev.preventDefault()
    if (guardando) return
    setErrorServidor('')

    let nuevaFechaIso: string | null = null
    if (requiereFecha) {
      const resultado = validarPlazoAmpliacion(segmentos, fechaActualIso)
      if (!resultado.valida) {
        setErrorServidor(resultado.error)
        return
      }
      nuevaFechaIso = resultado.iso
    }

    setGuardando(true)
    try {
      if (props.modo === 'solicitud') {
        if (accion === 'aprobar') {
          await api<SolicitudAmpliacion>(`/api/docente/ampliaciones/${props.solicitud.id}/aprobar`, {
            method: 'POST',
            body: JSON.stringify({
              nuevaFechaLimite: nuevaFechaIso,
              comentario: comentario.trim() || null,
              version: props.solicitud.version,
            }),
          })
          props.onResuelto(`Ampliación aprobada para ${estudianteNombre}.`)
        } else {
          await api<SolicitudAmpliacion>(`/api/docente/ampliaciones/${props.solicitud.id}/rechazar`, {
            method: 'POST',
            body: JSON.stringify({
              comentario: comentario.trim() || null,
              version: props.solicitud.version,
            }),
          })
          props.onResuelto(`Solicitud de ${estudianteNombre} rechazada. Se conservó su plazo vigente.`)
        }
      } else {
        const actualizado = await api<EstudianteDetalle>(
          `/api/docente/estudiantes/${props.detalle.inscripcionId}/ampliacion`,
          {
            method: 'POST',
            body: JSON.stringify({
              nuevaFechaLimite: nuevaFechaIso,
              comentario: comentario.trim() || null,
              version: props.detalle.version,
            }),
          },
        )
        props.onResuelto(`Plazo individual ampliado para ${estudianteNombre}.`, actualizado)
      }
    } catch (fallo) {
      setErrorServidor(textoError(fallo))
    } finally {
      setGuardando(false)
    }
  }

  const titulo = esSolicitud ? 'Resolver solicitud de ampliación' : 'Ampliar plazo individual'

  return createPortal(
    <div
      className="estDocModalFondo estDocSubmodalFondo"
      role="presentation"
      onClick={ev => { if (ev.target === ev.currentTarget && !guardando) props.onCerrar() }}
    >
      <div
        className="editorCurso079 axDocModal axDocModalAmpliacion"
        role="dialog"
        aria-modal="true"
        aria-labelledby="axModalAmpliacionTitulo"
      >
        <div className="axDocModalTop">
          <span className={`axDocModalIcono ${esSolicitud && accion === 'rechazar' ? 'peligro' : 'violeta'}`} aria-hidden="true">
            <svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="9" />
              <path d="M12 7v5l3 2" />
            </svg>
          </span>
          <button
            type="button"
            className="axDocModalCerrar"
            onClick={props.onCerrar}
            disabled={guardando}
            aria-label="Cerrar ventana"
          >
            ×
          </button>
        </div>

        <h2 id="axModalAmpliacionTitulo" className="axDocModalTitulo">{titulo}</h2>

        <form className="axDocModalForm" onSubmit={enviar} noValidate>
          <div className="axDocModalRecurso">
            <div className="axAmpResumenPar">
              <div>
                <span className="axDocModalRecursoEtiqueta">Estudiante</span>
                <strong className="axDocModalRecursoNombre">{estudianteNombre}</strong>
                {estudianteEmail && <span className="axAmpSubDato">{estudianteEmail}</span>}
              </div>
              <div>
                <span className="axDocModalRecursoEtiqueta">Curso</span>
                <strong className="axDocModalRecursoNombre">{cursoNombre}</strong>
              </div>
            </div>
          </div>

          {props.modo === 'solicitud' && (
            <div className="axAmpMotivoCaja">
              <span className="axDocModalRecursoEtiqueta">Motivo de la solicitud</span>
              <p>{props.solicitud.motivo}</p>
            </div>
          )}

          {esSolicitud && (
            <div className="axAmpDecisionGrupo" role="radiogroup" aria-label="Decisión sobre la solicitud">
              <button
                type="button"
                role="radio"
                aria-checked={accion === 'aprobar'}
                className={`axAmpDecisionBtn${accion === 'aprobar' ? ' activo aprobar' : ''}`}
                disabled={guardando}
                onClick={() => { setAccion('aprobar'); setErrorServidor('') }}
              >
                Aprobar solicitud
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={accion === 'rechazar'}
                className={`axAmpDecisionBtn${accion === 'rechazar' ? ' activo rechazar' : ''}`}
                disabled={guardando}
                onClick={() => { setAccion('rechazar'); setErrorServidor('') }}
              >
                Rechazar solicitud
              </button>
            </div>
          )}

          {requiereFecha && (
            <>
              <div className="axAmpFechaBloque">
                <SelectorFechaHora
                  valor={segmentos}
                  fechaMinimaMs={fechaMinimaMs}
                  deshabilitado={guardando}
                  invalido={!validacionPlazo.valida}
                  onChange={nuevo => { setSegmentos(nuevo); setErrorServidor('') }}
                />

                {!validacionPlazo.valida && (
                  <p className="axAmpErrorCampo" role="alert">{validacionPlazo.error}</p>
                )}

                <div className="axAmpAtajos" role="group" aria-label="Atajos de ampliación">
                  <button type="button" className="axAmpAtajoBtn" disabled={guardando} onClick={() => aplicarAtajoDias(3)}>
                    +3 días
                  </button>
                  <button type="button" className="axAmpAtajoBtn" disabled={guardando} onClick={() => aplicarAtajoDias(7)}>
                    +7 días
                  </button>
                  <button type="button" className="axAmpAtajoBtn" disabled={guardando} onClick={() => aplicarAtajoDias(14)}>
                    +14 días
                  </button>
                </div>
              </div>

              <div className={`axAmpComparacion${!validacionPlazo.valida ? ' invalida' : ''}`}>
                <div>
                  <span>Plazo anterior</span>
                  <strong>{fechaActualIso ? formatearFechaHora(fechaActualIso) : 'Sin plazo'}</strong>
                </div>
                <span className="axAmpFlecha" aria-hidden="true">→</span>
                <div>
                  <span>Nuevo plazo</span>
                  <strong className={validacionPlazo.valida ? 'axAmpNuevoValor' : 'axAmpValorInvalido'}>
                    {validacionSintaxis.valida
                      ? formatearFechaHora(validacionSintaxis.iso)
                      : 'Fecha u hora inválida'}
                  </strong>
                </div>
              </div>
            </>
          )}

          {esSolicitud && accion === 'rechazar' && (
            <p className="axDocModalNota">
              Al rechazar se conservará la fecha límite vigente del estudiante ({fechaActualIso ? formatearFechaHora(fechaActualIso) : 'sin plazo'}) sin revocar ampliaciones previas.
            </p>
          )}

          <label className="axAmpCampo">
            <span>Comentario para el estudiante (opcional)</span>
            <textarea
              rows={2}
              maxLength={500}
              value={comentario}
              disabled={guardando}
              onChange={ev => setComentario(ev.target.value)}
              placeholder={accion === 'rechazar' ? 'Indica brevemente el motivo si lo deseas.' : 'Ej.: Se habilitan días adicionales para completar el curso.'}
            />
          </label>

          {errorServidor && <p className="axDocModalError" role="alert">{errorServidor}</p>}

          <hr className="axDocModalDivisor" />
          <div className="axDocModalAcciones">
            <button type="button" className="docenteBoton secundario" disabled={guardando} onClick={props.onCerrar}>
              Cancelar
            </button>
            <button
              type="submit"
              className={`docenteBoton${esSolicitud && accion === 'rechazar' ? ' cursosPeligro' : ''}`}
              disabled={guardando || plazoInvalido}
              aria-busy={guardando}
            >
              {guardando
                ? 'Guardando…'
                : esSolicitud
                  ? (accion === 'aprobar' ? 'Aprobar ampliación' : 'Rechazar solicitud')
                  : 'Conceder ampliación'}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body,
  )
}
