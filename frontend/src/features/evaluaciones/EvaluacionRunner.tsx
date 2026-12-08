import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import {
  api,
  ApiError,
  type EvaluacionResumenEstudiante,
  type GuardarRespuestasOut,
  type IntentoEvaluacionActivo,
  type IntentoEvaluacionResultado,
} from '../../lib/api'
import { textoError } from '../../lib/errores'
import { formatearFechaHora as fechaHora, formatearTiempoRestante } from '../../lib/formato'
import { RespuestaPreguntaInteractiva } from '../docente/preguntas/RespuestaPreguntaInteractiva'
import { VistaResultadoCompacto } from './VistaResultadoCompacto'
import './evaluaciones.css'

export type ModoFlujoEvaluacion = 'publica' | 'practica_curso' | 'examen_curso'

const ETIQUETA_TIPO: Record<string, string> = {
  QUIZ: 'Quiz',
  VERDADERO_FALSO: 'Verdadero o falso',
  MIXTA: 'Mixta',
  EXAMEN: 'Examen final',
}

type PropsEvaluacionRunner = {
  modo: ModoFlujoEvaluacion
  actividadId?: string
  cursoId?: string
  resultadoInicialId?: string | null
  ir: (destino: string) => void
}

export function EvaluacionRunner(props: PropsEvaluacionRunner) {
  const clave = `${props.modo}|${props.cursoId ?? ''}|${props.actividadId ?? ''}|${props.resultadoInicialId ?? ''}`
  return <EvaluacionRunnerContenido key={clave} {...props} />
}

