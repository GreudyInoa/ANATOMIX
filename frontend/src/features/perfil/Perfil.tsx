import { useEffect, useState, type CSSProperties, type ReactNode } from 'react'
import { useForm } from 'react-hook-form'
import { api, ApiError, type Sesion } from '../../lib/api'
import { CargaDiferida } from '../../components/CargaDiferida'
import fondo from '../../assets/perfil/fondo.png'
import curva from '../../assets/perfil/curva.png'
import avatar from '../../assets/perfil/avatar.png'
import persona from '../../assets/perfil/persona.svg'
import lapiz from '../../assets/perfil/lapiz.png'
import salirIcono from '../../assets/perfil/salir.svg'
import campana from '../../assets/perfil/campana.png'
import usuarioIcono from '../../assets/perfil/usuario.png'
import nombreIcono from '../../assets/perfil/nombre.png'
import correoIcono from '../../assets/perfil/correo.png'
import escudo from '../../assets/perfil/escudo.png'
import candado from '../../assets/perfil/candado.png'
import chevron from '../../assets/perfil/chevron.png'
import privacidad from '../../assets/perfil/privacidad.png'
import docencia from '../../assets/perfil/docencia.svg'
import './perfil.css'

type PerfilOut = { usuarioId: string; nombre: string; email: string; capacidades: string[] }
type DatosPerfil = { nombre: string; email: string }
type DatosPassword = { passwordActual: string; passwordNueva: string; confirmar: string }
type Modal = 'editar' | 'password' | 'password-ok' | 'privacidad' | 'docencia' | 'salir' | null

const mensaje = (error: unknown) => error instanceof Error ? error.message : 'No se pudo completar la operación.'

