import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { api, ApiError, type CatalogoAnatomia, type Curso, type CursoIn, type ExamenCurso, type Pagina, type PracticaCurso, type RecursoCurso, type SeleccionAnatomica } from '../../lib/api'
import { textoError } from '../../lib/errores'
import { useNotificaciones } from '../../components/Notificaciones'
import { construirItemsCatalogo } from './AnatomiaCurso'
import { ModelosCurso079 } from './ModelosCurso079'
import { PasoMateriales, type ResumenRecursos } from './MaterialesCurso'
import { PasoPracticas, type ResumenPracticas } from './PracticasCurso'
import { PasoExamenFinal, type AccionesExamenHandle, type ResumenExamen } from './ExamenFinalCurso'
import { evaluarRequisitosPracticas } from './validacionAnatomicaCurso'
import {
  esCursoFinalizado,
  esCursoProtegido,
  motivoBloqueoAnatomia,
  motivoBloqueoExamen,
  motivoBloqueoMaterial,
  motivoBloqueoPracticas,
} from './proteccionCurso'

type Datos = { nombre: string; descripcion: string; duracionSemanas: string }
type Pestana = { numero: number; titulo: string }
type BaselineCurso = { nombre: string; descripcion: string; duracionSemanas: string; selecciones: SeleccionAnatomica[] }

const ETAPAS: Pestana[] = [
  { numero: 1, titulo: 'Datos básicos' },
  { numero: 2, titulo: 'Anatomía' },
  { numero: 3, titulo: 'Materiales y videos' },
  { numero: 4, titulo: 'Prácticas' },
  { numero: 5, titulo: 'Examen final' },
]
const ETIQUETA: Record<Curso['estado'], string> = { BORRADOR: 'Borrador', PUBLICADO: 'Publicado', FINALIZADO: 'Finalizado', ELIMINADO: 'Eliminado' }
const valoresDe = (c: Curso | null): Datos => ({ nombre: c?.nombre ?? '', descripcion: c?.descripcion ?? '', duracionSemanas: c?.duracionSemanas != null ? String(c.duracionSemanas) : '' })
const clonarSelecciones = (lista?: SeleccionAnatomica[] | null): SeleccionAnatomica[] =>
  (lista ?? []).map(s => ({ modeloId: s.modeloId, estructuraIds: [...s.estructuraIds] }))
const normalizarSelecciones = (lista: SeleccionAnatomica[]): SeleccionAnatomica[] =>
  [...lista]
    .map(s => ({ modeloId: s.modeloId, estructuraIds: Array.from(new Set(s.estructuraIds)).sort() }))
    .sort((a, b) => a.modeloId.localeCompare(b.modeloId))
const construirBaseline = (c: Curso | null): BaselineCurso => {
  const v = valoresDe(c)
  return {
    nombre: v.nombre.trim(),
    descripcion: v.descripcion.trim(),
    duracionSemanas: v.duracionSemanas.trim(),
    selecciones: normalizarSelecciones(c?.seleccionesAnatomicas ?? []),
  }
}
const seleccionesIguales = (a: SeleccionAnatomica[], b: SeleccionAnatomica[]): boolean => {
  const na = normalizarSelecciones(a)
  const nb = normalizarSelecciones(b)
  if (na.length !== nb.length) return false
  for (let i = 0; i < na.length; i += 1) {
    if (na[i].modeloId !== nb[i].modeloId) return false
    if (na[i].estructuraIds.length !== nb[i].estructuraIds.length) return false
    for (let j = 0; j < na[i].estructuraIds.length; j += 1) {
      if (na[i].estructuraIds[j] !== nb[i].estructuraIds[j]) return false
    }
  }
  return true
}

function ConfirmarSalida({ abierto, onConfirmar, onCancelar }: { abierto: boolean; onConfirmar: () => void; onCancelar: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialogo = ref.current
    if (!dialogo) return
    if (abierto && !dialogo.open) dialogo.showModal()
    if (!abierto && dialogo.open) dialogo.close()
  }, [abierto])
  return <dialog ref={ref} className="cursosDialogo" aria-labelledby="cursosSalidaDialogoTitulo" onCancel={evento => { evento.preventDefault(); onCancelar() }}>
    <h2 id="cursosSalidaDialogoTitulo">¿Salir sin guardar los cambios?</h2>
    <p>Tienes cambios sin guardar en este curso. Si vuelves a Mis cursos ahora, se descartarán las modificaciones no guardadas.</p>
    <div className="cursosAcciones cursosDialogoAcciones">
      <button type="button" className="docenteBoton secundario" onClick={onCancelar}>Seguir editando</button>
      <button type="button" className="docenteBoton cursosPeligro" onClick={onConfirmar}>Salir sin guardar</button>
    </div>
  </dialog>
}