function EvaluacionRunnerContenido({
  modo,
  actividadId,
  cursoId,
  resultadoInicialId,
  ir,
}: PropsEvaluacionRunner) {
  const [resumen, setResumen] = useState<EvaluacionResumenEstudiante | null>(null)
  const [intento, setIntento] = useState<IntentoEvaluacionActivo | null>(null)
  const [resultado, setResultado] = useState<IntentoEvaluacionResultado | null>(null)
  const [selecciones, setSelecciones] = useState<Record<string, string[]>>({})
  const [indicePregunta, setIndicePregunta] = useState(0)

  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState('')
  const [iniciando, setIniciando] = useState(false)
  const [guardandoBorrador, setGuardandoBorrador] = useState(false)
  const [guardandoPaso, setGuardandoPaso] = useState(false)
  const [ultimoGuardado, setUltimoGuardado] = useState<string | null>(null)
  const [entregando, setEntregando] = useState(false)

  const [confirmarInicio, setConfirmarInicio] = useState(false)
  const [confirmarEntrega, setConfirmarEntrega] = useState(false)

  const [reloj, setReloj] = useState<{ intentoId: string; ahoraMs: number } | null>(null)
  const offsetServidorRef = useRef(0)
  const versionRef = useRef(0)
  const seleccionesRef = useRef<Record<string, string[]>>({})
  const dirtyRef = useRef(false)
  const guardadoEnVueloRef = useRef<Promise<boolean> | null>(null)
  const entregaEnVueloRef = useRef(false)
  const entregaAutoDisparadaRef = useRef(false)
  const timerGuardadoRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    seleccionesRef.current = selecciones
  }, [selecciones])

  const urlResumen = useMemo(() => {
    if (modo === 'examen_curso') return `/api/me/cursos/${cursoId}/examen/resumen`
    if (modo === 'practica_curso') return `/api/me/cursos/${cursoId}/practicas/${actividadId}/resumen`
    return `/api/evaluaciones/${actividadId}/resumen`
  }, [modo, cursoId, actividadId])

  const urlIniciar = useMemo(() => {
    if (modo === 'examen_curso') return `/api/me/cursos/${cursoId}/examen/intentos/iniciar`
    if (modo === 'practica_curso') return `/api/me/cursos/${cursoId}/practicas/${actividadId}/intentos/iniciar`
    return `/api/evaluaciones/${actividadId}/intentos/iniciar`
  }, [modo, cursoId, actividadId])

  const urlIntentoBase = useCallback((actId: string, intentoId: string) => {
    if (modo === 'examen_curso') return `/api/me/cursos/${cursoId}/examen/${actId}/intentos/${intentoId}`
    if (modo === 'practica_curso') return `/api/me/cursos/${cursoId}/practicas/${actId}/intentos/${intentoId}`
    return `/api/evaluaciones/${actId}/intentos/${intentoId}`
  }, [modo, cursoId])

  const rutaRetorno = modo === 'publica' ? '/actividades' : `/cursos/${cursoId}`
  const etiquetaRetorno = modo === 'publica' ? 'Actividades educativas' : (resumen?.cursoNombre ?? 'Volver al curso')

  const cargarResumen = useCallback(async () => {
    setCargando(true)
    setError('')
    try {
      const datos = await api<EvaluacionResumenEstudiante>(urlResumen)
      setResumen(datos)
      offsetServidorRef.current = Date.parse(datos.ahoraServidor) - Date.now()
      return datos
    } catch (fallo) {
      setError(textoError(fallo))
      return null
    } finally {
      setCargando(false)
    }
  }, [urlResumen])

  const abrirResultado = useCallback(async (actId: string, intentoId: string) => {
    setCargando(true)
    setError('')
    try {
      const res = await api<IntentoEvaluacionResultado>(`${urlIntentoBase(actId, intentoId)}/resultado`)
      setResultado(res)
      setIntento(null)
    } catch (fallo) {
      setError(textoError(fallo))
    } finally {
      setCargando(false)
    }
  }, [urlIntentoBase])

  const iniciarOReanudar = useCallback(async () => {
    setIniciando(true)
    setError('')
    setConfirmarInicio(false)
    entregaAutoDisparadaRef.current = false
    try {
      const activo = await api<IntentoEvaluacionActivo>(urlIniciar, { method: 'POST' })
      const respuestasIniciales = activo.respuestasGuardadas ?? {}
      offsetServidorRef.current = Date.parse(activo.ahoraServidor) - Date.now()
      versionRef.current = activo.version
      dirtyRef.current = false
      seleccionesRef.current = respuestasIniciales
      setReloj({ intentoId: activo.intentoId, ahoraMs: Date.parse(activo.ahoraServidor) })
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
  }, [urlIniciar, cargarResumen])

  useEffect(() => {
    let vigente = true
    api<EvaluacionResumenEstudiante>(urlResumen)
      .then(datos => {
        if (!vigente) return
        setResumen(datos)
        setError('')
        offsetServidorRef.current = Date.parse(datos.ahoraServidor) - Date.now()
        setCargando(false)
        if (resultadoInicialId) {
          void abrirResultado(datos.actividadId, resultadoInicialId)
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
  }, [urlResumen, abrirResultado, iniciarOReanudar, resultadoInicialId])

  const construirPayloadRespuestas = useCallback((mapa: Record<string, string[]>) => {
    return Object.entries(mapa)
      .filter(([, ids]) => ids.length > 0)
      .map(([preguntaId, opcionIds]) => ({ preguntaId, opcionIds }))
  }, [])

  const guardarBorradorServidor = useCallback(async (
    activo: IntentoEvaluacionActivo,
    mostrarError = false,
  ): Promise<boolean> => {
    const guardadoAnterior = guardadoEnVueloRef.current
    const promesa = (async () => {
      if (guardadoAnterior) await guardadoAnterior
      const mapaEnviado = seleccionesRef.current
      setGuardandoBorrador(true)
      try {
        const resp = await api<GuardarRespuestasOut>(`${urlIntentoBase(activo.actividadId, activo.intentoId)}/respuestas`, {
          method: 'PUT',
          body: JSON.stringify({
            version: versionRef.current,
            respuestas: construirPayloadRespuestas(mapaEnviado),
          }),
        })
        versionRef.current = resp.version
        offsetServidorRef.current = Date.parse(resp.ahoraServidor) - Date.now()
        setReloj({ intentoId: activo.intentoId, ahoraMs: Date.parse(resp.ahoraServidor) })
        dirtyRef.current = seleccionesRef.current !== mapaEnviado
        setUltimoGuardado(resp.guardadoEn)
        setError('')
        return true
      } catch (fallo) {
        if (fallo instanceof ApiError && fallo.status === 409) {
          const datos = await cargarResumen()
          const entregado = datos?.historial.find(h => h.intentoId === activo.intentoId && h.estado === 'ENTREGADO')
          if (entregado) {
            await abrirResultado(datos!.actividadId, entregado.intentoId)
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
  }, [urlIntentoBase, construirPayloadRespuestas, cargarResumen, abrirResultado])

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

  const ejecutarEntrega = useCallback(async (forzarPorTiempo = false) => {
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
      const res = await api<IntentoEvaluacionResultado>(`${urlIntentoBase(intento.actividadId, intento.intentoId)}/entregar`, {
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
      if (forzarPorTiempo || (fallo instanceof ApiError && fallo.status === 409)) {
        const datos = await cargarResumen()
        const entregado = datos?.historial.find(h => h.intentoId === intento.intentoId && h.estado === 'ENTREGADO')
        if (entregado) {
          await abrirResultado(intento.actividadId, entregado.intentoId)
          return
        }
      }
      setError(textoError(fallo))
    } finally {
      setEntregando(false)
      entregaEnVueloRef.current = false
    }
  }, [intento, urlIntentoBase, construirPayloadRespuestas, cargarResumen, abrirResultado])

  const segundosRestantes = intento?.expiraEn
    ? Math.max(
      0,
      Math.ceil(
        (Date.parse(intento.expiraEn) - (reloj?.intentoId === intento.intentoId ? reloj.ahoraMs : Date.parse(intento.ahoraServidor))) / 1000,
      ),
    )
    : null

  useEffect(() => {
    if (!intento?.expiraEn) return
    const expiraMs = Date.parse(intento.expiraEn)
    const tick = () => {
      const ahoraEstimado = Date.now() + offsetServidorRef.current
      setReloj({ intentoId: intento.intentoId, ahoraMs: ahoraEstimado })
      if (Math.ceil((expiraMs - ahoraEstimado) / 1000) <= 0 && !entregaAutoDisparadaRef.current) {
        entregaAutoDisparadaRef.current = true
        void ejecutarEntrega(true)
      }
    }
    const intervalo = setInterval(tick, 1000)
    return () => clearInterval(intervalo)
  }, [intento, ejecutarEntrega])

  useEffect(() => {
    return () => {
      if (timerGuardadoRef.current) clearTimeout(timerGuardadoRef.current)
    }
  }, [])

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
    ? intento.preguntas.filter(p => (selecciones[p.id]?.length ?? 0) > 0).length
    : 0
  const todasRespondidas = totalPreguntas > 0 && respondidas === totalPreguntas
  const esUltimaPregunta = totalPreguntas > 0 && indicePregunta >= totalPreguntas - 1

  if (cargando && !resumen && !intento && !resultado) {
    return <section className="estContenedor estContenedorMedio">
      <div className="estCard estEstadoCarga" role="status">Cargando evaluación…</div>
    </section>
  }

  if (error && !resumen && !intento && !resultado) {
    return <section className="estContenedor estContenedorAngosto">
      <article className="estCard estCardError estCardInvitacionCentrada" role="alert">
        <h1>No se pudo abrir la evaluación</h1>
        <p className="estTextoCentrado">{error}</p>
        <div className="estAccionesCentradas">
          <button type="button" className="estBtnPrimario" onClick={() => ir(rutaRetorno)}>
            Volver
          </button>
        </div>
      </article>
    </section>
  }

  if (resultado) {
    const esExamen = resultado.modo === 'EXAMEN_CURSO'
    const aprobado = resultado.aprobado
    const tono = aprobado === true ? 'exito' : aprobado === false ? 'error' : 'neutro'
    const estadoEtiqueta = aprobado === true
      ? 'Aprobado'
      : aprobado === false
        ? 'No aprobado'
        : 'Completada'
    const tituloPrincipal = esExamen ? 'Resultado del examen' : 'Actividad completada'
    const puedeReintentar = resultado.intentosRestantes === null || resultado.intentosRestantes > 0
    const total = resultado.preguntas.length
    const correctas = resultado.preguntas.filter(p => p.correcta).length
    const parciales = resultado.preguntas.filter(p => !p.correcta && Number(p.puntosObtenidos) > 0).length
    const sinResponder = resultado.preguntas.filter(p => p.opcionesSeleccionadasIds.length === 0).length
    const incorrectas = Math.max(0, total - correctas - parciales - sinResponder)

    return <>
      <VistaResultadoCompacto
        ariaLabel="Resultado de la evaluación"
        etiquetaMiga={etiquetaRetorno}
        migaActual="Resultado"
        onVolverMiga={() => ir(rutaRetorno)}
        tituloPrincipal={tituloPrincipal}
        subtituloContexto={resultado.titulo}
        fechaEntregaTexto={fechaHora(resultado.entregadoEn)}
        numeroIntento={resultado.numeroIntento}
        estadoEtiqueta={estadoEtiqueta}
        tono={tono}
        cerradoPorTiempo={resultado.cerradoPorTiempo}
        porcentaje={Number(resultado.porcentajeObtenido)}
        puntajeObtenido={Number(resultado.puntajeObtenido)}
        puntajeMaximo={Number(resultado.puntajeMaximo)}
        aprobado={esExamen ? aprobado : null}
        totalPreguntas={total}
        correctas={correctas}
        parciales={parciales}
        incorrectas={incorrectas}
        sinResponder={sinResponder}
        porcentajeAprobacion={esExamen ? resultado.porcentajeAprobacion : null}
        intentosRestantes={esExamen ? resultado.intentosRestantes : undefined}
        mostrarSoluciones={resultado.mostrarSoluciones}
        avisoIntegridad={!resultado.mostrarSoluciones
          ? 'Todavía tienes intentos disponibles en este examen. Por integridad académica, las respuestas correctas y explicaciones se mostrarán al aprobar o al agotar los intentos permitidos.'
          : null}
        acciones={<>
          <button type="button" className="estBtnPrimario" onClick={() => ir(rutaRetorno)}>
            {modo === 'publica' ? 'Volver a actividades' : 'Regresar al curso'}
          </button>
          {puedeReintentar && (
            <button
              type="button"
              className="estBtnSecundario"
              disabled={iniciando}
              onClick={() => (esExamen ? setConfirmarInicio(true) : void iniciarOReanudar())}
            >
              Realizar otro intento
            </button>
          )}
          <button type="button" className="estBtnSecundario" onClick={() => setResultado(null)}>
            Ver historial
          </button>
          {modo === 'publica' && (
            <button type="button" className="estBtnSecundario" onClick={() => ir('/explorador/ojo')}>
              Volver al explorador 3D
            </button>
          )}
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
          respuestasCorrectas: resultado.mostrarSoluciones ? (p.opcionesCorrectasTextos ?? []) : [],
          explicacion: resultado.mostrarSoluciones ? p.explicacion : null,
        }))}
      />
      {confirmarInicio && resumen && createPortal(
        <div
          className="estModalFondo"
          role="presentation"
          onClick={e => { if (e.target === e.currentTarget && !iniciando) setConfirmarInicio(false) }}
        >
          <div className="estModalCaja estModalPequeno" role="dialog" aria-modal="true" aria-labelledby="modalReintentarExamenTitulo">
            <div className="estModalCabecera">
              <h2 id="modalReintentarExamenTitulo">¿Iniciar un nuevo intento del examen?</h2>
              <button type="button" className="estModalCerrar" aria-label="Cerrar" disabled={iniciando} onClick={() => setConfirmarInicio(false)}>×</button>
            </div>
            <p className="estModalTexto">
              Al confirmar se iniciará tu intento #{resumen.intentosUtilizados + 1} de {resumen.intentosPermitidos ?? 1}.
              {resumen.tiempoLimiteMinutos != null
                ? ` Tendrás ${resumen.tiempoLimiteMinutos} minutos contados en el servidor.`
                : ' No tiene límite de tiempo y tus respuestas se guardarán automáticamente.'}
            </p>
            <div className="estModalAcciones">
              <button type="button" className="estBtnSecundario" disabled={iniciando} onClick={() => setConfirmarInicio(false)}>
                Cancelar
              </button>
              <button type="button" className="estBtnPrimario" disabled={iniciando} onClick={() => void iniciarOReanudar()}>
                {iniciando ? 'Iniciando…' : 'Sí, iniciar intento'}
              </button>
            </div>
          </div>
        </div>,
        document.body,
      )}
    </>
  }

  if (intento) {
    const preguntaActual = intento.preguntas[indicePregunta]
    const esExamen = intento.modo === 'EXAMEN_CURSO'
    const tiempoBajo = segundosRestantes !== null && segundosRestantes <= 120
    const bloqueado = entregando || guardandoPaso

    return <section className="estContenedor estContenedorMedio" aria-label={intento.titulo}>
      <header className="estCard evalActivaCabeza">
        <div className="evalActivaTitulo">
          <div className="estBadgesFila">
            <span className="estBadgeVioleta">{esExamen ? 'Examen final' : 'Actividad educativa'}</span>
            <span className="estBadgeNeutro">Intento #{intento.numeroIntento}</span>
            <span className="estBadgeCian">Pregunta {indicePregunta + 1} de {totalPreguntas}</span>
            {guardandoBorrador || guardandoPaso ? (
              <span className="estBadgeCian">Guardando avance…</span>
            ) : ultimoGuardado ? (
              <span className="estBadgeExito">Avance guardado</span>
            ) : null}
          </div>
          <h1>{intento.titulo}</h1>
          {intento.instrucciones && <p className="estDescripcion">{intento.instrucciones}</p>}
        </div>

        <div className="evalActivaMetaDer">
          {segundosRestantes !== null && (
            <div className={`evalCronometro${tiempoBajo ? ' alerta' : ''}`} role="timer" aria-live="off">
              <span>Tiempo restante</span>
              <strong>{formatearTiempoRestante(segundosRestantes)}</strong>
            </div>
          )}
          <div className="evalAvanceBox">
            <span>Progreso</span>
            <strong>{respondidas} / {totalPreguntas} respondidas</strong>
          </div>
        </div>
      </header>

      {error && <div className="estCard estCardError" role="alert" style={{ marginBottom: 14 }}><p>{error}</p></div>}

      <div className="evalNavegadorPreguntas" role="navigation" aria-label="Navegación entre preguntas">
        {intento.preguntas.map((p, i) => {
          const marcada = (selecciones[p.id]?.length ?? 0) > 0
          return (
            <button
              key={p.id}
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
            idGrupo={`eval-${intento.intentoId}-${preguntaActual.id}`}
            indice={indicePregunta}
            tipo={preguntaActual.tipo}
            enunciado={preguntaActual.enunciado}
            puntos={preguntaActual.puntos}
            seleccionMultiple={preguntaActual.seleccionMultiple}
            cantidadRespuestasCorrectas={preguntaActual.cantidadRespuestasCorrectas}
            opciones={preguntaActual.opciones.map(o => ({ clave: o.id, texto: o.texto }))}
            seleccionadas={selecciones[preguntaActual.id] ?? []}
            onCambiarSeleccion={nuevas => cambiarRespuesta(preguntaActual.id, nuevas)}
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
            {entregando
              ? 'Entregando…'
              : guardandoPaso
                ? 'Guardando…'
                : (esExamen ? 'Finalizar examen' : 'Finalizar actividad')}
          </button>
        )}
      </footer>

      {confirmarEntrega && createPortal(
        <div
          className="estModalFondo"
          role="presentation"
          onClick={e => { if (e.target === e.currentTarget && !entregando) setConfirmarEntrega(false) }}
        >
          <div className="estModalCaja estModalPequeno" role="dialog" aria-modal="true" aria-labelledby="modalEntregarTitulo">
            <div className="estModalCabecera">
              <h2 id="modalEntregarTitulo">{esExamen ? 'Confirmar entrega del examen' : 'Confirmar entrega'}</h2>
              <button type="button" className="estModalCerrar" aria-label="Cerrar" disabled={entregando} onClick={() => setConfirmarEntrega(false)}>×</button>
            </div>
            {todasRespondidas ? (
              <p className="estModalTexto">
                Has respondido las <strong>{totalPreguntas}</strong> preguntas. Una vez entregado, el sistema calculará tu calificación definitiva y no podrás modificar este intento.
              </p>
            ) : (
              <p className="estModalTexto">
                Te faltan <strong>{totalPreguntas - respondidas}</strong> {totalPreguntas - respondidas === 1 ? 'pregunta' : 'preguntas'} por responder. Responde todas las preguntas antes de entregar.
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
                onClick={() => void ejecutarEntrega(false)}
              >
                {entregando ? 'Corrigiendo…' : 'Entregar ahora'}
              </button>
            </div>
          </div>
        </div>,
        document.body,
      )}
    </section>
  }

  if (!resumen) return null
  const esExamen = resumen.modo === 'EXAMEN_CURSO'

  return <section className="estContenedor estContenedorMedio" aria-label={resumen.titulo}>
    <nav className="estMigas" aria-label="Ubicación">
      <button type="button" className="estMigaVolver" onClick={() => ir(rutaRetorno)}>
        <span aria-hidden="true">‹</span> {etiquetaRetorno}
      </button>
      <span className="estMigaSep" aria-hidden="true">/</span>
      <span className="estMigaActual">{resumen.titulo}</span>
    </nav>

    {error && <div className="estCard estCardError" role="alert" style={{ marginBottom: 14 }}><p>{error}</p></div>}

    <article className="estCard evalPresentacion">
      <div className="estBadgesFila">
        <span className="estBadgeVioleta">{ETIQUETA_TIPO[resumen.tipoPractica] ?? resumen.tipoPractica}</span>
        {resumen.cursoNombre && <span className="estBadgeCian">{resumen.cursoNombre}</span>}
        {resumen.mejorPorcentaje != null && (
          <span className="estBadgeExito">Mejor resultado: {resumen.mejorPorcentaje}%</span>
        )}
      </div>

      <h1>{resumen.titulo}</h1>
      {resumen.instrucciones && <p className="estDescripcion">{resumen.instrucciones}</p>}

      <dl className="estMetricasGrid">
        <div>
          <dt>Preguntas</dt>
          <dd>{resumen.cantidadPreguntas}</dd>
        </div>
        <div>
          <dt>Puntaje máximo</dt>
          <dd>{resumen.puntajeMaximo} pts</dd>
        </div>
        <div>
          <dt>Tiempo límite</dt>
          <dd>{resumen.tiempoLimiteMinutos != null ? `${resumen.tiempoLimiteMinutos} min` : 'Sin límite'}</dd>
        </div>
        <div>
          <dt>Intentos</dt>
          <dd>
            {resumen.intentosPermitidos != null
              ? `${resumen.intentosUtilizados} / ${resumen.intentosPermitidos}`
              : `${resumen.intentosUtilizados} realizados`}
          </dd>
        </div>
      </dl>

      {esExamen && (
        <div className="estAvisoCian">
          Porcentaje mínimo de aprobación: <strong>{resumen.porcentajeAprobacion ?? 70}%</strong>.{' '}
          {resumen.tiempoLimiteMinutos != null
            ? `Una vez iniciado el examen, el cronómetro de ${resumen.tiempoLimiteMinutos} minutos corre de forma continua en el servidor.`
            : 'Este examen no tiene límite de tiempo.'}{' '}
          Tus respuestas se guardan automáticamente mientras avanzas.
        </div>
      )}

      <div className="estAcciones">
        {resumen.puedeIniciar ? (
          <button
            type="button"
            className="estBtnPrimario"
            disabled={iniciando}
            onClick={() => (esExamen && !resumen.tieneIntentoActivo ? setConfirmarInicio(true) : void iniciarOReanudar())}
          >
            {iniciando
              ? 'Preparando…'
              : resumen.tieneIntentoActivo
                ? (esExamen ? 'Continuar examen →' : 'Continuar actividad →')
                : resumen.intentosUtilizados > 0
                  ? (esExamen ? 'Iniciar nuevo intento →' : 'Volver a realizar →')
                  : (esExamen ? 'Comenzar examen →' : 'Comenzar actividad →')}
          </button>
        ) : (
          <span className="estBadgeNeutro">
            {resumen.cantidadPreguntas === 0
              ? 'Sin preguntas configuradas todavía'
              : 'Sin intentos disponibles'}
          </span>
        )}
        <button type="button" className="estBtnSecundario" onClick={() => ir(rutaRetorno)}>
          Volver
        </button>
      </div>
    </article>

    {resumen.historial.length > 0 && (
      <section className="evalHistorial" aria-label="Historial de intentos">
        <h2>Historial de intentos</h2>
        <ul className="evalHistLista">
          {resumen.historial.map(item => (
            <li key={item.intentoId} className="estCard evalHistFila">
              <div>
                <strong>Intento #{item.numeroIntento}</strong>
                <span className="estMetaLinea">
                  {item.estado === 'ENTREGADO'
                    ? `Entregado el ${fechaHora(item.entregadoEn)}`
                    : `Iniciado el ${fechaHora(item.iniciadoEn)} (en curso)`}
                </span>
              </div>
              <div className="evalHistDer">
                {item.estado === 'ENTREGADO' && item.puntajeObtenido != null && (
                  <span className={item.aprobado === true ? 'estBadgeExito' : item.aprobado === false ? 'estBadgeError' : 'estBadgeCian'}>
                    {item.puntajeObtenido} / {item.puntajeMaximo} pts ({item.porcentajeObtenido ?? 0}%)
                  </span>
                )}
                {item.estado === 'ENTREGADO' ? (
                  <button
                    type="button"
                    className="estBtnSecundario estBtnChico"
                    onClick={() => void abrirResultado(resumen.actividadId, item.intentoId)}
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

    {confirmarInicio && createPortal(
      <div
        className="estModalFondo"
        role="presentation"
        onClick={e => { if (e.target === e.currentTarget && !iniciando) setConfirmarInicio(false) }}
      >
        <div className="estModalCaja estModalPequeno" role="dialog" aria-modal="true" aria-labelledby="modalIniciarExamenTitulo">
          <div className="estModalCabecera">
            <h2 id="modalIniciarExamenTitulo">¿Comenzar el examen final?</h2>
            <button type="button" className="estModalCerrar" aria-label="Cerrar" disabled={iniciando} onClick={() => setConfirmarInicio(false)}>×</button>
          </div>
          <p className="estModalTexto">
            Al confirmar se iniciará tu intento #{resumen.intentosUtilizados + 1} de {resumen.intentosPermitidos ?? 1}.
            {resumen.tiempoLimiteMinutos != null
              ? ` Tendrás ${resumen.tiempoLimiteMinutos} minutos contados en el servidor; si recargas la página, el tiempo continuará corriendo y tus respuestas guardadas se conservarán.`
              : ' No tiene límite de tiempo y tus respuestas se guardarán automáticamente.'}
          </p>
          <div className="estModalAcciones">
            <button type="button" className="estBtnSecundario" disabled={iniciando} onClick={() => setConfirmarInicio(false)}>
              Cancelar
            </button>
            <button type="button" className="estBtnPrimario" disabled={iniciando} onClick={() => void iniciarOReanudar()}>
              {iniciando ? 'Iniciando…' : 'Sí, comenzar examen'}
            </button>
          </div>
        </div>
      </div>,
      document.body,
    )}
  </section>
}
