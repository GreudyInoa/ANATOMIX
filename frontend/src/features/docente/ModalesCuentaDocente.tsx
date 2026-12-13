import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useForm, useWatch } from 'react-hook-form'
import { api, ApiError, type SolicitudDocente } from '../../lib/api'
import { textoError } from '../../lib/errores'
import { formatearFechaHora } from '../../lib/formato'
import { useNotificaciones } from '../../components/Notificaciones'
import { ModalCerrarSesion } from '../../components/ModalCerrarSesion'
import { ModalCambiosSinGuardar } from '../../components/ModalCambiosSinGuardar'
export { obtenerIniciales } from '../../components/perfilCuenta'

export type PerfilCuentaOut = {
  usuarioId: string
  nombre: string
  email: string
  capacidades: string[]
}

type DatosPerfil = {
  nombre: string
  email: string
}

type DatosPassword = {
  passwordActual: string
  passwordNueva: string
  confirmar: string
}

function IconoOjo({ visible }: { visible: boolean }) {
  if (visible) {
    return <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M17.94 17.94A10.94 10.94 0 0 1 12 20c-6.5 0-10-8-10-8a19.7 19.7 0 0 1 5.06-5.94" />
      <path d="M9.9 4.24A10.94 10.94 0 0 1 12 4c6.5 0 10 8 10 8a19.7 19.7 0 0 1-2.16 3.19" />
      <path d="M14.12 14.12a3 3 0 1 1-4.24-4.24" />
      <path d="M2 2l20 20" />
    </svg>
  }
  return <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M2 12s3.5-8 10-8 10 8 10 8-3.5 8-10 8S2 12 2 12Z" />
    <circle cx="12" cy="12" r="3" />
  </svg>
}

function useDialogoModal(abierto: boolean) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialogo = ref.current
    if (!dialogo) return
    if (abierto && !dialogo.open) {
      if (typeof dialogo.showModal === 'function') dialogo.showModal()
      else dialogo.setAttribute('open', '')
    }
    if (!abierto && dialogo.open) {
      if (typeof dialogo.close === 'function') dialogo.close()
      else dialogo.removeAttribute('open')
    }
  }, [abierto])
  return ref
}

function useSalidaCuenta(hayCambios: boolean, bloqueado: boolean, onCerrar: () => void) {
  const [confirmarSalida, setConfirmarSalida] = useState(false)
  const [destino, setDestino] = useState<string | null>(null)

  useEffect(() => {
    if (!hayCambios) return
    const proteger = (evento: BeforeUnloadEvent) => { evento.preventDefault(); evento.returnValue = '' }
    window.addEventListener('beforeunload', proteger)
    return () => window.removeEventListener('beforeunload', proteger)
  }, [hayCambios])

  useEffect(() => {
    if (!hayCambios) return
    const proteger = (evento: Event) => {
      evento.preventDefault()
      setDestino((evento as CustomEvent<string>).detail)
      setConfirmarSalida(true)
    }
    window.addEventListener('anatomix:antes-navegar-admin', proteger)
    return () => window.removeEventListener('anatomix:antes-navegar-admin', proteger)
  }, [hayCambios])

  function solicitarCerrar() {
    if (bloqueado) return
    if (hayCambios) setConfirmarSalida(true)
    else onCerrar()
  }

  function descartar() {
    const ruta = destino
    setConfirmarSalida(false)
    setDestino(null)
    onCerrar()
    if (ruta) window.dispatchEvent(new CustomEvent('anatomix:navegar-admin-confirmado', { detail: ruta }))
  }

  const modalSalida = <ModalCambiosSinGuardar abierto={confirmarSalida} descripcion="Se perderán los cambios pendientes de tu cuenta."
    claseBoton="docenteBoton secundario" bloqueado={bloqueado}
    onContinuar={() => { setConfirmarSalida(false); setDestino(null) }} onDescartar={descartar} />
  return { solicitarCerrar, modalSalida }
}