export function Perfil({ sesion, contexto, estado, ir, salir, actualizarSesion }: {
  sesion: Sesion
  contexto: 'educativo' | 'docente' | 'admin'
  estado?: string | null
  ir: (ruta: string) => void
  salir: () => void
  actualizarSesion: (datos: Pick<Sesion, 'nombre'>) => void
}) {
  const [perfil, setPerfil] = useState<PerfilOut | null>(null)
  const [modal, setModal] = useState<Modal>(null)
  const [errorCarga, setErrorCarga] = useState('')
  const docente = contexto === 'docente'
  const admin = contexto === 'admin'

  useEffect(() => {
    let vigente = true
    api<PerfilOut>('/api/me').then(datos => { if (vigente) setPerfil(datos) })
      .catch(error => { if (vigente && !(error instanceof ApiError && error.status === 401)) setErrorCarga(mensaje(error)) })
    return () => { vigente = false }
  }, [])

  useEffect(() => {
    if (!modal) return
    const cerrar = (evento: KeyboardEvent) => { if (evento.key === 'Escape') setModal(null) }
    addEventListener('keydown', cerrar)
    return () => removeEventListener('keydown', cerrar)
  }, [modal])

  const nombre = perfil?.nombre ?? sesion.nombre
  const accesoDocente = sesion.capacidades.includes('DOCENTE')
  const estadoDocente = accesoDocente ? 'Aprobado y habilitado'
    : estado === 'PENDIENTE' ? 'Solicitud en revisión'
      : estado === 'CORRECCION_SOLICITADA' ? 'Corrección solicitada'
        : estado === 'RECHAZADA' ? 'Solicitud rechazada' : 'Sin aprobación vigente'
  const claseEstado = accesoDocente ? 'estadoAprobado' : estado === 'PENDIENTE' ? 'estadoPendiente'
    : estado === 'CORRECCION_SOLICITADA' || estado === 'RECHAZADA' ? 'estadoRechazado' : 'estadoNeutral'

  return <section className="perfilPagina" aria-labelledby="perfilTitulo" style={{ '--perfil-fondo': `url(${fondo})` } as CSSProperties}>
    <header className="perfilEncabezado">
      <span className="perfilLinea" aria-hidden="true" />
      <div><h1 id="perfilTitulo">{admin ? 'Mi perfil administrativo' : docente ? 'Mi perfil docente' : 'Mi perfil'}</h1><p>Gestiona tu cuenta y tu información personal.</p></div>
      <button type="button" className="perfilAccionSuperior" onClick={() => admin ? ir('/admin') : docente ? ir(accesoDocente ? '/docente' : '/docente/solicitud') : setModal('docencia')}>
        <img src={docencia} alt="" />{admin ? 'Panel administrativo' : docente ? (accesoDocente ? 'Panel docente' : 'Mi solicitud') : 'Solicitar rol docente'} <span aria-hidden="true">→</span>
      </button>
    </header>

    {errorCarga && <p className="perfilError" role="alert">{errorCarga}</p>}
    <div className="perfilGrid">
      <div className="perfilColumnaIdentidad">
        <article className="perfilIdentidad">
          <img className="perfilCurva" src={curva} alt="" />
          <span className="perfilAvatar"><img className="perfilAvatarFondo" src={avatar} alt="" /><img className="perfilAvatarIcono" src={persona} alt="" /></span>
          <h2>{nombre}</h2>
          <span className="perfilInsignia">{admin ? 'Cuenta administrativa' : docente ? (accesoDocente ? 'Cuenta docente aprobada' : 'Experiencia docente') : 'Cuenta personal'}</span>
          <button type="button" className="perfilBotonPrincipal" onClick={() => setModal('editar')}><img src={lapiz} alt="" />Editar perfil</button>
          <button type="button" className="perfilBotonSecundario" onClick={() => setModal('salir')}><img src={salirIcono} alt="" />Cerrar sesión</button>
        </article>
        <article className="perfilPreferencias" aria-describedby="preferenciasEstado">
          <header><span><img src={campana} alt="" /></span><div><h2>Preferencias</h2><p>Personaliza tu experiencia en ANATOMIX.</p></div></header>
          <button type="button" disabled><span><strong>Notificaciones por correo</strong><small id="preferenciasEstado">Próximamente; todavía no se guardan preferencias.</small></span><i>—</i></button>
        </article>
      </div>

      <div className="perfilColumnaCuenta">
        <article className="perfilInformacion">
          <header><span><img src={usuarioIcono} alt="" /></span><div><h2>Información personal</h2><p>Mantén actualizados tus datos de cuenta.</p></div><button type="button" onClick={() => setModal('editar')}><img src={lapiz} alt="" />Guardar cambios</button></header>
          <dl>
            <div><dt>Nombre completo</dt><dd><img src={nombreIcono} alt="" />{nombre}</dd></div>
            <div><dt>Correo electrónico</dt><dd><img src={correoIcono} alt="" />{perfil?.email ?? (errorCarga ? 'No disponible por ahora' : <CargaDiferida>Consultando…</CargaDiferida>)}</dd></div>
            {docente && <div className={`perfilEstadoDocente ${claseEstado}`}><dt>Acceso docente</dt><dd>{estadoDocente} {accesoDocente && <button type="button" className="perfilSolicitudEnlace" onClick={() => ir('/docente/solicitud')}>Ver solicitud</button>}</dd></div>}
          </dl>
        </article>
        <article className="perfilSeguridad">
          <header><span><img src={escudo} alt="" /></span><div><h2>Seguridad de la cuenta</h2><p>Administra la seguridad y la privacidad de tu cuenta.</p></div></header>
          <button type="button" onClick={() => setModal('password')}><span><i><img src={candado} alt="" /></i><span><strong>Cambiar contraseña</strong><small>Actualiza tu contraseña para mantener tu cuenta segura.</small></span></span><img src={chevron} alt="" /></button>
          <button type="button" onClick={() => setModal('privacidad')}><span><i><img src={privacidad} alt="" /></i><span><strong>Privacidad</strong><small>Controla cómo se utiliza y protege tu información.</small></span></span><img src={chevron} alt="" /></button>
        </article>
      </div>
    </div>

    {modal === 'editar' && perfil && <EditarPerfil perfil={perfil} cerrar={() => setModal(null)} guardar={datos => { setPerfil(datos); actualizarSesion(datos); setModal(null) }} />}
    {modal === 'password' && <CambiarPassword cerrar={() => setModal(null)} completado={() => setModal('password-ok')} />}
    {modal === 'password-ok' && <ModalInformativo titulo="Contraseña actualizada" detalle="Tu nueva contraseña ya está activa. Esta sesión permanece abierta." aceptar={() => setModal(null)} />}
    {modal === 'privacidad' && <ModalInformativo titulo="Privacidad" detalle="La consulta y eliminación de datos todavía no están disponibles. No se realizó ningún cambio en tu cuenta." aceptar={() => setModal(null)} />}
    {modal === 'docencia' && <ModalInformativo titulo="Acceso docente" detalle="Para solicitar o usar el espacio docente, cierra sesión y vuelve a ingresar seleccionando Docente. Tu experiencia no cambiará automáticamente." aceptar={() => setModal(null)} secundario={{ etiqueta: 'Cerrar sesión', accion: () => setModal('salir') }} />}
    {modal === 'salir' && <ConfirmarSalida cerrar={() => setModal(null)} confirmar={salir} />}
  </section>
}

