import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useForm, useWatch } from 'react-hook-form'
import {
  api,
  ApiError,
  type ArchivoCursoMetaIn,
  type Curso,
  type Pagina,
  type RecursoCurso,
  type SeleccionAnatomica,
  type VideoCursoIn,
} from '../../lib/api'
import type { ItemCatalogo } from './AnatomiaCurso'

export type ResumenRecursos = {
  total: number | null
  archivos: number | null
  videos: number | null
  cargando: boolean
}

type ModalEstado =
  | { tipo: 'cerrado' }
  | { tipo: 'archivo'; recurso: RecursoCurso | null }
  | { tipo: 'video'; recurso: RecursoCurso | null }

type FormArchivoDatos = {
  titulo: string
  descripcion: string
  modeloId: string
  estructuraId: string
}

type FormVideoDatos = {
  titulo: string
  urlYoutube: string
  descripcion: string
  modeloId: string
  estructuraId: string
}

const MAX_BYTES_ARCHIVO = 10 * 1024 * 1024
const EXTENSIONES_PERMITIDAS = new Set(['pdf', 'png', 'jpg', 'jpeg'])
const ETIQUETA_CURSO: Record<Curso['estado'], string> = {
  BORRADOR: 'Borrador',
  PUBLICADO: 'Publicado',
  ELIMINADO: 'Eliminado',
}

const textoError = (error: unknown) => error instanceof Error ? error.message : 'No se pudo completar la operación.'

