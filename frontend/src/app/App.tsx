import './como-funciona.css'
import { lazy, Suspense, useEffect, useRef, useState, type ReactNode } from 'react'
import { useForm } from 'react-hook-form'
import { api, ApiError, borrarCsrf, EVENTO_SESION_EXPIRADA, type Sesion } from '../lib/api'
import curvasPortada from '../assets/portada/curvas-luminosas.svg'
import anatomiaPortada from '../assets/portada/hero-anatomy.png'
import luzPortada from '../assets/portada/luz-ambiental.svg'
import isotipoAnatomix from '../assets/portada/isotipo-anatomix.svg'
import ambienteMagentaLogin from '../assets/login/ambiente-magenta.svg'
import ambienteVioletaLogin from '../assets/login/ambiente-violeta.svg'
import curvaDerechaHaloLogin from '../assets/login/curva-derecha-halo.svg'
import curvaDerechaLuzLogin from '../assets/login/curva-derecha-luz.svg'
import curvaIzquierdaHaloLogin from '../assets/login/curva-izquierda-halo.svg'
import curvaIzquierdaLuzLogin from '../assets/login/curva-izquierda-luz.svg'
import curvaSuperiorLogin from '../assets/login/curva-superior.svg'
import isotipoLogin from '../assets/login/isotipo-anatomix.svg'
import registroLogin from '../assets/login/registro.svg'
import usuarioLogin from '../assets/login/usuario.svg'
import { Catalogo } from '../features/catalogo/Catalogo'
import { PerfilBoton } from '../components/PerfilMenu'
import { MarcaNavbar } from '../components/MarcaNavbar'
import { NavbarEstudiante, NavbarPublicaEstudiante } from '../components/NavbarEstudiante'
import { Perfil } from '../features/perfil/Perfil'
import { EspacioDocente } from '../features/docente/Docente'
import { BibliotecaActividades } from '../features/docente/BibliotecaActividades'
import { UnirseCurso } from '../features/estudiantes/InvitacionEstudiante'
import { MisCursosEstudiante } from '../features/estudiantes/MisCursosEstudiante'
import { CursoEstudianteVista } from '../features/estudiantes/CursoEstudianteVista'
import { MisApuntes } from '../features/apuntes/MisApuntes'
import { ActividadesGenerales } from '../features/evaluaciones/ActividadesGenerales'
import { EvaluacionRunner } from '../features/evaluaciones/EvaluacionRunner'
import { PracticaUnificadaRunner } from '../features/evaluaciones/PracticaUnificadaRunner'
import { PanelAdmin } from '../features/admin/AdminPanel'
import './login.css'
import './registro.css'
const Explorador = lazy(() => import('../features/explorador/Explorador').then(modulo => ({ default: modulo.Explorador })))

function useRuta() {
  const [ubicacion, setUbicacion] = useState(() => ({ ruta: location.pathname, query: location.search }))
  useEffect(() => {
    const cambio = () => {
      if (!['/login', '/registro'].includes(location.pathname)) sessionStorage.removeItem('anatomix-retorno')
      setUbicacion({ ruta: location.pathname, query: location.search })
    }
    addEventListener('popstate', cambio)
    return () => removeEventListener('popstate', cambio)
  }, [])
  function ir(destino: string) {
    const url = new URL(destino, location.origin)
    if (['/login', '/registro'].includes(ubicacion.ruta) && !['/login', '/registro'].includes(url.pathname)) {
      sessionStorage.removeItem('anatomix-retorno')
    }
    history.pushState(null, '', `${url.pathname}${url.search}`)
    setUbicacion({ ruta: url.pathname, query: url.search })
    scrollTo(0, 0)
  }
  function reemplazar(destino: string) {
    const url = new URL(destino, location.origin)
    history.replaceState(null, '', `${url.pathname}${url.search}`)
    setUbicacion({ ruta: url.pathname, query: url.search })
    scrollTo(0, 0)
  }
  return { ruta: ubicacion.ruta, query: ubicacion.query, ir, reemplazar }
}
function Enlace({ a, ir, children, className = '' }: { a: string; ir: (a: string) => void; children: ReactNode; className?: string }) {
  return <a href={a} className={className} onClick={e => { if (!e.ctrlKey && !e.metaKey) { e.preventDefault(); ir(a) } }}>{children}</a>
}
function Redireccion({ destino, reemplazar }: { destino: string; reemplazar: (a: string) => void }) {
  useEffect(() => { reemplazar(destino) }, [destino, reemplazar])
  return <section className="panel" role="status">Abriendo la experiencia seleccionada…</section>
}
const mensaje = (error: unknown) => error instanceof Error ? error.message : 'No se pudo completar la operación.'
const retornoValido = (ruta: string) => /^\/(catalogo|explorador\/ojo|mis-cursos|apuntes|unirse(?:\/[A-Za-z0-9-]{4,32})?|cursos\/[0-9a-f-]{36}(?:\/practica|\/examen)?|actividades\/[0-9a-f-]{36})$/.test(ruta) ? ruta : '/catalogo'
const avisar = (texto: string) => dispatchEvent(new CustomEvent('anatomix:aviso', { detail: texto }))
export type Experiencia = 'educativa' | 'docente'
const CLAVE_EXPERIENCIA = 'anatomix-experiencia'
const experienciaGuardada = (): Experiencia | null => {
  const valor = sessionStorage.getItem(CLAVE_EXPERIENCIA)
  return valor === 'educativa' || valor === 'docente' ? valor : null
}