function EditarPerfil({ perfil, cerrar, guardar }: { perfil: PerfilOut; cerrar: () => void; guardar: (perfil: PerfilOut) => void }) {
  const { register, handleSubmit, setError, formState: { errors, isSubmitting } } = useForm<DatosPerfil>({ defaultValues: { nombre: perfil.nombre, email: perfil.email } })
  const [error, setMensaje] = useState('')
  async function enviar(datos: DatosPerfil) {
    setMensaje('')
    try { guardar(await api<PerfilOut>('/api/me', { method: 'PUT', body: JSON.stringify(datos) })) }
    catch (fallo) {
      if (fallo instanceof ApiError) fallo.problema.fieldErrors?.forEach(campo => { if (campo.field === 'nombre' || campo.field === 'email') setError(campo.field, { message: campo.message }) })
      if (fallo instanceof ApiError && fallo.status === 409) setError('email', { message: 'El correo ya está registrado o no está disponible.' })
      else setMensaje(mensaje(fallo))
    }
  }
  return <ModalBase titulo="Editar información personal" cerrar={cerrar} clase="perfilModalEditar">
    <form onSubmit={handleSubmit(enviar)} noValidate>
      <label>Nombre completo<input autoFocus autoComplete="name" {...register('nombre', { required: 'Ingresa tu nombre.', maxLength: { value: 160, message: 'Usa hasta 160 caracteres.' } })} />{errors.nombre && <small role="alert">{errors.nombre.message}</small>}</label>
      <label>Correo electrónico<input type="email" autoComplete="email" {...register('email', { required: 'Ingresa tu correo.', maxLength: { value: 254, message: 'Usa hasta 254 caracteres.' }, pattern: { value: /^[^\s@]+@[^\s@]+\.[^\s@]+$/, message: 'Ingresa un correo válido.' } })} />{errors.email && <small role="alert">{errors.email.message}</small>}</label>
      {error && <p className="perfilModalError" role="alert">{error}</p>}
      <div className="perfilModalAcciones"><button type="button" onClick={cerrar}>Cancelar</button><button className="primario" disabled={isSubmitting}>{isSubmitting ? 'Guardando…' : 'Guardar cambios'}</button></div>
    </form>
  </ModalBase>
}