export function FlujoCurso({ curso, cancelar, guardado }: { curso: Curso | null; cancelar: () => void; guardado: (texto: string) => void }) {
  const { notificar } = useNotificaciones()
  const { register, handleSubmit, setError, reset, control, formState: { errors } } = useForm<Datos>({ defaultValues: valoresDe(curso) })
  const [actual, setActual] = useState<Curso | null>(curso)
  const actualRef = useRef<Curso | null>(curso)
  const ocupadoRef = useRef(false)
  const [ocupado, setOcupado] = useState(false)
  const [etapa, setEtapa] = useState(1)
  const stepperRef = useRef<HTMLElement>(null)
  useEffect(() => {
    const stepper = stepperRef.current
    if (stepper && stepper.scrollWidth > stepper.clientWidth) {
      stepper.querySelector('[aria-current="step"]')?.scrollIntoView({ block: 'nearest', inline: 'center' })
    }
  }, [etapa])
  const [confirmarSalida, setConfirmarSalida] = useState(false)
  const [conflicto, setConflicto] = useState(false)
  const [catalogo, setCatalogo] = useState<CatalogoAnatomia | null>(null)
  const [errorCatalogo, setErrorCatalogo] = useState('')
  const [intentoCatalogo, setIntentoCatalogo] = useState(0)
  const [selecciones, setSelecciones] = useState<SeleccionAnatomica[]>(() => clonarSelecciones(curso?.seleccionesAnatomicas))
  const [baseline, setBaseline] = useState<BaselineCurso>(() => construirBaseline(curso))
  const [modalPaso3Sucio, setModalPaso3Sucio] = useState(false)
  const [modalPaso4Sucio, setModalPaso4Sucio] = useState(false)
  const [modalPaso5Sucio, setModalPaso5Sucio] = useState(false)
  const [examenOcupado, setExamenOcupado] = useState(false)
  const examenAccionesRef = useRef<AccionesExamenHandle>(null)
  const [, setResumenRecursos] = useState<ResumenRecursos>({
    total: null,
    archivos: null,
    videos: null,
    cargando: Boolean(curso),
  })
  const [, setResumenPracticas] = useState<ResumenPracticas>({
    total: null,
    cargando: Boolean(curso),
  })
  const [resumenExamen, setResumenExamen] = useState<ResumenExamen>({
    configurado: false,
    cantidadPreguntas: null,
    puntajeTotal: null,
    tiempoLimiteMinutos: 40,
    intentosPermitidos: 1,
    porcentajeAprobacion: 70,
    cargando: Boolean(curso),
  })
  const esEdicion = Boolean(curso)

  const valoresVivos = useWatch({ control })
  const hayCambiosCurso = useMemo(() => {
    const nombreActual = (valoresVivos.nombre ?? '').trim()
    const descripcionActual = (valoresVivos.descripcion ?? '').trim()
    const duracionActual = (valoresVivos.duracionSemanas ?? '').trim()
    if (nombreActual !== baseline.nombre) return true
    if (descripcionActual !== baseline.descripcion) return true
    if (duracionActual !== baseline.duracionSemanas) return true
    if (!seleccionesIguales(selecciones, baseline.selecciones)) return true
    return false
  }, [valoresVivos.nombre, valoresVivos.descripcion, valoresVivos.duracionSemanas, selecciones, baseline])

  const hayCambiosSinGuardar = hayCambiosCurso || modalPaso3Sucio || modalPaso4Sucio || modalPaso5Sucio
  const ocupadoTotal = ocupado || examenOcupado

  useEffect(() => {
    if (!curso?.id) return
    let vigente = true
    api<Pagina<RecursoCurso>>(`/api/docente/cursos/${curso.id}/recursos?page=0&size=1`)
      .then(datos => {
        if (!vigente) return
        setResumenRecursos(prev => ({
          ...prev,
          total: datos.totalElements,
          cargando: false,
        }))
      })
      .catch(() => {
        if (vigente) setResumenRecursos(prev => ({ ...prev, cargando: false }))
      })
    api<Pagina<PracticaCurso>>(`/api/docente/cursos/${curso.id}/practicas?page=0&size=1`)
      .then(datos => {
        if (!vigente) return
        setResumenPracticas({ total: datos.totalElements, cargando: false })
      })
      .catch(() => {
        if (vigente) setResumenPracticas(prev => ({ ...prev, cargando: false }))
      })
    api<ExamenCurso>(`/api/docente/cursos/${curso.id}/examen`)
      .then(datos => {
        if (!vigente) return
        setResumenExamen({
          configurado: datos.configurado,
          cantidadPreguntas: datos.cantidadPreguntas,
          puntajeTotal: Number(datos.puntajeTotal),
          tiempoLimiteMinutos: datos.tiempoLimiteMinutos,
          intentosPermitidos: datos.intentosPermitidos,
          porcentajeAprobacion: datos.porcentajeAprobacion,
          cargando: false,
        })
      })
      .catch(() => {
        if (vigente) setResumenExamen(prev => ({ ...prev, cargando: false }))
      })
    return () => { vigente = false }
  }, [curso?.id])

  useEffect(() => {
    if ((etapa !== 2 && etapa !== 3 && etapa !== 4 && etapa !== 5) || catalogo) return
    let vigente = true
    api<CatalogoAnatomia>('/api/docente/catalogo-anatomia')
      .then(datos => { if (vigente) { setCatalogo(datos); setErrorCatalogo('') } })
      .catch(fallo => { if (vigente) setErrorCatalogo(textoError(fallo)) })
    return () => { vigente = false }
  }, [etapa, catalogo, intentoCatalogo])

  const itemsCatalogo = useMemo(() => construirItemsCatalogo(catalogo), [catalogo])

  const fijar = useCallback((c: Curso) => {
    actualRef.current = c
    setActual(c)
    setBaseline(construirBaseline(c))
  }, [])

  async function persistir(datos: Datos): Promise<Curso | null> {
    if (ocupadoRef.current) return null
    ocupadoRef.current = true
    setOcupado(true)
    setConflicto(false)
    try {
      const base = actualRef.current
      const cuerpo: CursoIn = {
        nombre: datos.nombre.trim(),
        descripcion: datos.descripcion.trim(),
        duracionSemanas: Number(datos.duracionSemanas),
        seleccionesAnatomicas: selecciones.map(s => ({ modeloId: s.modeloId, estructuraIds: [...s.estructuraIds] })),
        version: base?.version ?? 0,
      }
      const guardadoCurso = await api<Curso>(base ? `/api/docente/cursos/${base.id}` : '/api/docente/cursos', { method: base ? 'PUT' : 'POST', body: JSON.stringify(cuerpo) })
      fijar(guardadoCurso)
      reset(valoresDe(guardadoCurso))
      setSelecciones(clonarSelecciones(guardadoCurso.seleccionesAnatomicas))
      return guardadoCurso
    } catch (fallo) {
      if (fallo instanceof ApiError) {
        fallo.problema.fieldErrors?.forEach(campo => { if (['nombre', 'descripcion', 'duracionSemanas'].includes(campo.field)) setError(campo.field as keyof Datos, { message: campo.message }) })
        if (fallo.status === 409 && /nombre/.test(fallo.message)) setError('nombre', { message: fallo.message })
        if ((fallo.status === 400 || fallo.status === 409) && /duraci[oó]n|fecha l[ií]mite/i.test(fallo.message)) {
          setError('duracionSemanas', { message: fallo.message })
        }
        if (fallo.status === 409 && /cambió/.test(fallo.message)) setConflicto(true)
      }
      notificar({
        tipo: fallo instanceof ApiError && (fallo.status === 409 || fallo.status === 400) ? 'advertencia' : 'error',
        mensaje: textoError(fallo),
      })
      return null
    } finally {
      ocupadoRef.current = false
      setOcupado(false)
    }
  }

  async function recargar() {
    const id = actualRef.current?.id
    if (!id) return
    try {
      const fresco = await api<Curso>(`/api/docente/cursos/${id}`)
      fijar(fresco)
      reset(valoresDe(fresco))
      setSelecciones(clonarSelecciones(fresco.seleccionesAnatomicas))
      setConflicto(false)
      notificar({ tipo: 'info', mensaje: 'Datos del curso actualizados desde el servidor.' })
    } catch (fallo) { notificar({ tipo: 'error', mensaje: textoError(fallo) }) }
  }

  async function guardarYSalir() {
    if (ocupadoRef.current || examenOcupado) return
    if (etapa === 5 && examenAccionesRef.current) {
      const okExamen = await examenAccionesRef.current.guardarConfigSiSucio()
      if (!okExamen) return
    }
    if (actualRef.current && !hayCambiosCurso && !modalPaso3Sucio && !modalPaso4Sucio) {
      guardado(esEdicion ? 'Curso actualizado.' : 'Borrador del curso guardado.')
      return
    }
    await handleSubmit(async datos => {
      const c = await persistir(datos)
      if (c) guardado(esEdicion ? 'Curso actualizado.' : 'Borrador del curso guardado.')
    }, () => { setEtapa(1) })()
  }

  async function finalizarCurso() {
    if (ocupadoRef.current || examenOcupado) return
    if (etapa === 5 && examenAccionesRef.current) {
      const okExamen = await examenAccionesRef.current.finalizarExamen()
      if (!okExamen) return
    }
    const yaPublicado = actualRef.current?.estado === 'PUBLICADO' || actualRef.current?.estado === 'FINALIZADO'
    const mensajeOk = yaPublicado
      ? 'Cambios del curso guardados.'
      : 'Curso y examen final guardados. Puedes publicarlo cuando decidas desde Mis cursos.'
    if (actualRef.current && !hayCambiosCurso) {
      guardado(mensajeOk)
      return
    }
    await handleSubmit(async datos => {
      const c = await persistir(datos)
      if (c) guardado(mensajeOk)
    }, () => { setEtapa(1) })()
  }

  function solicitarVolver() {
    if (ocupadoRef.current || examenOcupado) return
    if (hayCambiosSinGuardar) setConfirmarSalida(true)
    else cancelar()
  }

  async function practicasCompletas(cursoActual: Curso): Promise<boolean> {
    if ((cursoActual.versionReglaEducativa ?? 1) < 3) return true
    const modelosCurso = selecciones.length > 0 ? selecciones : (cursoActual.seleccionesAnatomicas ?? [])
    try {
      const pagina = await api<Pagina<PracticaCurso>>(`/api/docente/cursos/${cursoActual.id}/practicas?page=0&size=50&sort=orden,asc`)
      const evaluacion = evaluarRequisitosPracticas(modelosCurso, pagina.items, itemsCatalogo)
      if (!evaluacion.valida) {
        notificar({ tipo: 'advertencia', mensaje: evaluacion.mensaje })
        setEtapa(evaluacion.pasoDestino)
        return false
      }
      return true
    } catch (fallo) {
      notificar({
        tipo: fallo instanceof ApiError && fallo.status === 409 ? 'advertencia' : 'error',
        mensaje: textoError(fallo),
      })
      return false
    }
  }

  async function irA(destino: number) {
    if (ocupadoRef.current || examenOcupado) return
    if (etapa === 5 && destino !== 5 && examenAccionesRef.current) {
      const okExamen = await examenAccionesRef.current.guardarConfigSiSucio()
      if (!okExamen) return
    }
    if (destino <= etapa) {
      setEtapa(destino)
      return
    }
    if (actualRef.current && !hayCambiosCurso && destino >= 2 && destino <= 5) {
      if (destino === 5 && !await practicasCompletas(actualRef.current)) return
      setEtapa(destino)
      return
    }
    await handleSubmit(async datos => {
      const c = await persistir(datos)
      if (!c) return
      if (destino === 5 && !await practicasCompletas(c)) return
      setEtapa(destino)
    }, () => { setEtapa(1) })()
  }

  const esAncho = etapa === 2 || etapa === 4
  const cursoProtegido = esCursoProtegido(actual)
  const cursoFinalizado = esCursoFinalizado(actual)
  const cursoYaPublicado = actual?.estado === 'PUBLICADO' || actual?.estado === 'FINALIZADO'
  const examenNuevoIncompleto = (actual?.versionReglaEducativa ?? 1) >= 2 && resumenExamen.cantidadPreguntas !== 20

  return <section className="cursosFormVista cursosFormVistaCompacta" aria-label={esEdicion ? 'Editar curso' : 'Crear curso'}>
    <header className="cursosFormCabecera">
      <div className="cursosFormTituloFila">
        <span className="cursosIndicador" aria-hidden="true" />
        <div className="cursosFormTituloTexto">
          <h1>{esEdicion ? 'Editar curso' : 'Crear curso'}</h1>
        </div>
        {actual && <span className={`cursosFormEstado ${actual.estado.toLowerCase()}`}>{ETIQUETA[actual.estado]}</span>}
      </div>
    </header>

    <nav ref={stepperRef} className="cursosStepper" aria-label="Etapas de creación del curso">
      <ol className="cursosStepperLista">
        {ETAPAS.map(paso => {
          const activo = etapa === paso.numero
          return <li key={paso.numero} className="cursosStepperItem">
            <button
              type="button"
              className={`cursosStepperBoton${activo ? ' activo' : ''}`}
              aria-current={activo ? 'step' : undefined}
              disabled={ocupadoTotal}
              onClick={() => { void irA(paso.numero) }}
            >
              <span className="cursosStepperNombre">{paso.numero}. {paso.titulo}</span>
            </button>
          </li>
        })}
      </ol>
    </nav>

    <div className={`cursosFormGrid${esAncho ? ' cursosFormGridAncho' : ''}${etapa === 3 ? ' cursosFormGridPaso3' : ''}${etapa === 5 ? ' cursosFormGridPaso5' : ''}`}>
      <form
        className={`cursosFormulario cursosFormPanel${etapa === 3 ? ' cursosFormPanelPaso3' : ''}${etapa === 4 ? ' cursosFormPanelPaso4' : ''}${etapa === 5 ? ' cursosFormPanelPaso5' : ''}`}
        onSubmit={e => { e.preventDefault(); if (etapa < 5) void irA(etapa + 1) }}
        noValidate
      >
        <div className="cursosFormCampos" hidden={etapa !== 1}>
          <div className="cursosFormPanelCabeza">
            <div>
              <h2>Datos básicos</h2>
            </div>
          </div>
          <div className="cursosFormCampo">
            <label htmlFor="curso-nombre">Nombre del curso <span className="cursosObligatorio" aria-hidden="true">*</span></label>
            <input id="curso-nombre" type="text" maxLength={120} placeholder="Nombre del curso" aria-required="true" aria-invalid={Boolean(errors.nombre)} {...register('nombre', { required: 'Ingresa el nombre del curso.', maxLength: { value: 120, message: 'Usa hasta 120 caracteres.' }, validate: v => v.trim().length > 0 || 'Ingresa el nombre del curso.' })} />
            {errors.nombre && <small className="cursosFormError" role="alert">{errors.nombre.message}</small>}
          </div>
          <div className="cursosFormCampo">
            <label htmlFor="curso-descripcion">Descripción <span className="cursosObligatorio" aria-hidden="true">*</span></label>
            <textarea id="curso-descripcion" placeholder="Propósito, público objetivo y contenidos principales" aria-required="true" aria-invalid={Boolean(errors.descripcion)} {...register('descripcion', { required: 'Ingresa la descripción del curso.', maxLength: { value: 1000, message: 'Usa hasta 1000 caracteres.' }, validate: v => v.trim().length > 0 || 'Ingresa la descripción del curso.' })} />
            {errors.descripcion && <small className="cursosFormError" role="alert">{errors.descripcion.message}</small>}
          </div>
          <div className="cursosFormCampo">
            <label htmlFor="curso-duracion">Duración del curso <span className="cursosObligatorio" aria-hidden="true">*</span></label>
            <div className="cursosFormDuracion">
              <input id="curso-duracion" type="number" inputMode="numeric" min={1} max={104} step={1} placeholder="Cantidad" disabled={cursoFinalizado} aria-required="true" aria-invalid={Boolean(errors.duracionSemanas)} {...register('duracionSemanas', { required: 'Ingresa la duración en semanas.', validate: v => (/^\d+$/.test(v.trim()) && Number(v) >= 1 && Number(v) <= 104) || 'Usa un número entero de semanas entre 1 y 104.' })} />
              <span className="cursosFormUnidad" aria-label="Unidad de duración">Semanas</span>
            </div>
            {errors.duracionSemanas && <small className="cursosFormError" role="alert">{errors.duracionSemanas.message}</small>}
          </div>
        </div>

        {etapa === 2 && <ModelosCurso079
          catalogo={catalogo}
          errorCatalogo={errorCatalogo}
          reintentarCatalogo={() => { setErrorCatalogo(''); setIntentoCatalogo(n => n + 1) }}
          items={itemsCatalogo}
          selecciones={selecciones}
          onCambiarSelecciones={setSelecciones}
          protegido={cursoProtegido}
          onAccionBloqueada={() => notificar({ tipo: 'advertencia', mensaje: motivoBloqueoAnatomia(actual) })}
        />}

        {etapa === 3 && actual && <PasoMateriales
          cursoId={actual.id}
          selecciones={selecciones}
          itemsCatalogo={itemsCatalogo}
          cursoProtegido={cursoProtegido}
          motivoEliminar={motivoBloqueoMaterial(actual, 'eliminar')}
          onCambioResumen={setResumenRecursos}
          onCambioSucio={setModalPaso3Sucio}
        />}

        {etapa === 4 && actual && <PasoPracticas
          cursoId={actual.id}
          cursoPublicado={actual.estado === 'PUBLICADO'}
          cursoProtegido={cursoProtegido}
          motivoProteccion={motivoBloqueoPracticas(actual)}
          reglaEducativaNueva={(actual.versionReglaEducativa ?? 1) >= 2}
          reglaPorModelo={(actual.versionReglaEducativa ?? 1) >= 3}
          selecciones={selecciones}
          itemsCatalogo={itemsCatalogo}
          onCambioResumen={setResumenPracticas}
          onCambioSucio={setModalPaso4Sucio}
        />}

        {etapa === 5 && actual && <PasoExamenFinal
          cursoId={actual.id}
          cursoProtegido={cursoProtegido}
          motivoProteccion={motivoBloqueoExamen(actual)}
          reglaEducativaNueva={(actual.versionReglaEducativa ?? 1) >= 2}
          accionesRef={examenAccionesRef}
          onCambioResumen={setResumenExamen}
          onCambioSucio={setModalPaso5Sucio}
          onOcupado={setExamenOcupado}
        />}

        {conflicto && actual && (
          <p className="docenteAlerta cursosFormAlerta" role="alert">
            El curso fue modificado en otra sesión.{' '}
            <button type="button" className="cursosEnlaceBoton" onClick={recargar}>Recargar datos del curso</button>
          </p>
        )}
      </form>

    </div>

    <footer className="cursosPieUnificado" aria-label="Navegación del curso">
      <button
        type="button"
        className="docenteBoton secundario cursosPieBtn"
        disabled={ocupadoTotal}
        onClick={() => { if (etapa === 1) solicitarVolver(); else void irA(etapa - 1) }}
      >
        ← Anterior
      </button>

      <div className="cursosPieDerecha">
        <button
          type="button"
          className="docenteBoton secundario cursosPieBtn"
          disabled={ocupadoTotal}
          aria-busy={ocupadoTotal || undefined}
          onClick={() => { void guardarYSalir() }}
        >
          {ocupadoTotal ? 'Guardando…' : etapa === 5 && examenNuevoIncompleto ? 'Guardar borrador y salir' : 'Guardar y salir'}
        </button>

        {etapa < 5 ? (
          <button
            type="button"
            className="docenteBoton cursosFormBotonPrimario cursosPieBtn cursosPiePrimario"
            disabled={ocupadoTotal}
            aria-busy={ocupadoTotal || undefined}
            onClick={() => { void irA(etapa + 1) }}
          >
            Siguiente →
          </button>
        ) : (
          <button
            type="button"
            className="docenteBoton cursosFormBotonPrimario cursosPieBtn cursosPiePrimario"
            disabled={ocupadoTotal || examenNuevoIncompleto}
            aria-busy={ocupadoTotal || undefined}
            onClick={() => { void finalizarCurso() }}
          >
            {ocupadoTotal ? (cursoYaPublicado ? 'Guardando…' : 'Finalizando…') : (cursoYaPublicado ? 'Guardar cambios' : 'Finalizar curso →')}
          </button>
        )}
      </div>
    </footer>

    <ConfirmarSalida
      abierto={confirmarSalida}
      onCancelar={() => setConfirmarSalida(false)}
      onConfirmar={() => { setConfirmarSalida(false); cancelar() }}
    />
  </section>
}