export function ModalEditarPerfilDocente({
  perfil,
  onCerrar,
  onGuardado,
}: {
  perfil: PerfilCuentaOut
  onCerrar: () => void
  onGuardado: (perfil: PerfilCuentaOut) => void
}) {
  const { notificar } = useNotificaciones()
  const ref = useDialogoModal(true)
  const { register, handleSubmit, setError, control, formState: { errors, isSubmitting } } = useForm<DatosPerfil>({
    defaultValues: { nombre: perfil.nombre, email: perfil.email },
    mode: 'onChange',
  })
  const [errorGeneral, setErrorGeneral] = useState('')
  const [nombreActual, emailActual] = useWatch({ control, name: ['nombre', 'email'] })
  const hayCambios = nombreActual?.trim() !== perfil.nombre.trim() || emailActual?.trim() !== perfil.email.trim()
  const valoresValidos = Boolean(nombreActual?.trim() && nombreActual.length <= 160
    && emailActual && emailActual.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailActual))
  const { solicitarCerrar, modalSalida } = useSalidaCuenta(hayCambios, isSubmitting, onCerrar)

  async function enviar(datos: DatosPerfil) {
    setErrorGeneral('')
    try {
      const actualizado = await api<PerfilCuentaOut>('/api/me', {
        method: 'PUT',
        body: JSON.stringify({ nombre: datos.nombre.trim(), email: datos.email.trim() }),
      })
      onGuardado(actualizado)
      notificar({ tipo: 'exito', mensaje: 'Información personal actualizada.' })
    } catch (fallo) {
      if (fallo instanceof ApiError) {
        fallo.problema.fieldErrors?.forEach(campo => {
          if (campo.field === 'nombre' || campo.field === 'email') {
            setError(campo.field, { message: campo.message })
          }
        })
        if (fallo.status === 409) {
          setError('email', { message: 'El correo ya está registrado o no está disponible.' })
          return
        }
      }
      setErrorGeneral(textoError(fallo))
    }
  }

  return <>{createPortal(<dialog
    ref={ref}
    className="cursosDialogo editorCurso079 axDocModal axCuentaModal"
    aria-labelledby="axEditarPerfilTitulo"
    onCancel={evento => { evento.preventDefault(); solicitarCerrar() }}
    onMouseDown={evento => { if (evento.target === evento.currentTarget) solicitarCerrar() }}
  >
    <div className="axDocModalTop">
      <span className="axDocModalIcono violeta" aria-hidden="true">
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="8" r="4" />
          <path d="M5 20a7 7 0 0 1 14 0" />
        </svg>
      </span>
      <button type="button" className="axDocModalCerrar" onClick={solicitarCerrar} disabled={isSubmitting} aria-label="Cerrar ventana">×</button>
    </div>

    <h2 id="axEditarPerfilTitulo" className="axDocModalTitulo">Editar información personal</h2>
    <p className="axDocModalMensaje">Actualiza tu nombre y correo electrónico de acceso.</p>

    <form className="axCuentaModalForm" onSubmit={handleSubmit(enviar)} noValidate>
      <div className="axCuentaCampo">
        <label htmlFor="ax-perfil-nombre">Nombre completo</label>
        <input
          id="ax-perfil-nombre"
          type="text"
          autoFocus
          autoComplete="name"
          aria-invalid={Boolean(errors.nombre)}
          {...register('nombre', {
            required: 'Ingresa tu nombre.',
            maxLength: { value: 160, message: 'Usa hasta 160 caracteres.' },
            validate: v => v.trim().length > 0 || 'Ingresa tu nombre.',
          })}
        />
        {errors.nombre && <small className="axCuentaErrorCampo" role="alert">{errors.nombre.message}</small>}
      </div>

      <div className="axCuentaCampo">
        <label htmlFor="ax-perfil-email">Correo electrónico</label>
        <input
          id="ax-perfil-email"
          type="email"
          autoComplete="email"
          aria-invalid={Boolean(errors.email)}
          {...register('email', {
            required: 'Ingresa tu correo.',
            maxLength: { value: 254, message: 'Usa hasta 254 caracteres.' },
            pattern: { value: /^[^\s@]+@[^\s@]+\.[^\s@]+$/, message: 'Ingresa un correo válido.' },
          })}
        />
        {errors.email && <small className="axCuentaErrorCampo" role="alert">{errors.email.message}</small>}
      </div>

      {errorGeneral && <p className="axCuentaErrorGeneral" role="alert">{errorGeneral}</p>}

      <hr className="axDocModalDivisor" />
      <div className="axDocModalAcciones">
        <button type="button" className="docenteBoton secundario" onClick={solicitarCerrar} disabled={isSubmitting}>
          Cancelar
        </button>
        <button type="submit" className="docenteBoton" disabled={isSubmitting || !hayCambios || !valoresValidos} aria-busy={isSubmitting || undefined}>
          {isSubmitting ? 'Guardando…' : 'Guardar cambios'}
        </button>
      </div>
    </form>
  </dialog>, document.body)}{modalSalida}</>
}