function CambiarPassword({ cerrar, completado }: { cerrar: () => void; completado: () => void }) {
  const { register, handleSubmit, getValues, setError, reset, formState: { errors, isSubmitting } } = useForm<DatosPassword>()
  const [error, setMensaje] = useState('')
  async function enviar(datos: DatosPassword) {
    setMensaje('')
    try { await api('/api/me/password', { method: 'PATCH', body: JSON.stringify({ passwordActual: datos.passwordActual, passwordNueva: datos.passwordNueva }) }); reset(); completado() }
    catch (fallo) {
      if (fallo instanceof ApiError && fallo.status === 400) setError('passwordActual', { message: fallo.problema.detail || 'Revisa la contraseña actual.' })
      else setMensaje(mensaje(fallo))
    }
  }
  const maximo = (valor: string) => new TextEncoder().encode(valor).length <= 72 || 'Usa una contraseña de hasta 72 bytes UTF-8.'
  return <ModalBase titulo="Cambiar contraseña" cerrar={cerrar} clase="perfilModalPassword">
    <p>Confirma tu contraseña actual y crea una nueva.</p>
    <form onSubmit={handleSubmit(enviar)} noValidate>
      <label>Contraseña actual<input autoFocus type="password" autoComplete="current-password" {...register('passwordActual', { required: 'Ingresa tu contraseña actual.', validate: maximo })} />{errors.passwordActual && <small role="alert">{errors.passwordActual.message}</small>}</label>
      <label>Nueva contraseña<input type="password" autoComplete="new-password" {...register('passwordNueva', { required: 'Ingresa tu nueva contraseña.', minLength: { value: 12, message: 'Usa al menos 12 caracteres.' }, validate: maximo })} />{errors.passwordNueva && <small role="alert">{errors.passwordNueva.message}</small>}</label>
      <label>Confirmar nueva contraseña<input type="password" autoComplete="new-password" {...register('confirmar', { required: 'Confirma tu nueva contraseña.', validate: valor => valor === getValues('passwordNueva') || 'Las contraseñas no coinciden.' })} />{errors.confirmar && <small role="alert">{errors.confirmar.message}</small>}</label>
      <aside>Usa al menos 12 caracteres. La contraseña no se muestra ni se almacena en el navegador.</aside>
      {error && <p className="perfilModalError" role="alert">{error}</p>}
      <div className="perfilModalAcciones"><button type="button" onClick={cerrar}>Cancelar</button><button className="primario" disabled={isSubmitting}>{isSubmitting ? 'Guardando…' : 'Guardar nueva contraseña'}</button></div>
    </form>
  </ModalBase>
}

function ModalBase({ titulo, cerrar, clase = '', children }: { titulo: string; cerrar: () => void; clase?: string; children: ReactNode }) {
  useEffect(() => {
    // Bloquea el scroll de la página, enfoca el modal si nada dentro tomó el foco y devuelve el foco al cerrar.
    const previo = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const overflowPrevio = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const dialogo = document.querySelector<HTMLElement>('.perfilModal')
    if (dialogo && !dialogo.contains(document.activeElement)) dialogo.querySelector<HTMLElement>('input, button:not(.perfilModalCerrar)')?.focus()
    return () => {
      document.body.style.overflow = overflowPrevio
      if (previo && previo.isConnected) previo.focus()
    }
  }, [])
  return <div className="perfilModalCapa" role="presentation" onMouseDown={evento => { if (evento.target === evento.currentTarget) cerrar() }}><section className={`perfilModal ${clase}`} role="dialog" aria-modal="true" aria-labelledby="perfilModalTitulo"><button type="button" className="perfilModalCerrar" aria-label="Cerrar" onClick={cerrar}>×</button><h2 id="perfilModalTitulo">{titulo}</h2>{children}</section></div>
}

function ModalInformativo({ titulo, detalle, aceptar, secundario }: { titulo: string; detalle: string; aceptar: () => void; secundario?: { etiqueta: string; accion: () => void } }) {
  return <ModalBase titulo={titulo} cerrar={aceptar} clase="perfilModalInformativo"><span className="perfilModalExito" aria-hidden="true">✓</span><p>{detalle}</p><div className="perfilModalAcciones">{secundario && <button type="button" onClick={secundario.accion}>{secundario.etiqueta}</button>}<button type="button" className="primario" autoFocus onClick={aceptar}>Entendido</button></div></ModalBase>
}

function ConfirmarSalida({ cerrar, confirmar }: { cerrar: () => void; confirmar: () => void | Promise<void> }) {
  const [error, setError] = useState('')
  const [cerrando, setCerrando] = useState(false)
  async function salir() {
    setError('')
    setCerrando(true)
    try { await confirmar() }
    catch (fallo) { setError(mensaje(fallo)); setCerrando(false) }
  }
  return <ModalBase titulo="¿Cerrar sesión?" cerrar={cerrar} clase="perfilModalInformativo"><span className="perfilModalExito perfilModalSalida" aria-hidden="true"><img src={salirIcono} alt="" /></span><p>Tu sesión actual finalizará y tendrás que identificarte nuevamente para entrar.</p>{error && <p className="perfilModalError" role="alert">{error}</p>}<div className="perfilModalAcciones"><button type="button" autoFocus onClick={cerrar} disabled={cerrando}>Cancelar</button><button type="button" className="primario" onClick={salir} disabled={cerrando}>{cerrando ? 'Cerrando…' : 'Cerrar sesión'}</button></div></ModalBase>
}