export function App() {
  const { ruta, query, ir, reemplazar } = useRuta()
  const [sesion, setSesion] = useState<Sesion | null>(null)
  const [experiencia, setExperiencia] = useState<Experiencia | null>(experienciaGuardada)
  const [cargando, setCargando] = useState(true)
  const [aviso, setAviso] = useState('')
  const [expiracion, setExpiracion] = useState<{ mensaje: string; perfil: 'ESTUDIANTE' | 'DOCENTE' } | null>(null)
  const sesionActual = useRef<Sesion | null>(null)
  const experienciaActual = useRef<Experiencia | null>(null)
  sesionActual.current = sesion
  experienciaActual.current = experiencia
  useEffect(() => { if (expiracion && ruta !== '/login') setExpiracion(null) }, [expiracion, ruta])
  useEffect(() => {
    // Limpieza centralizada ante un 401 real de cualquier solicitud autenticada. Sin sesión local no hay nada que limpiar (evita bucles).
    const expirada = () => {
      if (!sesionActual.current) return
      const modo = experienciaActual.current
      borrarCsrf()
      sessionStorage.removeItem(CLAVE_EXPERIENCIA)
      if (modo !== 'docente') sessionStorage.setItem('anatomix-retorno', retornoValido(location.pathname))
      else sessionStorage.removeItem('anatomix-retorno')
      setAviso('')
      setExperiencia(null)
      setSesion(null)
      setExpiracion({ mensaje: 'Tu sesión expiró o ya no es válida. Inicia sesión nuevamente para continuar.', perfil: modo === 'docente' ? 'DOCENTE' : 'ESTUDIANTE' })
      history.replaceState(null, '', '/login')
      dispatchEvent(new PopStateEvent('popstate'))
    }
    addEventListener(EVENTO_SESION_EXPIRADA, expirada)
    return () => removeEventListener(EVENTO_SESION_EXPIRADA, expirada)
  }, [])
  useEffect(() => { api<Sesion>('/api/auth/me').then(datos => { setSesion(datos); if (!experienciaGuardada()) { sessionStorage.setItem(CLAVE_EXPERIENCIA, 'educativa'); setExperiencia('educativa') } }).catch(() => { sessionStorage.removeItem(CLAVE_EXPERIENCIA); setExperiencia(null); setSesion(null) }).finally(() => setCargando(false)) }, [])
  useEffect(() => { const recibir = (evento: Event) => setAviso((evento as CustomEvent<string>).detail); addEventListener('anatomix:aviso', recibir); return () => removeEventListener('anatomix:aviso', recibir) }, [])
  function acceso(destino: string) { sessionStorage.setItem('anatomix-retorno', retornoValido(destino)); ir('/login') }
  async function salir() {
    await api('/api/auth/logout', { method: 'POST' })
    borrarCsrf()
    sessionStorage.clear()
    setAviso('')
    setExperiencia(null)
    setSesion(null)
    reemplazar('/')
  }
  function completarAcceso(datos: Sesion, modo: Experiencia) {
    setExpiracion(null)
    sessionStorage.setItem(CLAVE_EXPERIENCIA, modo)
    setExperiencia(modo)
    setSesion(datos)
  }
  function actualizarSesion(datos: Pick<Sesion, 'nombre'>) {
    setSesion(actual => actual ? { ...actual, nombre: datos.nombre } : actual)
  }
  const esDocente = sesion?.capacidades.includes('DOCENTE')
  const esAdmin = sesion?.capacidades.includes('ADMIN')
  const esRutaAdmin = ruta === '/admin' || [
    '/admin/solicitudes',
    '/admin/actividades',
    '/admin/videos',
    '/admin/papelera',
    '/admin/auditoria',
    '/admin/usuarios',
    '/admin/catalogo',
    '/admin/perfil',
  ].includes(ruta)
  const esRutaEspacioDocente = ['/docente', '/docente/perfil', '/docente/solicitud', '/docente/cursos', '/docente/actividades', '/docente/estudiantes', '/docente/papelera', '/solicitar-docencia'].includes(ruta)
    || /^\/docente\/cursos\/[0-9a-f-]{36}\/(invitar|participantes)$/.test(ruta)
  const esRutaEducativaPrivada = ruta === '/perfil' || ruta === '/explorador/ojo' || ruta === '/actividades'
    || ruta === '/mis-cursos'
    || ruta === '/apuntes'
    || /^\/cursos\/[0-9a-f-]{36}$/.test(ruta)
    || /^\/cursos\/[0-9a-f-]{36}\/practica$/.test(ruta)
    || /^\/cursos\/[0-9a-f-]{36}\/practicas\/[0-9a-f-]{36}$/.test(ruta)
    || /^\/cursos\/[0-9a-f-]{36}\/examen$/.test(ruta)
    || /^\/actividades\/[0-9a-f-]{36}$/.test(ruta)
  const coincidenciaUnirse = /^\/unirse(?:\/([A-Za-z0-9-]{1,64}))?$/.exec(ruta)
  const coincidenciaCursoEstudiante = /^\/cursos\/([0-9a-f-]{36})$/.exec(ruta)
  const coincidenciaPracticaUnificada = /^\/cursos\/([0-9a-f-]{36})\/practica$/.exec(ruta)
  const coincidenciaPracticaCurso = /^\/cursos\/([0-9a-f-]{36})\/practicas\/([0-9a-f-]{36})$/.exec(ruta)
  const coincidenciaExamenCurso = /^\/cursos\/([0-9a-f-]{36})\/examen$/.exec(ruta)
  const coincidenciaActividadGeneral = /^\/actividades\/([0-9a-f-]{36})$/.exec(ruta)
  const resultadoQueryId = new URLSearchParams(query).get('resultado')
  const inicioExperiencia = esAdmin ? '/admin'
    : experiencia === 'docente' ? (esDocente ? '/docente' : '/docente/solicitud') : '/catalogo'
  const rutaPublicaDeAcceso = ruta === '/' || ruta === '/login' || ruta === '/registro'
  const destinoIncompatible = sesion ? (
    rutaPublicaDeAcceso ? inicioExperiencia
      : esAdmin && !esRutaAdmin && ruta !== '/500' ? '/admin'
        : !esAdmin && experiencia === 'docente' && (ruta === '/catalogo' || esRutaEducativaPrivada) ? inicioExperiencia
          : !esAdmin && experiencia !== 'docente' && (esRutaEspacioDocente || ruta.startsWith('/docente/')) ? '/catalogo'
            : null
  ) : null
  let contenido: ReactNode
  if (cargando) contenido = <section className="panel" role="status">Comprobando sesión…</section>
  else if (destinoIncompatible) contenido = <Redireccion destino={destinoIncompatible} reemplazar={reemplazar} />
  else if (ruta === '/') contenido = <Portada ir={ir} />
  else if (ruta === '/como-funciona') contenido = <ComoFunciona ir={ir} />
  else if (ruta === '/catalogo') contenido = <Catalogo ir={ir} sesion={sesion} acceso={acceso} salir={salir} />
  else if (ruta === '/perfil') contenido = sesion ? <Perfil sesion={sesion} contexto="educativo" ir={ir} salir={salir} actualizarSesion={actualizarSesion} /> : <AccesoRequerido destino="/catalogo" acceso={acceso} ir={ir} />
  else if (ruta === '/login' || ruta === '/registro') contenido = <Acceso key={ruta} registro={ruta === '/registro'} ir={ir} entrar={completarAcceso} expiracion={expiracion} />
  else if (ruta === '/explorador/ojo') contenido = sesion ? <Suspense fallback={<section className="panel" role="status">Preparando explorador…</section>}><Explorador ir={ir} /></Suspense> : <AccesoRequerido destino={ruta} acceso={acceso} ir={ir} />
  else if (coincidenciaUnirse) contenido = <UnirseCurso codigoUrl={coincidenciaUnirse[1]} sesion={sesion} experiencia={experiencia} ir={ir} acceso={acceso} salir={salir} avisar={avisar} />
  else if (ruta === '/mis-cursos') contenido = sesion ? <MisCursosEstudiante ir={ir} /> : <AccesoRequerido destino="/mis-cursos" acceso={acceso} ir={ir} />
  else if (ruta === '/apuntes') contenido = sesion ? <MisApuntes /> : <AccesoRequerido destino="/apuntes" acceso={acceso} ir={ir} />
  else if (coincidenciaCursoEstudiante) contenido = sesion ? <CursoEstudianteVista cursoId={coincidenciaCursoEstudiante[1]} ir={ir} /> : <AccesoRequerido destino={ruta} acceso={acceso} ir={ir} />
  else if (coincidenciaPracticaUnificada) contenido = sesion ? <PracticaUnificadaRunner cursoId={coincidenciaPracticaUnificada[1]} resultadoInicialId={resultadoQueryId} ir={ir} /> : <AccesoRequerido destino={`/cursos/${coincidenciaPracticaUnificada[1]}/practica`} acceso={acceso} ir={ir} />
  else if (coincidenciaPracticaCurso) contenido = sesion ? <Redireccion destino={`/cursos/${coincidenciaPracticaCurso[1]}/practica`} reemplazar={reemplazar} /> : <AccesoRequerido destino={`/cursos/${coincidenciaPracticaCurso[1]}/practica`} acceso={acceso} ir={ir} />
  else if (coincidenciaExamenCurso) contenido = sesion ? <EvaluacionRunner modo="examen_curso" cursoId={coincidenciaExamenCurso[1]} resultadoInicialId={resultadoQueryId} ir={ir} /> : <AccesoRequerido destino={`/cursos/${coincidenciaExamenCurso[1]}`} acceso={acceso} ir={ir} />
  else if (ruta === '/actividades') contenido = sesion ? <ActividadesGenerales ir={ir} /> : <AccesoRequerido destino="/catalogo" acceso={acceso} ir={ir} />
  else if (coincidenciaActividadGeneral) contenido = sesion ? <EvaluacionRunner modo="publica" actividadId={coincidenciaActividadGeneral[1]} resultadoInicialId={resultadoQueryId} ir={ir} /> : <AccesoRequerido destino={ruta} acceso={acceso} ir={ir} />
  else if (esRutaEspacioDocente) contenido = sesion
    ? <EspacioDocente ruta={ruta} sesion={sesion} ir={ir} salir={salir} actualizarSesion={actualizarSesion} actividades={esDocente && ruta === '/docente/actividades' ? <BibliotecaActividades /> : undefined} />
    : <AccesoRequerido destino="/catalogo" acceso={acceso} ir={ir} />
  else if (ruta === '/docente/actividades/nueva'
    || /^\/docente\/actividades\/[0-9a-f-]{36}$/.test(ruta)
    || /^\/docente\/actividades\/[0-9a-f-]{36}\/editar$/.test(ruta)) contenido = esDocente
    ? <Redireccion destino="/docente/actividades" reemplazar={reemplazar} />
    : <SinPermiso />
  else if (esRutaAdmin || ruta.startsWith('/admin/')) contenido = sesion
    ? (esAdmin ? <PanelAdmin ruta={ruta} sesion={sesion} ir={ir} salir={salir} actualizarSesion={actualizarSesion} /> : <SinPermiso />)
    : <AccesoRequerido destino="/catalogo" acceso={acceso} ir={ir} />
  else if (ruta === '/500') contenido = <ErrorPagina codigo="500" texto="Ocurrió un error. Reintenta en unos momentos." />
  else contenido = <ErrorPagina codigo="404" texto="No encontramos esta página." />
  if (ruta === '/' && !cargando) return <div className="portadaViewport"><a className="saltar" href="#contenido">Saltar al contenido</a><main id="contenido">{contenido}</main></div>
  if (ruta === '/como-funciona' && !cargando) return <div className="comoViewport"><a className="saltar" href="#contenido">Saltar al contenido</a><main id="contenido">{contenido}</main></div>
  if (ruta === '/catalogo' && !cargando) return <div className="catalogoViewport"><a className="saltar" href="#contenido">Saltar al contenido</a>{aviso && <div role="status" className="aviso">{aviso}<button aria-label="Cerrar aviso" onClick={() => setAviso('')}>×</button></div>}<main id="contenido">{contenido}</main></div>
  if (ruta === '/perfil' && sesion) return <div className="perfilEducativo"><NavbarEstudiante ruta={ruta} sesion={sesion} ir={ir} salir={salir} /><main id="contenido">{contenido}</main></div>
  if (['/login', '/registro'].includes(ruta)) return <div className="loginViewport"><a className="saltar" href="#contenido">Saltar al contenido</a><main id="contenido">{contenido}</main></div>
  if (esRutaEspacioDocente && sesion) return <>{contenido}</>
  if ((esRutaAdmin || ruta.startsWith('/admin/')) && sesion && esAdmin) return <>{contenido}</>
  const esVistaEstudiantil = !cargando && !destinoIncompatible && (
    Boolean(coincidenciaUnirse)
    || ruta === '/mis-cursos'
    || ruta === '/apuntes'
    || ruta === '/explorador/ojo'
    || ruta === '/actividades'
    || Boolean(coincidenciaCursoEstudiante)
    || Boolean(coincidenciaPracticaUnificada)
    || Boolean(coincidenciaPracticaCurso)
    || Boolean(coincidenciaExamenCurso)
    || Boolean(coincidenciaActividadGeneral)
  )
  if (esVistaEstudiantil) {
    return <div className="estViewport">
      <a className="saltar" href="#contenido">Saltar al contenido</a>
      {sesion
        ? (experiencia === 'docente'
          ? <header className="catalogoHeader cabeceraAutenticada"><MarcaNavbar destino="/docente" ir={ir} className="catalogoMarca" /><PerfilBoton destino="/docente/perfil" ir={ir} /></header>
          : <NavbarEstudiante ruta={ruta} sesion={sesion} ir={ir} salir={salir} />)
        : <NavbarPublicaEstudiante ir={ir} onLogin={coincidenciaUnirse ? () => acceso(ruta) : undefined} />}
      {aviso && <div role="status" className="estToastGlobal"><span>{aviso}</span><button type="button" aria-label="Cerrar aviso" onClick={() => setAviso('')}>×</button></div>}
      <main id="contenido" className="estMain">{contenido}</main>
    </div>
  }
  return <div className="sitio"><a className="saltar" href="#contenido">Saltar al contenido</a>{sesion
    ? (experiencia === 'docente'
      ? <header className="catalogoHeader cabeceraAutenticada"><MarcaNavbar destino="/docente" ir={ir} className="catalogoMarca" /><PerfilBoton destino="/docente/perfil" ir={ir} /></header>
      : <NavbarEstudiante ruta={ruta} sesion={sesion} ir={ir} salir={salir} />)
    : <NavbarPublicaEstudiante ir={ir} />}
    {aviso && <div role="status" className="aviso">{aviso}<button aria-label="Cerrar aviso" onClick={() => setAviso('')}>×</button></div>}<main id="contenido">{contenido}</main><footer className="pie">ANATOMIX · Aprender anatomía explorando</footer></div>
}
function Portada({ ir }: { ir: (a: string) => void }) {
  return <section className="portadaCanvas relative text-[#f5f7ff]" aria-label="Inicio de ANATOMIX">
    <img className="portadaDecoracion pointer-events-none absolute max-w-none" src={curvasPortada} alt="" />
    <img className="portadaDecoracion pointer-events-none absolute max-w-none" src={luzPortada} alt="" />
    <header className="portadaHeader relative z-10 w-full bg-[#080f2c]" aria-label="Cabecera principal">
      <div className="portadaHeaderInterior mx-auto flex h-full w-full items-center justify-between">
        <Enlace a="/" ir={ir} className="portadaMarca flex items-center text-white no-underline">
          <img className="portadaIsotipo" src={isotipoAnatomix} alt="" />
          <span className="portadaNombre font-bold leading-none">ANATOMIX</span>
        </Enlace>
        <Enlace a="/login" ir={ir} className="portadaBotonPrimario portadaLogin flex items-center justify-center font-semibold no-underline">
          Iniciar sesión
        </Enlace>
      </div>
    </header>
    <div className="portadaHero relative z-[1] mx-auto grid w-full">
      <div className="portadaContenido flex min-w-0 flex-col items-start">
        <div className="portadaCapsula flex items-center justify-center font-semibold">Aprende anatomía en 3D</div>
        <h1 aria-label="Explora el cuerpo humano de forma interactiva" className="portadaTitulo m-0 font-bold">
          <span className="block">Explora el cuerpo</span>
          <span className="block">humano de forma</span>
          <span className="portadaTituloDegradado portadaTituloAcento block">interactiva</span>
        </h1>
        <p className="portadaDescripcion m-0 font-normal text-[#d6daf4]">
          Descubre sus órganos, conoce sus partes y aprende<br />con modelos 3D, videos y actividades breves.
        </p>
        <div className="portadaAcciones flex w-full">
          <Enlace a="/catalogo" ir={ir} className="portadaBotonPrimario portadaExplorar flex items-center justify-center font-semibold no-underline">
            Explorar anatomía <span aria-hidden="true" className="portadaFlecha">→</span>
          </Enlace>
          <button type="button" className="portadaComo flex items-center justify-center font-semibold" onClick={() => ir('/como-funciona')}>
            <span aria-hidden="true" className="portadaPlay">▶</span>Ver cómo funciona
          </button>
        </div>
      </div>
      <div className="portadaReservaTorso pointer-events-none flex" aria-hidden="true">
        <img className="portadaAnatomia max-h-full max-w-full object-contain" src={anatomiaPortada} alt="" />
      </div>
    </div>
  </section>
}
function ComoFunciona({ ir }: { ir: (a: string) => void }) {
  const video = useRef<HTMLVideoElement>(null)
  useEffect(() => {
    const reproductor = video.current
    return () => { reproductor?.pause() }
  }, [])
  return <section className="comoCanvas" aria-labelledby="como-titulo">
    <img className="comoDecoracion" src={curvasPortada} alt="" aria-hidden="true" />
    <img className="comoDecoracion comoDecoracionLuz" src={luzPortada} alt="" aria-hidden="true" />
    <Enlace a="/" ir={ir} className="comoVolver"><span aria-hidden="true">←</span> Volver al inicio</Enlace>
    <Enlace a="/catalogo" ir={ir} className="portadaBotonPrimario comoCta">Comenzar a explorar <span aria-hidden="true">→</span></Enlace>
    <div className="comoContenido">
      <h1 id="como-titulo">El aprendizaje cobra vida</h1>
      <p className="comoSubtitulo">Descubre una nueva manera de explorar el cuerpo humano</p>
      <div className="comoMarcoVideo">
        <video ref={video} className="comoVideo" controls preload="metadata" playsInline src="/media/anatomix-demo.mp4" aria-label="Video promocional de ANATOMIX">Tu navegador no admite video HTML5.</video>
      </div>
    </div>
  </section>
}
function AccesoRequerido({ destino, acceso, ir }: { destino: string; acceso: (a: string) => void; ir: (a: string) => void }) { return <section className="panel centrado"><h1>Acceso requerido</h1><p>Inicia sesión para explorar el ojo o responder actividades.</p><div className="acciones"><button className="boton" onClick={() => acceso(destino)}>Iniciar sesión</button><button className="boton secundario" onClick={() => { sessionStorage.setItem('anatomix-retorno', retornoValido(destino)); ir('/registro') }}>Crear cuenta</button><Enlace a="/catalogo" ir={ir}>Cancelar</Enlace></div></section> }
function MarcoAcceso({ ir, children, ariaLabel, registro = false }: { ir: (a: string) => void; children: ReactNode; ariaLabel: string; registro?: boolean }) {
  return <section className="loginCanvas" aria-label={ariaLabel}>
    <header className="loginHeader">
      <div className="loginHeaderInterior">
        <Enlace a="/" ir={ir} className="loginMarca">
          <img src={isotipoLogin} alt="" />
          <span>ANATOMIX</span>
        </Enlace>
        <nav aria-label="Navegación pública">
          <Enlace a="/" ir={ir}>Inicio</Enlace>
          <Enlace a="/catalogo" ir={ir} className="loginNavActivo">Explorar</Enlace>
        </nav>
      </div>
    </header>
    <div className="loginBody">
      <div className="loginDecoracion" aria-hidden="true">
        <img className="loginAmbienteVioleta" src={ambienteVioletaLogin} alt="" />
        <img className="loginAmbienteMagenta" src={ambienteMagentaLogin} alt="" />
        <img className="loginCurvaSuperior" src={curvaSuperiorLogin} alt="" />
        <img className="loginCurvaIzquierda loginCurvaHalo" src={curvaIzquierdaHaloLogin} alt="" />
        <img className="loginCurvaIzquierda" src={curvaIzquierdaLuzLogin} alt="" />
        <img className="loginCurvaDerecha loginCurvaHalo" src={curvaDerechaHaloLogin} alt="" />
        <img className="loginCurvaDerecha" src={curvaDerechaLuzLogin} alt="" />
      </div>
      <div className={registro ? 'loginLayout registroLayout' : 'loginLayout'}>
        <div className="loginIntroduccion">
          <p className="loginCapsula">ANATOMÍA HUMANA EN 3D</p>
          <h1 aria-label="Tu experiencia de anatomía, a tu ritmo.">
            <span>Tu experiencia de</span>
            <span>anatomía,</span>
            <span className="loginTituloAcento">a tu ritmo.</span>
          </h1>
          <p className="loginDescripcion">Explora el cuerpo humano, descubre cómo funcionan sus órganos y sistemas y aprende de forma interactiva en 3D.</p>
          <span className="loginLinea" aria-hidden="true" />
        </div>
        {children}
      </div>
    </div>
  </section>
}

