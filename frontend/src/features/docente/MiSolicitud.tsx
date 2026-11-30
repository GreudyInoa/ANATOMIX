import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { api, ApiError, type Sesion } from '../../lib/api'
import iconoArchivo from '../../assets/docente/archivo.svg'
import iconoCandado from '../../assets/docente/candado.svg'
import type { SolicitudDocente } from './Docente'
import './mi-solicitud.css'

type DatosSolicitud = {
  institucion: string
  correoInstitucional: string
  motivo: string
  archivo: FileList
  declaracion: boolean
}

const textoError = (error: unknown) => error instanceof Error ? error.message : 'No se pudo completar la operación.'

function formatearFecha(valor: string | null) {
  if (!valor) return '—'
  const fecha = new Date(valor)
  return Number.isNaN(fecha.getTime())
    ? valor
    : new Intl.DateTimeFormat('es-CL', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      timeZone: 'America/Santiago',
    }).format(fecha)
}

function IconoDocumentoEstado({ tono }: { tono: 'verde' | 'ambar' | 'rojo' | 'violeta' }) {
  return <span className={`solDocIconoBanner ${tono}`} aria-hidden="true">
    <svg className="solDocHojaSvg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
      <path d="M14 2H7a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7z" />
      <path d="M14 2v5h5" />
      <path d="M9 12h6M9 16h4" />
    </svg>
    <span className={`solDocInsignia ${tono}`}>
      {tono === 'verde' && <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><path d="m6 12 4 4 8-8" /></svg>}
      {tono === 'ambar' && <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M12 7v5l3 2" /></svg>}
      {tono === 'rojo' && <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><path d="m16 8-8 8M8 8l8 8" /></svg>}
      {tono === 'violeta' && <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M12 8v5M12 16h.01" /></svg>}
    </span>
  </span>
}

function IconoPildora({ tono }: { tono: 'verde' | 'ambar' | 'rojo' | 'violeta' }) {
  if (tono === 'verde') {
    return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <path d="m9 12 2 2 4-4" />
    </svg>
  }
  if (tono === 'ambar') {
    return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </svg>
  }
  if (tono === 'rojo') {
    return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <path d="m15 9-6 6M9 9l6 6" />
    </svg>
  }
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="12" cy="12" r="9" />
    <path d="M12 8v4M12 16h.01" />
  </svg>
}

function IconoInstitucion() {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M3 21h18M5 21V9l7-4 7 4v12" />
    <path d="M9 21v-5h6v5M9 12h.01M15 12h.01" />
  </svg>
}

function IconoEscudo() {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M12 3 5 6v6c0 4.5 3 7.8 7 9 4-1.2 7-4.5 7-9V6l-7-3Z" />
    <path d="m9.5 12 1.8 1.8 3.7-3.8" />
  </svg>
}

function IconoInfo() {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="12" cy="12" r="9" />
    <path d="M12 16v-4M12 8h.01" />
  </svg>
}

type EstadoMeta = {
  tono: 'verde' | 'ambar' | 'rojo' | 'violeta'
  etiqueta: string
  titulo: string
  descripcion: string
  callout: string
}

function resolverEstado(solicitud: SolicitudDocente, esDocente: boolean): EstadoMeta {
  if (solicitud.estado === 'APROBADA') {
    if (!esDocente) {
      return {
        tono: 'ambar',
        etiqueta: 'Aprobada',
        titulo: 'Aprobación registrada, acceso no disponible',
        descripcion: 'Tu solicitud fue aprobada, pero el rol DOCENTE no está habilitado actualmente en tu cuenta.',
        callout: 'El acceso a cursos, actividades y estudiantes depende de que el rol DOCENTE siga vigente.',
      }
    }
    return {
      tono: 'verde',
      etiqueta: 'Aprobada',
      titulo: 'Solicitud aprobada',
      descripcion: 'Tu acceso docente está habilitado.',
      callout: 'Puedes gestionar tus cursos y actividades.',
    }
  }
  if (solicitud.estado === 'PENDIENTE') {
    return {
      tono: 'ambar',
      etiqueta: 'Pendiente',
      titulo: 'Solicitud en revisión',
      descripcion: 'Tus antecedentes fueron recibidos y esperan revisión administrativa.',
      callout: 'Tu cuenta estudiantil permanece activa mientras revisamos tu solicitud.',
    }
  }
  if (solicitud.estado === 'CORRECCION_SOLICITADA') {
    return {
      tono: 'violeta',
      etiqueta: 'Corrección requerida',
      titulo: 'Corrección solicitada',
      descripcion: 'La administración indicó ajustes antes de aprobar tu acceso docente.',
      callout: 'Revisa la observación administrativa y presenta una nueva solicitud con tus antecedentes corregidos.',
    }
  }
  return {
    tono: 'rojo',
    etiqueta: 'Rechazada',
    titulo: 'Solicitud rechazada',
    descripcion: 'La administración resolvió no habilitar el acceso docente con este expediente.',
    callout: 'Si cuentas con nuevos antecedentes válidos, puedes presentar una nueva solicitud docente.',
  }
}

function FormularioSolicitudDocente({
  sesion,
  inicial,
  setSolicitud,
  onCancelar,
}: {
  sesion: Sesion
  inicial?: SolicitudDocente | null
  setSolicitud: (solicitud: SolicitudDocente) => void
  onCancelar?: () => void
}) {
  const { register, handleSubmit, setError, formState: { errors, isSubmitting } } = useForm<DatosSolicitud>({
    defaultValues: {
      institucion: inicial?.institucion ?? '',
      correoInstitucional: inicial?.correoInstitucional ?? '',
      motivo: inicial?.motivo ?? '',
      declaracion: false,
    },
  })
  const [errorGeneral, setErrorGeneral] = useState('')
  const [archivo, setArchivo] = useState<File | null>(null)

  async function enviar(datos: DatosSolicitud) {
    setErrorGeneral('')
    if (!archivo || archivo.type !== 'image/png') {
      setError('archivo', { message: 'Adjunta un archivo PNG.' })
      return
    }
    if (archivo.size > 2 * 1024 * 1024) {
      setError('archivo', { message: 'El comprobante no puede superar 2 MB.' })
      return
    }
    try {
      const cuerpo = new FormData()
      cuerpo.append('datos', new Blob([JSON.stringify({
        institucion: datos.institucion,
        motivo: datos.motivo,
        correoInstitucional: datos.correoInstitucional,
      })], { type: 'application/json' }))
      cuerpo.append('archivo', archivo)
      setSolicitud(await api<SolicitudDocente>('/api/solicitudes-docente', { method: 'POST', body: cuerpo }))
    } catch (fallo) {
      if (fallo instanceof ApiError) {
        fallo.problema.fieldErrors?.forEach(campo => {
          if (['institucion', 'motivo', 'correoInstitucional', 'archivo'].includes(campo.field)) {
            setError(campo.field as keyof DatosSolicitud, { message: campo.message })
          }
        })
      }
      setErrorGeneral(textoError(fallo))
    }
  }

  return <section className="solVista" aria-label="Solicitud de acceso docente">
    <header className="solEncabezado">
      <span className="solAcento" aria-hidden="true" />
      <div>
        <h1>Solicitud de acceso docente</h1>
        <p>Completa tus antecedentes. Tu cuenta estudiantil se mantiene activa mientras revisamos la solicitud.</p>
      </div>
    </header>

    <form className="docenteFormulario solFormularioCompacto" onSubmit={handleSubmit(enviar)} noValidate>
      <div className="docenteCamposDos">
        <label>
          <span>Nombre completo</span>
          <input value={sesion.nombre} readOnly />
        </label>
        <label>
          <span>Institución educativa</span>
          <input
            {...register('institucion', {
              required: 'Ingresa tu institución.',
              maxLength: { value: 180, message: 'Usa hasta 180 caracteres.' },
            })}
          />
          {errors.institucion && <small role="alert">{errors.institucion.message}</small>}
        </label>
      </div>

      <label>
        <span>Correo institucional</span>
        <input
          type="email"
          placeholder="nombre@institucion.cl"
          {...register('correoInstitucional', {
            required: 'Ingresa tu correo institucional.',
            pattern: { value: /^[^\s@]+@[^\s@]+\.[^\s@]+$/, message: 'Ingresa un correo válido.' },
          })}
        />
        {errors.correoInstitucional && <small role="alert">{errors.correoInstitucional.message}</small>}
      </label>

      <label>
        <span>Motivo de la solicitud</span>
        <textarea
          rows={4}
          placeholder="Cuéntanos cómo usarás ANATOMIX con tus estudiantes"
          {...register('motivo', {
            required: 'Explica el motivo de tu solicitud.',
            maxLength: { value: 1000, message: 'Usa hasta 1000 caracteres.' },
          })}
        />
        {errors.motivo && <small role="alert">{errors.motivo.message}</small>}
      </label>

      <label className="docenteArchivo">
        <img src={iconoArchivo} alt="" />
        <span>
          <strong>Comprobante PNG</strong>
          <small>Solo PNG, máximo 2 MB.</small>
        </span>
        <input
          className="docenteArchivoInput"
          aria-label="Comprobante PNG"
          type="file"
          accept="image/png"
          onChange={evento => setArchivo(evento.target.files?.[0] ?? null)}
        />
        <span className="docenteArchivoControl" aria-hidden="true">
          <strong>Seleccionar archivo</strong>
          <small>{archivo?.name ?? 'Ningún archivo seleccionado'}</small>
        </span>
        {errors.archivo && <small role="alert">{errors.archivo.message}</small>}
      </label>

      <label className="docenteDeclaracion">
        <input
          type="checkbox"
          {...register('declaracion', { required: 'Debes confirmar la veracidad de los antecedentes.' })}
        />
        <span>Declaro que la información entregada es verídica y corresponde a mis antecedentes docentes.</span>
      </label>
      {errors.declaracion && <small role="alert">{errors.declaracion.message}</small>}
      {errorGeneral && <p className="docenteAlerta" role="alert">{errorGeneral}</p>}

      <div className="docenteAcciones solFormularioAcciones">
        {onCancelar && (
          <button type="button" className="solBtnSecundario" disabled={isSubmitting} onClick={onCancelar}>
            Volver al detalle
          </button>
        )}
        <button className="solBtnPrimario" disabled={isSubmitting}>
          {isSubmitting ? 'Enviando…' : 'Enviar solicitud'}
        </button>
      </div>
    </form>
  </section>
}

export function MiSolicitud({
  sesion,
  solicitud,
  esDocente,
  esElegible,
  setSolicitud,
}: {
  sesion: Sesion
  solicitud: SolicitudDocente | null
  esDocente: boolean
  esElegible: boolean
  setSolicitud: (solicitud: SolicitudDocente) => void
}) {
  const [modoNuevaSolicitud, setModoNuevaSolicitud] = useState(false)

  if (!solicitud && !esDocente && !esElegible) {
    return <section className="solVista" aria-label="Solicitud no disponible">
      <header className="solEncabezado">
        <span className="solAcento" aria-hidden="true" />
        <div>
          <h1>Solicitud no disponible</h1>
          <p>Esta cuenta no puede presentar una solicitud docente.</p>
        </div>
      </header>
      <article className="solBannerEstado ambar">
        <span className="solIconoCandado" aria-hidden="true"><img src={iconoCandado} alt="" /></span>
        <div className="solBannerTexto">
          <h2>Cuenta sin elegibilidad estudiantil</h2>
          <p>Necesitas una cuenta estudiantil vigente para solicitar acceso docente.</p>
        </div>
      </article>
    </section>
  }

  if (!solicitud && !esDocente) {
    return <FormularioSolicitudDocente sesion={sesion} setSolicitud={setSolicitud} />
  }

  if (!solicitud && esDocente) {
    return <section className="solVista" aria-label="Mi solicitud">
      <header className="solEncabezado">
        <span className="solAcento" aria-hidden="true" />
        <div>
          <h1>Mi solicitud</h1>
          <p>Consulta el estado de tu acceso docente.</p>
        </div>
      </header>
      <article className="solBannerEstado verde">
        <IconoDocumentoEstado tono="verde" />
        <span className="solBannerDivisor" aria-hidden="true" />
        <div className="solBannerTexto">
          <h2>Acceso docente habilitado</h2>
          <p>Tu rol docente está vigente en esta cuenta. No existe un expediente previo consultable.</p>
        </div>
        <span className="solPildora verde">
          <IconoPildora tono="verde" />
          <span>Vigente</span>
        </span>
      </article>
    </section>
  }

  if (!solicitud) return null

  const puedeReenviar = !esDocente && esElegible
    && (solicitud.estado === 'CORRECCION_SOLICITADA' || solicitud.estado === 'RECHAZADA')

  if (modoNuevaSolicitud && puedeReenviar) {
    return <FormularioSolicitudDocente
      sesion={sesion}
      inicial={solicitud.estado === 'CORRECCION_SOLICITADA' ? solicitud : null}
      setSolicitud={nueva => {
        setSolicitud(nueva)
        setModoNuevaSolicitud(false)
      }}
      onCancelar={() => setModoNuevaSolicitud(false)}
    />
  }

  const meta = resolverEstado(solicitud, esDocente)
  const observacion = solicitud.motivoDecision?.trim()
    || (solicitud.estado === 'PENDIENTE'
      ? 'Pendiente de revisión administrativa.'
      : 'Sin observaciones registradas.')

  return <section className="solVista" aria-label="Mi solicitud">
    <header className="solEncabezado">
      <span className="solAcento" aria-hidden="true" />
      <div>
        <h1>Mi solicitud</h1>
        <p>Consulta el estado de tu acceso docente.</p>
      </div>
    </header>

    <article className={`solBannerEstado ${meta.tono}`}>
      <IconoDocumentoEstado tono={meta.tono} />
      <span className="solBannerDivisor" aria-hidden="true" />
      <div className="solBannerTexto">
        <h2>{meta.titulo}</h2>
        <p>{meta.descripcion}</p>
      </div>
      <span className={`solPildora ${meta.tono}`}>
        <IconoPildora tono={meta.tono} />
        <span>{meta.etiqueta}</span>
      </span>
    </article>

    <div className="solTarjetasGrid">
      <article className="solTarjeta violeta" aria-labelledby="solAntecedentesTitulo">
        <header className="solTarjetaCabecera">
          <span className="solTarjetaIcono violeta"><IconoInstitucion /></span>
          <h2 id="solAntecedentesTitulo">Antecedentes enviados</h2>
        </header>
        <dl className="solDatosLista">
          <div className="solDatoFila">
            <dt>Institución educativa</dt>
            <dd>{solicitud.institucion}</dd>
          </div>
          <div className="solDatoFila">
            <dt>Correo institucional</dt>
            <dd>{solicitud.correoInstitucional}</dd>
          </div>
          <div className="solDatoFila">
            <dt>Fecha de envío</dt>
            <dd>{formatearFecha(solicitud.creadoEn)}</dd>
          </div>
          <div className="solDatoFila">
            <dt>Motivo de la solicitud</dt>
            <dd>{solicitud.motivo}</dd>
          </div>
        </dl>
      </article>

      <article className="solTarjeta cian" aria-labelledby="solRevisionTitulo">
        <header className="solTarjetaCabecera">
          <span className="solTarjetaIcono cian"><IconoEscudo /></span>
          <h2 id="solRevisionTitulo">Revisión administrativa</h2>
        </header>

        <div className="solRevisionCuerpo">
          <div className="solRevisionCampo">
            <span className="solCampoEtiqueta">Estado</span>
            <div>
              <span className={`solPildora ${meta.tono}`}>
                <IconoPildora tono={meta.tono} />
                <span>{meta.etiqueta}</span>
              </span>
            </div>
          </div>

          <div className="solRevisionCampo">
            <span className="solCampoEtiqueta">Observación</span>
            <p className="solObservacionTexto">{observacion}</p>
          </div>

          {solicitud.decididoEn && (
            <div className="solRevisionCampo">
              <span className="solCampoEtiqueta">Fecha de revisión</span>
              <p className="solObservacionFecha">{formatearFecha(solicitud.decididoEn)}</p>
            </div>
          )}

          <aside className={`solCallout ${meta.tono}`}>
            <span className="solCalloutIcono"><IconoInfo /></span>
            <p>{meta.callout}</p>
          </aside>

          {puedeReenviar && (
            <div className="solAccionReenvio">
              <button
                type="button"
                className="solBtnPrimario"
                onClick={() => setModoNuevaSolicitud(true)}
              >
                {solicitud.estado === 'CORRECCION_SOLICITADA'
                  ? 'Corregir y presentar nueva solicitud'
                  : 'Presentar nueva solicitud'}
              </button>
            </div>
          )}
        </div>
      </article>
    </div>
  </section>
}