export function ModalCambiarPasswordDocente({
  onCerrar,
}: {
  onCerrar: () => void
}) {
  const { notificar } = useNotificaciones()
  const ref = useDialogoModal(true)
  const { register, handleSubmit, getValues, setError, reset, control, formState: { errors, isSubmitting } } = useForm<DatosPassword>({ mode: 'onChange' })
  const [errorGeneral, setErrorGeneral] = useState('')
  const [verActual, setVerActual] = useState(false)
  const [verNueva, setVerNueva] = useState(false)
  const [verConfirmar, setVerConfirmar] = useState(false)
  const valores = useWatch({ control })
  const hayCambios = Boolean(valores.passwordActual || valores.passwordNueva || valores.confirmar)
  const passwordValido = Boolean(valores.passwordActual && (valores.passwordNueva?.length ?? 0) >= 12
    && valores.confirmar === valores.passwordNueva
    && new TextEncoder().encode(valores.passwordActual).length <= 72
    && new TextEncoder().encode(valores.passwordNueva ?? '').length <= 72)
  const { solicitarCerrar, modalSalida } = useSalidaCuenta(hayCambios, isSubmitting, onCerrar)

  const maximoBytes = (valor: string) =>
    new TextEncoder().encode(valor).length <= 72 || 'Usa una contraseña de hasta 72 bytes UTF-8.'

  async function enviar(datos: DatosPassword) {
    setErrorGeneral('')
    try {
      await api('/api/me/password', {
        method: 'PATCH',
        body: JSON.stringify({
          passwordActual: datos.passwordActual,
          passwordNueva: datos.passwordNueva,
        }),
      })
      reset()
      onCerrar()
      notificar({ tipo: 'exito', mensaje: 'Contraseña actualizada correctamente.' })
    } catch (fallo) {
      if (fallo instanceof ApiError && fallo.status === 400) {
        setError('passwordActual', { message: fallo.problema.detail || 'Revisa tu contraseña actual.' })
        return
      }
      setErrorGeneral(textoError(fallo))
    }
  }

  return <>{createPortal(<dialog
    ref={ref}
    className="cursosDialogo editorCurso079 axDocModal axCuentaModal"
    aria-labelledby="axCambiarPasswordTitulo"
    onCancel={evento => { evento.preventDefault(); solicitarCerrar() }}
    onMouseDown={evento => { if (evento.target === evento.currentTarget) solicitarCerrar() }}
  >
    <div className="axDocModalTop">
      <span className="axDocModalIcono cian" aria-hidden="true">
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
          <rect x="4" y="11" width="16" height="10" rx="2" />
          <path d="M8 11V7a4 4 0 0 1 8 0v4" />
        </svg>
      </span>
      <button type="button" className="axDocModalCerrar" onClick={solicitarCerrar} disabled={isSubmitting} aria-label="Cerrar ventana">×</button>
    </div>

    <h2 id="axCambiarPasswordTitulo" className="axDocModalTitulo">Cambiar contraseña</h2>
    <p className="axDocModalMensaje">Confirma tu contraseña actual y define una nueva de al menos 12 caracteres.</p>

    <form className="axCuentaModalForm" onSubmit={handleSubmit(enviar)} noValidate>
      <div className="axCuentaCampo">
        <label htmlFor="ax-pass-actual">Contraseña actual</label>
        <div className="axCuentaPassWrap">
          <input
            id="ax-pass-actual"
            type={verActual ? 'text' : 'password'}
            autoFocus
            autoComplete="current-password"
            aria-invalid={Boolean(errors.passwordActual)}
            {...register('passwordActual', {
              required: 'Ingresa tu contraseña actual.',
              validate: maximoBytes,
            })}
          />
          <button
            type="button"
            className="axCuentaPassToggle"
            aria-label={verActual ? 'Ocultar contraseña actual' : 'Mostrar contraseña actual'}
            aria-pressed={verActual}
            onClick={() => setVerActual(v => !v)}
          >
            <IconoOjo visible={verActual} />
          </button>
        </div>
        {errors.passwordActual && <small className="axCuentaErrorCampo" role="alert">{errors.passwordActual.message}</small>}
      </div>

      <div className="axCuentaCampo">
        <label htmlFor="ax-pass-nueva">Nueva contraseña</label>
        <div className="axCuentaPassWrap">
          <input
            id="ax-pass-nueva"
            type={verNueva ? 'text' : 'password'}
            autoComplete="new-password"
            aria-invalid={Boolean(errors.passwordNueva)}
            {...register('passwordNueva', {
              required: 'Ingresa tu nueva contraseña.',
              minLength: { value: 12, message: 'Usa al menos 12 caracteres.' },
              validate: maximoBytes,
            })}
          />
          <button
            type="button"
            className="axCuentaPassToggle"
            aria-label={verNueva ? 'Ocultar nueva contraseña' : 'Mostrar nueva contraseña'}
            aria-pressed={verNueva}
            onClick={() => setVerNueva(v => !v)}
          >
            <IconoOjo visible={verNueva} />
          </button>
        </div>
        {errors.passwordNueva && <small className="axCuentaErrorCampo" role="alert">{errors.passwordNueva.message}</small>}
      </div>

      <div className="axCuentaCampo">
        <label htmlFor="ax-pass-confirmar">Confirmar nueva contraseña</label>
        <div className="axCuentaPassWrap">
          <input
            id="ax-pass-confirmar"
            type={verConfirmar ? 'text' : 'password'}
            autoComplete="new-password"
            aria-invalid={Boolean(errors.confirmar)}
            {...register('confirmar', {
              required: 'Confirma tu nueva contraseña.',
              validate: valor => valor === getValues('passwordNueva') || 'Las contraseñas no coinciden.',
            })}
          />
          <button
            type="button"
            className="axCuentaPassToggle"
            aria-label={verConfirmar ? 'Ocultar confirmación de contraseña' : 'Mostrar confirmación de contraseña'}
            aria-pressed={verConfirmar}
            onClick={() => setVerConfirmar(v => !v)}
          >
            <IconoOjo visible={verConfirmar} />
          </button>
        </div>
        {errors.confirmar && <small className="axCuentaErrorCampo" role="alert">{errors.confirmar.message}</small>}
      </div>

      {errorGeneral && <p className="axCuentaErrorGeneral" role="alert">{errorGeneral}</p>}

      <hr className="axDocModalDivisor" />
      <div className="axDocModalAcciones">
        <button type="button" className="docenteBoton secundario" onClick={solicitarCerrar} disabled={isSubmitting}>
          Cancelar
        </button>
        <button type="submit" className="docenteBoton" disabled={isSubmitting || !passwordValido} aria-busy={isSubmitting || undefined}>
          {isSubmitting ? 'Guardando…' : 'Guardar contraseña'}
        </button>
      </div>
    </form>
  </dialog>, document.body)}{modalSalida}</>
}