function formatearTamano(bytes: number | null): string {
  if (bytes == null || bytes <= 0) return ''
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1).replace('.', ',')} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1).replace('.', ',')} MB`
}

function lineaSecundariaRecurso(recurso: RecursoCurso): string {
  const tipo = recurso.subtipo === 'VIDEO_YOUTUBE'
    ? 'YouTube'
    : recurso.mimeType === 'application/pdf'
      ? 'PDF'
      : (recurso.mimeType === 'image/png' || recurso.mimeType === 'image/jpeg')
        ? 'Imagen'
        : 'Archivo'
  const descripcion = recurso.descripcion?.trim() ?? ''
  return descripcion ? `${tipo} · ${descripcion}` : tipo
}

function claseIconoRecurso(recurso: RecursoCurso): string {
  if (recurso.subtipo === 'VIDEO_YOUTUBE') return 'video'
  if (recurso.mimeType === 'application/pdf') return 'pdf'
  return 'imagen'
}

function urlArchivoAutorizado(cursoId: string, recursoId: string, disposicion: 'attachment' | 'inline'): string {
  return `/api/docente/cursos/${cursoId}/recursos/${recursoId}/archivo?disposicion=${disposicion}`
}

function validarArchivoCliente(archivo: File): string | null {
  if (archivo.size <= 0) return 'El archivo está vacío.'
  if (archivo.size > MAX_BYTES_ARCHIVO) return 'El archivo supera el límite de 10 MB.'
  const partes = archivo.name.split('.')
  const ext = partes.length > 1 ? partes[partes.length - 1].toLowerCase() : ''
  if (!EXTENSIONES_PERMITIDAS.has(ext)) {
    return 'Solo se admiten archivos PDF, PNG o JPG/JPEG.'
  }
  return null
}

function IconoRecurso({ recurso }: { recurso: RecursoCurso }) {
  const clase = claseIconoRecurso(recurso)
  if (clase === 'video') {
    return <span className="materialesIcono video" aria-hidden="true">
      <svg viewBox="0 0 28 20" width="24" height="17" fill="none">
        <rect x="0.5" y="0.5" width="27" height="19" rx="4.5" fill="#e11d2e" />
        <polygon points="11.5,6.2 19,10 11.5,13.8" fill="#ffffff" />
      </svg>
    </span>
  }
  if (clase === 'pdf') {
    return <span className="materialesIcono pdf" aria-hidden="true">
      <svg viewBox="0 0 24 28" width="22" height="26" fill="none">
        <path d="M3 2.5C3 1.4 3.9 0.5 5 0.5H15.2L21 6.3V25.5C21 26.6 20.1 27.5 19 27.5H5C3.9 27.5 3 26.6 3 25.5V2.5Z" fill="#d94158" />
        <path d="M15.2 0.5V5.3C15.2 5.85 15.65 6.3 16.2 6.3H21L15.2 0.5Z" fill="#ff9ca9" />
        <text x="12" y="19.5" textAnchor="middle" fill="#ffffff" fontSize="6.7" fontWeight="800" fontFamily="system-ui, -apple-system, sans-serif" letterSpacing="0.3">PDF</text>
      </svg>
    </span>
  }
  return <span className="materialesIcono imagen" aria-hidden="true">
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="4" width="18" height="16" rx="2.5" />
      <circle cx="8.5" cy="9.2" r="1.5" fill="currentColor" stroke="none" />
      <path d="m21 16-5-5-6 6-2.5-2.5L3 19" />
    </svg>
  </span>
}

function SelectorAnatomiaOpcional({
  prefijoId,
  selecciones,
  porModeloId,
  modeloId,
  estructuraId,
  onCambiarModelo,
  onCambiarEstructura,
  deshabilitado,
}: {
  prefijoId: string
  selecciones: SeleccionAnatomica[]
  porModeloId: Map<string, ItemCatalogo>
  modeloId: string
  estructuraId: string
  onCambiarModelo: (id: string) => void
  onCambiarEstructura: (id: string) => void
  deshabilitado: boolean
}) {
  const seleccionActiva = selecciones.find(s => s.modeloId === modeloId)
  const itemActivo = modeloId ? porModeloId.get(modeloId) : undefined
  const estructurasDisponibles = useMemo(() => {
    if (!seleccionActiva || seleccionActiva.estructuraIds.length === 0 || !itemActivo) return []
    const permitidas = new Set(seleccionActiva.estructuraIds)
    return itemActivo.estructuras.filter(e => permitidas.has(e.id))
  }, [seleccionActiva, itemActivo])

  if (selecciones.length === 0) return null

  return <div className="materialesAnatomiaCampos">
    <div className="cursosFormCampo">
      <label htmlFor={`${prefijoId}-modelo`}>Modelo anatómico <span className="materialesOpcional">(opcional)</span></label>
      <select
        id={`${prefijoId}-modelo`}
        className="materialesSelect"
        value={modeloId}
        disabled={deshabilitado}
        onChange={e => {
          onCambiarModelo(e.target.value)
          onCambiarEstructura('')
        }}
      >
        <option value="">General del curso (sin asociar)</option>
        {selecciones.map(sel => {
          const item = porModeloId.get(sel.modeloId)
          return <option key={sel.modeloId} value={sel.modeloId}>
            {item ? item.nombre : 'Modelo seleccionado'}
          </option>
        })}
      </select>
    </div>

    {modeloId && estructurasDisponibles.length > 0 && <div className="cursosFormCampo">
      <label htmlFor={`${prefijoId}-estructura`}>Estructura anatómica <span className="materialesOpcional">(opcional)</span></label>
      <select
        id={`${prefijoId}-estructura`}
        className="materialesSelect"
        value={estructuraId}
        disabled={deshabilitado}
        onChange={e => onCambiarEstructura(e.target.value)}
      >
        <option value="">General del modelo</option>
        {estructurasDisponibles.map(est => (
          <option key={est.id} value={est.id}>{est.nombre}</option>
        ))}
      </select>
    </div>}
  </div>
}

function ModalArchivo({
  cursoId,
  recurso,
  selecciones,
  porModeloId,
  onGuardado,
  onCerrar,
  onSucio,
}: {
  cursoId: string
  recurso: RecursoCurso | null
  selecciones: SeleccionAnatomica[]
  porModeloId: Map<string, ItemCatalogo>
  onGuardado: (mensaje: string) => void
  onCerrar: () => void
  onSucio: (sucio: boolean) => void
}) {
  const esEdicion = Boolean(recurso)
  const dialogoRef = useRef<HTMLDialogElement>(null)
  const enviandoRef = useRef(false)
  const [enviando, setEnviando] = useState(false)
  const [archivo, setArchivo] = useState<File | null>(null)
  const [errorArchivo, setErrorArchivo] = useState('')
  const [errorGeneral, setErrorGeneral] = useState('')

  const modeloInicial = recurso?.modeloId && selecciones.some(s => s.modeloId === recurso.modeloId) ? recurso.modeloId : ''
  const estructuraInicial = modeloInicial && recurso?.estructuraId
    && selecciones.find(s => s.modeloId === modeloInicial)?.estructuraIds.includes(recurso.estructuraId)
    ? recurso.estructuraId : ''

  const { register, handleSubmit, setValue, setError, control, formState: { errors, isDirty } } = useForm<FormArchivoDatos>({
    defaultValues: {
      titulo: recurso?.titulo ?? '',
      descripcion: recurso?.descripcion ?? '',
      modeloId: modeloInicial,
      estructuraId: estructuraInicial,
    },
  })

  const modeloActual = useWatch({ control, name: 'modeloId' })
  const estructuraActual = useWatch({ control, name: 'estructuraId' })

  useEffect(() => {
    const dialogo = dialogoRef.current
    if (dialogo && !dialogo.open) dialogo.showModal()
    return () => {
      if (dialogo?.open) dialogo.close()
    }
  }, [])

  useEffect(() => {
    onSucio(isDirty || Boolean(archivo) || enviando)
  }, [isDirty, archivo, enviando, onSucio])

  useEffect(() => () => onSucio(false), [onSucio])

  async function enviar(datos: FormArchivoDatos) {
    if (enviandoRef.current) return
    setErrorGeneral('')
    setErrorArchivo('')

    if (!esEdicion && !archivo) {
      setErrorArchivo('Selecciona un archivo PDF, PNG o JPG/JPEG.')
      return
    }
    if (archivo) {
      const problemaArchivo = validarArchivoCliente(archivo)
      if (problemaArchivo) {
        setErrorArchivo(problemaArchivo)
        return
      }
    }

    enviandoRef.current = true
    setEnviando(true)
    try {
      const meta: ArchivoCursoMetaIn = {
        titulo: datos.titulo.trim(),
        descripcion: datos.descripcion.trim(),
        modeloId: datos.modeloId || null,
        estructuraId: datos.modeloId && datos.estructuraId ? datos.estructuraId : null,
        version: recurso?.version ?? 0,
      }
      const cuerpo = new FormData()
      cuerpo.append('datos', new Blob([JSON.stringify(meta)], { type: 'application/json' }))
      if (archivo) {
        cuerpo.append('archivo', archivo)
      }
      const ruta = recurso
        ? `/api/docente/cursos/${cursoId}/recursos/${recurso.id}/archivo`
        : `/api/docente/cursos/${cursoId}/recursos/archivos`
      await api<RecursoCurso>(ruta, { method: recurso ? 'PUT' : 'POST', body: cuerpo })
      onSucio(false)
      onGuardado(recurso ? 'Material actualizado.' : 'Archivo agregado al curso.')
    } catch (fallo) {
      if (fallo instanceof ApiError) {
        fallo.problema.fieldErrors?.forEach(campo => {
          if (campo.field === 'titulo' || campo.field === 'descripcion') {
            setError(campo.field, { message: campo.message })
          }
        })
        if (fallo.status === 413 || fallo.status === 415) {
          setErrorArchivo(fallo.message)
        } else if (fallo.status === 409 && /título/i.test(fallo.message)) {
          setError('titulo', { message: fallo.message })
        } else {
          setErrorGeneral(fallo.message)
        }
      } else {
        setErrorGeneral(textoError(fallo))
      }
    } finally {
      enviandoRef.current = false
      setEnviando(false)
    }
  }

  return createPortal(<dialog
    ref={dialogoRef}
    className="cursosDialogo materialesModal"
    aria-labelledby="modalArchivoTitulo"
    onCancel={e => { e.preventDefault(); if (!enviandoRef.current) onCerrar() }}
  >
    <div className="materialesModalCabeza">
      <div>
        <h2 id="modalArchivoTitulo">{esEdicion ? 'Editar archivo' : 'Subir archivo al curso'}</h2>
        <p>{esEdicion ? 'Actualiza los datos o reemplaza el archivo privado.' : 'Almacenamiento privado exclusivo para este curso.'}</p>
      </div>
      <button type="button" className="materialesModalCerrar" onClick={onCerrar} disabled={enviando} aria-label="Cerrar ventana">×</button>
    </div>

    <form className="materialesModalForm" onSubmit={e => { e.stopPropagation(); handleSubmit(enviar)(e) }} noValidate>
      <div className="cursosFormCampo">
        <label htmlFor="material-archivo-titulo">Título <span className="cursosObligatorio" aria-hidden="true">*</span></label>
        <input
          id="material-archivo-titulo"
          type="text"
          maxLength={200}
          placeholder="Ej. Guía de estructuras del ojo"
          aria-required="true"
          aria-invalid={Boolean(errors.titulo)}
          disabled={enviando}
          {...register('titulo', {
            required: 'Ingresa el título del material.',
            maxLength: { value: 200, message: 'Usa hasta 200 caracteres.' },
            validate: v => v.trim().length > 0 || 'Ingresa el título del material.',
          })}
        />
        {errors.titulo && <small className="cursosFormError" role="alert">{errors.titulo.message}</small>}
      </div>

      <div className="cursosFormCampo">
        <label htmlFor="material-archivo-input">
          {esEdicion ? 'Reemplazar archivo' : 'Archivo'}{' '}
          {esEdicion ? <span className="materialesOpcional">(opcional)</span> : <span className="cursosObligatorio" aria-hidden="true">*</span>}
        </label>
        {esEdicion && recurso?.nombreOriginal && (
          <p className="materialesArchivoActual">
            Actual: <strong>{recurso.nombreOriginal}</strong>
            {recurso.tamanoBytes ? ` (${formatearTamano(recurso.tamanoBytes)})` : ''}
          </p>
        )}
        <input
          id="material-archivo-input"
          className="materialesFileInput"
          type="file"
          accept=".pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg"
          aria-required={!esEdicion}
          aria-invalid={Boolean(errorArchivo)}
          disabled={enviando}
          onChange={e => {
            const elegido = e.target.files?.[0] ?? null
            setArchivo(elegido)
            setErrorArchivo(elegido ? (validarArchivoCliente(elegido) ?? '') : '')
          }}
        />
        <small className="materialesAyuda">Formatos admitidos: PDF, PNG, JPG/JPEG. Tamaño máximo: 10 MB.</small>
        {errorArchivo && <small className="cursosFormError" role="alert">{errorArchivo}</small>}
      </div>

      <div className="cursosFormCampo">
        <label htmlFor="material-archivo-desc">Descripción <span className="materialesOpcional">(opcional)</span></label>
        <textarea
          id="material-archivo-desc"
          rows={2}
          maxLength={1000}
          placeholder="Indicación breve sobre cómo usar este material"
          aria-invalid={Boolean(errors.descripcion)}
          disabled={enviando}
          {...register('descripcion', { maxLength: { value: 1000, message: 'Usa hasta 1000 caracteres.' } })}
        />
        {errors.descripcion && <small className="cursosFormError" role="alert">{errors.descripcion.message}</small>}
      </div>

      <SelectorAnatomiaOpcional
        prefijoId="material-archivo"
        selecciones={selecciones}
        porModeloId={porModeloId}
        modeloId={modeloActual}
        estructuraId={estructuraActual}
        onCambiarModelo={id => setValue('modeloId', id, { shouldDirty: true })}
        onCambiarEstructura={id => setValue('estructuraId', id, { shouldDirty: true })}
        deshabilitado={enviando}
      />

      {errorGeneral && <p className="docenteAlerta cursosFormAlerta" role="alert">{errorGeneral}</p>}

      <div className="cursosAcciones cursosDialogoAcciones materialesModalAcciones">
        <button type="button" className="docenteBoton secundario" onClick={onCerrar} disabled={enviando}>Cancelar</button>
        <button type="submit" className="docenteBoton cursosFormBotonPrimario" disabled={enviando}>
          {enviando ? (esEdicion ? 'Guardando…' : 'Subiendo…') : (esEdicion ? 'Guardar cambios' : 'Subir archivo')}
        </button>
      </div>
    </form>
  </dialog>, document.body)
}

function ModalVideo({
  cursoId,
  recurso,
  selecciones,
  porModeloId,
  onGuardado,
  onCerrar,
  onSucio,
}: {
  cursoId: string
  recurso: RecursoCurso | null
  selecciones: SeleccionAnatomica[]
  porModeloId: Map<string, ItemCatalogo>
  onGuardado: (mensaje: string) => void
  onCerrar: () => void
  onSucio: (sucio: boolean) => void
}) {
  const esEdicion = Boolean(recurso)
  const dialogoRef = useRef<HTMLDialogElement>(null)
  const enviandoRef = useRef(false)
  const [enviando, setEnviando] = useState(false)
  const [errorGeneral, setErrorGeneral] = useState('')

  const modeloInicial = recurso?.modeloId && selecciones.some(s => s.modeloId === recurso.modeloId) ? recurso.modeloId : ''
  const estructuraInicial = modeloInicial && recurso?.estructuraId
    && selecciones.find(s => s.modeloId === modeloInicial)?.estructuraIds.includes(recurso.estructuraId)
    ? recurso.estructuraId : ''

  const { register, handleSubmit, setValue, setError, control, formState: { errors, isDirty } } = useForm<FormVideoDatos>({
    defaultValues: {
      titulo: recurso?.titulo ?? '',
      urlYoutube: recurso?.urlExterna ?? '',
      descripcion: recurso?.descripcion ?? '',
      modeloId: modeloInicial,
      estructuraId: estructuraInicial,
    },
  })

  const modeloActual = useWatch({ control, name: 'modeloId' })
  const estructuraActual = useWatch({ control, name: 'estructuraId' })

  useEffect(() => {
    const dialogo = dialogoRef.current
    if (dialogo && !dialogo.open) dialogo.showModal()
    return () => {
      if (dialogo?.open) dialogo.close()
    }
  }, [])

  useEffect(() => {
    onSucio(isDirty || enviando)
  }, [isDirty, enviando, onSucio])

  useEffect(() => () => onSucio(false), [onSucio])

  async function enviar(datos: FormVideoDatos) {
    if (enviandoRef.current) return
    setErrorGeneral('')
    enviandoRef.current = true
    setEnviando(true)
    try {
      const cuerpo: VideoCursoIn = {
        titulo: datos.titulo.trim(),
        descripcion: datos.descripcion.trim(),
        urlYoutube: datos.urlYoutube.trim(),
        modeloId: datos.modeloId || null,
        estructuraId: datos.modeloId && datos.estructuraId ? datos.estructuraId : null,
        version: recurso?.version ?? 0,
      }
      const ruta = recurso
        ? `/api/docente/cursos/${cursoId}/recursos/${recurso.id}/video`
        : `/api/docente/cursos/${cursoId}/recursos/videos`
      await api<RecursoCurso>(ruta, { method: recurso ? 'PUT' : 'POST', body: JSON.stringify(cuerpo) })
      onSucio(false)
      onGuardado(recurso ? 'Video actualizado.' : 'Video de YouTube agregado al curso.')
    } catch (fallo) {
      if (fallo instanceof ApiError) {
        fallo.problema.fieldErrors?.forEach(campo => {
          if (campo.field === 'titulo' || campo.field === 'descripcion' || campo.field === 'urlYoutube') {
            setError(campo.field, { message: campo.message })
          }
        })
        if (fallo.status === 400 && /youtube|enlace|https|video/i.test(fallo.message)) {
          setError('urlYoutube', { message: fallo.message })
        } else if (fallo.status === 409 && /título/i.test(fallo.message)) {
          setError('titulo', { message: fallo.message })
        } else if (fallo.status === 409 && /youtube|video/i.test(fallo.message)) {
          setError('urlYoutube', { message: fallo.message })
        } else {
          setErrorGeneral(fallo.message)
        }
      } else {
        setErrorGeneral(textoError(fallo))
      }
    } finally {
      enviandoRef.current = false
      setEnviando(false)
    }
  }

  return createPortal(<dialog
    ref={dialogoRef}
    className="cursosDialogo materialesModal"
    aria-labelledby="modalVideoTitulo"
    onCancel={e => { e.preventDefault(); if (!enviandoRef.current) onCerrar() }}
  >
    <div className="materialesModalCabeza">
      <div>
        <h2 id="modalVideoTitulo">{esEdicion ? 'Editar video de YouTube' : 'Agregar video de YouTube'}</h2>
        <p>Solo se guarda el enlace normalizado y tus datos; no se consultan servidores externos.</p>
      </div>
      <button type="button" className="materialesModalCerrar" onClick={onCerrar} disabled={enviando} aria-label="Cerrar ventana">×</button>
    </div>

    <form className="materialesModalForm" onSubmit={e => { e.stopPropagation(); handleSubmit(enviar)(e) }} noValidate>
      <div className="cursosFormCampo">
        <label htmlFor="material-video-titulo">Título <span className="cursosObligatorio" aria-hidden="true">*</span></label>
        <input
          id="material-video-titulo"
          type="text"
          maxLength={200}
          placeholder="Ej. Anatomía del globo ocular"
          aria-required="true"
          aria-invalid={Boolean(errors.titulo)}
          disabled={enviando}
          {...register('titulo', {
            required: 'Ingresa el título del video.',
            maxLength: { value: 200, message: 'Usa hasta 200 caracteres.' },
            validate: v => v.trim().length > 0 || 'Ingresa el título del video.',
          })}
        />
        {errors.titulo && <small className="cursosFormError" role="alert">{errors.titulo.message}</small>}
      </div>

      <div className="cursosFormCampo">
        <label htmlFor="material-video-url">Enlace HTTPS de YouTube <span className="cursosObligatorio" aria-hidden="true">*</span></label>
        <input
          id="material-video-url"
          type="url"
          maxLength={500}
          placeholder="https://www.youtube.com/watch?v=..."
          aria-required="true"
          aria-invalid={Boolean(errors.urlYoutube)}
          disabled={enviando}
          {...register('urlYoutube', {
            required: 'Ingresa el enlace HTTPS de YouTube.',
            maxLength: { value: 500, message: 'El enlace no puede superar 500 caracteres.' },
            validate: v => /^https:\/\/(www\.|m\.)?(youtube\.com|youtu\.be)\//i.test(v.trim())
              || 'Usa un enlace HTTPS válido de youtube.com o youtu.be.',
          })}
        />
        <small className="materialesAyuda">Se admiten enlaces HTTPS de youtube.com/watch, /embed, /shorts o youtu.be.</small>
        {errors.urlYoutube && <small className="cursosFormError" role="alert">{errors.urlYoutube.message}</small>}
      </div>

      <div className="cursosFormCampo">
        <label htmlFor="material-video-desc">Descripción <span className="materialesOpcional">(opcional)</span></label>
        <textarea
          id="material-video-desc"
          rows={2}
          maxLength={1000}
          placeholder="Contexto o indicación para los estudiantes"
          aria-invalid={Boolean(errors.descripcion)}
          disabled={enviando}
          {...register('descripcion', { maxLength: { value: 1000, message: 'Usa hasta 1000 caracteres.' } })}
        />
        {errors.descripcion && <small className="cursosFormError" role="alert">{errors.descripcion.message}</small>}
      </div>

      <SelectorAnatomiaOpcional
        prefijoId="material-video"
        selecciones={selecciones}
        porModeloId={porModeloId}
        modeloId={modeloActual}
        estructuraId={estructuraActual}
        onCambiarModelo={id => setValue('modeloId', id, { shouldDirty: true })}
        onCambiarEstructura={id => setValue('estructuraId', id, { shouldDirty: true })}
        deshabilitado={enviando}
      />

      {errorGeneral && <p className="docenteAlerta cursosFormAlerta" role="alert">{errorGeneral}</p>}

      <div className="cursosAcciones cursosDialogoAcciones materialesModalAcciones">
        <button type="button" className="docenteBoton secundario" onClick={onCerrar} disabled={enviando}>Cancelar</button>
        <button type="submit" className="docenteBoton cursosFormBotonPrimario" disabled={enviando}>
          {enviando ? 'Guardando…' : (esEdicion ? 'Guardar cambios' : 'Agregar video')}
        </button>
      </div>
    </form>
  </dialog>, document.body)
}

function ModalEliminarRecurso({
  recurso,
  eliminando,
  onConfirmar,
  onCancelar,
}: {
  recurso: RecursoCurso | null
  eliminando: boolean
  onConfirmar: () => void
  onCancelar: () => void
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialogo = ref.current
    if (!dialogo) return
    if (recurso && !dialogo.open) dialogo.showModal()
    if (!recurso && dialogo.open) dialogo.close()
  }, [recurso])

  return createPortal(<dialog
    ref={ref}
    className="cursosDialogo"
    aria-labelledby="eliminarRecursoTitulo"
    onCancel={e => { e.preventDefault(); if (!eliminando) onCancelar() }}
  >
    <h2 id="eliminarRecursoTitulo">Eliminar recurso del curso</h2>
    <p>
      {recurso
        ? recurso.subtipo === 'ARCHIVO'
          ? `¿Eliminar «${recurso.titulo}»? El recurso y su archivo privado dejarán de estar disponibles en este curso.`
          : `¿Eliminar «${recurso.titulo}»? El enlace de YouTube se retirará de este curso.`
        : ''}
    </p>
    <div className="cursosAcciones cursosDialogoAcciones">
      <button type="button" className="docenteBoton secundario" onClick={onCancelar} disabled={eliminando}>Cancelar</button>
      <button type="button" className="docenteBoton cursosPeligro" onClick={onConfirmar} disabled={eliminando}>
        {eliminando ? 'Eliminando…' : 'Eliminar'}
      </button>
    </div>
  </dialog>, document.body)
}

export function PasoMateriales({
  cursoId,
  estadoCurso,
  selecciones,
  itemsCatalogo,
  onCambioResumen,
  onCambioSucio,
}: {
  cursoId: string
  estadoCurso: Curso['estado']
  selecciones: SeleccionAnatomica[]
  itemsCatalogo: ItemCatalogo[]
  onCambioResumen: (resumen: ResumenRecursos) => void
  onCambioSucio: (sucio: boolean) => void
}) {
  const [q, setQ] = useState('')
  const [numero, setNumero] = useState(0)
  const [pagina, setPagina] = useState<Pagina<RecursoCurso> | null>(null)
  const [totalCurso, setTotalCurso] = useState<number | null>(null)
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState('')
  const [aviso, setAviso] = useState('')
  const [recarga, setRecarga] = useState(0)
  const [menuAbierto, setMenuAbierto] = useState(false)
  const [modal, setModal] = useState<ModalEstado>({ tipo: 'cerrado' })
  const [porEliminar, setPorEliminar] = useState<RecursoCurso | null>(null)
  const [eliminando, setEliminando] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)
  const eliminandoRef = useRef(false)

  const porModeloId = useMemo(() => {
    const mapa = new Map<string, ItemCatalogo>()
    for (const item of itemsCatalogo) {
      if (item.modeloId) mapa.set(item.modeloId, item)
    }
    return mapa
  }, [itemsCatalogo])

  useEffect(() => {
    if (!menuAbierto) return
    const cerrarClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuAbierto(false)
    }
    const cerrarEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuAbierto(false)
    }
    document.addEventListener('mousedown', cerrarClick)
    document.addEventListener('keydown', cerrarEsc)
    return () => {
      document.removeEventListener('mousedown', cerrarClick)
      document.removeEventListener('keydown', cerrarEsc)
    }
  }, [menuAbierto])

  useEffect(() => {
    let vigente = true
    const texto = q.trim()
    const params = new URLSearchParams({ page: String(numero), size: '20', sort: 'creadoEn,desc' })
    if (texto) params.set('q', texto)

    const temporizador = setTimeout(() => {
      setCargando(true)
      api<Pagina<RecursoCurso>>(`/api/docente/cursos/${cursoId}/recursos?${params}`)
        .then(datos => {
          if (!vigente) return
          setError('')
          if (datos.totalPages > 0 && datos.page >= datos.totalPages) {
            setNumero(datos.totalPages - 1)
            return
          }
          setPagina(datos)
          if (!texto) {
            setTotalCurso(datos.totalElements)
            const conteoExacto = datos.totalPages <= 1
            onCambioResumen({
              total: datos.totalElements,
              archivos: conteoExacto ? datos.items.filter(r => r.subtipo === 'ARCHIVO').length : null,
              videos: conteoExacto ? datos.items.filter(r => r.subtipo === 'VIDEO_YOUTUBE').length : null,
              cargando: false,
            })
          }
        })
        .catch(fallo => {
          if (!vigente) return
          setError(textoError(fallo))
          if (!texto) {
            onCambioResumen({ total: null, archivos: null, videos: null, cargando: false })
          }
        })
        .finally(() => {
          if (vigente) setCargando(false)
        })
    }, texto ? 250 : 0)

    return () => {
      vigente = false
      clearTimeout(temporizador)
    }
  }, [cursoId, q, numero, recarga, onCambioResumen])

  const refrescar = useCallback(() => {
    setRecarga(n => n + 1)
    if (q.trim()) {
      api<Pagina<RecursoCurso>>(`/api/docente/cursos/${cursoId}/recursos?page=0&size=20&sort=creadoEn,desc`)
        .then(datos => {
          setTotalCurso(datos.totalElements)
          const conteoExacto = datos.totalPages <= 1
          onCambioResumen({
            total: datos.totalElements,
            archivos: conteoExacto ? datos.items.filter(r => r.subtipo === 'ARCHIVO').length : null,
            videos: conteoExacto ? datos.items.filter(r => r.subtipo === 'VIDEO_YOUTUBE').length : null,
            cargando: false,
          })
        })
        .catch(() => undefined)
    }
  }, [cursoId, q, onCambioResumen])

  async function confirmarEliminar() {
    const objetivo = porEliminar
    if (!objetivo || eliminandoRef.current) return
    eliminandoRef.current = true
    setEliminando(true)
    setAviso('')
    setError('')
    try {
      await api(`/api/docente/cursos/${cursoId}/recursos/${objetivo.id}?version=${objetivo.version}`, { method: 'DELETE' })
      setPorEliminar(null)
      setAviso(`«${objetivo.titulo}» se eliminó del curso.`)
      refrescar()
    } catch (fallo) {
      setPorEliminar(null)
      setError(textoError(fallo))
      refrescar()
    } finally {
      eliminandoRef.current = false
      setEliminando(false)
    }
  }

  function abrirModal(tipo: 'archivo' | 'video', recurso: RecursoCurso | null) {
    setMenuAbierto(false)
    setAviso('')
    setError('')
    setModal({ tipo, recurso })
  }

  function cerrarModal() {
    onCambioSucio(false)
    setModal({ tipo: 'cerrado' })
  }

  useEffect(() => {
    if (!aviso) return
    const timer = setTimeout(() => setAviso(''), 4500)
    return () => clearTimeout(timer)
  }, [aviso])

  const hayBusqueda = Boolean(q.trim())
  const cantidadReal = totalCurso ?? pagina?.totalElements ?? 0
  const items = pagina?.items ?? []
  const conScroll = items.length > 5
  const textoPrivacidad = estadoCurso === 'PUBLICADO'
    ? 'Este curso es privado. Solo tú y los estudiantes autorizados pueden verlo.'
    : 'Este curso es privado mientras esté en borrador. Solo tú puedes verlo y editarlo.'

  return <div className="cursosFormEtapa materialesPaso" role="region" aria-label="Paso 3: Materiales y videos">
    <div className="cursosFormPanelCabeza materialesCabeza">
      <div>
        <h2>Paso 3 · Materiales y videos</h2>
        <p>Agrega recursos de apoyo como guías, presentaciones, lecturas o videos.</p>
      </div>
      {aviso && (
        <div className="materialesToast" role="status" aria-live="polite">
          <span>{aviso}</span>
          <button type="button" className="materialesToastCerrar" onClick={() => setAviso('')} aria-label="Cerrar aviso">×</button>
        </div>
      )}
    </div>

    <div className="materialesToolbar">
      <label className="anatomiaControlCampo materialesBuscador">
        <span className="sr-only">Buscar materiales y videos del curso</span>
        <svg className="materialesBuscadorIcono" viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.5-3.5" />
        </svg>
        <input
          type="search"
          value={q}
          onChange={e => { setQ(e.target.value); setNumero(0) }}
          placeholder="Buscar en mis recursos..."
          aria-label="Buscar materiales y videos del curso"
        />
      </label>

      <div className="materialesDropdown" ref={menuRef}>
        <button
          type="button"
          className="docenteBoton cursosFormBotonPrimario materialesAgregarBtn"
          aria-haspopup="menu"
          aria-expanded={menuAbierto}
          onClick={() => setMenuAbierto(v => !v)}
        >
          <svg viewBox="0 0 20 20" width="15" height="15" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
            <path d="M10 4.5v11M4.5 10h11" />
          </svg>
          <span>Agregar material</span>
          <svg viewBox="0 0 20 20" width="15" height="15" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="m5 7.5 5 5 5-5" />
          </svg>
        </button>
        {menuAbierto && <div className="materialesMenu" role="menu" aria-label="Tipos de material disponibles">
          <button
            type="button"
            role="menuitem"
            className="materialesMenuItem"
            onClick={() => abrirModal('archivo', null)}
          >
            <strong>Subir archivo</strong>
            <small>PDF, PNG o JPG/JPEG (máx. 10 MB)</small>
          </button>
          <button
            type="button"
            role="menuitem"
            className="materialesMenuItem"
            onClick={() => abrirModal('video', null)}
          >
            <strong>Agregar video de YouTube</strong>
            <small>Enlace HTTPS de youtube.com o youtu.be</small>
          </button>
        </div>}
      </div>
    </div>

    {error && <p className="docenteAlerta cursosFormAlerta" role="alert">{error}</p>}

    <div className="materialesListaCabeza">
      <h3>Recursos del curso ({cantidadReal})</h3>
      {hayBusqueda && pagina && (
        <span className="materialesFiltroInfo">
          Mostrando {pagina.totalElements} {pagina.totalElements === 1 ? 'coincidencia' : 'coincidencias'}
        </span>
      )}
    </div>

    {cargando && !pagina && <p className="docenteCarga" role="status">Cargando materiales del curso…</p>}

    {pagina && items.length === 0 && (
      <div className="materialesVacio" role="status">
        <p>
          {hayBusqueda
            ? 'Ningún recurso coincide con tu búsqueda.'
            : 'Aún no has agregado materiales ni videos a este curso. Usa «Agregar material» para comenzar.'}
        </p>
        {hayBusqueda && (
          <button type="button" className="cursosEnlaceBoton" onClick={() => { setQ(''); setNumero(0) }}>
            Limpiar búsqueda
          </button>
        )}
      </div>
    )}

    {pagina && items.length > 0 && (
      <ul className={`materialesLista${conScroll ? ' conScroll' : ''}`}>
        {items.map(recurso => {
          const esArchivo = recurso.subtipo === 'ARCHIVO'
          const etiquetaAnatomia = recurso.modeloNombre
            ? (recurso.estructuraNombre ? `${recurso.modeloNombre} · ${recurso.estructuraNombre}` : recurso.modeloNombre)
            : null
          const sublinea = lineaSecundariaRecurso(recurso)

          return <li key={recurso.id} className="materialesFila">
            <IconoRecurso recurso={recurso} />
            <div className="materialesFilaInfo">
              <div className="materialesFilaTituloLinea">
                <strong title={recurso.titulo}>{recurso.titulo}</strong>
                {etiquetaAnatomia && <span className="materialesAnatomiaTag">{etiquetaAnatomia}</span>}
              </div>
              <p className="materialesFilaMeta" title={sublinea}>{sublinea}</p>
            </div>

            <div className="materialesFilaAcciones">
              {esArchivo ? <>
                <a
                  href={urlArchivoAutorizado(cursoId, recurso.id, 'inline')}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="materialesIconBtn"
                  aria-label={`Previsualizar ${recurso.titulo}`}
                  title="Previsualizar archivo"
                >
                  <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M2 12s3.5-6.5 10-6.5S22 12 22 12s-3.5 6.5-10 6.5S2 12 2 12Z" />
                    <circle cx="12" cy="12" r="2.8" />
                  </svg>
                </a>
                <a
                  href={urlArchivoAutorizado(cursoId, recurso.id, 'attachment')}
                  download
                  className="materialesIconBtn"
                  aria-label={`Descargar ${recurso.titulo}`}
                  title="Descargar archivo"
                >
                  <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M12 3v12m0 0-4.5-4.5M12 15l4.5-4.5" />
                    <path d="M4 18.5v1a1.5 1.5 0 0 0 1.5 1.5h13a1.5 1.5 0 0 0 1.5-1.5v-1" />
                  </svg>
                </a>
              </> : (
                recurso.urlExterna && <a
                  href={recurso.urlExterna}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="materialesIconBtn"
                  aria-label={`Abrir video ${recurso.titulo} en YouTube`}
                  title="Abrir en YouTube"
                >
                  <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M14 4h6v6" />
                    <path d="M10 14 20 4" />
                    <path d="M19 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1h5" />
                  </svg>
                </a>
              )}
              <button
                type="button"
                className="materialesIconBtn"
                onClick={() => abrirModal(esArchivo ? 'archivo' : 'video', recurso)}
                aria-label={`Editar ${recurso.titulo}`}
                title={esArchivo ? 'Editar material' : 'Editar video'}
              >
                <svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 20h9" />
                  <path d="M16.5 3.5a2.12 2.12 0 1 1 3 3L7 19l-4 1 1-4 12.5-12.5Z" />
                </svg>
              </button>
              <button
                type="button"
                className="materialesIconBtn peligro"
                onClick={() => { setAviso(''); setError(''); setPorEliminar(recurso) }}
                aria-label={`Eliminar ${recurso.titulo}`}
                title={esArchivo ? 'Eliminar material' : 'Eliminar video'}
              >
                <svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M3 6h18" />
                  <path d="M8 6V4.5A1.5 1.5 0 0 1 9.5 3h5A1.5 1.5 0 0 1 16 4.5V6" />
                  <path d="M6.5 6 7.5 19.5A1.5 1.5 0 0 0 9 21h6a1.5 1.5 0 0 0 1.5-1.5L17.5 6" />
                  <path d="M10 11v6M14 11v6" />
                </svg>
              </button>
            </div>
          </li>
        })}
      </ul>
    )}

    {pagina && pagina.totalPages > 1 && (
      <nav className="materialesPaginas" aria-label="Paginación de recursos">
        <button type="button" className="materialesPaginaBtn" disabled={pagina.page === 0} onClick={() => setNumero(pagina.page - 1)}>Anterior</button>
        <span>Página {pagina.page + 1} de {pagina.totalPages}</span>
        <button type="button" className="materialesPaginaBtn" disabled={pagina.page + 1 >= pagina.totalPages} onClick={() => setNumero(pagina.page + 1)}>Siguiente</button>
      </nav>
    )}

    <aside className="materialesPrivacidad" aria-label="Aviso de privacidad del curso">
      <svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="12" r="9.5" />
        <path d="M12 11v5" />
        <circle cx="12" cy="7.6" r="0.8" fill="currentColor" stroke="none" />
      </svg>
      <p>{textoPrivacidad}</p>
    </aside>

    {modal.tipo === 'archivo' && (
      <ModalArchivo
        cursoId={cursoId}
        recurso={modal.recurso}
        selecciones={selecciones}
        porModeloId={porModeloId}
        onCerrar={cerrarModal}
        onSucio={onCambioSucio}
        onGuardado={msg => {
          setModal({ tipo: 'cerrado' })
          setAviso(msg)
          refrescar()
        }}
      />
    )}

    {modal.tipo === 'video' && (
      <ModalVideo
        cursoId={cursoId}
        recurso={modal.recurso}
        selecciones={selecciones}
        porModeloId={porModeloId}
        onCerrar={cerrarModal}
        onSucio={onCambioSucio}
        onGuardado={msg => {
          setModal({ tipo: 'cerrado' })
          setAviso(msg)
          refrescar()
        }}
      />
    )}

    <ModalEliminarRecurso
      recurso={porEliminar}
      eliminando={eliminando}
      onCancelar={() => setPorEliminar(null)}
      onConfirmar={confirmarEliminar}
    />
  </div>
}

export function ResumenMateriales({
  curso,
  selecciones,
  itemsCatalogo,
  resumen,
}: {
  curso: Curso
  selecciones: SeleccionAnatomica[]
  itemsCatalogo: ItemCatalogo[]
  resumen: ResumenRecursos
}) {
  const porModeloId = useMemo(() => {
    const mapa = new Map<string, ItemCatalogo>()
    for (const item of itemsCatalogo) {
      if (item.modeloId) mapa.set(item.modeloId, item)
    }
    return mapa
  }, [itemsCatalogo])

  const claseEstado = curso.estado === 'PUBLICADO' ? 'disponible' : 'borrador'
  const textoCantidad = resumen.cargando && resumen.total === null
    ? 'Consultando recursos…'
    : resumen.total === null
      ? '0 recursos cargados'
      : `${resumen.total} ${resumen.total === 1 ? 'recurso cargado' : 'recursos cargados'}`
  const frasePrivacidad = curso.estado === 'PUBLICADO'
    ? 'Curso privado (solo tú y estudiantes autorizados)'
    : 'Curso privado (solo tú puedes verlo)'

  return <aside className="cursosInfoPanel materialesResumenPanel" aria-label="Resumen del curso">
    <div className="materialesResumenCabeza">
      <div className="materialesResumenTitulo">
        <svg viewBox="0 0 24 24" width="19" height="19" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 3 3 8l9 5 9-5-9-5Z" />
          <path d="m3 12.5 9 5 9-5" />
          <path d="m3 17 9 5 9-5" />
        </svg>
        <h2>Resumen del curso</h2>
      </div>
      <span className={`cursosFormBadge ${claseEstado}`}>
        {ETIQUETA_CURSO[curso.estado]}
      </span>
    </div>

    {selecciones.length === 0 ? (
      <div className="materialesResumenModeloVacio">
        <span>Sin modelo anatómico seleccionado</span>
      </div>
    ) : (
      <ul className={`materialesResumenModelos${selecciones.length > 2 ? ' conScroll' : ''}`}>
        {selecciones.map(sel => {
          const item = porModeloId.get(sel.modeloId)
          return <li key={sel.modeloId} className="materialesResumenModeloItem">
            <span className="materialesResumenThumb" aria-hidden="true">
              {item?.imagen ? (
                <img src={item.imagen} alt="" />
              ) : (
                <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 3 3 8l9 5 9-5-9-5Z" />
                  <path d="m3 13 9 5 9-5" />
                </svg>
              )}
            </span>
            <div className="materialesResumenModeloTexto">
              <strong>{item ? item.nombre : 'Modelo seleccionado'}</strong>
              <span>Modelo anatómico seleccionado</span>
            </div>
          </li>
        })}
      </ul>
    )}

    <hr className="materialesResumenDivisor" />

    <div className="materialesResumenFila">
      <span className="materialesResumenFilaIcono" aria-hidden="true">
        <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z" />
          <path d="M14 2v6h6" />
          <path d="M8.5 13h7M8.5 17h4.5" />
        </svg>
      </span>
      <div className="materialesResumenFilaTexto">
        <strong>{textoCantidad}</strong>
        <span>Materiales y videos del curso</span>
      </div>
    </div>

    <hr className="materialesResumenDivisor" />

    <div className="materialesResumenFila materialesResumenPrivacidad">
      <span className="materialesResumenFilaIcono" aria-hidden="true">
        <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <rect x="4" y="11" width="16" height="10" rx="2" />
          <path d="M8 11V7a4 4 0 0 1 8 0v4" />
        </svg>
      </span>
      <div className="materialesResumenFilaTexto">
        <strong>Privacidad del curso</strong>
        <span>{frasePrivacidad}</span>
      </div>
    </div>
  </aside>
}
