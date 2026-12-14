import './como-funciona.css'
import { lazy, Suspense, useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { useForm } from 'react-hook-form'
import { api, ApiError, borrarCsrf, EVENTO_CSRF_INVALIDO, EVENTO_SESION_EXPIRADA, type Experiencia, type Sesion } from '../lib/api'
import { CODIGO_CSRF_INVALIDO, textoError } from '../lib/errores'
import {
  avisar,
  CLAVE_EXPERIENCIA,
  CLAVE_RETORNO,
  CLAVE_RETORNO_ROL,
  clasificarRuta,
  Enlace,
  experienciaGuardada,
  Redireccion,
  resolverDestinoIncompatible,
  retornoRolValido,
  retornoValido,
  useRuta,
} from './router'
import curvasPortada from '../assets/portada/curvas-luminosas.svg'
import curvasMovilPortada from '../assets/portada/curvas-mobile-figma.svg'
import anatomiaPortada from '../assets/portada/hero-anatomy.webp'
import luzPortada from '../assets/portada/luz-ambiental.svg'
import ambienteMagentaLogin from '../assets/login/ambiente-magenta.svg'
import ambienteVioletaLogin from '../assets/login/ambiente-violeta.svg'
import curvaDerechaHaloLogin from '../assets/login/curva-derecha-halo.svg'
import curvaDerechaLuzLogin from '../assets/login/curva-derecha-luz.svg'
import curvaIzquierdaHaloLogin from '../assets/login/curva-izquierda-halo.svg'
import curvaIzquierdaLuzLogin from '../assets/login/curva-izquierda-luz.svg'
import curvaSuperiorLogin from '../assets/login/curva-superior.svg'
import registroLogin from '../assets/login/registro.svg'
import gorroAcceso from '../assets/login/gorro-acceso.svg'
import candadoAcceso from '../assets/login/candado-acceso.svg'
import ondasLoginMovil from '../assets/login/login-mobile-ondas.svg'
import ondasRegistroMovil from '../assets/login/registro-mobile-ondas.svg'
import ondasAccesoMovil from '../assets/login/acceso-mobile-ondas.svg'
import iconoError404 from '../assets/errores/error-404.svg'
import iconoError500 from '../assets/errores/error-500.svg'
import iconoError403 from '../assets/errores/error-403.svg'
import iconoError504 from '../assets/errores/error-504.svg'
import curvaErrorIzquierda from '../assets/errores/error-curva-izquierda.svg'
import curvaErrorDerecha from '../assets/errores/error-curva-derecha.svg'
import curvaErrorSuperior from '../assets/errores/error-curva-superior.svg'
import { Catalogo } from '../features/catalogo/Catalogo'
import { CabeceraPublica } from '../components/CabeceraPublica'
import { ModalAccesible } from '../components/ModalAccesible'
import { EstadoPantalla } from '../components/EstadoPantalla'
import { CargaDiferida } from '../components/CargaDiferida'
import { PerfilBoton } from '../components/PerfilMenu'
import { MarcaNavbar } from '../components/MarcaNavbar'
import { NavbarEstudiante, NavbarPublicaEstudiante } from '../components/NavbarEstudiante'
import './login.css'
import './registro.css'
import './acceso-publico.css'
import './error-publico.css'

export type { Experiencia } from '../types/auth'

const Explorador = lazy(() => import('../features/explorador/Explorador').then(m => ({ default: m.Explorador })))
const ExploradorModeloAdmin = lazy(() => import('../features/admin/ExploradorModeloAdmin').then(m => ({ default: m.ExploradorModeloAdmin })))
const Perfil = lazy(() => import('../features/perfil/Perfil').then(m => ({ default: m.Perfil })))
const EspacioDocente = lazy(() => import('../features/docente/Docente').then(m => ({ default: m.EspacioDocente })))
const BibliotecaActividades = lazy(() => import('../features/docente/BibliotecaActividades').then(m => ({ default: m.BibliotecaActividades })))
const UnirseCurso = lazy(() => import('../features/estudiantes/InvitacionEstudiante').then(m => ({ default: m.UnirseCurso })))
const MisCursosEstudiante = lazy(() => import('../features/estudiantes/MisCursosEstudiante').then(m => ({ default: m.MisCursosEstudiante })))
const CursoEstudianteVista = lazy(() => import('../features/estudiantes/CursoEstudianteVista').then(m => ({ default: m.CursoEstudianteVista })))
const MisApuntes = lazy(() => import('../features/apuntes/MisApuntes').then(m => ({ default: m.MisApuntes })))
const EvaluacionRunner = lazy(() => import('../features/evaluaciones/EvaluacionRunner').then(m => ({ default: m.EvaluacionRunner })))
const PracticaUnificadaRunner = lazy(() => import('../features/evaluaciones/PracticaUnificadaRunner').then(m => ({ default: m.PracticaUnificadaRunner })))
const PanelAdmin = lazy(() => import('../features/admin/AdminPanel').then(m => ({ default: m.PanelAdmin })))

const CARGANDO_SECCION = <div className="axSesionPendiente" role="status" aria-label="Cargando sección" />

function conSuspense(nodo: ReactNode, mensaje = CARGANDO_SECCION) {
  return <Suspense fallback={<CargaDiferida>{mensaje}</CargaDiferida>}>{nodo}</Suspense>
}

export function App() {
  const { ruta, query, ir: navegarBase, reemplazar } = useRuta()
  const [sesion, setSesion] = useState<Sesion | null>(null)
  const [experiencia, setExperiencia] = useState<Experiencia | null>(experienciaGuardada)
  const [cargando, setCargando] = useState(true)
  const [esperaProlongada, setEsperaProlongada] = useState(false)
  const [aviso, setAviso] = useState('')
  const [expiracion, setExpiracion] = useState<{ titulo: string; mensaje: string; perfil: 'ESTUDIANTE' | 'DOCENTE' } | null>(null)
  const [perfilLoginInicial, setPerfilLoginInicial] = useState<'ESTUDIANTE' | 'DOCENTE'>('ESTUDIANTE')
  const sesionActual = useRef<Sesion | null>(null)
  const experienciaActual = useRef<Experiencia | null>(null)

  useEffect(() => {
    sesionActual.current = sesion
    experienciaActual.current = experiencia
  }, [sesion, experiencia])

  const ir = useCallback((destino: string) => {
    const url = new URL(destino, location.origin)
    if (url.pathname !== '/login') {
      setExpiracion(null)
      setPerfilLoginInicial('ESTUDIANTE')
    }
    navegarBase(destino)
  }, [navegarBase])

  useEffect(() => {
    const limpiarAlNavegarHistorial = () => {
      if (location.pathname !== '/login') {
        setExpiracion(null)
        setPerfilLoginInicial('ESTUDIANTE')
      }
    }
    addEventListener('popstate', limpiarAlNavegarHistorial)
    return () => removeEventListener('popstate', limpiarAlNavegarHistorial)
  }, [])

  const manejarCaducidadSesion = useCallback((modoPrevio: Experiencia | null, rutaActual: string) => {
    borrarCsrf()
    sessionStorage.removeItem(CLAVE_EXPERIENCIA)
    const clasifActual = clasificarRuta(rutaActual)
    let perfilDestino: 'ESTUDIANTE' | 'DOCENTE' = 'ESTUDIANTE'
    if (clasifActual.esRutaAdmin) {
      const retornoAdmin = retornoRolValido(rutaActual, 'ADMIN')
      if (retornoAdmin) sessionStorage.setItem(CLAVE_RETORNO_ROL, retornoAdmin)
      else sessionStorage.removeItem(CLAVE_RETORNO_ROL)
      sessionStorage.removeItem(CLAVE_RETORNO)
    } else if (modoPrevio === 'docente' || clasifActual.esRutaEspacioDocente) {
      perfilDestino = 'DOCENTE'
      const retornoDocente = retornoRolValido(rutaActual, 'DOCENTE')
      if (retornoDocente) sessionStorage.setItem(CLAVE_RETORNO_ROL, retornoDocente)
      else sessionStorage.removeItem(CLAVE_RETORNO_ROL)
      sessionStorage.removeItem(CLAVE_RETORNO)
    } else {
      sessionStorage.removeItem(CLAVE_RETORNO_ROL)
      const destinoSeguro = retornoValido(rutaActual)
      if (destinoSeguro !== '/catalogo' || rutaActual === '/catalogo') {
        sessionStorage.setItem(CLAVE_RETORNO, destinoSeguro)
      } else {
        sessionStorage.removeItem(CLAVE_RETORNO)
      }
    }
    setAviso('')
    setExperiencia(null)
    setSesion(null)
    setExpiracion({
      titulo: 'Tu sesión ha caducado',
      mensaje: 'Vuelve a iniciar sesión para continuar donde lo dejaste.',
      perfil: perfilDestino,
    })
    if (location.pathname !== '/login') {
      history.replaceState(null, '', '/login')
      dispatchEvent(new PopStateEvent('popstate'))
    }
  }, [])

  useEffect(() => {
    // Limpieza centralizada ante un 401 real de cualquier solicitud autenticada. Sin sesión local no hay nada que limpiar (evita bucles).
    const expirada = () => {
      if (!sesionActual.current) return
      manejarCaducidadSesion(experienciaActual.current, location.pathname)
    }
    // En mutaciones con sesión caducada, Spring Security evalúa CSRF antes de autorización (403 CSRF_INVALIDO).
    // Comprobamos /api/auth/me para distinguir caducidad real (401) de una rotación aislada de token.
    let verificandoCsrf = false
    const csrfInvalido = () => {
      if (!sesionActual.current || verificandoCsrf) return
      verificandoCsrf = true
      fetch('/api/auth/me', { credentials: 'same-origin' })
        .then(res => {
          if (res.status === 401 && sesionActual.current) {
            manejarCaducidadSesion(experienciaActual.current, location.pathname)
          }
        })
        .catch(() => {})
        .finally(() => { verificandoCsrf = false })
    }
    addEventListener(EVENTO_SESION_EXPIRADA, expirada)
    addEventListener(EVENTO_CSRF_INVALIDO, csrfInvalido)
    return () => {
      removeEventListener(EVENTO_SESION_EXPIRADA, expirada)
      removeEventListener(EVENTO_CSRF_INVALIDO, csrfInvalido)
    }
  }, [manejarCaducidadSesion])

  useEffect(() => {
    const temporizador = window.setTimeout(() => setEsperaProlongada(true), 400)
    return () => window.clearTimeout(temporizador)
  }, [])

  useEffect(() => {
    const modoPrevio = experienciaGuardada()
    const rutaInicial = location.pathname
    api<Sesion>('/api/auth/me')
      .then(datos => {
        setSesion(datos)
        if (!experienciaGuardada()) {
          const clasifInicial = clasificarRuta(rutaInicial)
          const esRutaSolicitudDocente = rutaInicial === '/docente/solicitud' || rutaInicial === '/solicitar-docencia'
          const abrirComoDocente = !datos.capacidades.includes('ADMIN')
            && (clasifInicial.esRutaEspacioDocente || rutaInicial.startsWith('/docente/'))
            && (datos.capacidades.includes('DOCENTE') || esRutaSolicitudDocente)
          const modoInicial: Experiencia = abrirComoDocente ? 'docente' : 'educativa'
          sessionStorage.setItem(CLAVE_EXPERIENCIA, modoInicial)
          setExperiencia(modoInicial)
        }
      })
      .catch(error => {
        setSesion(null)
        if (error instanceof ApiError && error.status === 401) {
          if (modoPrevio && !['/login', '/registro', '/'].includes(rutaInicial)) {
            manejarCaducidadSesion(modoPrevio, rutaInicial)
          } else {
            sessionStorage.removeItem(CLAVE_EXPERIENCIA)
            setExperiencia(null)
          }
        } else {
          setAviso(textoError(error))
        }
      })
      .finally(() => setCargando(false))
  }, [manejarCaducidadSesion])

  useEffect(() => {
    const recibir = (evento: Event) => setAviso((evento as CustomEvent<string>).detail)
    addEventListener('anatomix:aviso', recibir)
    return () => removeEventListener('anatomix:aviso', recibir)
  }, [])

  function acceso(destino: string) {
    const retornoAdmin = retornoRolValido(destino, 'ADMIN')
    const retornoDocente = retornoRolValido(destino, 'DOCENTE')
    if (retornoAdmin) {
      sessionStorage.setItem(CLAVE_RETORNO_ROL, retornoAdmin)
      sessionStorage.removeItem(CLAVE_RETORNO)
      setPerfilLoginInicial('ESTUDIANTE')
    } else if (retornoDocente) {
      sessionStorage.setItem(CLAVE_RETORNO_ROL, retornoDocente)
      sessionStorage.removeItem(CLAVE_RETORNO)
      setPerfilLoginInicial('DOCENTE')
    } else {
      sessionStorage.setItem(CLAVE_RETORNO, retornoValido(destino))
      sessionStorage.removeItem(CLAVE_RETORNO_ROL)
      setPerfilLoginInicial('ESTUDIANTE')
    }
    ir('/login')
  }

  async function salir() {
    try {
      await api('/api/auth/logout', { method: 'POST' })
    } catch (error) {
      if (error instanceof ApiError && error.code === CODIGO_CSRF_INVALIDO) {
        try {
          await api('/api/auth/logout', { method: 'POST' })
        } catch (reintento) {
          if (!(reintento instanceof ApiError && reintento.status === 401)) throw reintento
        }
      } else if (!(error instanceof ApiError && error.status === 401)) {
        throw error
      }
    }
    borrarCsrf()
    sesionActual.current = null
    experienciaActual.current = null
    sessionStorage.removeItem(CLAVE_EXPERIENCIA)
    sessionStorage.removeItem(CLAVE_RETORNO)
    sessionStorage.removeItem(CLAVE_RETORNO_ROL)
    sessionStorage.removeItem('anatomix-curso-explorador')
    sessionStorage.removeItem('anatomix-apunte-contextual')
    setAviso('')
    setExpiracion(null)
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

  const esDocente = Boolean(sesion?.capacidades.includes('DOCENTE'))
  const esAdmin = Boolean(sesion?.capacidades.includes('ADMIN'))
  const clasificacion = clasificarRuta(ruta)
  const {
    esRutaAdmin,
    esRutaEspacioDocente,
    esRutaActividadDocenteLegada,
    coincidenciaUnirse,
    coincidenciaCursoEstudiante,
    coincidenciaPracticaUnificada,
    coincidenciaPracticaCurso,
    coincidenciaExamenCurso,
    coincidenciaActividadGeneral,
  } = clasificacion
  const resultadoQueryId = new URLSearchParams(query).get('resultado')
  const destinoIncompatible = resolverDestinoIncompatible(ruta, clasificacion, sesion, experiencia)
  const accesoRequerido = !sesion && (
    ruta === '/perfil' || ruta === '/explorador/ojo' || ruta === '/actividades' || ruta === '/mis-cursos' || ruta === '/apuntes' ||
    esRutaEspacioDocente || esRutaAdmin || ruta.startsWith('/admin/') || ruta.startsWith('/docente/') ||
    Boolean(coincidenciaCursoEstudiante || coincidenciaPracticaUnificada || coincidenciaPracticaCurso || coincidenciaExamenCurso || coincidenciaActividadGeneral)
  )
  const expiracionActiva = ruta === '/login' ? expiracion : null
  const requiereSesionConfirmada = clasificacion.esRutaEducativaPrivada || esRutaEspacioDocente || esRutaActividadDocenteLegada ||
    esRutaAdmin || ruta.startsWith('/admin/') || ruta.startsWith('/docente/') || Boolean(coincidenciaUnirse)

  let contenido: ReactNode
  let paginaError = Boolean(
    (esRutaActividadDocenteLegada && !esDocente) ||
    ((esRutaAdmin || ruta.startsWith('/admin/')) && sesion && !esAdmin),
  )
  if (cargando && requiereSesionConfirmada) contenido = esperaProlongada
    ? <div className="axSesionPendiente" role="status" aria-label="Verificando acceso" />
    : null
  else if (destinoIncompatible) contenido = <Redireccion destino={destinoIncompatible} reemplazar={reemplazar} />
  else if (ruta === '/') contenido = <Portada ir={ir} />
  else if (ruta === '/como-funciona') contenido = <ComoFuncionaAdaptativo ir={ir} />
  else if (ruta === '/catalogo') contenido = <Catalogo ir={ir} sesion={sesion} acceso={acceso} salir={salir} sesionPendiente={cargando} />
  else if (ruta === '/perfil') contenido = sesion ? conSuspense(<Perfil sesion={sesion} contexto="educativo" ir={ir} salir={salir} actualizarSesion={actualizarSesion} />) : <AccesoRequerido destino="/perfil" acceso={acceso} ir={ir} />
  else if (ruta === '/login' || ruta === '/registro') contenido = <Acceso key={ruta} registro={ruta === '/registro'} ir={ir} entrar={completarAcceso} expiracion={expiracionActiva} perfilInicial={expiracionActiva?.perfil ?? perfilLoginInicial} />
  else if (ruta === '/explorador/ojo') contenido = sesion ? conSuspense(<Explorador ir={ir} />, <EstadoPantalla rol="status" descripcion="Preparando explorador…" />) : <AccesoRequerido destino={ruta} acceso={acceso} ir={ir} />
  else if (coincidenciaUnirse) contenido = conSuspense(<UnirseCurso codigoUrl={coincidenciaUnirse[1]} sesion={sesion} experiencia={experiencia} ir={ir} acceso={acceso} salir={salir} avisar={avisar} />)
  else if (ruta === '/mis-cursos') contenido = sesion ? conSuspense(<MisCursosEstudiante ir={ir} />) : <AccesoRequerido destino="/mis-cursos" acceso={acceso} ir={ir} />
  else if (ruta === '/apuntes') contenido = sesion ? conSuspense(<MisApuntes ir={ir} />) : <AccesoRequerido destino="/apuntes" acceso={acceso} ir={ir} />
  else if (coincidenciaCursoEstudiante) contenido = sesion ? conSuspense(<CursoEstudianteVista cursoId={coincidenciaCursoEstudiante[1]} ir={ir} />) : <AccesoRequerido destino={ruta} acceso={acceso} ir={ir} />
  else if (coincidenciaPracticaUnificada) contenido = sesion ? conSuspense(<PracticaUnificadaRunner cursoId={coincidenciaPracticaUnificada[1]} resultadoInicialId={resultadoQueryId} ir={ir} />) : <AccesoRequerido destino={`/cursos/${coincidenciaPracticaUnificada[1]}/practica`} acceso={acceso} ir={ir} />
  else if (coincidenciaPracticaCurso) contenido = sesion ? <Redireccion destino={`/cursos/${coincidenciaPracticaCurso[1]}/practica`} reemplazar={reemplazar} /> : <AccesoRequerido destino={`/cursos/${coincidenciaPracticaCurso[1]}/practica`} acceso={acceso} ir={ir} />
  else if (coincidenciaExamenCurso) contenido = sesion ? conSuspense(<EvaluacionRunner modo="examen_curso" cursoId={coincidenciaExamenCurso[1]} resultadoInicialId={resultadoQueryId} ir={ir} />) : <AccesoRequerido destino={`/cursos/${coincidenciaExamenCurso[1]}/examen`} acceso={acceso} ir={ir} />
  else if (ruta === '/actividades' || coincidenciaActividadGeneral) contenido = sesion
    ? <EstadoPantalla
      etiqueta="Próximamente"
      titulo="Actividades educativas del explorador"
      descripcion="Las actividades educativas independientes del explorador estarán disponibles en una próxima versión. Puedes continuar con el explorador 3D y las evaluaciones de tus cursos."
      acciones={<button type="button" className="axBtnPrimario" onClick={() => ir('/explorador/ojo')}>Volver al explorador</button>}
    />
    : <AccesoRequerido destino="/catalogo" acceso={acceso} ir={ir} />
  else if (esRutaEspacioDocente) contenido = sesion
    ? conSuspense(<EspacioDocente ruta={ruta} sesion={sesion} ir={ir} salir={salir} actualizarSesion={actualizarSesion} actividades={esDocente && ruta === '/docente/actividades' ? conSuspense(<BibliotecaActividades />) : undefined} />)
    : <AccesoRequerido destino={ruta} acceso={acceso} ir={ir} />
  else if (esRutaActividadDocenteLegada) contenido = esDocente
    ? <Redireccion destino="/docente/actividades" reemplazar={reemplazar} />
    : <SinPermiso ir={ir} />
  else if (/^\/admin\/catalogo\/[0-9a-f-]{36}\/explorar$/.test(ruta)) contenido = sesion
    ? (esAdmin ? conSuspense(<ExploradorModeloAdmin modeloId={ruta.split('/')[3]} ir={ir} />, <EstadoPantalla rol="status" descripcion="Preparando explorador…" />) : <SinPermiso ir={ir} />)
    : <AccesoRequerido destino={ruta} acceso={acceso} ir={ir} />
  else if (esRutaAdmin || ruta.startsWith('/admin/')) contenido = sesion
    ? (esAdmin ? conSuspense(<PanelAdmin ruta={ruta} query={query} sesion={sesion} ir={ir} salir={salir} actualizarSesion={actualizarSesion} />) : <SinPermiso ir={ir} />)
    : <AccesoRequerido destino={ruta} acceso={acceso} ir={ir} />
  else if (ruta === '/403') { paginaError = true; contenido = <ErrorPagina codigo="403" ir={ir} /> }
  else if (ruta === '/500') { paginaError = true; contenido = <ErrorPagina codigo="500" ir={ir} /> }
  else if (ruta === '/504') { paginaError = true; contenido = <ErrorPagina codigo="504" ir={ir} /> }
  else { paginaError = true; contenido = <ErrorPagina codigo="404" ir={ir} /> }

  if (cargando && (requiereSesionConfirmada || (experiencia && ['/', '/catalogo', '/login', '/registro'].includes(ruta)))) return <div className="sitio"><main id="contenido">{esperaProlongada ? <div className="axSesionPendiente" role="status" aria-label="Verificando acceso" /> : null}</main></div>
  if (ruta === '/') return <div className="portadaViewport"><a className="saltar" href="#contenido">Saltar al contenido</a>{aviso && <div role="alert" className="aviso">{aviso}</div>}<main id="contenido">{contenido}</main></div>
  if (ruta === '/como-funciona') return <div className="portadaViewport"><a className="saltar" href="#contenido">Saltar al contenido</a>{aviso && <div role="alert" className="aviso">{aviso}</div>}<main id="contenido">{contenido}</main></div>
  if (ruta === '/catalogo') return <div className="catalogoViewport"><a className="saltar" href="#contenido">Saltar al contenido</a>{aviso && <div role="alert" className="aviso"><span>{aviso}</span><button aria-label="Cerrar aviso" onClick={() => setAviso('')}>×</button></div>}<main id="contenido">{contenido}</main></div>
  if (accesoRequerido) return <div className="accesoViewport"><a className="saltar" href="#contenido">Saltar al contenido</a>{aviso && <div role="alert" className="aviso">{aviso}</div>}<main id="contenido">{contenido}</main></div>
  if (paginaError) return <div className="errorViewport"><a className="saltar" href="#contenido">Saltar al contenido</a><main id="contenido">{contenido}</main></div>
  if (ruta === '/perfil' && sesion) return <div className="perfilEducativo"><NavbarEstudiante ruta={ruta} sesion={sesion} ir={ir} salir={salir} /><main id="contenido">{contenido}</main></div>
  if (['/login', '/registro'].includes(ruta)) return <div className="loginViewport"><a className="saltar" href="#contenido">Saltar al contenido</a>{aviso && <div role="alert" className="aviso">{aviso}</div>}<main id="contenido">{contenido}</main></div>
  if (esRutaEspacioDocente && sesion) return <>{contenido}</>
  if ((esRutaAdmin || ruta.startsWith('/admin/')) && sesion && esAdmin) return <>{contenido}</>

  const esVistaEstudiantil = !cargando && !destinoIncompatible && clasificacion.esVistaEstudiantil
  if (esVistaEstudiantil) {
    return <div className="estViewport">
      <a className="saltar" href="#contenido">Saltar al contenido</a>
      {sesion
        ? (experiencia === 'docente'
          ? <header className="catalogoHeader cabeceraAutenticada"><MarcaNavbar destino="/docente" ir={ir} className="catalogoMarca" /><PerfilBoton destino="/docente/perfil" ir={ir} /></header>
          : <NavbarEstudiante ruta={ruta} sesion={sesion} ir={ir} salir={salir} />)
        : <NavbarPublicaEstudiante ir={ir} onLogin={coincidenciaUnirse ? () => acceso(ruta) : undefined} mostrarLogin={!accesoRequerido} />}
      {aviso && <div role="status" className="estToastGlobal"><span>{aviso}</span><button type="button" aria-label="Cerrar aviso" onClick={() => setAviso('')}>×</button></div>}
      <main id="contenido" className="estMain">{contenido}</main>
    </div>
  }
  return <div className="sitio"><a className="saltar" href="#contenido">Saltar al contenido</a>{sesion
    ? (experiencia === 'docente'
      ? <header className="catalogoHeader cabeceraAutenticada"><MarcaNavbar destino="/docente" ir={ir} className="catalogoMarca" /><PerfilBoton destino="/docente/perfil" ir={ir} /></header>
      : <NavbarEstudiante ruta={ruta} sesion={sesion} ir={ir} salir={salir} />)
    : <NavbarPublicaEstudiante ir={ir} mostrarLogin={!accesoRequerido} />}
    {aviso && <div role="status" className="aviso">{aviso}<button aria-label="Cerrar aviso" onClick={() => setAviso('')}>×</button></div>}<main id="contenido">{contenido}</main><footer className="pie">ANATOMIX · Aprender anatomía explorando</footer></div>
}
function useEscritorioPublico() {
  const [escritorio, setEscritorio] = useState(() => window.matchMedia?.('(min-width: 1024px)').matches ?? false)
  useEffect(() => {
    if (!window.matchMedia) return
    const media = window.matchMedia('(min-width: 1024px)')
    const actualizar = () => setEscritorio(media.matches)
    media.addEventListener('change', actualizar)
    return () => media.removeEventListener('change', actualizar)
  }, [])
  return escritorio
}
function ComoFuncionaAdaptativo({ ir }: { ir: (a: string) => void }) {
  const escritorio = useEscritorioPublico()
  return escritorio ? <ComoFuncionaOriginal ir={ir} /> : <Portada ir={ir} demoAbierta />
}
function ComoFuncionaOriginal({ ir }: { ir: (a: string) => void }) {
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
function Portada({ ir, demoAbierta = false }: { ir: (a: string) => void; demoAbierta?: boolean }) {
  const [reproduciendo, setReproduciendo] = useState(false)
  return <section className="portadaCanvas text-[#f5f7ff]" aria-label="Inicio de ANATOMIX">
    <div className="portadaDecoracionCapa" aria-hidden="true">
      <img className="portadaDecoracion" src={curvasPortada} alt="" />
      <img className="portadaDecoracion" src={luzPortada} alt="" />
      <img className="portadaDecoracionMovil" src={curvasMovilPortada} alt="" />
    </div>
    <CabeceraPublica
      ir={ir}
      destinoMarca="/"
      ariaLabelCabecera="Cabecera principal"
      mostrarLogin
    />
    <div className="portadaHero">
      <div className="portadaContenido">
        <div className="portadaCapsula">Aprende anatomía en 3D</div>
        <h1 aria-label="Explora el cuerpo humano de forma interactiva" className="portadaTitulo">
          <span className="block">Explora el cuerpo</span>
          <span className="block">humano de forma</span>
          <span className="portadaTituloDegradado portadaTituloAcento block">interactiva</span>
        </h1>
        <p className="portadaDescripcion">
          Descubre sus órganos, conoce sus partes y aprende con modelos 3D, videos y actividades breves.
        </p>
        <div className="portadaAcciones">
          <Enlace a="/catalogo" ir={ir} className="portadaBotonPrimario portadaExplorar">
            Explorar anatomía <span aria-hidden="true" className="portadaFlecha">→</span>
          </Enlace>
          <button type="button" className="portadaComo" onClick={() => ir('/como-funciona')}>
            <span aria-hidden="true" className="portadaPlay">▶</span>Ver cómo funciona
          </button>
        </div>
      </div>
      <div className="portadaReservaTorso" aria-hidden="true">
        <img
          className="portadaAnatomia"
          src={anatomiaPortada}
          alt=""
          width={1110}
          height={1400}
          fetchPriority="high"
          decoding="async"
        />
      </div>
    </div>
    <ModalAccesible abierto={demoAbierta} onCerrar={() => { setReproduciendo(false); ir('/') }} titulo="Descubre ANATOMIX" variante="demo" labelCerrar="Cerrar demostración">
      <div className="demoVisual">
        {reproduciendo ? <video controls autoPlay playsInline preload="metadata" src="/media/anatomix-demo.mp4" aria-label="Video promocional de ANATOMIX" onEnded={() => setReproduciendo(false)}>Tu navegador no admite video HTML5.</video> : <>
          <img src={anatomiaPortada} alt="Torso anatómico humano" />
          <button type="button" className="demoReproducir" aria-label="Reproducir demostración" onClick={() => setReproduciendo(true)}><span aria-hidden="true">▶</span></button>
        </>}
      </div>
      <p className="demoDescripcion">Descubre cómo explorar y aprender anatomía en 3D.</p>
    </ModalAccesible>
  </section>
}
function AccesoRequerido({ destino, acceso, ir }: { destino: string; acceso: (a: string) => void; ir: (a: string) => void }) {
  const escritorio = useEscritorioPublico()
  if (escritorio) return <section className="panel centrado"><h1>Acceso requerido</h1><p>Inicia sesión para explorar el ojo o responder actividades.</p><div className="acciones"><button className="boton" onClick={() => acceso(destino)}>Iniciar sesión</button><button className="boton secundario" onClick={() => { sessionStorage.setItem(CLAVE_RETORNO, retornoValido(destino)); ir('/registro') }}>Crear cuenta</button><Enlace a="/catalogo" ir={ir}>Cancelar</Enlace></div></section>
  return <section className="accesoCanvas" aria-labelledby="accesoTitulo">
    <img className="accesoOndasMovil" src={ondasAccesoMovil} alt="" aria-hidden="true" />
    <CabeceraPublica ir={ir} destinoMarca="/" />
    <button type="button" className="accesoCerrar" aria-label="Cerrar acceso requerido" onClick={() => ir('/catalogo')}>×</button>
    <div className="accesoContenido">
      <span className="accesoIcono"><img src={candadoAcceso} alt="" /></span>
      <h1 id="accesoTitulo">Acceso requerido</h1>
      <p>Inicia sesión o crea una cuenta para continuar.</p>
      <div className="accesoAcciones">
        <button type="button" className="accesoPrimario" onClick={() => acceso(destino)}>Iniciar sesión <span aria-hidden="true">→</span></button>
        <button type="button" className="accesoSecundario" onClick={() => { sessionStorage.setItem(CLAVE_RETORNO, retornoValido(destino)); ir('/registro') }}>Crear cuenta</button>
        <Enlace a="/catalogo" ir={ir} className="accesoCancelar">Cancelar</Enlace>
      </div>
    </div>
  </section>
}
function MarcoAcceso({ ir, children, ariaLabel, registro = false }: { ir: (a: string) => void; children: ReactNode; ariaLabel: string; registro?: boolean }) {
  return <section className={`loginCanvas${registro ? ' esRegistro' : ''}`} aria-label={ariaLabel}>
    <button type="button" className="loginVolverMovil" aria-label="Volver al inicio" onClick={() => ir('/')}><span aria-hidden="true">←</span></button>
    <CabeceraPublica
      ir={ir}
      destinoMarca="/"
      ariaLabelNav="Navegación pública"
      enlaces={[
        { ruta: '/', etiqueta: 'Inicio' },
        { ruta: '/catalogo', etiqueta: 'Explorar' },
      ]}
    />
    <div className="loginBody">
      <div className="loginDecoracion" aria-hidden="true">
        <img className="loginOndasMovil" src={registro ? ondasRegistroMovil : ondasLoginMovil} alt="" />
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

function Acceso({ registro, ir, entrar, expiracion, perfilInicial = 'ESTUDIANTE' }: { registro: boolean; ir: (a: string) => void; entrar: (s: Sesion, modo: Experiencia) => void; expiracion: { titulo: string; mensaje: string; perfil: 'ESTUDIANTE' | 'DOCENTE' } | null; perfilInicial?: 'ESTUDIANTE' | 'DOCENTE' }) {
  const { register, handleSubmit, formState: { errors, isSubmitting }, setError, getValues, reset } = useForm<DatosAcceso>({ defaultValues: { nombre: '', email: '', password: '', confirmarPassword: '' } })
  const [error, setMensaje] = useState('')
  const [perfil, setPerfil] = useState<'ESTUDIANTE' | 'DOCENTE'>(!registro ? perfilInicial : 'ESTUDIANTE')
  const [mostrarPassword, setMostrarPassword] = useState(false)
  const [mostrarConfirmacion, setMostrarConfirmacion] = useState(false)
  async function enviar(datos: DatosAcceso) {
    setMensaje('')
    try {
      if (registro) {
        await api('/api/auth/registro', { method: 'POST', body: JSON.stringify({ nombre: datos.nombre, email: datos.email, password: datos.password }) })
        ir('/login')
        return
      }
      const retorno = perfil === 'DOCENTE'
        ? '/catalogo'
        : retornoValido(sessionStorage.getItem(CLAVE_RETORNO) || '/catalogo')
      const retornoRol = sessionStorage.getItem(CLAVE_RETORNO_ROL)
      const login = await api<{ usuarioId: string; nombre: string; capacidades: string[]; destino: string }>('/api/auth/login', { method: 'POST', body: JSON.stringify({ email: datos.email, password: datos.password, retorno }) })
      sessionStorage.removeItem(CLAVE_RETORNO)
      sessionStorage.removeItem(CLAVE_RETORNO_ROL)
      entrar(login, perfil === 'DOCENTE' ? 'docente' : 'educativa')
      if (login.capacidades.includes('ADMIN')) {
        ir(retornoRolValido(retornoRol, 'ADMIN') ?? '/admin')
      } else if (perfil === 'DOCENTE') {
        ir(retornoRolValido(retornoRol, 'DOCENTE') ?? '/docente')
      } else {
        ir(retornoValido(login.destino))
      }
    } catch (e) {
      if (e instanceof ApiError) e.problema.fieldErrors?.forEach(c => { if (['nombre', 'email', 'password'].includes(c.field)) setError(c.field as 'nombre' | 'email' | 'password', { message: c.message }) })
      if (registro && e instanceof ApiError && e.status === 409) {
        setError('email', { message: 'El correo ya está registrado o no está disponible.' })
      } else {
        setMensaje(textoError(e))
      }
    }
  }
  if (registro) return <MarcoAcceso ir={ir} ariaLabel="Registro de ANATOMIX" registro>
    <section className="registroTarjeta" aria-labelledby="registroTituloFormulario">
      <div className="registroEncabezado">
        <span className="registroIcono"><img src={registroLogin} alt="" /></span>
        <span>
          <h2 id="registroTituloFormulario" aria-label="Crear cuenta"><span className="registroTituloEscritorio">Crear cuenta</span><span className="registroTituloMovil">Crea tu cuenta</span></h2>
          <p><span className="registroTextoEscritorio">Regístrate para explorar y aprender a tu ritmo.</span><span className="registroTextoMovil">Únete a ANATOMIX y comienza a explorar la anatomía humana.</span></p>
        </span>
      </div>
      <form className="registroFormulario" onSubmit={handleSubmit(enviar)} noValidate>
        <label className="registroCampo registroCampoNombre">
          <span>Nombre completo</span>
          <input
            placeholder="Nombre completo"
            aria-invalid={Boolean(errors.nombre) || undefined}
            aria-describedby={errors.nombre ? 'registro-error-nombre' : undefined}
            {...register('nombre', { required: 'Ingresa tu nombre.', maxLength: { value: 160, message: 'Usa hasta 160 caracteres.' } })}
            autoComplete="name"
          />
          {errors.nombre && <small id="registro-error-nombre" role="alert">{errors.nombre.message}</small>}
        </label>
        <label className="registroCampo registroCampoCorreo">
          <span>Correo electrónico</span>
          <input
            type="email"
            placeholder="Correo electrónico"
            aria-invalid={Boolean(errors.email) || undefined}
            aria-describedby={errors.email ? 'registro-error-email' : undefined}
            {...register('email', { required: 'Ingresa tu correo.', maxLength: { value: 254, message: 'Usa hasta 254 caracteres.' }, pattern: { value: /^[^\s@]+@[^\s@]+\.[^\s@]+$/, message: 'Ingresa un correo válido.' } })}
            autoComplete="email"
          />
          {errors.email && <small id="registro-error-email" role="alert">{errors.email.message}</small>}
        </label>
        <div className="registroPasswordWrap"><label className="registroCampo registroCampoPassword">
          <span>Contraseña</span>
          <input
            type={mostrarPassword ? 'text' : 'password'}
            placeholder="Contraseña"
            aria-invalid={Boolean(errors.password) || undefined}
            aria-describedby={errors.password ? 'registro-error-password' : undefined}
            {...register('password', { required: 'Ingresa tu contraseña.', minLength: { value: 12, message: 'Usa al menos 12 caracteres.' }, validate: valor => new TextEncoder().encode(valor).length <= 72 || 'Usa una contraseña de hasta 72 bytes UTF-8.' })}
            autoComplete="new-password"
          />
          {errors.password && <small id="registro-error-password" role="alert">{errors.password.message}</small>}
        </label><button type="button" className="passwordVisibilidad" aria-label={mostrarPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'} aria-pressed={mostrarPassword} onClick={() => setMostrarPassword(actual => !actual)} /></div>
        <div className="registroPasswordWrap"><label className="registroCampo registroCampoConfirmacion">
          <span>Confirmar contraseña</span>
          <input
            type={mostrarConfirmacion ? 'text' : 'password'}
            placeholder="Confirmar contraseña"
            aria-invalid={Boolean(errors.confirmarPassword) || undefined}
            aria-describedby={errors.confirmarPassword ? 'registro-error-confirmar' : undefined}
            {...register('confirmarPassword', { required: 'Confirma tu contraseña.', validate: valor => valor === getValues('password') || 'Las contraseñas no coinciden.' })}
            autoComplete="new-password"
          />
          {errors.confirmarPassword && <small id="registro-error-confirmar" role="alert">{errors.confirmarPassword.message}</small>}
        </label><button type="button" className="passwordVisibilidad" aria-label={mostrarConfirmacion ? 'Ocultar confirmación de contraseña' : 'Mostrar confirmación de contraseña'} aria-pressed={mostrarConfirmacion} onClick={() => setMostrarConfirmacion(actual => !actual)} /></div>
        {error && <p role="alert" className="registroErrorGeneral">{error}</p>}
        <button className="registroCrear" disabled={isSubmitting}>{isSubmitting ? 'Procesando…' : 'Crear cuenta'}</button>
      </form>
      <p className="registroLogin"><Enlace a="/login" ir={ir}><span>¿Ya tienes cuenta?</span>{' '}<strong>Inicia sesión</strong></Enlace></p>
      <details className="registroDocente">
        <summary>Para solicitar rol docente, primero crea tu cuenta.</summary>
        <p>Primero crea tu cuenta y luego solicita el acceso docente.</p>
      </details>
    </section>
  </MarcoAcceso>
  return <MarcoAcceso ir={ir} ariaLabel="Inicio de sesión de ANATOMIX">
    <section className="loginTarjeta" aria-labelledby="loginTituloFormulario">
          <div className="loginTarjetaEncabezado">
        <span className="loginIcono"><img src={gorroAcceso} alt="" /></span>
            <span>
              <h2 id="loginTituloFormulario">Iniciar sesión</h2>
              <p><span className="loginTextoEscritorio">Una cuenta para estudiantes y público general.</span><span className="loginTextoMovil">Entra con tu cuenta de ANATOMIX.</span></p>
            </span>
          </div>
          <div className="loginPerfiles" role="group" aria-label="Perfil de acceso">
            <button type="button" aria-pressed={perfil === 'ESTUDIANTE'} className={perfil === 'ESTUDIANTE' ? 'loginPerfil loginPerfilActivo' : 'loginPerfil'} onClick={() => { if (perfil !== 'ESTUDIANTE') { reset(); setMensaje(''); setPerfil('ESTUDIANTE') } }}>Estudiante / público</button>
            <button type="button" aria-pressed={perfil === 'DOCENTE'} className={perfil === 'DOCENTE' ? 'loginPerfil loginPerfilActivo' : 'loginPerfil'} onClick={() => { if (perfil !== 'DOCENTE') { reset(); setMensaje(''); setPerfil('DOCENTE') } }}>Docente</button>
          </div>
          {expiracion && !error && (
            <div className="loginAvisoCaducada" role="status" aria-live="polite">
              <strong>{expiracion.titulo}</strong>
              <span>{expiracion.mensaje}</span>
            </div>
          )}
          <form className="loginFormulario" onSubmit={handleSubmit(enviar)} noValidate>
            <label className="loginCampo loginCampoCorreo">
              <span>Correo electrónico</span>
              <input
                type="email"
                placeholder="Correo electrónico"
                aria-invalid={Boolean(errors.email) || undefined}
                aria-describedby={errors.email ? 'login-error-email' : undefined}
                {...register('email', { required: 'Ingresa tu correo.' })}
                autoComplete="email"
              />
              {errors.email && <small id="login-error-email" role="alert">{errors.email.message}</small>}
            </label>
            <div className="loginPasswordWrap"><label className="loginCampo loginCampoPassword">
              <span>Contraseña</span>
              <input
                type={mostrarPassword ? 'text' : 'password'}
                placeholder="Contraseña"
                aria-invalid={Boolean(errors.password) || undefined}
                aria-describedby={errors.password ? 'login-error-password' : undefined}
                {...register('password', { required: 'Ingresa tu contraseña.' })}
                autoComplete="current-password"
              />
              {errors.password && <small id="login-error-password" role="alert">{errors.password.message}</small>}
            </label><button type="button" className="passwordVisibilidad" aria-label={mostrarPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'} aria-pressed={mostrarPassword} onClick={() => setMostrarPassword(actual => !actual)} /></div>
            {error && <p role="alert" className="loginErrorGeneral">{error}</p>}
            <button className="loginEntrar" disabled={isSubmitting}>{isSubmitting ? 'Procesando…' : 'Entrar'}</button>
          </form>
          <span className="loginSeparador" aria-hidden="true" />
          <p className="loginRegistro"><Enlace a="/registro" ir={ir}><span>¿Aún no tienes cuenta?</span>{' '}<strong className="loginRegistroEscritorio">Regístrate</strong>{' '}<strong className="loginRegistroMovil">Crear cuenta</strong></Enlace></p>
          <details className="loginModoMovil">
            <summary>Opciones de acceso</summary>
            <div role="group" aria-label="Perfil de acceso">
              <button type="button" aria-pressed={perfil === 'ESTUDIANTE'} onClick={() => { reset(); setMensaje(''); setPerfil('ESTUDIANTE') }}>Estudiante</button>
              <button type="button" aria-pressed={perfil === 'DOCENTE'} onClick={() => { reset(); setMensaje(''); setPerfil('DOCENTE') }}>Docente</button>
            </div>
          </details>
    </section>
  </MarcoAcceso>
}
function SinPermiso({ ir }: { ir: (a: string) => void }) {
  return <ErrorPagina codigo="403" ir={ir} />
}
function ErrorPagina({ codigo, ir }: { codigo: '403' | '404' | '500' | '504'; ir: (a: string) => void }) {
  const escritorio = useEscritorioPublico()
  const contenido = {
    '403': {
      icono: iconoError403,
      titulo: 'Acceso restringido',
      descripcion: 'No tienes permisos para entrar en esta sección. El rol docente debe estar aprobado.',
      accion: 'Iniciar sesión',
    },
    '404': {
      icono: iconoError404,
      titulo: 'No encontramos esta página',
      descripcion: 'Es posible que el enlace haya cambiado o que la página ya no exista.',
      accion: 'Explorar catálogo',
    },
    '500': {
      icono: iconoError500,
      titulo: 'No pudimos completar la operación',
      descripcion: 'Ocurrió un problema inesperado. Tus últimos cambios podrían no haberse guardado.',
      accion: 'Ir al catálogo',
    },
    '504': {
      icono: iconoError504,
      titulo: 'La conexión tardó demasiado',
      descripcion: 'El servidor no respondió a tiempo. Puedes volver a intentarlo más tarde.',
      accion: 'Ver catálogo',
    },
  }[codigo]
  if (escritorio) return <section className="panel centrado"><p className="etiqueta">ERROR {codigo}</p><h1>{contenido.titulo}</h1><Enlace a="/catalogo" ir={ir} className="boton">Volver al catálogo</Enlace></section>
  return <section className="errorCanvas" aria-labelledby="errorTitulo">
    <div className="errorDecoracion" aria-hidden="true">
      <img className="errorCurvaSuperior" src={curvaErrorSuperior} alt="" />
      <img className="errorCurvaIzquierda" src={curvaErrorIzquierda} alt="" />
      <img className="errorCurvaDerecha" src={curvaErrorDerecha} alt="" />
    </div>
    <CabeceraPublica ir={ir} enlaces={[{ ruta: '/', etiqueta: 'Inicio' }, { ruta: '/catalogo', etiqueta: 'Explorar' }]} />
    <div className="errorPanel">
      <img src={contenido.icono} alt="" />
      <p className="errorCodigo">ERROR {codigo}</p>
      <h1 id="errorTitulo">{contenido.titulo}</h1>
      <p className="errorDescripcion">{contenido.descripcion}</p>
      <div className="errorAcciones">
        <Enlace a={codigo === '403' ? '/perfil' : '/'} ir={ir} className="errorBotonInicio">{codigo === '403' ? 'Ir a mi perfil' : 'Volver al inicio'}</Enlace>
        <Enlace a={codigo === '403' ? '/login' : '/catalogo'} ir={ir} className="errorBotonCatalogo">{contenido.accion}</Enlace>
      </div>
    </div>
  </section>
}