export function ModalCerrarSesionDocente({
  abierto,
  onCerrar,
  onConfirmar,
}: {
  abierto: boolean
  onCerrar: () => void
  onConfirmar: () => void | Promise<void>
}) {
  const [cerrando, setCerrando] = useState(false)
  const [error, setError] = useState('')

  if (!abierto) return null

  async function confirmarSalida() {
    setError('')
    setCerrando(true)
    try {
      await onConfirmar()
    } catch (fallo) {
      setError(textoError(fallo))
      setCerrando(false)
    }
  }

  return <ModalCerrarSesion abierto={abierto} cerrando={cerrando} error={error} onCerrar={onCerrar} onConfirmar={() => void confirmarSalida()} />
}

function resolverBadgeSolicitud(solicitud: SolicitudDocente | null, esDocente: boolean): {
  etiqueta: string
  tono: 'verde' | 'ambar' | 'violeta' | 'rojo'
} {
  if (!solicitud) {
    return { etiqueta: esDocente ? 'Habilitado' : 'Sin solicitud', tono: esDocente ? 'verde' : 'ambar' }
  }
  if (solicitud.estado === 'APROBADA') {
    return esDocente
      ? { etiqueta: 'Aprobada', tono: 'verde' }
      : { etiqueta: 'Aprobada sin rol vigente', tono: 'ambar' }
  }
  if (solicitud.estado === 'PENDIENTE') {
    return { etiqueta: 'Pendiente', tono: 'ambar' }
  }
  if (solicitud.estado === 'CORRECCION_SOLICITADA') {
    return { etiqueta: 'Corrección solicitada', tono: 'violeta' }
  }
  return { etiqueta: 'Rechazada', tono: 'rojo' }
}

