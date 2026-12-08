import { useState, type ReactNode } from 'react'
import './evaluaciones.css'

export type PreguntaResultadoCompacto = {
  id: string
  numero: number
  enunciado: string
  correcta: boolean
  sinResponder: boolean
  puntosObtenidos: number
  puntosMaximos: number
  respuestasEstudiante: string[]
  respuestasCorrectas: string[]
  explicacion: string | null
}

type PropsResultadoCompacto = {
  ariaLabel: string
  etiquetaMiga: string
  migaActual: string
  onVolverMiga: () => void
  tituloPrincipal: string
  subtituloContexto: string
  fechaEntregaTexto: string
  numeroIntento: number
  estadoEtiqueta: string
  tono: 'exito' | 'error' | 'neutro'
  cerradoPorTiempo?: boolean
  porcentaje: number
  puntajeObtenido: number
  puntajeMaximo: number
  aprobado: boolean | null
  totalPreguntas: number
  correctas: number
  parciales?: number
  incorrectas: number
  sinResponder: number
  porcentajeAprobacion?: number | null
  intentosRestantes?: number | null
  mostrarSoluciones: boolean
  avisoIntegridad?: string | null
  acciones: ReactNode
  preguntas: PreguntaResultadoCompacto[]
}

export function VistaResultadoCompacto({
  ariaLabel,
  etiquetaMiga,
  migaActual,
  onVolverMiga,
  tituloPrincipal,
  subtituloContexto,
  fechaEntregaTexto,
  numeroIntento,
  estadoEtiqueta,
  tono,
  cerradoPorTiempo = false,
  porcentaje,
  puntajeObtenido,
  puntajeMaximo,
  aprobado,
  totalPreguntas,
  correctas,
  parciales = 0,
  incorrectas,
  sinResponder,
  porcentajeAprobacion,
  intentosRestantes,
  mostrarSoluciones,
  avisoIntegridad,
  acciones,
  preguntas,
}: PropsResultadoCompacto) {
  const [abiertas, setAbiertas] = useState<Record<string, boolean>>({})

  const formatearDecimal = (valor: number) =>
    Number(valor).toLocaleString('es-CL', { maximumFractionDigits: 2 })
  const porcentajeClamped = Math.max(0, Math.min(100, Math.round(Number(porcentaje) || 0)))
  const radio = 33
  const circunferencia = 2 * Math.PI * radio
  const trazoOffset = circunferencia - (porcentajeClamped / 100) * circunferencia
  const claseBadgeEstado = tono === 'exito' ? 'estBadgeExito' : tono === 'error' ? 'estBadgeError' : 'estBadgeCian'

  function alternarFila(id: string) {
    setAbiertas(actual => ({ ...actual, [id]: !actual[id] }))
  }

  return <section className="estContenedor estContenedorMedio evalResContenedor" aria-label={ariaLabel}>
    <nav className="estMigas" aria-label="Ubicación">
      <button type="button" className="estMigaVolver" onClick={onVolverMiga}>
        <span aria-hidden="true">‹</span> {etiquetaMiga}
      </button>
      <span className="estMigaSep" aria-hidden="true">/</span>
      <span className="estMigaActual">{migaActual}</span>
    </nav>

    <article className={`estCard evalResCardCompacta ${tono}`}>
      <div className="evalResCabeceraFila">
        <div className="evalResIdentidad">
          <div className={`evalResIcono ${tono}`} aria-hidden="true">
            {tono === 'error' ? (
              <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="9" />
                <path d="m15 9-6 6M9 9l6 6" />
              </svg>
            ) : (
              <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="9" />
                <path d="m8.5 12.2 2.4 2.4 4.8-5.1" />
              </svg>
            )}
          </div>
          <div className="evalResTitulos">
            <div className="estBadgesFila">
              <span className={claseBadgeEstado}>{estadoEtiqueta}</span>
              <span className="estBadgeVioleta">Intento #{numeroIntento}</span>
              {cerradoPorTiempo && <span className="estBadgeError">Cerrado por tiempo</span>}
            </div>
            <h1>{tituloPrincipal}</h1>
            <p className="evalResSubtitulo">
              {subtituloContexto} · Entregado el {fechaEntregaTexto}
            </p>
          </div>
        </div>

        <div className="evalResIndicadorWrap" aria-label={`Resultado ${porcentajeClamped} por ciento`}>
          <div className="evalResAnillo">
            <svg viewBox="0 0 80 80" width="78" height="78" aria-hidden="true">
              <circle cx="40" cy="40" r={radio} className="evalResAnilloFondo" />
              <circle
                cx="40"
                cy="40"
                r={radio}
                className={`evalResAnilloValor ${tono}`}
                strokeDasharray={circunferencia}
                strokeDashoffset={trazoOffset}
              />
            </svg>
            <span className="evalResAnilloTexto">{porcentajeClamped}%</span>
          </div>
          <div className="evalResMarcadorInfo">
            <strong>{formatearDecimal(puntajeObtenido)} / {formatearDecimal(puntajeMaximo)} pts</strong>
            {aprobado !== null && (
              <span className={aprobado ? 'evalResEstadoTxt ok' : 'evalResEstadoTxt err'}>
                {aprobado ? 'Aprobado' : 'No aprobado'}
              </span>
            )}
          </div>
        </div>
      </div>

      <dl className="evalResStatsFila" aria-label="Resumen de respuestas">
        <div className="evalResStatItem">
          <dt>Preguntas</dt>
          <dd>{totalPreguntas}</dd>
        </div>
        <div className="evalResStatItem ok">
          <dt>Correctas</dt>
          <dd>{correctas}</dd>
        </div>
        {parciales > 0 && (
          <div className="evalResStatItem parcial">
            <dt>Parciales</dt>
            <dd>{parciales}</dd>
          </div>
        )}
        <div className="evalResStatItem err">
          <dt>Incorrectas</dt>
          <dd>{incorrectas}</dd>
        </div>
        {sinResponder > 0 && (
          <div className="evalResStatItem warn">
            <dt>Sin responder</dt>
            <dd>{sinResponder}</dd>
          </div>
        )}
        {porcentajeAprobacion != null && (
          <div className="evalResStatItem">
            <dt>Mín. aprobación</dt>
            <dd>{porcentajeAprobacion}%</dd>
          </div>
        )}
        {intentosRestantes !== undefined && (
          <div className="evalResStatItem">
            <dt>Intentos disp.</dt>
            <dd>{intentosRestantes === null ? 'Ilimitados' : intentosRestantes}</dd>
          </div>
        )}
      </dl>

      <div className="evalResAcciones">{acciones}</div>
    </article>

    {avisoIntegridad && (
      <div className="estAvisoCian evalResAvisoCompacto">{avisoIntegridad}</div>
    )}

    <section className="evalResDetalleCompacto" aria-label="Detalle de respuestas">
      <div className="evalResDetalleHead">
        <h2>Detalle de respuestas</h2>
        <span>Pulsa una pregunta para desplegar tu respuesta y retroalimentación</span>
      </div>

      <ul className="evalResAcordeonLista">
        {preguntas.map(p => {
          const abierta = Boolean(abiertas[p.id])
          const esParcial = !p.correcta && p.puntosObtenidos > 0
          const estadoClase = p.correcta ? 'ok' : esParcial ? 'parcial' : p.sinResponder ? 'warn' : 'err'
          const estadoTexto = p.correcta
            ? 'Correcta'
            : esParcial
              ? 'Parcialmente correcta'
              : p.sinResponder
                ? 'Sin responder'
                : 'Incorrecta'
          const badgeClase = p.correcta
            ? 'estBadgeExito'
            : esParcial
              ? 'estBadgeAmbar'
              : p.sinResponder
                ? 'estBadgeNeutro'
                : 'estBadgeError'
          const aciertos = mostrarSoluciones && p.respuestasCorrectas.length > 1
            ? p.respuestasEstudiante.filter(r => p.respuestasCorrectas.includes(r)).length
            : null

          return (
            <li key={p.id} className={`evalResAcordeonItem ${estadoClase}${abierta ? ' abierta' : ''}`}>
              <button
                type="button"
                className="evalResAcordeonBtn"
                aria-expanded={abierta}
                onClick={() => alternarFila(p.id)}
              >
                <span className="evalResFilaNum">{p.numero}</span>
                <span className="evalResFilaEnunciado">{p.enunciado}</span>
                <span className="evalResFilaMeta">
                  <span className={badgeClase}>{estadoTexto}</span>
                  <span className="evalResFilaPts">
                    {formatearDecimal(p.puntosObtenidos)}/{formatearDecimal(p.puntosMaximos)} pts
                  </span>
                  <svg
                    className={`evalResChevron${abierta ? ' rotado' : ''}`}
                    viewBox="0 0 24 24"
                    width="16"
                    height="16"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <polyline points="6 9 12 15 18 9" />
                  </svg>
                </span>
              </button>

              {abierta && (
                <div className="evalResAcordeonCuerpo">
                  <div className="evalResDetalleDato">
                    <span className="evalResDatoLabel">Tu respuesta:</span>
                    <span className="evalResDatoValor">
                      {p.respuestasEstudiante.length > 0 ? p.respuestasEstudiante.join(' · ') : 'Sin responder'}
                    </span>
                  </div>

                  {mostrarSoluciones && (
                    <div className="evalResMetricasFila">
                      {aciertos != null && (
                        <span>Aciertos: <strong>{aciertos}/{p.respuestasCorrectas.length}</strong></span>
                      )}
                      <span>
                        Puntaje: <strong>{formatearDecimal(p.puntosObtenidos)}/{formatearDecimal(p.puntosMaximos)} pts</strong>
                      </span>
                    </div>
                  )}

                  {mostrarSoluciones && p.respuestasCorrectas.length > 0 && (
                    <div className="evalResDetalleDato">
                      <span className="evalResDatoLabel ok">Respuesta correcta:</span>
                      <span className="evalResDatoValor">{p.respuestasCorrectas.join(' · ')}</span>
                    </div>
                  )}

                  {mostrarSoluciones && p.explicacion?.trim() && (
                    <p className="evalResExplicacionCompacta">{p.explicacion}</p>
                  )}

                  {!mostrarSoluciones && (
                    <p className="evalResNotaOculta">
                      La respuesta correcta y retroalimentación permanecen protegidas mientras queden intentos disponibles en el examen.
                    </p>
                  )}
                </div>
              )}
            </li>
          )
        })}
      </ul>
    </section>
  </section>
}