type DatosAcceso = { nombre: string; email: string; password: string; confirmarPassword: string }

function Acceso({ registro, ir, entrar, expiracion }: { registro: boolean; ir: (a: string) => void; entrar: (s: Sesion, modo: Experiencia) => void; expiracion: { mensaje: string; perfil: 'ESTUDIANTE' | 'DOCENTE' } | null }) {
  const { register, handleSubmit, formState: { errors, isSubmitting }, setError, getValues, reset } = useForm<DatosAcceso>({ defaultValues: { nombre: '', email: '', password: '', confirmarPassword: '' } })
  const [error, setMensaje] = useState(!registro && expiracion ? expiracion.mensaje : '')
  const [perfil, setPerfil] = useState<'ESTUDIANTE' | 'DOCENTE'>(!registro && expiracion ? expiracion.perfil : 'ESTUDIANTE')
  async function enviar(datos: DatosAcceso) {
    setMensaje('')
    try {
      if (registro) {
        await api('/api/auth/registro', { method: 'POST', body: JSON.stringify({ nombre: datos.nombre, email: datos.email, password: datos.password }) })
        ir('/login')
        return
      }
      const retorno = perfil === 'DOCENTE' ? '/catalogo' : sessionStorage.getItem('anatomix-retorno') || '/catalogo'
      const login = await api<{ usuarioId: string; nombre: string; capacidades: string[]; destino: string }>('/api/auth/login', { method: 'POST', body: JSON.stringify({ email: datos.email, password: datos.password, retorno }) })
      sessionStorage.removeItem('anatomix-retorno')
      entrar(login, perfil === 'DOCENTE' ? 'docente' : 'educativa')
      ir(login.capacidades.includes('ADMIN') ? '/admin' : perfil === 'DOCENTE' ? '/docente' : retornoValido(login.destino))
    } catch (e) {
      if (e instanceof ApiError) e.problema.fieldErrors?.forEach(c => { if (['nombre', 'email', 'password'].includes(c.field)) setError(c.field as 'nombre' | 'email' | 'password', { message: c.message }) })
      if (registro && e instanceof ApiError && e.status === 409) {
        setError('email', { message: 'El correo ya está registrado o no está disponible.' })
      } else {
        setMensaje(mensaje(e))
      }
    }
  }
  if (registro) return <MarcoAcceso ir={ir} ariaLabel="Registro de ANATOMIX" registro>
    <section className="registroTarjeta" aria-labelledby="registroTituloFormulario">
      <div className="registroEncabezado">
        <span className="registroIcono"><img src={registroLogin} alt="" /></span>
        <span>
          <h2 id="registroTituloFormulario">Crear cuenta</h2>
          <p>Regístrate para explorar y aprender a tu ritmo.</p>
        </span>
      </div>
      <form className="registroFormulario" onSubmit={handleSubmit(enviar)} noValidate>
        <label className="registroCampo registroCampoNombre">
          <span>Nombre completo</span>
          <input placeholder="Tu nombre" {...register('nombre', { required: 'Ingresa tu nombre.', maxLength: { value: 160, message: 'Usa hasta 160 caracteres.' } })} autoComplete="name" />
          {errors.nombre && <small role="alert">{errors.nombre.message}</small>}
        </label>
        <label className="registroCampo registroCampoCorreo">
          <span>Correo electrónico</span>
          <input type="email" placeholder="nombre@correo.cl" {...register('email', { required: 'Ingresa tu correo.', maxLength: { value: 254, message: 'Usa hasta 254 caracteres.' }, pattern: { value: /^[^\s@]+@[^\s@]+\.[^\s@]+$/, message: 'Ingresa un correo válido.' } })} autoComplete="email" />
          {errors.email && <small role="alert">{errors.email.message}</small>}
        </label>
        <label className="registroCampo registroCampoPassword">
          <span>Contraseña</span>
          <input type="password" placeholder="Mínimo 12 caracteres" {...register('password', { required: 'Ingresa tu contraseña.', minLength: { value: 12, message: 'Usa al menos 12 caracteres.' }, validate: valor => new TextEncoder().encode(valor).length <= 72 || 'Usa una contraseña de hasta 72 bytes UTF-8.' })} autoComplete="new-password" />
          {errors.password && <small role="alert">{errors.password.message}</small>}
        </label>
        <label className="registroCampo registroCampoConfirmacion">
          <span>Confirmar contraseña</span>
          <input type="password" placeholder="Vuelve a escribirla" {...register('confirmarPassword', { required: 'Confirma tu contraseña.', validate: valor => valor === getValues('password') || 'Las contraseñas no coinciden.' })} autoComplete="new-password" />
          {errors.confirmarPassword && <small role="alert">{errors.confirmarPassword.message}</small>}
        </label>
        {error && <p role="alert" className="registroErrorGeneral">{error}</p>}
        <button className="registroCrear" disabled={isSubmitting}>{isSubmitting ? 'Procesando…' : 'Crear cuenta'}</button>
      </form>
      <p className="registroLogin"><Enlace a="/login" ir={ir}>¿Ya tienes cuenta? Inicia sesión</Enlace></p>
      <p className="registroDocente">Para solicitar rol docente, primero crea tu cuenta.</p>
    </section>
  </MarcoAcceso>
  return <MarcoAcceso ir={ir} ariaLabel="Inicio de sesión de ANATOMIX">
    <section className="loginTarjeta" aria-labelledby="loginTituloFormulario">
          <div className="loginTarjetaEncabezado">
            <span className="loginIcono"><img src={usuarioLogin} alt="" /></span>
            <span>
              <h2 id="loginTituloFormulario">Iniciar sesión</h2>
              <p>Una cuenta para estudiantes y público general.</p>
            </span>
          </div>
          <div className="loginPerfiles" role="group" aria-label="Perfil de acceso">
            <button type="button" aria-pressed={perfil === 'ESTUDIANTE'} className={perfil === 'ESTUDIANTE' ? 'loginPerfil loginPerfilActivo' : 'loginPerfil'} onClick={() => { if (perfil !== 'ESTUDIANTE') { reset(); setMensaje(''); setPerfil('ESTUDIANTE') } }}>Estudiante / público</button>
            <button type="button" aria-pressed={perfil === 'DOCENTE'} className={perfil === 'DOCENTE' ? 'loginPerfil loginPerfilActivo' : 'loginPerfil'} onClick={() => { if (perfil !== 'DOCENTE') { reset(); setMensaje(''); setPerfil('DOCENTE') } }}>Docente</button>
          </div>
          <form className="loginFormulario" onSubmit={handleSubmit(enviar)} noValidate>
            <label className="loginCampo loginCampoCorreo">
              <span>Correo electrónico</span>
              <input type="email" placeholder="nombre@correo.cl" {...register('email', { required: 'Ingresa tu correo.' })} autoComplete="email" />
              {errors.email && <small role="alert">{errors.email.message}</small>}
            </label>
            <label className="loginCampo loginCampoPassword">
              <span>Contraseña</span>
              <input type="password" placeholder="••••••••" {...register('password', { required: 'Ingresa tu contraseña.' })} autoComplete="current-password" />
              {errors.password && <small role="alert">{errors.password.message}</small>}
            </label>
            {error && <p role="alert" className="loginErrorGeneral">{error}</p>}
            <button className="loginEntrar" disabled={isSubmitting}>{isSubmitting ? 'Procesando…' : 'Entrar'}</button>
          </form>
          <span className="loginSeparador" aria-hidden="true" />
          <p className="loginRegistro"><Enlace a="/registro" ir={ir}>¿Aún no tienes cuenta? Regístrate</Enlace></p>
    </section>
  </MarcoAcceso>
}
function SinPermiso() { return <section className="panel centrado"><h1>Acceso no autorizado</h1><p>Esta sección requiere docencia aprobada o administración según corresponda.</p></section> }
function ErrorPagina({ codigo, texto }: { codigo: string; texto: string }) { return <section className="panel centrado"><p className="etiqueta">ERROR {codigo}</p><h1>{texto}</h1><a href="/catalogo" className="boton">Volver al catálogo</a></section> }