export function ModalMiSolicitudDocente({
  abierto,
  solicitud,
  esDocente,
  onCerrar,
}: {
  abierto: boolean
  solicitud: SolicitudDocente | null
  esDocente: boolean
  onCerrar: () => void
}) {
  const ref = useDialogoModal(abierto)

  if (!abierto) return null

  const badge = resolverBadgeSolicitud(solicitud, esDocente)
  const observacion = solicitud?.motivoDecision?.trim() || null

  return createPortal(<dialog
    ref={ref}
    className="cursosDialogo editorCurso079 axDocModal axCuentaModal axSolicitudModal"
    aria-labelledby="axMiSolicitudModalTitulo"
    onCancel={evento => { evento.preventDefault(); onCerrar() }}
    onMouseDown={evento => { if (evento.target === evento.currentTarget) onCerrar() }}
  >
    <div className="axDocModalTop">
      <span className="axDocModalIcono violeta" aria-hidden="true">
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
          <path d="M14 2H7a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7z" />
          <path d="M14 2v5h5M9 13h6M9 17h4" />
        </svg>
      </span>
      <button type="button" className="axDocModalCerrar" onClick={onCerrar} aria-label="Cerrar ventana">×</button>
    </div>

    <div className="axSolicitudModalCabeza">
      <h2 id="axMiSolicitudModalTitulo" className="axDocModalTitulo">Mi solicitud docente</h2>
      <span className={`perfilDocEstadoPildora ${badge.tono}`}>{badge.etiqueta}</span>
    </div>

    <div className="axSolicitudModalCuerpo">
      {!solicitud ? (
        <p className="axDocModalMensaje">
          Tu rol docente está vigente en esta cuenta. No existe un expediente previo consultable.
        </p>
      ) : (
        <dl className="axSolicitudModalLista">
          <div className="axSolicitudModalCampo">
            <dt>Institución educativa</dt>
            <dd>{solicitud.institucion}</dd>
          </div>
          <div className="axSolicitudModalCampo">
            <dt>Correo institucional</dt>
            <dd>{solicitud.correoInstitucional}</dd>
          </div>
          <div className="axSolicitudModalCampo">
            <dt>Fecha de envío</dt>
            <dd>{formatearFechaHora(solicitud.creadoEn)}</dd>
          </div>
          {solicitud.decididoEn && (
            <div className="axSolicitudModalCampo">
              <dt>Fecha de revisión</dt>
              <dd>{formatearFechaHora(solicitud.decididoEn)}</dd>
            </div>
          )}
          <div className="axSolicitudModalCampo axSolicitudModalAncho">
            <dt>Motivo de la solicitud</dt>
            <dd>{solicitud.motivo}</dd>
          </div>
          {observacion && (
            <div className="axSolicitudModalCampo axSolicitudModalAncho">
              <dt>Observación administrativa</dt>
              <dd>{observacion}</dd>
            </div>
          )}
        </dl>
      )}
    </div>

    <hr className="axDocModalDivisor" />
    <div className="axDocModalAcciones">
      <button type="button" className="docenteBoton secundario" autoFocus onClick={onCerrar}>
        Cerrar
      </button>
    </div>
  </dialog>, document.body)
}
