import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { api, ApiError, type CatalogoAnatomia, type Curso, type CursoIn, type ExamenCurso, type Pagina, type PracticaCurso, type RecursoCurso, type SeleccionAnatomica } from '../../lib/api'
import iconoCandado from '../../assets/docente/candado.svg'
import { CatalogoCompletoAnatomia, construirItemsCatalogo, PasoAnatomia } from './AnatomiaCurso'
import { PasoMateriales, ResumenMateriales, type ResumenRecursos } from './MaterialesCurso'
import { PasoPracticas, type ResumenPracticas } from './PracticasCurso'
import { PasoExamenFinal, ResumenExamenFinal, type AccionesExamenHandle, type ResumenExamen } from './ExamenFinalCurso'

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
const PROXIMOS = [
  { numero: 2, titulo: 'Anatomía', detalle: 'Modelos y estructuras del curso.' },
  { numero: 3, titulo: 'Materiales y videos', detalle: 'Archivos privados y enlaces de YouTube.' },
  { numero: 4, titulo: 'Prácticas', detalle: 'Actividades y preguntas con retroalimentación.' },
  { numero: 5, titulo: 'Examen final', detalle: 'Evaluación final, tiempo límite y aprobación.' },
]
const ETIQUETA = { BORRADOR: 'Borrador', PUBLICADO: 'Publicado', ELIMINADO: 'Eliminado' }
const textoError = (error: unknown) => error instanceof Error ? error.message : 'No se pudo completar la operación.'
const fecha = (valor: string) => new Intl.DateTimeFormat('es-CL', { dateStyle: 'medium', timeZone: 'America/Santiago' }).format(new Date(valor))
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
  const { register, handleSubmit, setError, reset, control, formState: { errors } } = useForm<Datos>({ defaultValues: valoresDe(curso) })
  const [actual, setActual] = useState<Curso | null>(curso)
  const actualRef = useRef<Curso | null>(curso)
  const ocupadoRef = useRef(false)
  const [ocupado, setOcupado] = useState(false)
  const [etapa, setEtapa] = useState(1)
  const [vistaCatalogo, setVistaCatalogo] = useState(false)
  const [confirmarSalida, setConfirmarSalida] = useState(false)
  const [errorGeneral, setErrorGeneral] = useState('')
  const [conflicto, setConflicto] = useState(false)
  const [aviso, setAviso] = useState('')
  const [catalogo, setCatalogo] = useState<CatalogoAnatomia | null>(null)
  const [errorCatalogo, setErrorCatalogo] = useState('')
  const [intentoCatalogo, setIntentoCatalogo] = useState(0)
  const [selecciones, setSelecciones] = useState<SeleccionAnatomica[]>(() => clonarSelecciones(curso?.seleccionesAnatomicas))
  const [baseline, setBaseline] = useState<BaselineCurso>(() => construirBaseline(curso))
  const [borradorCatalogoSucio, setBorradorCatalogoSucio] = useState(false)
  const [modalPaso3Sucio, setModalPaso3Sucio] = useState(false)
  const [modalPaso4Sucio, setModalPaso4Sucio] = useState(false)
  const [modalPaso5Sucio, setModalPaso5Sucio] = useState(false)
  const [examenOcupado, setExamenOcupado] = useState(false)
  const examenAccionesRef = useRef<AccionesExamenHandle>(null)
  const [resumenRecursos, setResumenRecursos] = useState<ResumenRecursos>({
    total: null,
    archivos: null,
    videos: null,
    cargando: Boolean(curso),
  })
  const [resumenPracticas, setResumenPracticas] = useState<ResumenPracticas>({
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
    if (vistaCatalogo && borradorCatalogoSucio) return true
    return false
  }, [valoresVivos.nombre, valoresVivos.descripcion, valoresVivos.duracionSemanas, selecciones, baseline, vistaCatalogo, borradorCatalogoSucio])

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
    setErrorGeneral(''); setAviso(''); setConflicto(false)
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
      setBorradorCatalogoSucio(false)
      return guardadoCurso
    } catch (fallo) {
      if (fallo instanceof ApiError) {
        fallo.problema.fieldErrors?.forEach(campo => { if (['nombre', 'descripcion', 'duracionSemanas'].includes(campo.field)) setError(campo.field as keyof Datos, { message: campo.message }) })
        if (fallo.status === 409 && /nombre/.test(fallo.message)) setError('nombre', { message: fallo.message })
        if (fallo.status === 409 && /cambió/.test(fallo.message)) setConflicto(true)
      }
      setErrorGeneral(textoError(fallo))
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
      setBorradorCatalogoSucio(false)
      setErrorGeneral(''); setConflicto(false); setAviso('Datos del curso actualizados desde el servidor.')
    } catch (fallo) { setErrorGeneral(textoError(fallo)) }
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
    }, () => { setVistaCatalogo(false); setEtapa(1) })()
  }

  async function finalizarCurso() {
    if (ocupadoRef.current || examenOcupado) return
    if (etapa === 5 && examenAccionesRef.current) {
      const okExamen = await examenAccionesRef.current.finalizarExamen()
      if (!okExamen) return
    }
    if (actualRef.current && !hayCambiosCurso) {
      guardado('Curso y examen final guardados. Puedes publicarlo cuando decidas desde Mis cursos.')
      return
    }
    await handleSubmit(async datos => {
      const c = await persistir(datos)
      if (c) guardado('Curso y examen final guardados. Puedes publicarlo cuando decidas desde Mis cursos.')
    }, () => { setVistaCatalogo(false); setEtapa(1) })()
  }

  function solicitarVolver() {
    if (ocupadoRef.current || examenOcupado) return
    if (hayCambiosSinGuardar) setConfirmarSalida(true)
    else cancelar()
  }

  async function irA(destino: number) {
    if (ocupadoRef.current || examenOcupado) return
    if (vistaCatalogo) {
      setVistaCatalogo(false)
      setBorradorCatalogoSucio(false)
    }
    if (etapa === 5 && destino !== 5 && examenAccionesRef.current) {
      const okExamen = await examenAccionesRef.current.guardarConfigSiSucio()
      if (!okExamen) return
    }
    if (destino <= etapa) {
      setEtapa(destino)
      setErrorGeneral('')
      setAviso('')
      return
    }
    if (actualRef.current && !hayCambiosCurso && destino >= 2 && destino <= 5) {
      setEtapa(destino)
      setErrorGeneral('')
      setAviso('')
      return
    }
    await handleSubmit(async datos => {
      const c = await persistir(datos)
      if (!c) return
      setEtapa(destino)
    }, () => { setEtapa(1) })()
  }

  const esAncho = etapa === 2 || etapa === 4 || vistaCatalogo
  const esCompletado = (n: number) => n < etapa
  const subtitulo = (n: number) => {
    if (esCompletado(n)) return 'Completado'
    if (n === etapa) return 'En progreso'
    if (n === 1) return actual ? 'Guardado' : 'Por completar'
    if (n === 2) return selecciones.length > 0 ? `${selecciones.length} ${selecciones.length === 1 ? 'modelo' : 'modelos'}` : 'Configura el contenido'
    if (n === 3) {
      if (resumenRecursos.total !== null) {
        return resumenRecursos.total === 0 ? 'Sin recursos' : `${resumenRecursos.total} ${resumenRecursos.total === 1 ? 'recurso' : 'recursos'}`
      }
      return 'Archivos y videos'
    }
    if (n === 4) {
      if (resumenPracticas.total !== null) {
        return resumenPracticas.total === 0 ? 'Sin prácticas' : `${resumenPracticas.total} ${resumenPracticas.total === 1 ? 'práctica' : 'prácticas'}`
      }
      return 'Actividades de práctica'
    }
    if (resumenExamen.cantidadPreguntas !== null && (resumenExamen.configurado || resumenExamen.cantidadPreguntas > 0)) {
      return `${resumenExamen.cantidadPreguntas} ${resumenExamen.cantidadPreguntas === 1 ? 'pregunta' : 'preguntas'}`
    }
    return 'Evaluación final'
  }

  const descripcionCabecera = etapa === 5
    ? 'Configura la evaluación final del curso.'
    : etapa === 4
      ? 'Configura las actividades de práctica de tus estudiantes.'
      : esEdicion
        ? 'Actualiza la configuración del curso. Los cambios se guardan con control de versión.'
        : 'Completa la configuración del curso. Puedes guardarlo como borrador y continuar más tarde.'

  return <section className="cursosFormVista cursosFormVistaCompacta" aria-label={esEdicion ? 'Editar curso' : 'Crear curso'}>
    <header className="cursosFormCabecera">
      <div className="cursosFormTituloFila">
        <span className="cursosIndicador" aria-hidden="true" />
        <div className="cursosFormTituloTexto">
          <h1>{esEdicion ? 'Editar curso' : 'Crear curso'}</h1>
          <p>{descripcionCabecera}</p>
        </div>
        {actual && <span className={`cursosFormEstado ${actual.estado.toLowerCase()}`}>{ETIQUETA[actual.estado]}</span>}
      </div>
    </header>

    <nav className="cursosStepper" aria-label="Etapas de creación del curso">
      <ol className="cursosStepperLista">
        {ETAPAS.map(paso => {
          const completado = esCompletado(paso.numero)
          const activo = etapa === paso.numero
          return <li key={paso.numero} className="cursosStepperItem">
            <button
              type="button"
              className={`cursosStepperBoton${activo ? ' activo' : ''}${completado ? ' completado' : ''}`}
              aria-current={activo ? 'step' : undefined}
              disabled={ocupadoTotal}
              onClick={() => { void irA(paso.numero) }}
            >
              <span className="cursosStepperBarra" aria-hidden="true" />
              <span className="cursosStepperMeta">
                <span className="cursosStepperNombre">
                  {completado && <span className="cursosStepperCheck" aria-hidden="true">✓</span>}
                  <span>{paso.numero}. {paso.titulo}</span>
                </span>
                <span className="cursosStepperEtiqueta">{subtitulo(paso.numero)}</span>
              </span>
            </button>
          </li>
        })}
      </ol>
    </nav>

    <div className={`cursosFormGrid${esAncho ? ' cursosFormGridAncho' : ''}${etapa === 3 ? ' cursosFormGridPaso3' : ''}${etapa === 5 ? ' cursosFormGridPaso5' : ''}`}>
      <form
        className={`cursosFormulario cursosFormPanel${etapa === 3 ? ' cursosFormPanelPaso3' : ''}${etapa === 4 ? ' cursosFormPanelPaso4' : ''}${etapa === 5 ? ' cursosFormPanelPaso5' : ''}`}
        hidden={vistaCatalogo}
        onSubmit={e => { e.preventDefault(); if (etapa < 5) void irA(etapa + 1) }}
        noValidate
      >
        <div className="cursosFormCampos" hidden={etapa !== 1}>
          <div className="cursosFormPanelCabeza">
            <div>
              <h2>Paso 1 · Datos básicos</h2>
              <p>Define el nombre, la descripción y la duración del curso.</p>
            </div>
            <span className="cursosFormBadge borrador">{actual ? ETIQUETA[actual.estado] : 'Borrador'}</span>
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
              <input id="curso-duracion" type="number" inputMode="numeric" min={1} max={104} step={1} placeholder="Cantidad" aria-required="true" aria-invalid={Boolean(errors.duracionSemanas)} {...register('duracionSemanas', { required: 'Ingresa la duración en semanas.', validate: v => (/^\d+$/.test(v.trim()) && Number(v) >= 1 && Number(v) <= 104) || 'Usa un número entero de semanas entre 1 y 104.' })} />
              <span className="cursosFormUnidad" aria-label="Unidad de duración">Semanas</span>
            </div>
            {errors.duracionSemanas && <small className="cursosFormError" role="alert">{errors.duracionSemanas.message}</small>}
          </div>
        </div>

        {etapa === 2 && <PasoAnatomia
          catalogo={catalogo}
          errorCatalogo={errorCatalogo}
          reintentarCatalogo={() => { setErrorCatalogo(''); setIntentoCatalogo(n => n + 1) }}
          items={itemsCatalogo}
          selecciones={selecciones}
          onCambiarSelecciones={setSelecciones}
          onAbrirCatalogoCompleto={() => { setErrorGeneral(''); setAviso(''); setBorradorCatalogoSucio(false); setVistaCatalogo(true) }}
        />}

        {etapa === 3 && actual && <PasoMateriales
          cursoId={actual.id}
          estadoCurso={actual.estado}
          selecciones={selecciones}
          itemsCatalogo={itemsCatalogo}
          onCambioResumen={setResumenRecursos}
          onCambioSucio={setModalPaso3Sucio}
        />}

        {etapa === 4 && actual && <PasoPracticas
          cursoId={actual.id}
          selecciones={selecciones}
          itemsCatalogo={itemsCatalogo}
          onCambioResumen={setResumenPracticas}
          onCambioSucio={setModalPaso4Sucio}
        />}

        {etapa === 5 && actual && <PasoExamenFinal
          cursoId={actual.id}
          accionesRef={examenAccionesRef}
          onCambioResumen={setResumenExamen}
          onCambioSucio={setModalPaso5Sucio}
          onOcupado={setExamenOcupado}
        />}

        {aviso && <p className="cursosAviso cursosFormAviso" role="status">{aviso}</p>}
        {errorGeneral && <p className="docenteAlerta cursosFormAlerta" role="alert">{errorGeneral}{conflicto && actual && <> <button type="button" className="cursosEnlaceBoton" onClick={recargar}>Recargar datos del curso</button></>}</p>}

        {etapa !== 3 && etapa !== 4 && etapa !== 5 && <div className="cursosFormAcciones">
          {etapa === 1 && <button type="button" className="docenteBoton secundario cursosFormBotonSecundario cursosFormCancelar" disabled={ocupadoTotal} onClick={solicitarVolver}>← Mis cursos</button>}
          {etapa > 1 && <button type="button" className="docenteBoton secundario cursosFormBotonSecundario cursosFormCancelar" disabled={ocupadoTotal} onClick={() => { void irA(etapa - 1) }}>{`← Anterior: ${ETAPAS[etapa - 2].titulo}`}</button>}
          <div className="cursosFormAccionesDerecha">
            <button type="button" className="docenteBoton secundario cursosFormBotonSecundario cursosFormGuardar" disabled={ocupadoTotal} onClick={() => { void guardarYSalir() }}>
              <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z" /><path d="M17 21v-8H7v8M7 3v5h8" /></svg>
              {ocupadoTotal ? 'Guardando…' : 'Guardar y salir'}
            </button>
            {etapa < 5 && <button type="submit" className="docenteBoton cursosFormBotonPrimario" disabled={ocupadoTotal}>
              {`Siguiente: ${ETAPAS[etapa].titulo} →`}
            </button>}
          </div>
        </div>}
      </form>

      {vistaCatalogo && <CatalogoCompletoAnatomia
        items={itemsCatalogo}
        seleccionesActuales={selecciones}
        onCambioSucio={setBorradorCatalogoSucio}
        onCancelar={() => { setBorradorCatalogoSucio(false); setVistaCatalogo(false) }}
        onConfirmar={nuevas => {
          setSelecciones(clonarSelecciones(nuevas))
          setBorradorCatalogoSucio(false)
          setVistaCatalogo(false)
        }}
      />}

      {etapa === 3 && actual && !vistaCatalogo && <ResumenMateriales
        curso={actual}
        selecciones={selecciones}
        itemsCatalogo={itemsCatalogo}
        resumen={resumenRecursos}
      />}

      {etapa === 5 && actual && !vistaCatalogo && <ResumenExamenFinal
        curso={actual}
        selecciones={selecciones}
        itemsCatalogo={itemsCatalogo}
        resumen={resumenExamen}
      />}

      {!esAncho && etapa !== 3 && etapa !== 5 && <aside className="cursosInfoPanel" aria-label="Acceso privado y próximos pasos">
        <div className="cursosInfoCabeza">
          <span className="cursosInfoIcono" aria-hidden="true"><img src={iconoCandado} alt="" /></span>
          <div>
            <h2>Acceso privado</h2>
            <p>{actual ? 'Curso privado del docente.' : 'Borrador privado al crear.'}</p>
          </div>
        </div>
        <p className="cursosInfoTexto">Solo tú puedes ver el curso. Publicarlo es una decisión posterior desde Mis cursos; aún no se genera código ni enlace de invitación.</p>
        {actual && <dl className="cursosInfoDatos">
          <div><dt>Estado actual</dt><dd>{ETIQUETA[actual.estado]}</dd></div>
          <div><dt>Última actualización</dt><dd>{fecha(actual.actualizadoEn)}</dd></div>
        </dl>}
        <hr className="cursosInfoSeparador" />
        <div className="cursosInfoBloque">
          <h3>Próximos pasos</h3>
          <ol className="cursosPasosLista">
            {PROXIMOS.map(p => <li key={p.numero}><span className="cursosPasoNumero" aria-hidden="true">{p.numero}</span><span><strong>{p.titulo}</strong><small>{p.detalle}</small></span></li>)}
          </ol>
        </div>
      </aside>}
    </div>

    {etapa === 3 && !vistaCatalogo && <footer className="materialesPieNavegacion" aria-label="Navegación del curso">
      <button
        type="button"
        className="docenteBoton secundario cursosFormBotonSecundario materialesPieBtn"
        disabled={ocupado}
        onClick={() => irA(2)}
      >
        ← Anterior: Anatomía
      </button>
      <button
        type="button"
        className="docenteBoton secundario cursosFormBotonSecundario materialesPieBtn materialesPieGuardar"
        disabled={ocupado}
        onClick={guardarYSalir}
      >
        <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z" /><path d="M17 21v-8H7v8M7 3v5h8" /></svg>
        {ocupado ? 'Guardando…' : 'Guardar y salir'}
      </button>
      <button
        type="button"
        className="docenteBoton cursosFormBotonPrimario materialesPieBtn materialesPieSiguiente"
        disabled={ocupado}
        onClick={() => irA(4)}
      >
        Siguiente: Prácticas →
      </button>
    </footer>}

    {etapa === 4 && !vistaCatalogo && <footer className="materialesPieNavegacion practicasPieNavegacion" aria-label="Navegación del curso">
      <button
        type="button"
        className="docenteBoton secundario cursosFormBotonSecundario materialesPieBtn"
        disabled={ocupadoTotal}
        onClick={() => { void irA(3) }}
      >
        ← Anterior: Materiales y videos
      </button>
      <button
        type="button"
        className="docenteBoton secundario cursosFormBotonSecundario materialesPieBtn materialesPieGuardar"
        disabled={ocupadoTotal}
        onClick={() => { void guardarYSalir() }}
      >
        <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z" /><path d="M17 21v-8H7v8M7 3v5h8" /></svg>
        {ocupadoTotal ? 'Guardando…' : 'Guardar y salir'}
      </button>
      <button
        type="button"
        className="docenteBoton cursosFormBotonPrimario materialesPieBtn materialesPieSiguiente"
        disabled={ocupadoTotal}
        onClick={() => { void irA(5) }}
      >
        Siguiente: Examen final →
      </button>
    </footer>}

    {etapa === 5 && !vistaCatalogo && <footer className="materialesPieNavegacion examenPieNavegacion" aria-label="Navegación del curso">
      <button
        type="button"
        className="docenteBoton secundario cursosFormBotonSecundario materialesPieBtn"
        disabled={ocupadoTotal}
        onClick={() => { void irA(4) }}
      >
        ← Anterior: Prácticas
      </button>
      <button
        type="button"
        className="docenteBoton secundario cursosFormBotonSecundario materialesPieBtn materialesPieGuardar"
        disabled={ocupadoTotal}
        onClick={() => { void guardarYSalir() }}
      >
        <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z" /><path d="M17 21v-8H7v8M7 3v5h8" /></svg>
        {ocupadoTotal ? 'Guardando…' : 'Guardar y salir'}
      </button>
      <button
        type="button"
        className="docenteBoton cursosFormBotonPrimario materialesPieBtn materialesPieSiguiente"
        disabled={ocupadoTotal}
        onClick={() => { void finalizarCurso() }}
      >
        {ocupadoTotal ? 'Finalizando…' : 'Finalizar curso →'}
      </button>
    </footer>}

    <ConfirmarSalida
      abierto={confirmarSalida}
      onCancelar={() => setConfirmarSalida(false)}
      onConfirmar={() => { setConfirmarSalida(false); cancelar() }}
    />
  </section>
}
