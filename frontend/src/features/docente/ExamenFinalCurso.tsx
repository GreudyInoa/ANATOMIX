import {
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
  type DragEvent,
  type Ref,
} from 'react'
import { createPortal } from 'react-dom'
import { CargaDiferida } from '../../components/CargaDiferida'
import { useNotificaciones } from '../../components/Notificaciones'
import {
  api,
  ApiError,
  type Curso,
  type ExamenConfigIn,
  type ExamenCurso,
  type PreguntaMotorOut,
  type SeleccionAnatomica,
  type TipoPreguntaFuncional,
} from '../../lib/api'
import { textoError } from '../../lib/errores'
import type { ItemCatalogo } from './AnatomiaCurso'
import { IconoModalidad } from './preguntas/IconosModalidad'
import { ModalEditorPregunta } from './preguntas/ModalEditorPregunta'
import { ModalSelectorPregunta } from './preguntas/ModalSelectorPregunta'
import { RespuestaPreguntaInteractiva } from './preguntas/RespuestaPreguntaInteractiva'
import {
  borradorAPreguntaMotorIn,
  borradorDesdePreguntaMotor,
  etiquetaModalidadCorta,
  evaluarVistaPreviaLocal,
  formatearPuntos,
  type PreguntaBorrador,
} from './preguntas/motorPreguntas'

export type ResumenExamen = {
  configurado: boolean
  cantidadPreguntas: number | null
  puntajeTotal: number | null
  tiempoLimiteMinutos: number | null
  intentosPermitidos: number
  porcentajeAprobacion: number
  cargando: boolean
}

export type AccionesExamenHandle = {
  guardarConfigSiSucio: () => Promise<boolean>
  finalizarExamen: () => Promise<boolean>
}

type ModalExamenEstado =
  | { tipo: 'cerrado' }
  | { tipo: 'selector' }
  | { tipo: 'editor'; modalidad: TipoPreguntaFuncional; inicial: PreguntaBorrador | null }
  | { tipo: 'preview'; pregunta: PreguntaMotorOut }
  | { tipo: 'eliminar'; pregunta: PreguntaMotorOut }

const ETIQUETA_CURSO: Record<Curso['estado'], string> = {
  BORRADOR: 'Borrador',
  PUBLICADO: 'Publicado',
  FINALIZADO: 'Finalizado',
  ELIMINADO: 'Eliminado',
}

const DURACIONES_PRESET = [5, 10, 15, 20, 30, 40, 45, 60, 90, 120, 150, 180] as const
const INTENTOS_PRESET = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] as const
const APROBACIONES_PRESET = [50, 55, 60, 65, 70, 75, 80, 85, 90, 95, 100] as const

function ModalPrevisualizarPreguntaExamen({
  pregunta,
  onCerrar,
}: {
  pregunta: PreguntaMotorOut
  onCerrar: () => void
}) {
  const dialogoRef = useRef<HTMLDialogElement>(null)
  const [seleccion, setSeleccion] = useState<string[]>([])
  const [resultado, setResultado] = useState<{ correcta: boolean } | null>(null)

  useEffect(() => {
    const dialogo = dialogoRef.current
    if (dialogo && !dialogo.open) dialogo.showModal()
    return () => {
      if (dialogo?.open) dialogo.close()
    }
  }, [])

  const opciones = useMemo(() => pregunta.opciones.map(o => ({
    clave: o.id,
    texto: o.texto,
    correcta: Boolean(o.correcta),
  })), [pregunta.opciones])

  return createPortal(<dialog
    ref={dialogoRef}
    className="cursosDialogo motorEditorModal"
    aria-labelledby="examenPreviewPreguntaTitulo"
    onCancel={e => { e.preventDefault(); onCerrar() }}
  >
    <div className="motorModalCabeza">
      <div className="motorModalCabezaIzq">
        <span className={`motorModalIconoBadge ${pregunta.tipo === 'VERDADERO_FALSO' ? 'cian' : 'violeta'}`} aria-hidden="true">
          <IconoModalidad modalidad={pregunta.tipo} size={19} />
        </span>
        <div>
          <h2 id="examenPreviewPreguntaTitulo">Vista previa de la pregunta</h2>
          <p>Simulación interactiva como estudiante. No genera intentos ni calificaciones.</p>
        </div>
      </div>
      <button type="button" className="materialesModalCerrar" onClick={onCerrar} aria-label="Cerrar vista previa">×</button>
    </div>

    <div className="motorPreviewContenedor">
      <div className="motorEditorScroll">
        <RespuestaPreguntaInteractiva
          idGrupo={`examen-prev-${pregunta.id}`}
          tipo={pregunta.tipo}
          enunciado={pregunta.enunciado}
          puntos={Number(pregunta.puntos)}
          seleccionMultiple={pregunta.seleccionMultiple}
          opciones={opciones}
          seleccionadas={seleccion}
          onCambiarSeleccion={nuevas => {
            setSeleccion(nuevas)
            if (resultado) setResultado(null)
          }}
          resultado={resultado}
          explicacion={pregunta.explicacion}
        />

        <div className="motorPreviewAcciones">
          <button
            type="button"
            className="docenteBoton secundario motorBtnSecundario"
            onClick={() => { setSeleccion([]); setResultado(null) }}
          >
            Reiniciar prueba
          </button>
          <button
            type="button"
            className="docenteBoton cursosFormBotonPrimario motorBtnPrimario"
            disabled={seleccion.length === 0}
            onClick={() => setResultado(evaluarVistaPreviaLocal(opciones, seleccion))}
          >
            Comprobar respuesta
          </button>
        </div>
      </div>

      <div className="motorModalPie">
        <div className="motorModalPieDerecha">
          <button type="button" className="docenteBoton secundario motorBtnSecundario" onClick={onCerrar}>
            Cerrar
          </button>
        </div>
      </div>
    </div>
  </dialog>, document.body)
}

