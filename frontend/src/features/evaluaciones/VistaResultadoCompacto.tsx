import { useState, type ReactNode } from 'react'
import { AdminEncabezado } from '../admin/AdminEncabezado'
import { SelectorPreguntaCompacto, type EstadoPreguntaSelector } from './SelectorPreguntaCompacto'
import '../docente/papelera-cursos.css'
import '../estudiantes/invitacion-estudiante.css'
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
  etiquetaMiga?: string
  migaActual?: string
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
  acciones?: ReactNode
  preguntas: PreguntaResultadoCompacto[]
}

export function VistaResultadoCompacto({
  ariaLabel,
  onVolverMiga,
  tituloPrincipal,
  subtituloContexto,
  fechaEntregaTexto,
  numeroIntento,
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
  mostrarSoluciones,
  avisoIntegridad,
  acciones,
  preguntas,
}: PropsResultadoCompacto) {
  const [indiceRevision, setIndiceRevision] = useState(0)

  const formatearDecimal = (valor: number) =>
    Number(valor).toLocaleString('es-CL', { maximumFractionDigits: 2 })
  const porcentajeClamped = Math.max(0, Math.min(100, Math.round(Number(porcentaje) || 0)))

  const estadosRevision: EstadoPreguntaSelector[] = preguntas.map(p => {
    if (p.correcta) return 'ok'
    if (p.puntosObtenidos > 0) return 'parcial'
    if (p.sinResponder) return 'omitida'
    return 'err'
  })

  const indiceSeguro = Math.min(indiceRevision, Math.max(0, preguntas.length - 1))
  const preguntaActual = preguntas[indiceSeguro] ?? null

  const estadoActual = preguntaActual ? estadosRevision[indiceSeguro] : 'omitida'
  const metaEstado = estadoActual === 'ok'
    ? { icono: '✓', texto: 'Correcta', badge: 'estBadgeExito', clase: 'ok' }
    : estadoActual === 'parcial'
      ? { icono: '◐', texto: 'Parcialmente correcta', badge: 'estBadgeAmbar', clase: 'parcial' }
      : estadoActual === 'omitida'
        ? { icono: '—', texto: 'Omitida', badge: 'estBadgeNeutro', clase: 'omitida' }
        : { icono: '×', texto: 'Incorrecta', badge: 'estBadgeError', clase: 'err' }

  return (
    <section className="evalShell" aria-label={ariaLabel}>
      <div className="evalShellContenedor">
        <AdminEncabezado
          titulo={tituloPrincipal}
          descripcion={`${subtituloContexto} · Intento #${numeroIntento} · ${fechaEntregaTexto}`}
          accion={
            <button type="button" className="papBtnRestaurar" onClick={onVolverMiga}>
              <span aria-hidden="true">←</span> Volver
            </button>
          }
        />

        <article className="evalResResumenCard">
          <div className="evalResTopFila">
            <div className="evalResPuntajeBloque">
              <span className="evalResPorcentaje">{porcentajeClamped}%</span>
              <span className="evalResPuntos">
                {formatearDecimal(puntajeObtenido)} / {formatearDecimal(puntajeMaximo)} pts
              </span>
            </div>
            {(aprobado !== null || cerradoPorTiempo) && (
              <div className="estBadgesFila">
                {aprobado !== null && (
                  <span className={aprobado ? 'estBadgeExito' : 'estBadgeError'}>
                    {aprobado ? 'Aprobado' : 'No aprobado'}
                  </span>
                )}
                {cerradoPorTiempo && <span className="estBadgeError">Cerrado por tiempo</span>}
              </div>
            )}
          </div>

          <dl className="evalResConteoFila" aria-label="Resumen de respuestas">
            <div className="ok">
              <dt>Correctas:</dt>
              <dd>{correctas}</dd>
            </div>
            {parciales > 0 && (
              <div className="parcial">
                <dt>Parciales:</dt>
                <dd>{parciales}</dd>
              </div>
            )}
            <div className="err">
              <dt>Incorrectas:</dt>
              <dd>{incorrectas}</dd>
            </div>
            {sinResponder > 0 && (
              <div className="warn">
                <dt>Sin responder:</dt>
                <dd>{sinResponder}</dd>
              </div>
            )}
            <div>
              <dt>Total:</dt>
              <dd>{totalPreguntas}</dd>
            </div>
          </dl>

          {acciones && <div className="evalPrepAcciones">{acciones}</div>}
        </article>

        {avisoIntegridad && (
          <div className="evalAvisoExamen">{avisoIntegridad}</div>
        )}

        {preguntaActual && (
          <section className="evalResDetalleCompacto" aria-label="Revisión individual de preguntas">
            <div className="evalResRevisionBar">
              <h2>Revisión de preguntas</h2>
              <SelectorPreguntaCompacto
                total={preguntas.length}
                indiceActual={indiceSeguro}
                estadosPorIndice={estadosRevision}
                modo="resultado"
                onSeleccionar={setIndiceRevision}
              />
            </div>

            <article className={`evalResPreguntaCard ${metaEstado.clase}`}>
              <div className="evalResPreguntaCabeza">
                <span className="evalResFilaNum">Pregunta {preguntaActual.numero}</span>
                <div className="evalResFilaMeta">
                  <span className={metaEstado.badge}>
                    <span aria-hidden="true">{metaEstado.icono}</span> {metaEstado.texto}
                  </span>
                  <span className="evalResFilaPts">
                    {formatearDecimal(preguntaActual.puntosObtenidos)} / {formatearDecimal(preguntaActual.puntosMaximos)} pts
                  </span>
                </div>
              </div>

              <p className="evalResEnunciado">{preguntaActual.enunciado}</p>

              <div className="evalResBloques">
                <div className="evalResDetalleDato">
                  <span className="evalResDatoLabel">Tu respuesta</span>
                  <span className="evalResDatoValor">
                    {preguntaActual.respuestasEstudiante.length > 0
                      ? preguntaActual.respuestasEstudiante.join(' · ')
                      : 'Sin responder'}
                  </span>
                </div>

                {mostrarSoluciones && preguntaActual.respuestasCorrectas.length > 0 && (
                  <div className="evalResDetalleDato">
                    <span className="evalResDatoLabel ok">Respuesta correcta</span>
                    <span className="evalResDatoValor">
                      {preguntaActual.respuestasCorrectas.join(' · ')}
                    </span>
                  </div>
                )}

                {mostrarSoluciones && preguntaActual.explicacion?.trim() && (
                  <div className="evalResExplicacionCompacta">
                    <span className="evalResDatoLabel">Explicación</span>
                    <p>{preguntaActual.explicacion.trim()}</p>
                  </div>
                )}

                {!mostrarSoluciones && (
                  <p className="evalResNotaOculta">
                    La respuesta correcta y la explicación permanecen protegidas mientras queden intentos disponibles en el examen.
                  </p>
                )}
              </div>
            </article>

            <footer className="evalActivaPie">
              <button
                type="button"
                className="papBtnRestaurar"
                disabled={indiceSeguro === 0}
                onClick={() => setIndiceRevision(i => Math.max(0, i - 1))}
              >
                ← Anterior
              </button>
              <button
                type="button"
                className="bibActNuevaBtn"
                disabled={indiceSeguro >= preguntas.length - 1}
                onClick={() => setIndiceRevision(i => Math.min(preguntas.length - 1, i + 1))}
              >
                Siguiente →
              </button>
            </footer>
          </section>
        )}
      </div>
    </section>
  )
}
