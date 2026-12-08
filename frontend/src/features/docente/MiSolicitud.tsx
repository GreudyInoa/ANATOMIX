import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { api, ApiError, type Sesion, type SolicitudDocente } from '../../lib/api'
import { textoError } from '../../lib/errores'
import { formatearFechaHora } from '../../lib/formato'
import iconoArchivo from '../../assets/docente/archivo.svg'
import iconoCandado from '../../assets/docente/candado.svg'
import { EncabezadoDocente } from './DocenteUI'
import './mi-solicitud.css'

type DatosSolicitud = {
  institucion: string
  correoInstitucional: string
  motivo: string
  archivo: FileList
  declaracion: boolean
}

type EstadoMeta = {
  tono: 'verde' | 'ambar' | 'rojo' | 'violeta'
  etiqueta: string
  nota: string | null
}

function resolverEstado(solicitud: SolicitudDocente, esDocente: boolean): EstadoMeta {
  if (solicitud.estado === 'APROBADA') {
    if (!esDocente) {
      return {
        tono: 'ambar',
        etiqueta: 'Aprobada sin rol vigente',
        nota: 'Tu solicitud fue aprobada, pero el rol DOCENTE no está habilitado actualmente en tu cuenta.',
      }
    }
    return {
      tono: 'verde',
      etiqueta: 'Aprobada',
      nota: null,
    }
  }
  if (solicitud.estado === 'PENDIENTE') {
    return {
      tono: 'ambar',
      etiqueta: 'Pendiente',
      nota: 'Tus antecedentes fueron recibidos y esperan revisión administrativa. Tu cuenta estudiantil permanece activa.',
    }
  }
  if (solicitud.estado === 'CORRECCION_SOLICITADA') {
    return {
      tono: 'violeta',
      etiqueta: 'Corrección solicitada',
      nota: 'Revisa la observación administrativa y presenta una nueva solicitud con tus antecedentes corregidos.',
    }
  }
  return {
    tono: 'rojo',
    etiqueta: 'Rechazada',
    nota: 'Si cuentas con nuevos antecedentes válidos, puedes presentar una nueva solicitud docente.',
  }
}

function BotonVolver({ onClick }: { onClick?: () => void }) {
  if (!onClick) return null
  return <button type="button" className="docenteBoton secundario solVolverBtn" onClick={onClick}>
    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="m15 18-6-6 6-6" />
    </svg>
    <span>Volver</span>
  </button>
}

function FormularioSolicitudDocente({
  sesion,
  inicial,
  setSolicitud,
  onCancelar,
  onVolver,
}: {
  sesion: Sesion
  inicial?: SolicitudDocente | null
  setSolicitud: (solicitud: SolicitudDocente) => void
  onCancelar?: () => void
  onVolver?: () => void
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

  return <section className="solVista" aria-label="Mi solicitud">
    <EncabezadoDocente
      titulo="Mi solicitud"
      descripcion="Completa tus antecedentes para solicitar acceso docente."
      accion={<BotonVolver onClick={onCancelar ?? onVolver} />}
    />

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
          <button type="button" className="docenteBoton secundario" disabled={isSubmitting} onClick={onCancelar}>
            Volver al detalle
          </button>
        )}
        <button className="docenteBoton" disabled={isSubmitting} aria-busy={isSubmitting || undefined}>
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
  onVolver,
}: {
  sesion: Sesion
  solicitud: SolicitudDocente | null
  esDocente: boolean
  esElegible: boolean
  setSolicitud: (solicitud: SolicitudDocente) => void
  onVolver?: () => void
}) {
  const [modoNuevaSolicitud, setModoNuevaSolicitud] = useState(false)

  if (!solicitud && !esDocente && !esElegible) {
    return <section className="solVista" aria-label="Mi solicitud">
      <EncabezadoDocente
        titulo="Mi solicitud"
        descripcion="Consulta el estado de tu acceso docente."
        accion={<BotonVolver onClick={onVolver} />}
      />
      <article className="solTarjetaCompacta solEstadoUnico">
        <span className="solIconoCandado" aria-hidden="true"><img src={iconoCandado} alt="" /></span>
        <div className="solEstadoUnicoTexto">
          <h2>Solicitud no disponible</h2>
          <p>Necesitas una cuenta estudiantil vigente para presentar una solicitud docente.</p>
        </div>
      </article>
    </section>
  }

  if (!solicitud && !esDocente) {
    return <FormularioSolicitudDocente sesion={sesion} setSolicitud={setSolicitud} onVolver={onVolver} />
  }

  if (!solicitud && esDocente) {
    return <section className="solVista" aria-label="Mi solicitud">
      <EncabezadoDocente
        titulo="Mi solicitud"
        descripcion="Consulta el estado de tu acceso docente."
        accion={<BotonVolver onClick={onVolver} />}
      />
      <article className="solTarjetaCompacta">
        <div className="solTarjetaCabezaCompacta">
          <h2>Acceso docente</h2>
          <span className="solPildora verde">Habilitado</span>
        </div>
        <p className="solNotaCompacta">Tu rol docente está vigente en esta cuenta. No existe un expediente previo consultable.</p>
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
      onVolver={onVolver}
    />
  }

  const meta = resolverEstado(solicitud, esDocente)
  const observacion = solicitud.motivoDecision?.trim() || null

  return <section className="solVista" aria-label="Mi solicitud">
    <EncabezadoDocente
      titulo="Mi solicitud"
      descripcion="Consulta el estado de tu acceso docente."
      accion={<BotonVolver onClick={onVolver} />}
    />

    <article className="solTarjetaCompacta" aria-labelledby="solDetalleTitulo">
      <div className="solTarjetaCabezaCompacta">
        <h2 id="solDetalleTitulo">Detalle de la solicitud</h2>
        <span className={`solPildora ${meta.tono}`}>{meta.etiqueta}</span>
      </div>

      {meta.nota && <p className="solNotaCompacta">{meta.nota}</p>}

      <dl className="solGridDatos">
        <div className="solDatoItem">
          <dt>Institución educativa</dt>
          <dd>{solicitud.institucion}</dd>
        </div>
        <div className="solDatoItem">
          <dt>Correo institucional</dt>
          <dd>{solicitud.correoInstitucional}</dd>
        </div>
        <div className="solDatoItem">
          <dt>Fecha de envío</dt>
          <dd>{formatearFechaHora(solicitud.creadoEn)}</dd>
        </div>
        {solicitud.decididoEn && (
          <div className="solDatoItem">
            <dt>Fecha de revisión</dt>
            <dd>{formatearFechaHora(solicitud.decididoEn)}</dd>
          </div>
        )}
        <div className="solDatoItem solDatoAncho">
          <dt>Motivo de la solicitud</dt>
          <dd>{solicitud.motivo}</dd>
        </div>
        {observacion && (
          <div className="solDatoItem solDatoAncho">
            <dt>Observación administrativa</dt>
            <dd>{observacion}</dd>
          </div>
        )}
      </dl>

      {puedeReenviar && (
        <div className="solAccionReenvio">
          <button
            type="button"
            className="docenteBoton"
            onClick={() => setModoNuevaSolicitud(true)}
          >
            {solicitud.estado === 'CORRECCION_SOLICITADA'
              ? 'Corregir y presentar nueva solicitud'
              : 'Presentar nueva solicitud'}
          </button>
        </div>
      )}
    </article>
  </section>
}
