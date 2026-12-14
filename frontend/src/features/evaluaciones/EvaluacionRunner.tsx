import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ModalAccesible } from '../../components/ModalAccesible'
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
import { AdminEncabezado } from '../admin/AdminEncabezado'
import { RespuestaPreguntaInteractiva } from '../docente/preguntas/RespuestaPreguntaInteractiva'
import {
  AvisoErrorEvaluacion,
  guardarPosicionEvaluacion,
  IconoAlertaEvaluacion,
  IconoEntregarEvaluacion,
  IconoIniciarExamen,
  IconoSalirEvaluacion,
  leerPosicionEvaluacion,
  limpiarPosicionEvaluacion,
} from './componentesCompartidos'
import { SelectorPreguntaCompacto } from './SelectorPreguntaCompacto'
import { VistaResultadoCompacto } from './VistaResultadoCompacto'
import '../docente/biblioteca-actividades.css'
import '../docente/papelera-cursos.css'
import '../../components/papelera-acciones.css'
import '../estudiantes/invitacion-estudiante.css'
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
  const [confirmarSalida, setConfirmarSalida] = useState(false)
  const [instruccionesAbiertas, setInstruccionesAbiertas] = useState(false)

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
      setIndicePregunta(leerPosicionEvaluacion(activo.intentoId, activo.preguntas.length))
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
        }
      })
      .catch(fallo => {
        if (!vigente) return
        setError(textoError(fallo))
        setCargando(false)
      })
    return () => { vigente = false }
  }, [urlResumen, abrirResultado, resultadoInicialId])

  useEffect(() => {
    if (intento) {
      guardarPosicionEvaluacion(intento.intentoId, indicePregunta)
    }
  }, [intento, indicePregunta])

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
      limpiarPosicionEvaluacion(intento.intentoId)
      setResultado(res)
      setIntento(null)
      await cargarResumen()
    } catch (fallo) {
      if (forzarPorTiempo || (fallo instanceof ApiError && fallo.status === 409)) {
        const datos = await cargarResumen()
        const entregado = datos?.historial.find(h => h.intentoId === intento.intentoId && h.estado === 'ENTREGADO')
        if (entregado) {
          limpiarPosicionEvaluacion(intento.intentoId)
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
    return <section className="evalShell">
      <div className="evalShellContenedor">
        <article className="evalErrorPantalla" role="alert">
          <h1>No se pudo abrir la evaluación</h1>
          <p>{error}</p>
          <div className="evalErrorAcciones">
            <button type="button" className="bibActNuevaBtn" onClick={() => void cargarResumen()}>
              Reintentar
            </button>
            <button type="button" className="papBtnRestaurar" onClick={() => ir(rutaRetorno)}>
              Volver
            </button>
          </div>
        </article>
      </div>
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

    const entregadosHistorial = resumen?.historial.filter(h => h.estado === 'ENTREGADO') ?? []
    const tieneAccionesResultado = puedeReintentar || entregadosHistorial.length > 1

    return <>
      <VistaResultadoCompacto
        ariaLabel="Resultado de la evaluación"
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
        mostrarSoluciones={resultado.mostrarSoluciones}
        avisoIntegridad={!resultado.mostrarSoluciones
          ? 'Todavía tienes intentos disponibles en este examen. Por integridad académica, las respuestas correctas y explicaciones se mostrarán al aprobar o al agotar los intentos permitidos.'
          : null}
        acciones={tieneAccionesResultado ? <>
          {puedeReintentar && (
            <button
              type="button"
              className="bibActNuevaBtn"
              disabled={iniciando}
              aria-busy={iniciando}
              onClick={() => (esExamen ? setConfirmarInicio(true) : void iniciarOReanudar())}
            >
              Realizar otro intento
            </button>
          )}
          {entregadosHistorial.length > 1 && (
            <button type="button" className="papBtnRestaurar" onClick={() => setResultado(null)}>
              Ver historial ({entregadosHistorial.length})
            </button>
          )}
        </> : undefined}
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
      {resumen && (
        <ModalAccesible
          abierto={confirmarInicio}
          onCerrar={() => { if (!iniciando) setConfirmarInicio(false) }}
          titulo="¿Iniciar un nuevo intento del examen?"
          icono={<IconoIniciarExamen />}
          cerrarBloqueado={iniciando}
          claseAdicional="papModalConfirmacion papModalRestaurar"
          pie={
            <>
              <button type="button" className="papModalBtn" disabled={iniciando} onClick={() => setConfirmarInicio(false)}>
                Cancelar
              </button>
              <button type="button" className="papModalBtn principal" disabled={iniciando} aria-busy={iniciando} onClick={() => void iniciarOReanudar()}>
                {iniciando ? 'Iniciando…' : 'Sí, iniciar intento'}
              </button>
            </>
          }
        >
          <p>
            Al confirmar se iniciará tu intento #{resumen.intentosUtilizados + 1} de {resumen.intentosPermitidos ?? 1}.
            {resumen.tiempoLimiteMinutos != null
              ? ` Tendrás ${resumen.tiempoLimiteMinutos} minutos contados en el servidor.`
              : ' No tiene límite de tiempo y tus respuestas se guardarán automáticamente.'}
          </p>
        </ModalAccesible>
      )}
    </>
  }

  if (intento) {
    const preguntaActual = intento.preguntas[indicePregunta]
    const esExamen = intento.modo === 'EXAMEN_CURSO'
    const tiempoBajo = segundosRestantes !== null && segundosRestantes <= 120
    const bloqueado = entregando || guardandoPaso
    const porcentajeProgreso = totalPreguntas > 0 ? Math.round((respondidas / totalPreguntas) * 100) : 0
    const respondidasPorIndice = intento.preguntas.map(p => (selecciones[p.id]?.length ?? 0) > 0)
    const primerIndicePendiente = intento.preguntas.findIndex(p => (selecciones[p.id]?.length ?? 0) === 0)

    return <section className="evalShell" aria-label={intento.titulo}>
      <div className="evalShellContenedor">
        <header className="evalBarraActiva">
          <div className="evalBarraIzq">
            <div className="evalBarraTituloRow">
              <h1>{intento.titulo}</h1>
              {guardandoBorrador || guardandoPaso ? (
                <span className="evalGuardadoPill">Guardando…</span>
              ) : ultimoGuardado ? (
                <span className="evalGuardadoPill">Guardado</span>
              ) : null}
            </div>
            <div className="evalProgresoInline">
              <div className="evalProgresoTrack" aria-hidden="true">
                <span style={{ width: `${porcentajeProgreso}%` }} />
              </div>
              <span>{respondidas} de {totalPreguntas} respondidas</span>
            </div>
          </div>

          <div className="evalBarraDer">
            {segundosRestantes !== null && (
              <div className={`evalTimerChip${tiempoBajo ? ' alerta' : ''}`} role="timer" aria-live="off">
                <span>Tiempo</span>
                <strong>{formatearTiempoRestante(segundosRestantes)}</strong>
              </div>
            )}
            <SelectorPreguntaCompacto
              total={totalPreguntas}
              indiceActual={indicePregunta}
              respondidasPorIndice={respondidasPorIndice}
              deshabilitado={bloqueado}
              onSeleccionar={i => void irAPregunta(i, false)}
            />
          </div>
        </header>

        {error && (
          <AvisoErrorEvaluacion
            mensaje={error}
            etiquetaReintentar="Recargar intento"
            onReintentar={() => void iniciarOReanudar()}
          />
        )}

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
              className="papBtnRestaurar"
              disabled={indicePregunta === 0 || bloqueado}
              onClick={() => void irAPregunta(indicePregunta - 1, false)}
            >
              ← Anterior
            </button>
            <button
              type="button"
              className="papBtnRestaurar"
              disabled={bloqueado}
              onClick={() => setConfirmarSalida(true)}
            >
              Salir
            </button>
          </div>

          {!esUltimaPregunta ? (
            <button
              type="button"
              className="bibActNuevaBtn"
              disabled={bloqueado}
              onClick={() => void irAPregunta(indicePregunta + 1, true)}
            >
              {guardandoPaso ? 'Guardando…' : 'Siguiente →'}
            </button>
          ) : (
            <button
              type="button"
              className="bibActNuevaBtn"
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
      </div>

      <ModalAccesible
        abierto={confirmarSalida}
        onCerrar={() => setConfirmarSalida(false)}
        titulo="Salir de la evaluación"
        icono={<IconoSalirEvaluacion />}
        cerrarBloqueado={bloqueado}
        claseAdicional="papModalConfirmacion papModalRestaurar"
        pie={
          <>
            <button type="button" className="papModalBtn" disabled={bloqueado} onClick={() => setConfirmarSalida(false)}>
              Seguir respondiendo
            </button>
            <button
              type="button"
              className="papModalBtn principal"
              disabled={bloqueado}
              onClick={async () => {
                if (dirtyRef.current) await guardarPendiente(true)
                setConfirmarSalida(false)
                ir(rutaRetorno)
              }}
            >
              Salir
            </button>
          </>
        }
      >
        <p>
          Tus respuestas guardadas se conservarán.
          {segundosRestantes !== null
            ? ' Ten en cuenta que el cronómetro del servidor seguirá corriendo.'
            : ' Podrás retomar este intento más adelante.'}
        </p>
      </ModalAccesible>

      <ModalAccesible
        abierto={confirmarEntrega}
        onCerrar={() => { if (!entregando) setConfirmarEntrega(false) }}
        titulo={todasRespondidas ? (esExamen ? 'Confirmar entrega del examen' : 'Confirmar entrega') : 'Preguntas sin responder'}
        icono={todasRespondidas ? <IconoEntregarEvaluacion /> : <IconoAlertaEvaluacion />}
        cerrarBloqueado={entregando}
        claseAdicional="papModalConfirmacion papModalRestaurar"
        pie={
          <>
            <button
              type="button"
              className="papModalBtn"
              disabled={entregando}
              onClick={() => {
                setConfirmarEntrega(false)
                if (!todasRespondidas && primerIndicePendiente >= 0) {
                  void irAPregunta(primerIndicePendiente, false)
                }
              }}
            >
              {todasRespondidas ? 'Seguir revisando' : 'Ir a pendiente'}
            </button>
            <button
              type="button"
              className="papModalBtn principal"
              disabled={entregando}
              aria-busy={entregando}
              onClick={() => void ejecutarEntrega(false)}
            >
              {entregando
                ? 'Corrigiendo…'
                : todasRespondidas
                  ? 'Entregar ahora'
                  : 'Entregar de todas formas'}
            </button>
          </>
        }
      >
        {todasRespondidas ? (
          <p>Has respondido las <strong>{totalPreguntas}</strong> preguntas. Una vez entregado, el sistema calculará tu calificación y no podrás modificar este intento.</p>
        ) : (
          <p>
            Tienes <strong>{totalPreguntas - respondidas}</strong> {totalPreguntas - respondidas === 1 ? 'pregunta sin responder' : 'preguntas sin responder'}.
            Puedes volver para completarla o entregar ahora (las preguntas omitidas recibirán 0 puntos).
          </p>
        )}
      </ModalAccesible>
    </section>
  }

  if (!resumen) return null
  const esExamen = resumen.modo === 'EXAMEN_CURSO'
  const entregados = resumen.historial.filter(h => h.estado === 'ENTREGADO')
  const ultimoEntregado = entregados[0] ?? null
  const motivoBloqueo = resumen.cantidadPreguntas === 0
    ? 'Sin preguntas configuradas todavía.'
    : resumen.intentosRestantes === 0
      ? 'Has agotado los intentos permitidos para este examen.'
      : 'El plazo educativo del curso ha finalizado; no es posible iniciar nuevos intentos.'

  return <section className="evalShell" aria-label={resumen.titulo}>
    <div className="evalShellContenedor">
      <AdminEncabezado
        titulo={resumen.titulo}
        descripcion={resumen.cursoNombre ?? (ETIQUETA_TIPO[resumen.tipoPractica] ?? resumen.tipoPractica)}
        accion={
          <button type="button" className="papBtnRestaurar" onClick={() => ir(rutaRetorno)}>
            <span aria-hidden="true">←</span> Volver
          </button>
        }
      />

      {error && (
        <AvisoErrorEvaluacion mensaje={error} onReintentar={() => void cargarResumen()} />
      )}

      <article className="evalPrepCard">
        {resumen.tieneIntentoActivo && (
          <div className="estBadgesFila">
            <span className="estBadgeCian">En curso</span>
          </div>
        )}

        <dl className="evalDatosFranja">
          <div>
            <dt>Preguntas</dt>
            <dd>{resumen.cantidadPreguntas}</dd>
          </div>
          <div>
            <dt>Puntaje máximo</dt>
            <dd>{resumen.puntajeMaximo} pts</dd>
          </div>
          {resumen.puedeIniciar && (
            <div>
              <dt>Duración</dt>
              <dd>{resumen.tiempoLimiteMinutos != null ? `${resumen.tiempoLimiteMinutos} min` : 'Sin límite'}</dd>
            </div>
          )}
          <div>
            <dt>Intentos disponibles</dt>
            <dd>
              {resumen.intentosPermitidos != null
                ? `${resumen.intentosRestantes} de ${resumen.intentosPermitidos}`
                : 'Ilimitados'}
            </dd>
          </div>
          {esExamen && (
            <div>
              <dt>Aprobación mínima</dt>
              <dd>{resumen.porcentajeAprobacion ?? 70}%</dd>
            </div>
          )}
        </dl>

        {ultimoEntregado && (
          <div className="evalUltimoResFranja">
            <div className="evalUltimoResDato">
              <span>Último resultado:</span>
              <strong>{ultimoEntregado.porcentajeObtenido ?? 0}%</strong>
              <span>
                ({ultimoEntregado.puntajeObtenido ?? 0} / {ultimoEntregado.puntajeMaximo ?? resumen.puntajeMaximo} pts)
              </span>
            </div>
            <span className={ultimoEntregado.aprobado === true ? 'estBadgeExito' : ultimoEntregado.aprobado === false ? 'estBadgeError' : 'estBadgeCian'}>
              {ultimoEntregado.aprobado === true
                ? 'Aprobado'
                : ultimoEntregado.aprobado === false
                  ? 'No aprobado'
                  : `Intento #${ultimoEntregado.numeroIntento}`}
            </span>
          </div>
        )}

        {resumen.puedeIniciar && resumen.instrucciones && (
          <div className="evalInstruccionesPlegable">
            <button
              type="button"
              className="evalInstruccionesBtn"
              aria-expanded={instruccionesAbiertas}
              aria-controls="evalInstruccionesDocente"
              onClick={() => setInstruccionesAbiertas(actual => !actual)}
            >
              <span>Instrucciones del docente</span>
              <span aria-hidden="true">{instruccionesAbiertas ? '▴' : '▾'}</span>
            </button>
            {instruccionesAbiertas && (
              <p id="evalInstruccionesDocente" className="estDescripcion">{resumen.instrucciones}</p>
            )}
          </div>
        )}

        {resumen.puedeIniciar && esExamen && (
          <p className="evalAvisoExamen">
            {resumen.tiempoLimiteMinutos != null
              ? `El cronómetro de ${resumen.tiempoLimiteMinutos} minutos corre de forma continua en el servidor una vez iniciado. `
              : ''}
            Tus respuestas se guardan automáticamente mientras avanzas.
          </p>
        )}

        {!resumen.puedeIniciar && !resumen.tieneIntentoActivo && (
          <p className="evalNotaSuave">{motivoBloqueo}</p>
        )}

        <div className="evalPrepAcciones">
          {resumen.puedeIniciar && (
            <button
              type="button"
              className="bibActNuevaBtn"
              disabled={iniciando}
              aria-busy={iniciando}
              onClick={() => (esExamen && !resumen.tieneIntentoActivo ? setConfirmarInicio(true) : void iniciarOReanudar())}
            >
              {iniciando
                ? 'Preparando…'
                : resumen.tieneIntentoActivo
                  ? (esExamen ? 'Continuar examen →' : 'Continuar actividad →')
                  : entregados.length > 0
                    ? (esExamen ? 'Iniciar nuevo intento →' : 'Volver a realizar →')
                    : (esExamen ? 'Comenzar examen →' : 'Comenzar actividad →')}
            </button>
          )}
          {ultimoEntregado && (
            <button
              type="button"
              className={resumen.puedeIniciar ? 'papBtnRestaurar' : 'bibActNuevaBtn'}
              onClick={() => void abrirResultado(resumen.actividadId, ultimoEntregado.intentoId)}
            >
              Ver resultado
            </button>
          )}
        </div>
      </article>

      {entregados.length > 1 && (
        <section className="evalHistorial" aria-label="Historial de intentos">
          <h2>Intentos realizados</h2>
          <ul className="evalHistLista">
            {entregados.map(item => (
              <li key={item.intentoId} className="estCard evalHistFila">
                <div>
                  <strong>Intento #{item.numeroIntento}</strong>
                  <span className="estMetaLinea">
                    {fechaHora(item.entregadoEn)}
                  </span>
                </div>
                <div className="evalHistDer">
                  {item.puntajeObtenido != null && (
                    <span className={item.aprobado === true ? 'estBadgeExito' : item.aprobado === false ? 'estBadgeError' : 'estBadgeCian'}>
                      {item.puntajeObtenido} / {item.puntajeMaximo} pts ({item.porcentajeObtenido ?? 0}%)
                    </span>
                  )}
                  <button
                    type="button"
                    className="papBtnRestaurar"
                    onClick={() => void abrirResultado(resumen.actividadId, item.intentoId)}
                  >
                    Ver resultado
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>

    <ModalAccesible
      abierto={confirmarInicio}
      onCerrar={() => { if (!iniciando) setConfirmarInicio(false) }}
      titulo="¿Comenzar el examen final?"
      icono={<IconoIniciarExamen />}
      cerrarBloqueado={iniciando}
      claseAdicional="papModalConfirmacion papModalRestaurar"
      pie={
        <>
          <button type="button" className="papModalBtn" disabled={iniciando} onClick={() => setConfirmarInicio(false)}>
            Cancelar
          </button>
          <button type="button" className="papModalBtn principal" disabled={iniciando} aria-busy={iniciando} onClick={() => void iniciarOReanudar()}>
            {iniciando ? 'Iniciando…' : 'Sí, comenzar examen'}
          </button>
        </>
      }
    >
      <p>
        Al confirmar se iniciará tu intento #{resumen.intentosUtilizados + 1} de {resumen.intentosPermitidos ?? 1}.
        {resumen.tiempoLimiteMinutos != null
          ? ` Tendrás ${resumen.tiempoLimiteMinutos} minutos contados en el servidor; si recargas la página, el tiempo continuará corriendo y tus respuestas guardadas se conservarán.`
          : ' No tiene límite de tiempo y tus respuestas se guardarán automáticamente.'}
      </p>
    </ModalAccesible>
  </section>
}