function ModalConfirmarEliminarPregunta({
  pregunta,
  ocupado,
  onCancelar,
  onConfirmar,
}: {
  pregunta: PreguntaMotorOut | null
  ocupado: boolean
  onCancelar: () => void
  onConfirmar: () => void
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const abierto = Boolean(pregunta)
  useEffect(() => {
    const dialogo = ref.current
    if (!dialogo) return
    if (abierto && !dialogo.open) dialogo.showModal()
    if (!abierto && dialogo.open) dialogo.close()
  }, [abierto])

  return createPortal(<dialog
    ref={ref}
    className="cursosDialogo editorCurso079 axDocModal"
    aria-labelledby="examenEliminarPreguntaTitulo"
    onCancel={e => { e.preventDefault(); if (!ocupado) onCancelar() }}
  >
    <div className="axDocModalTop">
      <span className="axDocModalIcono peligro" aria-hidden="true">
        <svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
          <path d="M3 6h18" />
          <path d="M8 6V4h8v2" />
          <path d="M6.5 6 7.5 20h9l1-14" />
        </svg>
      </span>
      <button type="button" className="axDocModalCerrar" onClick={onCancelar} disabled={ocupado} aria-label="Cerrar ventana">×</button>
    </div>
    <h2 id="examenEliminarPreguntaTitulo" className="axDocModalTitulo">Eliminar pregunta</h2>
    {pregunta && (
      <div className="axDocModalRecurso">
        <span className="axDocModalRecursoEtiqueta">Pregunta seleccionada</span>
        <strong className="axDocModalRecursoNombre">{pregunta.enunciado}</strong>
      </div>
    )}
    <p className="axDocModalMensaje">
      Esta acción quitará la pregunta del examen final y actualizará el puntaje total.
    </p>
    <hr className="axDocModalDivisor" />
    <div className="axDocModalAcciones">
      <button type="button" className="docenteBoton secundario" onClick={onCancelar} disabled={ocupado}>Cancelar</button>
      <button
        type="button"
        className="docenteBoton cursosPeligro"
        onClick={onConfirmar}
        disabled={ocupado}
        aria-busy={ocupado || undefined}
      >
        {ocupado ? 'Eliminando…' : 'Eliminar pregunta'}
      </button>
    </div>
  </dialog>, document.body)
}

export function PasoExamenFinal({
  cursoId,
  cursoProtegido = false,
  motivoProteccion = 'No puedes modificar las evaluaciones de un curso protegido.',
  reglaEducativaNueva = false,
  accionesRef,
  onCambioResumen,
  onCambioSucio,
  onOcupado,
}: {
  cursoId: string
  cursoProtegido?: boolean
  motivoProteccion?: string
  reglaEducativaNueva?: boolean
  accionesRef?: Ref<AccionesExamenHandle>
  onCambioResumen: (resumen: ResumenExamen) => void
  onCambioSucio: (sucio: boolean) => void
  onOcupado?: (ocupado: boolean) => void
}) {
  const { notificar } = useNotificaciones()
  const [examen, setExamen] = useState<ExamenCurso | null>(null)
  const [cargando, setCargando] = useState(true)
  const [guardandoConfig, setGuardandoConfig] = useState(false)
  const [guardandoPregunta, setGuardandoPregunta] = useState(false)
  const [errorGeneral, setErrorGeneral] = useState('')
  const [errorModal, setErrorModal] = useState('')
  const [erroresCampo, setErroresCampo] = useState<Record<string, string>>({})

  const [titulo, setTitulo] = useState('Examen final')
  const [instrucciones, setInstrucciones] = useState('')
  const [sinLimiteTiempo, setSinLimiteTiempo] = useState(false)
  const [tiempoTexto, setTiempoTexto] = useState('40')
  const [intentosTexto, setIntentosTexto] = useState('1')
  const [aprobacionTexto, setAprobacionTexto] = useState('70')
  const [mostrarConfigSecundaria, setMostrarConfigSecundaria] = useState(false)
  const [preguntasAbiertas, setPreguntasAbiertas] = useState(true)
  const preguntasInicializadasRef = useRef(false)
  const [duracionPersonalizadaAbierta, setDuracionPersonalizadaAbierta] = useState(false)
  const [aprobacionPersonalizadaAbierta, setAprobacionPersonalizadaAbierta] = useState(false)

  const [q, setQ] = useState('')
  const [menuId, setMenuId] = useState<string | null>(null)
  const [modal, setModal] = useState<ModalExamenEstado>({ tipo: 'cerrado' })
  const [arrastrandoId, setArrastrandoId] = useState<string | null>(null)
  const [sobreId, setSobreId] = useState<string | null>(null)
  const menuContenedorRef = useRef<HTMLDivElement | null>(null)

  const sincronizarDesdeServidor = useCallback((datos: ExamenCurso, pisarCampos = true) => {
    setExamen(datos)
    if (!preguntasInicializadasRef.current) {
      preguntasInicializadasRef.current = true
      const completoInicial = reglaEducativaNueva ? datos.preguntas.length >= 20 : datos.preguntas.length > 0 && datos.configurado
      setPreguntasAbiertas(!completoInicial)
    }
    if (pisarCampos) {
      setTitulo(datos.titulo)
      setInstrucciones(datos.instrucciones)
      setSinLimiteTiempo(datos.tiempoLimiteMinutos === null)
      setTiempoTexto(datos.tiempoLimiteMinutos != null ? String(datos.tiempoLimiteMinutos) : '40')
      setIntentosTexto(String(datos.intentosPermitidos))
      setAprobacionTexto(String(datos.porcentajeAprobacion))
      setDuracionPersonalizadaAbierta(false)
      setAprobacionPersonalizadaAbierta(false)
    }
    const puntajeCalculado = Number.isFinite(Number(datos.puntajeTotal))
      ? Number(datos.puntajeTotal)
      : datos.preguntas.reduce((acc, p) => acc + Number(p.puntos || 0), 0)
    onCambioResumen({
      configurado: datos.configurado,
      cantidadPreguntas: datos.cantidadPreguntas,
      puntajeTotal: puntajeCalculado,
      tiempoLimiteMinutos: datos.tiempoLimiteMinutos,
      intentosPermitidos: datos.intentosPermitidos,
      porcentajeAprobacion: datos.porcentajeAprobacion,
      cargando: false,
    })
  }, [onCambioResumen, reglaEducativaNueva])

  useEffect(() => {
    let vigente = true
    api<ExamenCurso>(`/api/docente/cursos/${cursoId}/examen`)
      .then(datos => {
        if (!vigente) return
        setErrorGeneral('')
        sincronizarDesdeServidor(datos, true)
      })
      .catch(fallo => {
        if (!vigente) return
        setErrorGeneral(textoError(fallo))
        onCambioResumen({
          configurado: false,
          cantidadPreguntas: null,
          puntajeTotal: null,
          tiempoLimiteMinutos: null,
          intentosPermitidos: 1,
          porcentajeAprobacion: 70,
          cargando: false,
        })
      })
      .finally(() => {
        if (vigente) setCargando(false)
      })
    return () => { vigente = false }
  }, [cursoId, sincronizarDesdeServidor, onCambioResumen])

  const configSucia = useMemo(() => {
    if (!examen) return false
    const tiempoActual = sinLimiteTiempo ? null : (/^\d+$/.test(tiempoTexto.trim()) ? Number(tiempoTexto.trim()) : -1)
    const intentosActual = /^\d+$/.test(intentosTexto.trim()) ? Number(intentosTexto.trim()) : -1
    const aprobacionActual = /^\d+$/.test(aprobacionTexto.trim()) ? Number(aprobacionTexto.trim()) : -1
    return titulo.trim() !== examen.titulo.trim()
      || instrucciones.trim() !== examen.instrucciones.trim()
      || tiempoActual !== examen.tiempoLimiteMinutos
      || intentosActual !== examen.intentosPermitidos
      || aprobacionActual !== examen.porcentajeAprobacion
  }, [examen, titulo, instrucciones, sinLimiteTiempo, tiempoTexto, intentosTexto, aprobacionTexto])

  // Refleja cambios en vivo en el resumen lateral antes de guardar
  useEffect(() => {
    if (!examen) return
    const tiempoVivo = sinLimiteTiempo
      ? null
      : (/^\d+$/.test(tiempoTexto.trim()) ? Number(tiempoTexto.trim()) : examen.tiempoLimiteMinutos)
    const intentosVivo = /^\d+$/.test(intentosTexto.trim())
      ? Number(intentosTexto.trim())
      : examen.intentosPermitidos
    const aprobacionVivo = /^\d+$/.test(aprobacionTexto.trim())
      ? Number(aprobacionTexto.trim())
      : examen.porcentajeAprobacion
    onCambioResumen({
      configurado: examen.configurado,
      cantidadPreguntas: examen.cantidadPreguntas,
      puntajeTotal: Number(examen.puntajeTotal),
      tiempoLimiteMinutos: tiempoVivo,
      intentosPermitidos: intentosVivo,
      porcentajeAprobacion: aprobacionVivo,
      cargando: false,
    })
  }, [examen, sinLimiteTiempo, tiempoTexto, intentosTexto, aprobacionTexto, onCambioResumen])

  useEffect(() => {
    onCambioSucio(configSucia || modal.tipo === 'editor')
  }, [configSucia, modal.tipo, onCambioSucio])

  useEffect(() => () => onCambioSucio(false), [onCambioSucio])

  useEffect(() => {
    onOcupado?.(guardandoConfig || guardandoPregunta)
  }, [guardandoConfig, guardandoPregunta, onOcupado])

  useEffect(() => {
    if (!menuId) return
    const cerrarClick = (e: MouseEvent) => {
      if (menuContenedorRef.current && !menuContenedorRef.current.contains(e.target as Node)) {
        setMenuId(null)
      }
    }
    const cerrarEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuId(null)
    }
    document.addEventListener('mousedown', cerrarClick)
    document.addEventListener('keydown', cerrarEsc)
    return () => {
      document.removeEventListener('mousedown', cerrarClick)
      document.removeEventListener('keydown', cerrarEsc)
    }
  }, [menuId])

  const validarConfig = useCallback((): ExamenConfigIn | null => {
    const errs: Record<string, string> = {}
    const tituloLimpio = titulo.trim()
    const instrLimpia = instrucciones.trim()

    if (!tituloLimpio) errs.titulo = 'Ingresa el título del examen final.'
    else if (tituloLimpio.length > 200) errs.titulo = 'El título no puede superar 200 caracteres.'

    if (instrLimpia.length > 2000) errs.instrucciones = 'Las instrucciones no pueden superar 2000 caracteres.'

    let tiempo: number | null = null
    if (!sinLimiteTiempo) {
      const t = Number(tiempoTexto.trim())
      if (!/^\d+$/.test(tiempoTexto.trim()) || t < 5 || t > 180) {
        errs.tiempoLimiteMinutos = 'Usa entre 5 y 180 minutos.'
      } else {
        tiempo = t
      }
    }

    const intentosNum = Number(intentosTexto.trim())
    if (!/^\d+$/.test(intentosTexto.trim()) || intentosNum < 1 || intentosNum > 10) {
      errs.intentosPermitidos = 'Usa entre 1 y 10 intentos.'
    }

    const aprobNum = Number(aprobacionTexto.trim())
    if (!/^\d+$/.test(aprobacionTexto.trim()) || aprobNum < 1 || aprobNum > 100) {
      errs.porcentajeAprobacion = 'Usa entre 1 y 100%.'
    }

    setErroresCampo(errs)
    if (Object.keys(errs).length > 0) {
      if (errs.titulo || errs.instrucciones) setMostrarConfigSecundaria(true)
      if (errs.tiempoLimiteMinutos) setDuracionPersonalizadaAbierta(true)
      if (errs.porcentajeAprobacion) setAprobacionPersonalizadaAbierta(true)
      setErrorGeneral('Revisa la configuración del examen antes de continuar.')
      return null
    }

    return {
      titulo: tituloLimpio,
      instrucciones: instrLimpia,
      tiempoLimiteMinutos: tiempo,
      intentosPermitidos: intentosNum,
      porcentajeAprobacion: aprobNum,
      version: examen?.version ?? 0,
    }
  }, [titulo, instrucciones, sinLimiteTiempo, tiempoTexto, intentosTexto, aprobacionTexto, examen])

  const guardarConfiguracion = useCallback(async (silencioso = false): Promise<boolean> => {
    if (!examen) return true
    if (!examen.puedeEditar || cursoProtegido) return true
    setErrorGeneral('')
    const cuerpo = validarConfig()
    if (!cuerpo) return false
    setGuardandoConfig(true)
    try {
      const actualizado = await api<ExamenCurso>(`/api/docente/cursos/${cursoId}/examen`, {
        method: 'PUT',
        body: JSON.stringify(cuerpo),
      })
      sincronizarDesdeServidor(actualizado, true)
      if (!silencioso) notificar({ tipo: 'exito', mensaje: 'Configuración del examen guardada.' })
      return true
    } catch (fallo) {
      if (fallo instanceof ApiError) {
        const nuevos: Record<string, string> = {}
        fallo.problema.fieldErrors?.forEach(c => { nuevos[c.field] = c.message })
        if (Object.keys(nuevos).length > 0) {
          setErroresCampo(prev => ({ ...prev, ...nuevos }))
          if (nuevos.titulo || nuevos.instrucciones) setMostrarConfigSecundaria(true)
          if (nuevos.tiempoLimiteMinutos) setDuracionPersonalizadaAbierta(true)
          if (nuevos.porcentajeAprobacion) setAprobacionPersonalizadaAbierta(true)
        }
      }
      setErrorGeneral(textoError(fallo))
      return false
    } finally {
      setGuardandoConfig(false)
    }
  }, [cursoId, cursoProtegido, examen, notificar, sincronizarDesdeServidor, validarConfig])

  const finalizarExamen = useCallback(async (): Promise<boolean> => {
    if (!examen) return false
    setErrorGeneral('')
    const cuerpo = validarConfig()
    if (!cuerpo) return false
    if (reglaEducativaNueva ? examen.preguntas.length !== 20 : examen.preguntas.length === 0) {
      setPreguntasAbiertas(true)
      setErrorGeneral(reglaEducativaNueva
        ? `El examen final requiere exactamente 20 preguntas válidas (${examen.preguntas.length}/20).`
        : 'Agrega al menos una pregunta al examen final antes de finalizar el curso.')
      return false
    }
    if (!examen.puedeEditar || cursoProtegido) return true
    setGuardandoConfig(true)
    try {
      const actualizado = await api<ExamenCurso>(`/api/docente/cursos/${cursoId}/examen/finalizar`, {
        method: 'POST',
        body: JSON.stringify(cuerpo),
      })
      sincronizarDesdeServidor(actualizado, true)
      return true
    } catch (fallo) {
      if (fallo instanceof ApiError) {
        const nuevos: Record<string, string> = {}
        fallo.problema.fieldErrors?.forEach(c => { nuevos[c.field] = c.message })
        if (Object.keys(nuevos).length > 0) {
          setErroresCampo(prev => ({ ...prev, ...nuevos }))
          if (nuevos.titulo || nuevos.instrucciones) setMostrarConfigSecundaria(true)
          if (nuevos.tiempoLimiteMinutos) setDuracionPersonalizadaAbierta(true)
          if (nuevos.porcentajeAprobacion) setAprobacionPersonalizadaAbierta(true)
        }
      }
      setErrorGeneral(textoError(fallo))
      return false
    } finally {
      setGuardandoConfig(false)
    }
  }, [cursoId, cursoProtegido, examen, reglaEducativaNueva, sincronizarDesdeServidor, validarConfig])

  useImperativeHandle(accionesRef, () => ({
    guardarConfigSiSucio: async () => {
      if (!examen || !examen.puedeEditar || cursoProtegido) return true
      if (!configSucia && examen.configurado) return true
      if (!configSucia && !examen.configurado && examen.preguntas.length === 0) return true
      return guardarConfiguracion(true)
    },
    finalizarExamen,
  }), [configSucia, cursoProtegido, examen, finalizarExamen, guardarConfiguracion])

  async function guardarPreguntaModal(borrador: PreguntaBorrador) {
    if (!examen) return
    setErrorModal('')
    setErrorGeneral('')
    setGuardandoPregunta(true)
    try {
      // Si la configuración tiene cambios sin guardar y el examen es editable, persistirla primero para conservarla.
      let versionBase = examen.version
      if (configSucia && examen.puedeEditar) {
        const cfg = validarConfig()
        if (cfg) {
          const act = await api<ExamenCurso>(`/api/docente/cursos/${cursoId}/examen`, {
            method: 'PUT',
            body: JSON.stringify(cfg),
          })
          versionBase = act.version
          sincronizarDesdeServidor(act, true)
        }
      }
      const payload = borradorAPreguntaMotorIn(borrador)
      let actualizado: ExamenCurso
      if (borrador.id) {
        actualizado = await api<ExamenCurso>(`/api/docente/cursos/${cursoId}/examen/preguntas/${borrador.id}`, {
          method: 'PUT',
          body: JSON.stringify({ version: versionBase, pregunta: payload }),
        })
        notificar({ tipo: 'exito', mensaje: 'Pregunta actualizada.' })
      } else {
        actualizado = await api<ExamenCurso>(`/api/docente/cursos/${cursoId}/examen/preguntas`, {
          method: 'POST',
          body: JSON.stringify(payload),
        })
        notificar({ tipo: 'exito', mensaje: 'Pregunta agregada al examen final.' })
      }
      sincronizarDesdeServidor(actualizado, !configSucia)
      setModal({ tipo: 'cerrado' })
    } catch (fallo) {
      setErrorModal(textoError(fallo))
    } finally {
      setGuardandoPregunta(false)
    }
  }

  async function confirmarEliminarPregunta() {
    if (modal.tipo !== 'eliminar' || !examen) return
    const objetivo = modal.pregunta
    setGuardandoPregunta(true)
    setErrorGeneral('')
    try {
      const actualizado = await api<ExamenCurso>(
        `/api/docente/cursos/${cursoId}/examen/preguntas/${objetivo.id}?version=${examen.version}`,
        { method: 'DELETE' },
      )
      sincronizarDesdeServidor(actualizado, !configSucia)
      setModal({ tipo: 'cerrado' })
      notificar({ tipo: 'exito', mensaje: 'Pregunta eliminada del examen.' })
    } catch (fallo) {
      setModal({ tipo: 'cerrado' })
      setErrorGeneral(textoError(fallo))
    } finally {
      setGuardandoPregunta(false)
    }
  }

  async function persistirOrdenPreguntas(nuevasOrdenadas: PreguntaMotorOut[]) {
    if (!examen || !examen.puedeEditar) return
    setMenuId(null)
    setErrorGeneral('')
    setGuardandoPregunta(true)
    try {
      const actualizado = await api<ExamenCurso>(`/api/docente/cursos/${cursoId}/examen/preguntas/orden`, {
        method: 'PUT',
        body: JSON.stringify({
          version: examen.version,
          preguntaIds: nuevasOrdenadas.map(p => p.id),
        }),
      })
      sincronizarDesdeServidor(actualizado, !configSucia)
      notificar({ tipo: 'exito', mensaje: 'Orden de preguntas actualizado.' })
    } catch (fallo) {
      setErrorGeneral(textoError(fallo))
    } finally {
      setGuardandoPregunta(false)
    }
  }

  function moverPregunta(idx: number, delta: -1 | 1) {
    if (!examen) return
    const destino = idx + delta
    if (destino < 0 || destino >= examen.preguntas.length) return
    const copia = [...examen.preguntas]
    const [movida] = copia.splice(idx, 1)
    copia.splice(destino, 0, movida)
    void persistirOrdenPreguntas(copia)
  }

  function onDragStartPregunta(e: DragEvent<HTMLLIElement>, id: string) {
    if (!puedeReordenar) return
    setArrastrandoId(id)
    e.dataTransfer.effectAllowed = 'move'
    e.dataTransfer.setData('text/plain', id)
  }

  function onDropPregunta(e: DragEvent<HTMLLIElement>, destinoId: string) {
    e.preventDefault()
    setSobreId(null)
    if (!examen || !puedeReordenar) {
      setArrastrandoId(null)
      return
    }
    const origenId = arrastrandoId || e.dataTransfer.getData('text/plain')
    setArrastrandoId(null)
    if (!origenId || origenId === destinoId) return
    const origenIdx = examen.preguntas.findIndex(p => p.id === origenId)
    const destinoIdx = examen.preguntas.findIndex(p => p.id === destinoId)
    if (origenIdx < 0 || destinoIdx < 0) return
    const copia = [...examen.preguntas]
    const [movida] = copia.splice(origenIdx, 1)
    copia.splice(destinoIdx, 0, movida)
    void persistirOrdenPreguntas(copia)
  }

  const textoFiltro = q.trim().toLowerCase()
  const preguntasTotales = useMemo(() => examen?.preguntas ?? [], [examen?.preguntas])
  const preguntasVisibles = useMemo(() => {
    if (!textoFiltro) return preguntasTotales
    return preguntasTotales.filter(p =>
      p.enunciado.toLowerCase().includes(textoFiltro)
      || etiquetaModalidadCorta(p.tipo, p.seleccionMultiple).toLowerCase().includes(textoFiltro),
    )
  }, [preguntasTotales, textoFiltro])

  const editable = !cursoProtegido && Boolean(examen?.puedeEditar) && !guardandoConfig && !guardandoPregunta
  const puedeReordenar = editable && !textoFiltro && preguntasTotales.length > 1

  const opcionesDuracion = useMemo(() => {
    const conjunto = new Set<number>(DURACIONES_PRESET)
    if (!sinLimiteTiempo && /^\d+$/.test(tiempoTexto.trim())) {
      const n = Number(tiempoTexto.trim())
      if (n >= 5 && n <= 180) conjunto.add(n)
    }
    return Array.from(conjunto).sort((a, b) => a - b)
  }, [sinLimiteTiempo, tiempoTexto])

  const valorSelectDuracion = useMemo(() => {
    if (duracionPersonalizadaAbierta) return 'PERSONALIZADA'
    if (sinLimiteTiempo) return 'SIN_LIMITE'
    const limpio = tiempoTexto.trim()
    if (/^\d+$/.test(limpio)) {
      const n = Number(limpio)
      if (n >= 5 && n <= 180) return limpio
    }
    return 'PERSONALIZADA'
  }, [duracionPersonalizadaAbierta, sinLimiteTiempo, tiempoTexto])

  const opcionesIntentos = useMemo(() => {
    const conjunto = new Set<number>(INTENTOS_PRESET)
    if (/^\d+$/.test(intentosTexto.trim())) {
      const n = Number(intentosTexto.trim())
      if (n >= 1 && n <= 10) conjunto.add(n)
    }
    return Array.from(conjunto).sort((a, b) => a - b)
  }, [intentosTexto])

  const opcionesAprobacion = useMemo(() => {
    const conjunto = new Set<number>(APROBACIONES_PRESET)
    if (/^\d+$/.test(aprobacionTexto.trim())) {
      const n = Number(aprobacionTexto.trim())
      if (n >= 1 && n <= 100) conjunto.add(n)
    }
    return Array.from(conjunto).sort((a, b) => a - b)
  }, [aprobacionTexto])

  const valorSelectAprobacion = useMemo(() => {
    if (aprobacionPersonalizadaAbierta) return 'PERSONALIZADA'
    const limpio = aprobacionTexto.trim()
    if (/^\d+$/.test(limpio)) {
      const n = Number(limpio)
      if (n >= 1 && n <= 100) return limpio
    }
    return 'PERSONALIZADA'
  }, [aprobacionPersonalizadaAbierta, aprobacionTexto])

  function limpiarErrorCampo(campo: string) {
    setErroresCampo(prev => {
      if (!prev[campo]) return prev
      const copia = { ...prev }
      delete copia[campo]
      return copia
    })
  }

  const haySecundariaPersonalizada = titulo.trim() !== '' && titulo.trim() !== 'Examen final'
  const hayInstrucciones = instrucciones.trim().length > 0
  const puntajeTotalSeguro = useMemo(() => {
    if (!examen) return 0
    const raw = Number(examen.puntajeTotal)
    if (Number.isFinite(raw)) return raw
    return examen.preguntas.reduce((acc, p) => acc + Number(p.puntos || 0), 0)
  }, [examen])
  const examenCompleto = reglaEducativaNueva ? preguntasTotales.length === 20 : preguntasTotales.length > 0

  return <div className="cursosFormEtapa examenPaso" role="region" aria-label="Paso 5: Examen final del curso">
    <div className="examenCabeza">
      <div className="examenCabezaTitulo">
        <span className="examenCabezaIcono" aria-hidden="true">
          <IconoModalidad modalidad="ALTERNATIVAS" size={19} />
        </span>
        <div className="examenCabezaTexto">
          <h2>Examen final</h2>
        </div>
        {cursoProtegido && (
          <button
            type="button"
            className="cursosCampoBloqueoBtn"
            aria-label="¿Por qué está protegido el examen final?"
            onClick={() => notificar({ tipo: 'advertencia', mensaje: motivoProteccion })}
          >
            <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <rect x="4" y="11" width="16" height="10" rx="2" />
              <path d="M8 11V7a4 4 0 0 1 8 0v4" />
            </svg>
            <span>Protegido</span>
          </button>
        )}
      </div>

      {examen && !preguntasAbiertas && preguntasTotales.length < (reglaEducativaNueva ? 20 : 50) && (
        <div className="examenCabezaControles">
          <button
            type="button"
            className={`docenteBoton cursosFormBotonPrimario examenBtnAgregar${cursoProtegido ? ' accionBloqueadaInfo' : ''}`}
            disabled={!cursoProtegido && !editable}
            aria-disabled={cursoProtegido ? 'true' : undefined}
            onClick={() => {
              if (cursoProtegido) {
                notificar({ tipo: 'advertencia', mensaje: motivoProteccion })
                return
              }
              setPreguntasAbiertas(true); setErrorModal(''); setMenuId(null); setModal({ tipo: 'selector' })
            }}
          >
            <svg viewBox="0 0 20 20" width="15" height="15" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
              <path d="M10 4.5v11M4.5 10h11" />
            </svg>
            <span>Agregar pregunta</span>
          </button>
        </div>
      )}
    </div>

    {cargando && !examen && <p className="docenteCarga" role="status">Cargando configuración del examen final…</p>}

    {examen && <>
      {!examen.puedeEditar && (
        <aside className="materialesPrivacidad examenBloqueoAviso" role="status">
          <p>
            {examen.tieneIntentos
              ? 'Este examen ya tiene intentos registrados y su configuración y preguntas están bloqueadas.'
              : 'Retira la publicación del examen para editar su configuración o preguntas.'}
          </p>
        </aside>
      )}

      <section className="examenParametrosBloque" aria-label="Configuración del examen">
        <h3>Configuración</h3>
        <div className="examenSelectoresFila">
          <div className={`examenSelectorBox${erroresCampo.tiempoLimiteMinutos ? ' conError' : ''}`}>
            <svg className="examenSelectorIcono" viewBox="0 0 24 24" width="15" height="15" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="8.5" />
              <path d="M12 7.5V12l3 2" />
            </svg>
            <label htmlFor="examen-duracion-select" className="examenSelectorEtiqueta">Duración:</label>
            <select
              id="examen-duracion-select"
              className="examenSelectorSelect axSelectControl"
              value={valorSelectDuracion}
              disabled={!editable}
              aria-invalid={Boolean(erroresCampo.tiempoLimiteMinutos)}
              onChange={e => {
                const v = e.target.value
                limpiarErrorCampo('tiempoLimiteMinutos')
                if (v === 'SIN_LIMITE') {
                  setSinLimiteTiempo(true)
                  setDuracionPersonalizadaAbierta(false)
                } else if (v === 'PERSONALIZADA') {
                  setSinLimiteTiempo(false)
                  setDuracionPersonalizadaAbierta(true)
                } else {
                  setSinLimiteTiempo(false)
                  setTiempoTexto(v)
                  setDuracionPersonalizadaAbierta(false)
                }
              }}
            >
              <option value="SIN_LIMITE">Sin límite</option>
              {opcionesDuracion.map(min => (
                <option key={min} value={String(min)}>{min} min</option>
              ))}
              <option value="PERSONALIZADA">Personalizada…</option>
            </select>
          </div>

          <div className={`examenSelectorBox${erroresCampo.intentosPermitidos ? ' conError' : ''}`}>
            <svg className="examenSelectorIcono" viewBox="0 0 24 24" width="15" height="15" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 12a9 9 0 1 1-2.64-6.36" />
              <path d="M21 3v6h-6" />
            </svg>
            <label htmlFor="examen-intentos-select" className="examenSelectorEtiqueta">Intentos:</label>
            <select
              id="examen-intentos-select"
              className="examenSelectorSelect axSelectControl"
              value={intentosTexto}
              disabled={!editable}
              aria-invalid={Boolean(erroresCampo.intentosPermitidos)}
              onChange={e => {
                limpiarErrorCampo('intentosPermitidos')
                setIntentosTexto(e.target.value)
              }}
            >
              {opcionesIntentos.map(n => (
                <option key={n} value={String(n)}>{n} {n === 1 ? 'intento' : 'intentos'}</option>
              ))}
            </select>
          </div>

          <div className={`examenSelectorBox${erroresCampo.porcentajeAprobacion ? ' conError' : ''}`}>
            <svg className="examenSelectorIcono" viewBox="0 0 24 24" width="15" height="15" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="9" r="5" />
              <path d="M9.5 13.5 8 21l4-2.2L16 21l-1.5-7.5" />
            </svg>
            <label htmlFor="examen-aprobacion-select" className="examenSelectorEtiqueta">Aprobación mínima:</label>
            <select
              id="examen-aprobacion-select"
              className="examenSelectorSelect axSelectControl"
              value={valorSelectAprobacion}
              disabled={!editable}
              aria-invalid={Boolean(erroresCampo.porcentajeAprobacion)}
              onChange={e => {
                const v = e.target.value
                limpiarErrorCampo('porcentajeAprobacion')
                if (v === 'PERSONALIZADA') {
                  setAprobacionPersonalizadaAbierta(true)
                } else {
                  setAprobacionTexto(v)
                  setAprobacionPersonalizadaAbierta(false)
                }
              }}
            >
              {opcionesAprobacion.map(pct => (
                <option key={pct} value={String(pct)}>{pct}%</option>
              ))}
              <option value="PERSONALIZADA">Personalizado…</option>
            </select>
          </div>
        </div>

        {(duracionPersonalizadaAbierta || aprobacionPersonalizadaAbierta) && (
          <div className="examenPersonalizadoFila">
            {duracionPersonalizadaAbierta && (
              <div className="examenPersonalizadoItem">
                <label htmlFor="examen-tiempo">Duración personalizada (5–180 min):</label>
                <input
                  id="examen-tiempo"
                  type="number"
                  inputMode="numeric"
                  min={5}
                  max={180}
                  step={1}
                  placeholder="40"
                  value={tiempoTexto}
                  disabled={!editable}
                  aria-invalid={Boolean(erroresCampo.tiempoLimiteMinutos)}
                  onChange={e => {
                    limpiarErrorCampo('tiempoLimiteMinutos')
                    setSinLimiteTiempo(false)
                    setTiempoTexto(e.target.value)
                  }}
                />
                <button
                  type="button"
                  className="examenPersonalizadoAplicar"
                  disabled={!editable}
                  onClick={() => {
                    const n = Number(tiempoTexto.trim())
                    if (/^\d+$/.test(tiempoTexto.trim()) && n >= 5 && n <= 180) {
                      limpiarErrorCampo('tiempoLimiteMinutos')
                      setDuracionPersonalizadaAbierta(false)
                    } else {
                      setErroresCampo(prev => ({ ...prev, tiempoLimiteMinutos: 'Usa entre 5 y 180 minutos.' }))
                    }
                  }}
                >
                  Aplicar
                </button>
              </div>
            )}

            {aprobacionPersonalizadaAbierta && (
              <div className="examenPersonalizadoItem">
                <label htmlFor="examen-aprobacion">Aprobación personalizada (1–100%):</label>
                <input
                  id="examen-aprobacion"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={100}
                  step={1}
                  placeholder="70"
                  value={aprobacionTexto}
                  disabled={!editable}
                  aria-invalid={Boolean(erroresCampo.porcentajeAprobacion)}
                  onChange={e => {
                    limpiarErrorCampo('porcentajeAprobacion')
                    setAprobacionTexto(e.target.value)
                  }}
                />
                <button
                  type="button"
                  className="examenPersonalizadoAplicar"
                  disabled={!editable}
                  onClick={() => {
                    const n = Number(aprobacionTexto.trim())
                    if (/^\d+$/.test(aprobacionTexto.trim()) && n >= 1 && n <= 100) {
                      limpiarErrorCampo('porcentajeAprobacion')
                      setAprobacionPersonalizadaAbierta(false)
                    } else {
                      setErroresCampo(prev => ({ ...prev, porcentajeAprobacion: 'Usa entre 1 y 100%.' }))
                    }
                  }}
                >
                  Aplicar
                </button>
              </div>
            )}
          </div>
        )}

        {(erroresCampo.tiempoLimiteMinutos || erroresCampo.intentosPermitidos || erroresCampo.porcentajeAprobacion) && (
          <div className="examenParametrosErrores" role="alert">
            {erroresCampo.tiempoLimiteMinutos && <small className="cursosFormError">{erroresCampo.tiempoLimiteMinutos}</small>}
            {erroresCampo.intentosPermitidos && <small className="cursosFormError">{erroresCampo.intentosPermitidos}</small>}
            {erroresCampo.porcentajeAprobacion && <small className="cursosFormError">{erroresCampo.porcentajeAprobacion}</small>}
          </div>
        )}

        <div className="examenSecundariaBox">
          <div className="examenSecundariaCabeza">
            <button
              type="button"
              className="examenSecundariaToggle"
              aria-expanded={mostrarConfigSecundaria}
              aria-controls="examen-secundaria-panel"
              onClick={() => setMostrarConfigSecundaria(v => !v)}
            >
              <svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z" />
                <path d="M14 2v6h6M8 13h8M8 17h5" />
              </svg>
              <span>Título e instrucciones del examen</span>
              {!mostrarConfigSecundaria && (haySecundariaPersonalizada || hayInstrucciones) && (
                <span className="examenSecundariaTag">
                  {haySecundariaPersonalizada ? titulo.trim() : 'Instrucciones agregadas'}
                </span>
              )}
              <svg
                className={`examenPlegableChevron${mostrarConfigSecundaria ? ' abierto' : ''}`}
                viewBox="0 0 20 20"
                width="16"
                height="16"
                aria-hidden="true"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="m5 7.5 5 5 5-5" />
              </svg>
            </button>

            {configSucia && examen.puedeEditar && (
              <button
                type="button"
                className="docenteBoton secundario examenGuardarConfigBtn"
                disabled={guardandoConfig}
                aria-busy={guardandoConfig || undefined}
                onClick={() => { void guardarConfiguracion(false) }}
              >
                {guardandoConfig ? 'Guardando…' : 'Guardar configuración'}
              </button>
            )}
          </div>

          {mostrarConfigSecundaria && (
            <div id="examen-secundaria-panel" className="examenSecundariaCuerpo">
              <div className="examenSecundariaCampo">
                <label htmlFor="examen-titulo">
                  Título del examen <span className="cursosObligatorio" aria-hidden="true">*</span>
                </label>
                <input
                  id="examen-titulo"
                  type="text"
                  maxLength={200}
                  placeholder="Examen final"
                  value={titulo}
                  disabled={!editable}
                  aria-required="true"
                  aria-invalid={Boolean(erroresCampo.titulo)}
                  onChange={e => { limpiarErrorCampo('titulo'); setTitulo(e.target.value) }}
                />
                {erroresCampo.titulo && <small className="cursosFormError" role="alert">{erroresCampo.titulo}</small>}
              </div>

              <div className="examenSecundariaCampo">
                <label htmlFor="examen-instrucciones">
                  Instrucciones para el estudiante <span className="materialesOpcional">(opcional)</span>
                </label>
                <textarea
                  id="examen-instrucciones"
                  rows={2}
                  maxLength={2000}
                  placeholder="Indica recomendaciones o reglas para rendir el examen final."
                  value={instrucciones}
                  disabled={!editable}
                  aria-invalid={Boolean(erroresCampo.instrucciones)}
                  onChange={e => { limpiarErrorCampo('instrucciones'); setInstrucciones(e.target.value) }}
                />
                {erroresCampo.instrucciones && <small className="cursosFormError" role="alert">{erroresCampo.instrucciones}</small>}
              </div>
            </div>
          )}
        </div>
      </section>

      {errorGeneral && <p className="docenteAlerta cursosFormAlerta" role="alert">{errorGeneral}</p>}

      <section className="examenPlegableCard" aria-label="Preguntas del examen final">
        <button
          type="button"
          className="examenPlegableHeader"
          aria-expanded={preguntasAbiertas}
          aria-controls="examen-preguntas-panel"
          onClick={() => setPreguntasAbiertas(v => !v)}
        >
          <span className="examenPlegableIzq">
            <IconoModalidad modalidad="ALTERNATIVAS" size={16} />
            <h3>Preguntas ({preguntasTotales.length}{reglaEducativaNueva ? '/20' : ''})</h3>
            {preguntasTotales.length > 0 && (
              <span className="examenPuntajePill">{formatearPuntos(puntajeTotalSeguro)}</span>
            )}
          </span>
          <span className="examenPlegableDer">
            {reglaEducativaNueva && (
              examenCompleto ? (
                <span className="examenCompletoCheck" role="status" aria-live="polite">
                  <svg viewBox="0 0 20 20" width="15" height="15" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="10" cy="10" r="8" />
                    <path d="m6.5 10.2 2.3 2.3 4.7-4.8" />
                  </svg>
                  <span>Completo</span>
                </span>
              ) : (
                <span className="examenPendientesBadge" role="status" aria-live="polite">
                  Pendientes: {20 - preguntasTotales.length} {20 - preguntasTotales.length === 1 ? 'pregunta' : 'preguntas'}
                </span>
              )
            )}
            <svg
              className={`examenPlegableChevron${preguntasAbiertas ? ' abierto' : ''}`}
              viewBox="0 0 20 20"
              width="16"
              height="16"
              aria-hidden="true"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="m5 7.5 5 5 5-5" />
            </svg>
          </span>
        </button>

        {preguntasAbiertas && (
          <div id="examen-preguntas-panel" className="examenPlegableCuerpo">
            <div className="examenPreguntasToolbar">
              {preguntasTotales.length > 0 ? (
                <label className="examenBuscadorLabel">
                  <span className="sr-only">Buscar preguntas del examen</span>
                  <svg className="practicasBuscadorIcono" viewBox="0 0 24 24" width="15" height="15" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="11" cy="11" r="7" />
                    <path d="m20 20-3.5-3.5" />
                  </svg>
                  <input
                    type="search"
                    value={q}
                    placeholder="Buscar preguntas..."
                    aria-label="Buscar preguntas del examen"
                    onChange={e => setQ(e.target.value)}
                  />
                </label>
              ) : <span />}

              <button
                type="button"
                className="docenteBoton cursosFormBotonPrimario examenBtnAgregar"
                disabled={!editable || preguntasTotales.length >= (reglaEducativaNueva ? 20 : 50)}
                onClick={() => { setErrorModal(''); setMenuId(null); setModal({ tipo: 'selector' }) }}
              >
                <svg viewBox="0 0 20 20" width="15" height="15" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
                  <path d="M10 4.5v11M4.5 10h11" />
                </svg>
                <span>Agregar pregunta</span>
              </button>
            </div>

            {textoFiltro && (
              <div className="examenFiltroMeta">
                <span>{preguntasVisibles.length} de {preguntasTotales.length}</span>
                <button type="button" className="cursosEnlaceBoton" onClick={() => setQ('')}>
                  Limpiar
                </button>
              </div>
            )}

        {preguntasVisibles.length === 0 ? (
          <div className="materialesVacio examenVacio" role="status">
            <p>
              {textoFiltro
                ? 'Ninguna pregunta coincide con tu búsqueda.'
                : 'Aún no hay preguntas. Usa «Agregar pregunta» para comenzar.'}
            </p>
            {textoFiltro && (
              <button type="button" className="cursosEnlaceBoton" onClick={() => setQ('')}>
                Limpiar búsqueda
              </button>
            )}
          </div>
        ) : (
          <ol className="examenPreguntasLista">
            {preguntasVisibles.map(pregunta => {
              const idxReal = preguntasTotales.findIndex(item => item.id === pregunta.id)
              const menuAbierto = menuId === pregunta.id
              const tono = pregunta.tipo === 'VERDADERO_FALSO' ? 'cian' : 'violeta'
              return <li
                key={pregunta.id}
                className={`examenPreguntaFila${arrastrandoId === pregunta.id ? ' arrastrando' : ''}${sobreId === pregunta.id ? ' sobreDrop' : ''}`}
                draggable={puedeReordenar}
                onDragStart={e => onDragStartPregunta(e, pregunta.id)}
                onDragOver={e => { if (puedeReordenar) { e.preventDefault(); setSobreId(pregunta.id) } }}
                onDragLeave={() => { if (sobreId === pregunta.id) setSobreId(null) }}
                onDrop={e => onDropPregunta(e, pregunta.id)}
                onDragEnd={() => { setArrastrandoId(null); setSobreId(null) }}
              >
                {puedeReordenar && (
                  <span className="examenDragHandle" aria-hidden="true" title="Arrastra para reordenar">⋮⋮</span>
                )}

                <span className={`examenPreguntaIcono ${tono}`} aria-hidden="true">
                  <IconoModalidad modalidad={pregunta.tipo} size={17} />
                </span>

                <div className="examenPreguntaInfo">
                  <p className="examenPreguntaEnunciado" title={pregunta.enunciado}>
                    <span className="examenPreguntaIndice">{idxReal + 1}.</span> {pregunta.enunciado}
                  </p>
                  <div className="examenPreguntaMeta">
                    <span className={`examenTipoTag ${tono}`}>
                      <IconoModalidad modalidad={pregunta.tipo} size={11} />
                      <span>{etiquetaModalidadCorta(pregunta.tipo, pregunta.seleccionMultiple)}</span>
                    </span>
                    <span className="examenPreguntaPts">{formatearPuntos(Number(pregunta.puntos))}</span>
                  </div>
                </div>

                <div className="examenPreguntaAcciones">
                  <button
                    type="button"
                    className="practicaIconBtn"
                    disabled={!editable}
                    aria-label={`Editar pregunta ${idxReal + 1}`}
                    title="Editar pregunta"
                    onClick={() => {
                      setErrorModal('')
                      setMenuId(null)
                      setModal({
                        tipo: 'editor',
                        modalidad: pregunta.tipo,
                        inicial: borradorDesdePreguntaMotor(pregunta),
                      })
                    }}
                  >
                    <svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M12 20h9" />
                      <path d="M16.5 3.5a2.12 2.12 0 1 1 3 3L7 19l-4 1 1-4 12.5-12.5Z" />
                    </svg>
                  </button>

                  <div
                    className="practicaMenuWrap"
                    ref={el => { if (menuAbierto) menuContenedorRef.current = el }}
                  >
                    <button
                      type="button"
                      className="practicaIconBtn"
                      aria-haspopup="menu"
                      aria-expanded={menuAbierto}
                      aria-label={`Más acciones para pregunta ${idxReal + 1}`}
                      title="Más acciones"
                      onClick={() => setMenuId(menuAbierto ? null : pregunta.id)}
                    >
                      <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="currentColor">
                        <circle cx="12" cy="5.5" r="1.6" />
                        <circle cx="12" cy="12" r="1.6" />
                        <circle cx="12" cy="18.5" r="1.6" />
                      </svg>
                    </button>

                    {menuAbierto && <div className="practicaMenuContextual" role="menu" aria-label={`Acciones de pregunta ${idxReal + 1}`}>
                      <button
                        type="button"
                        role="menuitem"
                        className="practicaMenuItem"
                        onClick={() => { setMenuId(null); setModal({ tipo: 'preview', pregunta }) }}
                      >
                        Previsualizar
                      </button>
                      {puedeReordenar && idxReal > 0 && <button
                        type="button"
                        role="menuitem"
                        className="practicaMenuItem"
                        onClick={() => moverPregunta(idxReal, -1)}
                      >
                        Subir orden
                      </button>}
                      {puedeReordenar && idxReal < preguntasTotales.length - 1 && <button
                        type="button"
                        role="menuitem"
                        className="practicaMenuItem"
                        onClick={() => moverPregunta(idxReal, 1)}
                      >
                        Bajar orden
                      </button>}
                      {editable && <>
                        <hr className="practicaMenuDivisor" />
                        <button
                          type="button"
                          role="menuitem"
                          className="practicaMenuItem peligro"
                          onClick={() => { setMenuId(null); setModal({ tipo: 'eliminar', pregunta }) }}
                        >
                          Eliminar pregunta
                        </button>
                      </>}
                    </div>}
                  </div>
                </div>
              </li>
            })}
          </ol>
        )}
          </div>
        )}
      </section>

    </>}

    <ModalSelectorPregunta
      abierto={modal.tipo === 'selector'}
      onCancelar={() => setModal({ tipo: 'cerrado' })}
      onContinuar={modalidad => {
        setErrorModal('')
        setModal({ tipo: 'editor', modalidad, inicial: null })
      }}
    />

    <ModalEditorPregunta
      abierto={modal.tipo === 'editor'}
      tipo={modal.tipo === 'editor' ? modal.modalidad : 'ALTERNATIVAS'}
      inicial={modal.tipo === 'editor' ? modal.inicial : null}
      guardando={guardandoPregunta}
      errorExterno={errorModal}
      onCancelar={() => { setErrorModal(''); setModal({ tipo: 'cerrado' }) }}
      onGuardar={guardarPreguntaModal}
    />

    {modal.tipo === 'preview' && (
      <ModalPrevisualizarPreguntaExamen
        pregunta={modal.pregunta}
        onCerrar={() => setModal({ tipo: 'cerrado' })}
      />
    )}

    <ModalConfirmarEliminarPregunta
      pregunta={modal.tipo === 'eliminar' ? modal.pregunta : null}
      ocupado={guardandoPregunta}
      onCancelar={() => setModal({ tipo: 'cerrado' })}
      onConfirmar={() => { void confirmarEliminarPregunta() }}
    />
  </div>
}

