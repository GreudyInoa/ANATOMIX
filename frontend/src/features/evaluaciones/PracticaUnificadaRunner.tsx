import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import {
  api,
  ApiError,
  type GuardarRespuestasOut,
  type PracticaUnificadaActiva,
  type PracticaUnificadaResultado,
  type PracticaUnificadaResumen,
} from '../../lib/api'
import { textoError } from '../../lib/errores'
import { formatearFechaHora as fechaHora } from '../../lib/formato'
import { RespuestaPreguntaInteractiva } from '../docente/preguntas/RespuestaPreguntaInteractiva'
import { VistaResultadoCompacto } from './VistaResultadoCompacto'
import './evaluaciones.css'

const ETIQUETA_ESTADO: Record<PracticaUnificadaResumen['estado'], { texto: string; clase: string }> = {
  COMPLETADA: { texto: 'Completada', clase: 'estBadgeExito' },
  EN_CURSO: { texto: 'En curso', clase: 'estBadgeCian' },
  SIN_INTENTOS: { texto: 'Sin iniciar', clase: 'estBadgeNeutro' },
}

type PropsPracticaUnificada = {
  cursoId: string
  resultadoInicialId?: string | null
  ir: (destino: string) => void
}

export function PracticaUnificadaRunner(props: PropsPracticaUnificada) {
  return <PracticaUnificadaContenido key={`${props.cursoId}|${props.resultadoInicialId ?? ''}`} {...props} />
}

