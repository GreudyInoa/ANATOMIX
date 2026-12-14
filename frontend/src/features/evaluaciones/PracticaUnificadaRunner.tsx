import { useCallback, useEffect, useRef, useState } from 'react'
import { ModalAccesible } from '../../components/ModalAccesible'
import {
  api,
  ApiError,
  type ComprobarPreguntaPracticaOut,
  type GuardarRespuestasOut,
  type PracticaUnificadaActiva,
  type PracticaUnificadaResultado,
  type PracticaUnificadaResumen,
} from '../../lib/api'
import { textoError } from '../../lib/errores'
import { formatearFechaHora as fechaHora } from '../../lib/formato'
import { AdminEncabezado } from '../admin/AdminEncabezado'
import { RespuestaPreguntaInteractiva } from '../docente/preguntas/RespuestaPreguntaInteractiva'
import {
  AvisoErrorEvaluacion,
  guardarPosicionEvaluacion,
  IconoAlertaEvaluacion,
  IconoEntregarEvaluacion,
  IconoSalirEvaluacion,
  leerPosicionEvaluacion,
  limpiarPosicionEvaluacion,
} from './componentesCompartidos'
import { SelectorPreguntaCompacto, type EstadoPreguntaSelector } from './SelectorPreguntaCompacto'
import { VistaResultadoCompacto } from './VistaResultadoCompacto'
import '../docente/biblioteca-actividades.css'
import '../docente/papelera-cursos.css'
import '../../components/papelera-acciones.css'
import '../estudiantes/invitacion-estudiante.css'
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
  const [comprobadas, setComprobadas] = useState<Record<string, ComprobarPreguntaPracticaOut>>({})
  const [indicePregunta, setIndicePregunta] = useState(0)

  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState('')
  const [iniciando, setIniciando] = useState(false)
  const [comprobando, setComprobando] = useState(false)
  const [guardandoBorrador, setGuardandoBorrador] = useState(false)
  const [guardandoPaso, setGuardandoPaso] = useState(false)
  const [ultimoGuardado, setUltimoGuardado] = useState<string | null>(null)
  const [entregando, setEntregando] = useState(false)
  const [confirmarEntrega, setConfirmarEntrega] = useState(false)
  const [confirmarSalida, setConfirmarSalida] = useState(false)
  const [pendientesComprobar, setPendientesComprobar] = useState<{ cantidad: number; primerIndice: number } | null>(null)

  const versionRef = useRef(0)
  const seleccionesRef = useRef<Record<string, string[]>>({})
  const dirtyRef = useRef(false)
  const guardadoEnVueloRef = useRef<Promise<boolean> | null>(null)
  const comprobandoRef = useRef(false)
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
      const comprobadasIniciales = activo.comprobadas ?? {}
      versionRef.current = activo.version
      dirtyRef.current = false
      seleccionesRef.current = respuestasIniciales
      setIntento(activo)
      setResultado(null)
      setSelecciones(respuestasIniciales)
      setComprobadas(comprobadasIniciales)
      setIndicePregunta(leerPosicionEvaluacion(activo.intentoId, activo.preguntas.length))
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
        }
      })
      .catch(fallo => {
        if (!vigente) return
        setError(textoError(fallo))
        setCargando(false)
      })
    return () => { vigente = false }
  }, [baseUrl, abrirResultado, resultadoInicialId])

  useEffect(() => {
    if (intento) {
      guardarPosicionEvaluacion(intento.intentoId, indicePregunta)
    }
  }, [intento, indicePregunta])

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
      limpiarPosicionEvaluacion(intento.intentoId)
      setResultado(res)
      setIntento(null)
      await cargarResumen()
    } catch (fallo) {
      if (fallo instanceof ApiError && fallo.status === 409) {
        if (fallo.problema.code === 'COMPROBACIONES_PENDIENTES') {
          const cantidad = fallo.problema.comprobacionesPendientes ?? 1
          const primerIndice = fallo.problema.primerIndicePendiente ?? 0
          await iniciarOReanudar()
          setPendientesComprobar({ cantidad, primerIndice })
          return
        }
        const datos = await cargarResumen()
        const entregado = datos?.historial.find(h => h.intentoId === intento.intentoId && h.estado === 'ENTREGADO')
        if (entregado) {
          limpiarPosicionEvaluacion(intento.intentoId)
          await abrirResultado(entregado.intentoId)
          return
        }
      }
      setError(textoError(fallo))
    } finally {
      setEntregando(false)
      entregaEnVueloRef.current = false
    }
  }, [intento, baseUrl, construirPayloadRespuestas, cargarResumen, abrirResultado, iniciarOReanudar])

  function cambiarRespuesta(preguntaId: string, nuevas: string[]) {
    if (!intento || entregando || guardandoPaso || comprobando || comprobadas[preguntaId]) return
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

  const comprobarPreguntaActual = useCallback(async (preguntaId: string) => {
    if (!intento || entregando || guardandoPaso || comprobando || comprobandoRef.current || comprobadas[preguntaId]) return
    const seleccionadas = seleccionesRef.current[preguntaId] ?? []
    if (seleccionadas.length === 0) return

    comprobandoRef.current = true
    if (timerGuardadoRef.current) {
      clearTimeout(timerGuardadoRef.current)
      timerGuardadoRef.current = null
    }
    if (guardadoEnVueloRef.current) {
      await guardadoEnVueloRef.current
    }

    setComprobando(true)
    setError('')
    try {
      const resp = await api<ComprobarPreguntaPracticaOut>(
        `${baseUrl}/intentos/${intento.intentoId}/preguntas/${preguntaId}/comprobar`,
        {
          method: 'POST',
          body: JSON.stringify({
            version: versionRef.current,
            opcionIds: seleccionadas,
          }),
        },
      )
      versionRef.current = resp.version
      dirtyRef.current = false
      const actualizado = { ...seleccionesRef.current, [preguntaId]: resp.opcionesSeleccionadasIds }
      seleccionesRef.current = actualizado
      setSelecciones(actualizado)
      setComprobadas(actual => ({ ...actual, [preguntaId]: resp }))
      setUltimoGuardado(resp.guardadoEn)
    } catch (fallo) {
      if (fallo instanceof ApiError && fallo.status === 409) {
        const datos = await cargarResumen()
        const entregado = datos?.historial.find(h => h.intentoId === intento.intentoId && h.estado === 'ENTREGADO')
        if (entregado) {
          await abrirResultado(entregado.intentoId)
          return
        }
        await iniciarOReanudar()
        return
      }
      setError(`No se pudo comprobar tu respuesta. (${textoError(fallo)})`)
    } finally {
      comprobandoRef.current = false
      setComprobando(false)
    }
  }, [intento, entregando, guardandoPaso, comprobando, comprobadas, baseUrl, cargarResumen, abrirResultado, iniciarOReanudar])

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
    return <section className="evalShell">
      <div className="evalShellContenedor">
        <article className="evalErrorPantalla" role="alert">
          <h1>No se pudo abrir la práctica</h1>
          <p>{error}</p>
          <div className="evalErrorAcciones">
            <button type="button" className="bibActNuevaBtn" onClick={() => void cargarResumen()}>
              Reintentar
            </button>
            <button type="button" className="papBtnRestaurar" onClick={() => ir(rutaCurso)}>
              Volver al curso
            </button>
          </div>
        </article>
      </div>
    </section>
  }

  if (resultado) {
    const parciales = resultado.preguntas.filter(p => !p.correcta && Number(p.puntosObtenidos) > 0).length
    const sinResponder = resultado.preguntas.filter(p => p.opcionesSeleccionadasIds.length === 0).length
    const incorrectasRespondidas = Math.max(0, resultado.totalPreguntas - resultado.correctas - parciales - sinResponder)
    const entregadosHistorial = resumen?.historial.filter(h => h.estado === 'ENTREGADO') ?? []

    return <VistaResultadoCompacto
      ariaLabel="Resultado de la práctica del curso"
      onVolverMiga={() => ir(rutaCurso)}
      tituloPrincipal="Resultado de la práctica"
      subtituloContexto={resultado.cursoNombre}
      fechaEntregaTexto={fechaHora(resultado.entregadoEn)}
      numeroIntento={resultado.numeroIntento}
      estadoEtiqueta="Completada"
      tono="neutro"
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
      acciones={(resumen?.puedeIniciar !== false || entregadosHistorial.length > 1) ? <>
        {resumen?.puedeIniciar !== false && (
          <button
            type="button"
            className="bibActNuevaBtn"
            disabled={iniciando}
            aria-busy={iniciando}
            onClick={() => void iniciarOReanudar()}
          >
            {iniciando ? 'Preparando…' : 'Volver a practicar'}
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
        respuestasCorrectas: p.opcionesCorrectasTextos ?? [],
        explicacion: p.explicacion,
      }))}
    />
  }

  if (intento) {
    const preguntaActual = intento.preguntas[indicePregunta]
    const comprobadaActual = preguntaActual ? comprobadas[preguntaActual.preguntaId] ?? null : null
    const seleccionActual = preguntaActual ? (selecciones[preguntaActual.preguntaId] ?? []) : []
    const porcentajeProgreso = totalPreguntas > 0 ? Math.round((respondidas / totalPreguntas) * 100) : 0
    const bloqueado = entregando || guardandoPaso || comprobando
    const estadosPorIndice: EstadoPreguntaSelector[] = intento.preguntas.map(p => {
      if (comprobadas[p.preguntaId]) return 'comprobada'
      if ((selecciones[p.preguntaId]?.length ?? 0) > 0) return 'respondida'
      return 'pendiente'
    })
    const primerIndicePendiente = intento.preguntas.findIndex(p => (selecciones[p.preguntaId]?.length ?? 0) === 0)

    return <section className="evalShell" aria-label="Práctica del curso en ejecución">
      <div className="evalShellContenedor">
        <header className="evalBarraActiva">
          <div className="evalBarraIzq">
            <div className="evalBarraTituloRow">
              <h1>Práctica del curso</h1>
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
            <SelectorPreguntaCompacto
              total={totalPreguntas}
              indiceActual={indicePregunta}
              estadosPorIndice={estadosPorIndice}
              modo="practica"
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
              idGrupo={`prac-uni-${intento.intentoId}-${preguntaActual.preguntaId}`}
              indice={indicePregunta}
              tipo={preguntaActual.tipo}
              enunciado={preguntaActual.enunciado}
              puntos={preguntaActual.puntos}
              seleccionMultiple={preguntaActual.seleccionMultiple}
              cantidadRespuestasCorrectas={preguntaActual.cantidadRespuestasCorrectas}
              opciones={preguntaActual.opciones.map(o => ({ clave: o.id, texto: o.texto }))}
              seleccionadas={seleccionActual}
              onCambiarSeleccion={nuevas => cambiarRespuesta(preguntaActual.preguntaId, nuevas)}
              deshabilitado={bloqueado || Boolean(comprobadaActual)}
              resultado={comprobadaActual}
              explicacion={comprobadaActual?.explicacion ?? null}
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
              Guardar y salir
            </button>
          </div>

          <div className="evalPieAccionesDer">
            {preguntaActual && !comprobadaActual && (!esUltimaPregunta || seleccionActual.length > 0) ? (
              <button
                type="button"
                className="bibActNuevaBtn"
                disabled={bloqueado || seleccionActual.length === 0}
                aria-busy={comprobando}
                onClick={() => void comprobarPreguntaActual(preguntaActual.preguntaId)}
              >
                {comprobando ? 'Comprobando…' : 'Comprobar respuesta'}
              </button>
            ) : !esUltimaPregunta ? (
              <button
                type="button"
                className="bibActNuevaBtn"
                disabled={bloqueado}
                onClick={() => void irAPregunta(indicePregunta + 1, false)}
              >
                {guardandoPaso ? 'Guardando…' : 'Siguiente →'}
              </button>
            ) : (
              <button
                type="button"
                className="bibActNuevaBtn"
                disabled={bloqueado}
                aria-busy={entregando || guardandoPaso}
                onClick={async () => {
                  if (bloqueado) return
                  if (dirtyRef.current) {
                    setGuardandoPaso(true)
                    const ok = await guardarPendiente(true)
                    setGuardandoPaso(false)
                    if (!ok) return
                  }
                  const indicesSinComprobar = intento.preguntas
                    .map((p, idx) => ((seleccionesRef.current[p.preguntaId]?.length ?? 0) > 0 && !comprobadas[p.preguntaId] ? idx : -1))
                    .filter(idx => idx >= 0)
                  if (indicesSinComprobar.length > 0) {
                    setPendientesComprobar({
                      cantidad: indicesSinComprobar.length,
                      primerIndice: indicesSinComprobar[0],
                    })
                    return
                  }
                  setConfirmarEntrega(true)
                }}
              >
                {entregando ? 'Corrigiendo…' : guardandoPaso ? 'Guardando…' : 'Finalizar práctica'}
              </button>
            )}
          </div>
        </footer>
      </div>

      <ModalAccesible
        abierto={Boolean(pendientesComprobar)}
        onCerrar={() => setPendientesComprobar(null)}
        titulo="Tienes respuestas pendientes de comprobar"
        icono={<IconoAlertaEvaluacion />}
        claseAdicional="papModalConfirmacion papModalRestaurar"
        pie={
          <>
            <button type="button" className="papModalBtn" onClick={() => setPendientesComprobar(null)}>
              Cancelar
            </button>
            <button
              type="button"
              className="papModalBtn principal"
              onClick={() => {
                const destino = pendientesComprobar?.primerIndice ?? 0
                setPendientesComprobar(null)
                void irAPregunta(destino, false)
              }}
            >
              Volver a la primera pendiente
            </button>
          </>
        }
      >
        {pendientesComprobar && (
          <p>
            Tienes <strong>{pendientesComprobar.cantidad}</strong>{' '}
            {pendientesComprobar.cantidad === 1
              ? 'respuesta que todavía no has comprobado. Debes comprobarla antes de entregar la práctica.'
              : 'respuestas que todavía no has comprobado. Debes comprobarlas antes de entregar la práctica.'}
          </p>
        )}
      </ModalAccesible>

      <ModalAccesible
        abierto={confirmarSalida}
        onCerrar={() => setConfirmarSalida(false)}
        titulo="Salir de la práctica"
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
              onClick={() => { setConfirmarSalida(false); void salirYContinuarLuego() }}
            >
              Guardar y salir
            </button>
          </>
        }
      >
        <p>Tu avance se guardará automáticamente y podrás retomar esta práctica cuando lo necesites.</p>
      </ModalAccesible>

      <ModalAccesible
        abierto={confirmarEntrega}
        onCerrar={() => { if (!entregando) setConfirmarEntrega(false) }}
        titulo={todasRespondidas ? 'Confirmar entrega de la práctica' : 'Preguntas sin responder'}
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
              onClick={() => void ejecutarEntrega()}
            >
              {entregando
                ? 'Corrigiendo…'
                : todasRespondidas
                  ? 'Entregar práctica'
                  : 'Entregar de todas formas'}
            </button>
          </>
        }
      >
        {todasRespondidas ? (
          <p>Has respondido las <strong>{totalPreguntas}</strong> preguntas. Al entregar podrás revisar tu resultado completo.</p>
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
  const badgeEstado = ETIQUETA_ESTADO[resumen.estado] ?? ETIQUETA_ESTADO.SIN_INTENTOS
  const entregados = resumen.historial.filter(h => h.estado === 'ENTREGADO')
  const ultimoEntregado = entregados[0] ?? null
  const motivoBloqueo = resumen.totalPreguntas === 0
    ? 'No hay preguntas prácticas configuradas todavía.'
    : 'El plazo educativo del curso ha finalizado; tus resultados anteriores siguen disponibles.'

  return <section className="evalShell" aria-label="Práctica del curso">
    <div className="evalShellContenedor">
      <AdminEncabezado
        titulo="Práctica del curso"
        descripcion={resumen.cursoNombre}
        accion={
          <button type="button" className="papBtnRestaurar" onClick={() => ir(rutaCurso)}>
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
            <span className={badgeEstado.clase}>{badgeEstado.texto}</span>
          </div>
        )}

        <dl className="evalDatosFranja">
          <div>
            <dt>Preguntas</dt>
            <dd>{resumen.totalPreguntas}</dd>
          </div>
          <div>
            <dt>Puntaje máximo</dt>
            <dd>{resumen.puntajeMaximo} pts</dd>
          </div>
          {entregados.length > 0 && (
            <div>
              <dt>Intentos entregados</dt>
              <dd>{entregados.length}</dd>
            </div>
          )}
        </dl>

        {resumen.actividadesIncluidas.length > 0 && (
          <div className="evalModelosChips" aria-label="Contenidos incluidos">
            {resumen.actividadesIncluidas.map(a => (
              <span key={a.actividadId} className="evalModeloChip">{a.titulo}</span>
            ))}
          </div>
        )}

        {ultimoEntregado && (
          <div className="evalUltimoResFranja">
            <div className="evalUltimoResDato">
              <span>Último resultado:</span>
              <strong>{ultimoEntregado.porcentajeObtenido ?? 0}%</strong>
              <span>
                ({ultimoEntregado.puntajeObtenido ?? 0} / {ultimoEntregado.puntajeMaximo ?? resumen.puntajeMaximo} pts)
              </span>
            </div>
            <span className="estBadgeCian">Intento #{ultimoEntregado.numeroIntento}</span>
          </div>
        )}

        {resumen.puedeIniciar && !resumen.tieneIntentoActivo && entregados.length === 0 && (
          <p className="evalNotaSuave">
            Práctica formativa y voluntaria. Puedes comprobar cada respuesta al instante y tus avances se guardan automáticamente.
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
              onClick={() => void iniciarOReanudar()}
            >
              {iniciando
                ? 'Preparando…'
                : resumen.tieneIntentoActivo
                  ? `Continuar práctica (${resumen.preguntasRespondidasActivo}/${resumen.totalPreguntas}) →`
                  : entregados.length > 0
                    ? 'Volver a practicar →'
                    : 'Comenzar práctica →'}
            </button>
          )}
          {ultimoEntregado && (
            <button
              type="button"
              className={resumen.puedeIniciar ? 'papBtnRestaurar' : 'bibActNuevaBtn'}
              onClick={() => void abrirResultado(ultimoEntregado.intentoId)}
            >
              Ver resultado
            </button>
          )}
        </div>
      </article>

      {entregados.length > 1 && (
        <section className="evalHistorial" aria-label="Historial de intentos de la práctica">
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
                    <span className="estBadgeCian">
                      {item.puntajeObtenido} / {item.puntajeMaximo} pts ({item.porcentajeObtenido ?? 0}%)
                    </span>
                  )}
                  <button
                    type="button"
                    className="papBtnRestaurar"
                    onClick={() => void abrirResultado(item.intentoId)}
                  >
                    Ver resultado
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {resumen.historialPrevio.length > 0 && (
        <section className="evalHistorial" aria-label="Registros históricos previos">
          <h2>Registros previos conservados</h2>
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
    </div>
  </section>
}