export function ResumenExamenFinal({
  curso,
  selecciones,
  itemsCatalogo,
  resumen,
}: {
  curso: Curso
  selecciones: SeleccionAnatomica[]
  itemsCatalogo: ItemCatalogo[]
  resumen: ResumenExamen
}) {
  const porModeloId = useMemo(() => {
    const mapa = new Map<string, ItemCatalogo>()
    for (const item of itemsCatalogo) {
      if (item.modeloId) mapa.set(item.modeloId, item)
    }
    return mapa
  }, [itemsCatalogo])

  const nombresModelos = useMemo(() => {
    if (selecciones.length === 0) return 'Sin modelo seleccionado'
    return selecciones
      .map(s => porModeloId.get(s.modeloId)?.nombre ?? 'Modelo seleccionado')
      .join(', ')
  }, [selecciones, porModeloId])

  const cantidad = resumen.cantidadPreguntas ?? 0
  const textoPreguntas = resumen.cargando && resumen.cantidadPreguntas === null
    ? <CargaDiferida>Consultando…</CargaDiferida>
    : `${cantidad} ${cantidad === 1 ? 'cargada' : 'cargadas'}${resumen.puntajeTotal != null && cantidad > 0 ? ` · ${formatearPuntos(resumen.puntajeTotal)}` : ''}`

  const textoDuracion = resumen.tiempoLimiteMinutos != null
    ? `${resumen.tiempoLimiteMinutos} minutos`
    : 'Sin límite'

  const textoIntentos = `${resumen.intentosPermitidos} ${resumen.intentosPermitidos === 1 ? 'intento' : 'intentos'}`
  const textoAprobacion = `${resumen.porcentajeAprobacion}%`
  const claseEstado = curso.estado === 'PUBLICADO' ? 'disponible' : curso.estado === 'ELIMINADO' ? 'futuro' : 'borrador'
  const descripcionEstado = curso.estado === 'PUBLICADO'
    ? 'Examen privado para estudiantes del curso.'
    : curso.estado === 'ELIMINADO'
      ? 'Curso actualmente en papelera.'
      : 'Examen privado hasta publicar el curso.'

  return <aside className="cursosInfoPanel examenResumenPanel" aria-label="Resumen del examen">
    <div className="examenResumenCabeza">
      <span className="examenResumenIcono" aria-hidden="true">
        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M5 19V11M12 19V5M19 19v-7" />
        </svg>
      </span>
      <h2>Resumen del examen</h2>
    </div>

    <ul className="examenResumenLista">
      <li className="examenResumenItem">
        <span className="examenResumenItemIcono" aria-hidden="true">
          <IconoModalidad modalidad="IDENTIFICACION_3D" size={16} />
        </span>
        <div className="examenResumenItemTexto">
          <span>{selecciones.length > 1 ? 'Modelos anatómicos' : 'Modelo anatómico'}</span>
          <strong>{nombresModelos}</strong>
        </div>
      </li>

      <li className="examenResumenItem">
        <span className="examenResumenItemIcono" aria-hidden="true">
          <IconoModalidad modalidad="ALTERNATIVAS" size={16} />
        </span>
        <div className="examenResumenItemTexto">
          <span>Preguntas</span>
          <strong>{textoPreguntas}</strong>
        </div>
      </li>

      <li className="examenResumenItem">
        <span className="examenResumenItemIcono" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="8.5" />
            <path d="M12 7.5V12l3 2" />
          </svg>
        </span>
        <div className="examenResumenItemTexto">
          <span>Duración</span>
          <strong>{textoDuracion}</strong>
        </div>
      </li>

      <li className="examenResumenItem">
        <span className="examenResumenItemIcono" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
            <path d="M21 12a9 9 0 1 1-2.64-6.36" />
            <path d="M21 3v6h-6" />
          </svg>
        </span>
        <div className="examenResumenItemTexto">
          <span>Intentos</span>
          <strong>{textoIntentos}</strong>
        </div>
      </li>

      <li className="examenResumenItem">
        <span className="examenResumenItemIcono" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="9" r="5" />
            <path d="M9.5 13.5 8 21l4-2.2L16 21l-1.5-7.5" />
          </svg>
        </span>
        <div className="examenResumenItemTexto">
          <span>Aprobación mínima</span>
          <strong>{textoAprobacion}</strong>
        </div>
      </li>
    </ul>

    <div className="examenResumenEstadoPie">
      <span className={`cursosFormBadge ${claseEstado}`}>{ETIQUETA_CURSO[curso.estado]}</span>
      <span>{descripcionEstado}</span>
    </div>
  </aside>
}