function PracticaUnificadaContenido({
  cursoId,
  resultadoInicialId,
  ir,
}: PropsPracticaUnificada) {
  const [resumen, setResumen] = useState<PracticaUnificadaResumen | null>(null)
  const [intento, setIntento] = useState<PracticaUnificadaActiva | null>(null)
  const [resultado, setResultado] = useState<PracticaUnificadaResultado | null>(null)
  const [selecciones, setSelecciones] = useState<Record<string, string[]>>({})
  const [indicePregunta, setIndicePregunta] = useState(0)

  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState('')
  const [iniciando, setIniciando] = useState(false)
  const [guardandoBorrador, setGuardandoBorrador] = useState(false)
  const [guardandoPaso, setGuardandoPaso] = useState(false)
  const [ultimoGuardado, setUltimoGuardado] = useState<string | null>(null)
  const [entregando, setEntregando] = useState(false)
  const [confirmarEntrega, setConfirmarEntrega] = useState(false)

  const versionRef = useRef(0)
  const seleccionesRef = useRef<Record<string, string[]>>({})
  const dirtyRef = useRef(false)
  const guardadoEnVueloRef = useRef<Promise<boolean> | null>(null)
  const entregaEnVueloRef = useRef(false)
  const timerGuardadoRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    seleccionesRef.current = selecciones
  }, [selecciones])

  const rutaCurso = `/cursos/${cursoId}`
  const baseUrl = `/api/me/cursos/${cursoId}/practica`

  const cargarResumen = useCallback(async () => {
    setCargando(true)
    setError('')
    try {
      const datos = await api<PracticaUnificadaResumen>(`${baseUrl}/resumen`)
      setResumen(datos)
      return datos
    } catch (fallo) {
      setError(textoError(fallo))
      return null
    } finally {
      setCargando(false)
    }
  }, [baseUrl])

  const abrirResultado = useCallback(async (intentoId: string) => {
    setCargando(true)
    setError('')
    try {
      const res = await api<PracticaUnificadaResultado>(`${baseUrl}/intentos/${intentoId}/resultado`)
      setResultado(res)
      setIntento(null)
    } catch (fallo) {
      setError(textoError(fallo))
    } finally {
      setCargando(false)
    }
  }, [baseUrl])

  const iniciarOReanudar = useCallback(async () => {
    setIniciando(true)
    setError('')
    try {
      const activo = await api<PracticaUnificadaActiva>(`${baseUrl}/intentos/iniciar`, { method: 'POST' })
      const respuestasIniciales = activo.respuestasGuardadas ?? {}
      versionRef.current = activo.version
      dirtyRef.current = false
      seleccionesRef.current = respuestasIniciales
      setIntento(activo)
      setResultado(null)
      setSelecciones(respuestasIniciales)
      setIndicePregunta(0)
      setUltimoGuardado(null)
    } catch (fallo) {
      setError(textoError(fallo))
      await cargarResumen()
    } finally {
      setIniciando(false)
    }
  }, [baseUrl, cargarResumen])

  useEffect(() => {
    let vigente = true
    api<PracticaUnificadaResumen>(`${baseUrl}/resumen`)
      .then(datos => {
        if (!vigente) return
        setResumen(datos)
        setError('')
        setCargando(false)
        if (resultadoInicialId) {
          void abrirResultado(resultadoInicialId)
        } else if (datos.tieneIntentoActivo) {
          void iniciarOReanudar()
        }
      })
      .catch(fallo => {
        if (!vigente) return
        setError(textoError(fallo))
        setCargando(false)
      })
    return () => { vigente = false }
  }, [baseUrl, abrirResultado, iniciarOReanudar, resultadoInicialId])

  useEffect(() => {
    return () => {
      if (timerGuardadoRef.current) clearTimeout(timerGuardadoRef.current)
    }
  }, [])

  const construirPayloadRespuestas = useCallback((mapa: Record<string, string[]>) => {
    return Object.entries(mapa)
      .filter(([, ids]) => ids.length > 0)
      .map(([preguntaId, opcionIds]) => ({ preguntaId, opcionIds }))
  }, [])

  const guardarBorradorServidor = useCallback(async (
    activo: PracticaUnificadaActiva,
    mostrarError = false,
  ): Promise<boolean> => {
    const guardadoAnterior = guardadoEnVueloRef.current
    const promesa = (async () => {
      if (guardadoAnterior) await guardadoAnterior
      const mapaEnviado = seleccionesRef.current
      setGuardandoBorrador(true)
      try {
        const resp = await api<GuardarRespuestasOut>(`${baseUrl}/intentos/${activo.intentoId}/respuestas`, {
          method: 'PUT',
          body: JSON.stringify({
            version: versionRef.current,
            respuestas: construirPayloadRespuestas(mapaEnviado),
          }),
        })
        versionRef.current = resp.version
        dirtyRef.current = seleccionesRef.current !== mapaEnviado
        setUltimoGuardado(resp.guardadoEn)
        setError('')
        return true
      } catch (fallo) {
        if (fallo instanceof ApiError && fallo.status === 409) {
          const datos = await cargarResumen()
          const entregado = datos?.historial.find(h => h.intentoId === activo.intentoId && h.estado === 'ENTREGADO')
          if (entregado) {
            await abrirResultado(entregado.intentoId)
            return false
          }
        }
        if (mostrarError) {
          setError(`No se pudo guardar tu respuesta. Reintenta para continuar. (${textoError(fallo)})`)
        }
        return false
      } finally {
        setGuardandoBorrador(false)
      }
    })()
    guardadoEnVueloRef.current = promesa
    void promesa.then(() => {
      if (guardadoEnVueloRef.current === promesa) guardadoEnVueloRef.current = null
    })
    return promesa
  }, [baseUrl, construirPayloadRespuestas, cargarResumen, abrirResultado])

  const guardarPendiente = useCallback(async (forzar = false): Promise<boolean> => {
    if (!intento) return true
    if (timerGuardadoRef.current) {
      clearTimeout(timerGuardadoRef.current)
      timerGuardadoRef.current = null
    }
    if (!forzar && !dirtyRef.current) {
      if (guardadoEnVueloRef.current) return guardadoEnVueloRef.current
      return true
    }
    return guardarBorradorServidor(intento, true)
  }, [intento, guardarBorradorServidor])

  const irAPregunta = useCallback(async (nuevoIndice: number, exigirGuardado = false) => {
    if (!intento || entregando || guardandoPaso) return
    const destino = Math.max(0, Math.min(intento.preguntas.length - 1, nuevoIndice))
    if (destino === indicePregunta) return

    if (exigirGuardado || dirtyRef.current) {
      setGuardandoPaso(true)
      const ok = await guardarPendiente(exigirGuardado)
      setGuardandoPaso(false)
      if (!ok) return
    }
    setIndicePregunta(destino)
  }, [intento, entregando, guardandoPaso, indicePregunta, guardarPendiente])

  const salirYContinuarLuego = useCallback(async () => {
    if (entregando || guardandoPaso) return
    if (dirtyRef.current) {
      setGuardandoPaso(true)
      const ok = await guardarPendiente(true)
      setGuardandoPaso(false)
      if (!ok) return
    }
    ir(rutaCurso)
  }, [entregando, guardandoPaso, guardarPendiente, ir, rutaCurso])

  const ejecutarEntrega = useCallback(async () => {
    if (!intento || entregaEnVueloRef.current) return
    entregaEnVueloRef.current = true
    if (timerGuardadoRef.current) {
      clearTimeout(timerGuardadoRef.current)
      timerGuardadoRef.current = null
    }
    if (guardadoEnVueloRef.current) {
      await guardadoEnVueloRef.current
    }
    setConfirmarEntrega(false)
    setEntregando(true)
    setError('')
    try {
      const res = await api<PracticaUnificadaResultado>(`${baseUrl}/intentos/${intento.intentoId}/entregar`, {
        method: 'POST',
        body: JSON.stringify({
          version: versionRef.current,
          respuestas: construirPayloadRespuestas(seleccionesRef.current),
        }),
      })
      dirtyRef.current = false
      setResultado(res)
      setIntento(null)
      await cargarResumen()
    } catch (fallo) {
      if (fallo instanceof ApiError && fallo.status === 409) {
        const datos = await cargarResumen()
        const entregado = datos?.historial.find(h => h.intentoId === intento.intentoId && h.estado === 'ENTREGADO')
        if (entregado) {
          await abrirResultado(entregado.intentoId)
          return
        }
      }
      setError(textoError(fallo))
    } finally {
      setEntregando(false)
      entregaEnVueloRef.current = false
    }
  }, [intento, baseUrl, construirPayloadRespuestas, cargarResumen, abrirResultado])

  function cambiarRespuesta(preguntaId: string, nuevas: string[]) {
    if (!intento || entregando || guardandoPaso) return
    const actualizado = { ...seleccionesRef.current, [preguntaId]: nuevas }
    seleccionesRef.current = actualizado
    dirtyRef.current = true
    setSelecciones(actualizado)
    setError('')
    if (timerGuardadoRef.current) clearTimeout(timerGuardadoRef.current)
    timerGuardadoRef.current = setTimeout(() => {
      void guardarBorradorServidor(intento, false)
    }, 450)
  }

  const totalPreguntas = intento?.preguntas.length ?? 0
  const respondidas = intento
    ? intento.preguntas.filter(p => (selecciones[p.preguntaId]?.length ?? 0) > 0).length
    : 0
  const todasRespondidas = totalPreguntas > 0 && respondidas === totalPreguntas
  const esUltimaPregunta = totalPreguntas > 0 && indicePregunta >= totalPreguntas - 1

  if (cargando && !resumen && !intento && !resultado) {
    return <section className="estContenedor estContenedorMedio">
      <div className="estCard estEstadoCarga" role="status">Cargando práctica del curso…</div>
    </section>
  }

  if (error && !resumen && !intento && !resultado) {
    return <section className="estContenedor estContenedorAngosto">
      <article className="estCard estCardError estCardInvitacionCentrada" role="alert">
        <h1>No se pudo abrir la práctica</h1>
        <p className="estTextoCentrado">{error}</p>
        <div className="estAccionesCentradas">
          <button type="button" className="estBtnPrimario" onClick={() => ir(rutaCurso)}>
            Volver al curso
          </button>
        </div>
      </article>
    </section>
  }

  if (resultado) {
    const parciales = resultado.preguntas.filter(p => !p.correcta && Number(p.puntosObtenidos) > 0).length
    const sinResponder = resultado.preguntas.filter(p => p.opcionesSeleccionadasIds.length === 0).length
    const incorrectasRespondidas = Math.max(0, resultado.totalPreguntas - resultado.correctas - parciales - sinResponder)

    return <VistaResultadoCompacto
      ariaLabel="Resultado de la práctica del curso"
      etiquetaMiga={resultado.cursoNombre}
      migaActual="Resultado de práctica"
      onVolverMiga={() => ir(rutaCurso)}
      tituloPrincipal="Práctica completada"
      subtituloContexto={resultado.cursoNombre}
      fechaEntregaTexto={fechaHora(resultado.entregadoEn)}
      numeroIntento={resultado.numeroIntento}
      estadoEtiqueta="Completada"
      tono="exito"
      porcentaje={Number(resultado.porcentajeGlobal)}
      puntajeObtenido={Number(resultado.puntajeObtenido)}
      puntajeMaximo={Number(resultado.puntajeMaximo)}
      aprobado={null}
      totalPreguntas={resultado.totalPreguntas}
      correctas={resultado.correctas}
      parciales={parciales}
      incorrectas={incorrectasRespondidas}
      sinResponder={sinResponder}
      mostrarSoluciones={true}
      acciones={<>
        <button type="button" className="estBtnPrimario" onClick={() => ir(rutaCurso)}>
          Regresar al curso
        </button>
        <button
          type="button"
          className="estBtnSecundario"
          disabled={iniciando}
          onClick={() => void iniciarOReanudar()}
        >
          {iniciando ? 'Preparando…' : 'Volver a practicar'}
        </button>
        <button type="button" className="estBtnSecundario" onClick={() => setResultado(null)}>
          Ver historial
        </button>
      </>}
      preguntas={resultado.preguntas.map((p, idx) => ({
        id: p.preguntaId,
        numero: idx + 1,
        enunciado: p.enunciado,
        correcta: p.correcta,
        sinResponder: p.opcionesSeleccionadasIds.length === 0,
        puntosObtenidos: Number(p.puntosObtenidos),
        puntosMaximos: Number(p.puntosMaximos),
        respuestasEstudiante: p.opcionesSeleccionadasTextos ?? [],
        respuestasCorrectas: p.opcionesCorrectasTextos ?? [],
        explicacion: p.explicacion,
      }))}
    />
  }

  if (intento) {
    const preguntaActual = intento.preguntas[indicePregunta]
    const porcentajeProgreso = totalPreguntas > 0 ? Math.round((respondidas / totalPreguntas) * 100) : 0
    const bloqueado = entregando || guardandoPaso

    return <section className="estContenedor estContenedorMedio" aria-label="Práctica del curso en ejecución">
      <header className="estCard evalActivaCabeza">
        <div className="evalActivaTitulo">
          <div className="estBadgesFila">
            <span className="estBadgeVioleta">Práctica del curso</span>
            <span className="estBadgeNeutro">Intento #{intento.numeroIntento}</span>
            <span className="estBadgeCian">Pregunta {indicePregunta + 1} de {totalPreguntas}</span>
            {guardandoBorrador || guardandoPaso ? (
              <span className="estBadgeCian">Guardando avance…</span>
            ) : ultimoGuardado ? (
              <span className="estBadgeExito">Avance guardado</span>
            ) : null}
          </div>
          <h1>{intento.cursoNombre}</h1>
        </div>

        <div className="evalActivaMetaDer">
          <div className="evalAvanceBox">
            <span>Progreso global ({porcentajeProgreso}%)</span>
            <strong>{respondidas} / {totalPreguntas} respondidas</strong>
          </div>
        </div>
      </header>

      {error && <div className="estCard estCardError" role="alert" style={{ marginBottom: 14 }}><p>{error}</p></div>}

      <div className="evalNavegadorPreguntas" role="navigation" aria-label="Navegación entre preguntas">
        {intento.preguntas.map((p, i) => {
          const marcada = (selecciones[p.preguntaId]?.length ?? 0) > 0
          return (
            <button
              key={p.preguntaId}
              type="button"
              disabled={bloqueado}
              className={`evalNavNum${i === indicePregunta ? ' actual' : ''}${marcada ? ' respondida' : ''}`}
              aria-current={i === indicePregunta ? 'step' : undefined}
              onClick={() => void irAPregunta(i, false)}
            >
              {i + 1}
            </button>
          )
        })}
      </div>

      {preguntaActual && (
        <div className="evalPreguntaWrap">
          <RespuestaPreguntaInteractiva
            idGrupo={`prac-uni-${intento.intentoId}-${preguntaActual.preguntaId}`}
            indice={indicePregunta}
            tipo={preguntaActual.tipo}
            enunciado={preguntaActual.enunciado}
            puntos={preguntaActual.puntos}
            seleccionMultiple={preguntaActual.seleccionMultiple}
            cantidadRespuestasCorrectas={preguntaActual.cantidadRespuestasCorrectas}
            opciones={preguntaActual.opciones.map(o => ({ clave: o.id, texto: o.texto }))}
            seleccionadas={selecciones[preguntaActual.preguntaId] ?? []}
            onCambiarSeleccion={nuevas => cambiarRespuesta(preguntaActual.preguntaId, nuevas)}
            deshabilitado={bloqueado}
          />
        </div>
      )}

      <footer className="evalActivaPie">
        <div className="evalPieNav">
          <button
            type="button"
            className="estBtnSecundario"
            disabled={indicePregunta === 0 || bloqueado}
            onClick={() => void irAPregunta(indicePregunta - 1, false)}
          >
            ← Anterior
          </button>
          <button
            type="button"
            className="estBtnSecundario"
            disabled={bloqueado}
            onClick={() => void salirYContinuarLuego()}
          >
            Salir y continuar luego
          </button>
        </div>

        {!esUltimaPregunta ? (
          <button
            type="button"
            className="estBtnPrimario"
            disabled={bloqueado}
            onClick={() => void irAPregunta(indicePregunta + 1, true)}
          >
            {guardandoPaso ? 'Guardando…' : 'Siguiente →'}
          </button>
        ) : (
          <button
            type="button"
            className="estBtnPrimario"
            disabled={bloqueado}
            onClick={async () => {
              if (dirtyRef.current) {
                setGuardandoPaso(true)
                const ok = await guardarPendiente(true)
                setGuardandoPaso(false)
                if (!ok) return
              }
              setConfirmarEntrega(true)
            }}
          >
            {entregando ? 'Corrigiendo…' : guardandoPaso ? 'Guardando…' : 'Finalizar práctica'}
          </button>
        )}
      </footer>

      {confirmarEntrega && createPortal(
        <div
          className="estModalFondo"
          role="presentation"
          onClick={e => { if (e.target === e.currentTarget && !entregando) setConfirmarEntrega(false) }}
        >
          <div className="estModalCaja estModalPequeno" role="dialog" aria-modal="true" aria-labelledby="modalEntregarPracticaTitulo">
            <div className="estModalCabecera">
              <h2 id="modalEntregarPracticaTitulo">Confirmar entrega de la práctica</h2>
              <button type="button" className="estModalCerrar" aria-label="Cerrar" disabled={entregando} onClick={() => setConfirmarEntrega(false)}>×</button>
            </div>
            {todasRespondidas ? (
              <p className="estModalTexto">
                Has respondido las <strong>{totalPreguntas}</strong> preguntas de la práctica del curso. Al entregar se calculará tu resultado global y podrás revisar cada explicación.
              </p>
            ) : (
              <p className="estModalTexto">
                Te faltan <strong>{totalPreguntas - respondidas}</strong> {totalPreguntas - respondidas === 1 ? 'pregunta' : 'preguntas'} por responder. Responde todas las preguntas antes de finalizar.
              </p>
            )}
            <div className="estModalAcciones">
              <button type="button" className="estBtnSecundario" disabled={entregando} onClick={() => setConfirmarEntrega(false)}>
                Seguir revisando
              </button>
              <button
                type="button"
                className="estBtnPrimario"
                disabled={entregando || !todasRespondidas}
                onClick={() => void ejecutarEntrega()}
              >
                {entregando ? 'Corrigiendo…' : 'Entregar práctica'}
              </button>
            </div>
          </div>
        </div>,
        document.body,
      )}
    </section>
  }

  if (!resumen) return null
  const badgeEstado = ETIQUETA_ESTADO[resumen.estado] ?? ETIQUETA_ESTADO.SIN_INTENTOS

  return <section className="estContenedor estContenedorMedio" aria-label="Práctica del curso">
    <nav className="estMigas" aria-label="Ubicación">
      <button type="button" className="estMigaVolver" onClick={() => ir(rutaCurso)}>
        <span aria-hidden="true">‹</span> {resumen.cursoNombre}
      </button>
      <span className="estMigaSep" aria-hidden="true">/</span>
      <span className="estMigaActual">Práctica del curso</span>
    </nav>

    {error && <div className="estCard estCardError" role="alert" style={{ marginBottom: 14 }}><p>{error}</p></div>}

    <article className="estCard evalPresentacion">
      <div className="estBadgesFila">
        <span className="estBadgeVioleta">Práctica integrada del curso</span>
        <span className={badgeEstado.clase}>{badgeEstado.texto}</span>
        {resumen.modalidades.map(m => (
          <span key={m} className="estBadgeNeutro">{m}</span>
        ))}
        {resumen.mejorPorcentaje != null && (
          <span className="estBadgeExito">Mejor resultado: {resumen.mejorPorcentaje}%</span>
        )}
      </div>

      <h1>Práctica del curso</h1>
      <p className="estDescripcion">
        Reúne todas las preguntas prácticas asignadas por tu docente en un recorrido continuo con guardado automático y retroalimentación educativa al finalizar.
      </p>

      <dl className="estMetricasGrid">
        <div>
          <dt>Total preguntas</dt>
          <dd>{resumen.totalPreguntas}</dd>
        </div>
        <div>
          <dt>Puntaje máximo</dt>
          <dd>{resumen.puntajeMaximo} pts</dd>
        </div>
        <div>
          <dt>Intentos entregados</dt>
          <dd>{resumen.cantidadIntentos}</dd>
        </div>
        <div>
          <dt>Mejor puntaje</dt>
          <dd>
            {resumen.mejorPuntaje != null && resumen.puntajeMaximoMejor != null
              ? `${resumen.mejorPuntaje} / ${resumen.puntajeMaximoMejor} pts`
              : '—'}
          </dd>
        </div>
      </dl>

      {resumen.actividadesIncluidas.length > 0 && (
        <p className="estMetaLinea">
          Integrada a partir de {resumen.actividadesIncluidas.length}{' '}
          {resumen.actividadesIncluidas.length === 1 ? 'actividad vinculada' : 'actividades vinculadas'} por el docente
          {' '}({resumen.actividadesIncluidas.map(a => a.titulo).join(' · ')}).
        </p>
      )}

      <div className="estAcciones">
        {resumen.puedeIniciar ? (
          <button
            type="button"
            className="estBtnPrimario"
            disabled={iniciando}
            onClick={() => void iniciarOReanudar()}
          >
            {iniciando
              ? 'Preparando…'
              : resumen.tieneIntentoActivo
                ? `Continuar práctica (${resumen.preguntasRespondidasActivo}/${resumen.totalPreguntas}) →`
                : resumen.cantidadIntentos > 0
                  ? 'Volver a practicar →'
                  : 'Comenzar práctica →'}
          </button>
        ) : (
          <span className="estBadgeNeutro">No hay preguntas prácticas configuradas todavía</span>
        )}
        {resumen.ultimoIntentoEntregadoId && (
          <button
            type="button"
            className="estBtnSecundario"
            onClick={() => void abrirResultado(resumen.ultimoIntentoEntregadoId!)}
          >
            Ver último resultado
          </button>
        )}
        <button type="button" className="estBtnSecundario" onClick={() => ir(rutaCurso)}>
          Volver al curso
        </button>
      </div>
    </article>

    {resumen.historial.length > 0 && (
      <section className="evalHistorial" aria-label="Historial de intentos de la práctica">
        <h2>Intentos realizados</h2>
        <ul className="evalHistLista">
          {resumen.historial.map(item => (
            <li key={item.intentoId} className="estCard evalHistFila">
              <div>
                <strong>Intento #{item.numeroIntento}</strong>
                <span className="estMetaLinea">
                  {item.estado === 'ENTREGADO'
                    ? `Entregado el ${fechaHora(item.entregadoEn)} · ${item.correctas}/${item.totalPreguntas} correctas`
                    : `Iniciado el ${fechaHora(item.iniciadoEn)} (en curso)`}
                </span>
              </div>
              <div className="evalHistDer">
                {item.estado === 'ENTREGADO' && item.puntajeObtenido != null && (
                  <span className="estBadgeCian">
                    {item.puntajeObtenido} / {item.puntajeMaximo} pts ({item.porcentajeObtenido ?? 0}%)
                  </span>
                )}
                {item.estado === 'ENTREGADO' ? (
                  <button
                    type="button"
                    className="estBtnSecundario estBtnChico"
                    onClick={() => void abrirResultado(item.intentoId)}
                  >
                    Ver resultado
                  </button>
                ) : (
                  <button
                    type="button"
                    className="estBtnPrimario estBtnChico"
                    onClick={() => void iniciarOReanudar()}
                  >
                    Continuar
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      </section>
    )}

    {resumen.historialPrevio.length > 0 && (
      <section className="evalHistorial" aria-label="Registros históricos previos">
        <h2>Registros previos conservados</h2>
        <p className="estMetaLinea">
          Intentos individuales registrados antes de unificar la práctica del curso. Se conservan como respaldo histórico y no reemplazan el resultado de la práctica unificada.
        </p>
        <ul className="evalHistLista">
          {resumen.historialPrevio.map(prev => (
            <li key={prev.actividadId} className="estCard evalHistFila">
              <div>
                <strong>{prev.actividadTitulo}</strong>
                <span className="estMetaLinea">
                  {prev.cantidadIntentos} {prev.cantidadIntentos === 1 ? 'intento previo' : 'intentos previos'}
                  {prev.ultimoIntentoEn ? ` · Último el ${fechaHora(prev.ultimoIntentoEn)}` : ''}
                </span>
              </div>
              <div className="evalHistDer">
                {prev.mejorPuntaje != null && prev.puntajeMaximo != null && (
                  <span className="estBadgeNeutro">{prev.mejorPuntaje} / {prev.puntajeMaximo} pts</span>
                )}
              </div>
            </li>
          ))}
        </ul>
      </section>
    )}
  </section>
}
