import { useCallback, useEffect, useState, type ReactNode } from 'react'
import type { Experiencia, Sesion } from '../types/auth'

export const CLAVE_EXPERIENCIA = 'anatomix-experiencia'
export const CLAVE_RETORNO = 'anatomix-retorno'
export const CLAVE_RETORNO_ROL = 'anatomix-retorno-rol'

const RUTAS_ADMIN = new Set([
  '/admin',
  '/admin/solicitudes',
  '/admin/actividades',
  '/admin/videos',
  '/admin/videos/nuevo',
  '/admin/papelera',
  '/admin/auditoria',
  '/admin/usuarios',
  '/admin/catalogo',
  '/admin/perfil',
])

const RUTAS_ESPACIO_DOCENTE = new Set([
  '/docente',
  '/docente/perfil',
  '/docente/solicitud',
  '/docente/cursos',
  '/docente/cursos/nuevo',
  '/docente/actividades',
  '/docente/estudiantes',
  '/docente/papelera',
  '/solicitar-docencia',
])

export function retornoValido(ruta: string): string {
  return /^\/(catalogo|perfil|explorador\/ojo|mis-cursos|apuntes|unirse(?:\/[A-Za-z0-9-]{4,32})?|cursos\/[0-9a-f-]{36}(?:\/(?:practica|examen))?|actividades\/[0-9a-f-]{36})$/.test(ruta)
    ? ruta
    : '/catalogo'
}

export function retornoRolValido(ruta: string | null, rol: 'ADMIN' | 'DOCENTE'): string | null {
  if (!ruta || !ruta.startsWith('/') || ruta.startsWith('//') || ruta.includes('?') || ruta.includes('#')) {
    return null
  }
  const clasif = clasificarRuta(ruta)
  if (rol === 'ADMIN') return clasif.esRutaAdmin ? ruta : null
  return clasif.esRutaEspacioDocente ? ruta : null
}

export function avisar(texto: string) {
  dispatchEvent(new CustomEvent('anatomix:aviso', { detail: texto }))
}

export function experienciaGuardada(): Experiencia | null {
  const valor = sessionStorage.getItem(CLAVE_EXPERIENCIA)
  return valor === 'educativa' || valor === 'docente' ? valor : null
}

export function useRuta() {
  const [ubicacion, setUbicacion] = useState(() => ({ ruta: location.pathname, query: location.search }))

  useEffect(() => {
    const cambio = () => {
      if (!['/login', '/registro'].includes(location.pathname)) {
        sessionStorage.removeItem(CLAVE_RETORNO)
        sessionStorage.removeItem(CLAVE_RETORNO_ROL)
      }
      setUbicacion({ ruta: location.pathname, query: location.search })
    }
    addEventListener('popstate', cambio)
    return () => removeEventListener('popstate', cambio)
  }, [])

  const ir = useCallback((destino: string) => {
    const url = new URL(destino, location.origin)
    if (['/login', '/registro'].includes(location.pathname) && !['/login', '/registro'].includes(url.pathname)) {
      sessionStorage.removeItem(CLAVE_RETORNO)
      sessionStorage.removeItem(CLAVE_RETORNO_ROL)
    }
    history.pushState(null, '', `${url.pathname}${url.search}`)
    setUbicacion({ ruta: url.pathname, query: url.search })
    scrollTo(0, 0)
  }, [])

  const reemplazar = useCallback((destino: string) => {
    const url = new URL(destino, location.origin)
    history.replaceState(null, '', `${url.pathname}${url.search}`)
    setUbicacion({ ruta: url.pathname, query: url.search })
    scrollTo(0, 0)
  }, [])

  return { ruta: ubicacion.ruta, query: ubicacion.query, ir, reemplazar }
}

export function Enlace({
  a,
  ir,
  children,
  className = '',
}: {
  a: string
  ir: (a: string) => void
  children: ReactNode
  className?: string
}) {
  return (
    <a
      href={a}
      className={className}
      onClick={e => {
        if (!e.ctrlKey && !e.metaKey) {
          e.preventDefault()
          ir(a)
        }
      }}
    >
      {children}
    </a>
  )
}

export function Redireccion({ destino, reemplazar }: { destino: string; reemplazar: (a: string) => void }) {
  useEffect(() => {
    reemplazar(destino)
  }, [destino, reemplazar])
  return null
}

export type ClasificacionRuta = {
  esRutaAdmin: boolean
  esRutaEspacioDocente: boolean
  esRutaActividadDocenteLegada: boolean
  esRutaEducativaPrivada: boolean
  esRutaPublicaDeAcceso: boolean
  coincidenciaUnirse: RegExpExecArray | null
  coincidenciaCursoEstudiante: RegExpExecArray | null
  coincidenciaPracticaUnificada: RegExpExecArray | null
  coincidenciaPracticaCurso: RegExpExecArray | null
  coincidenciaExamenCurso: RegExpExecArray | null
  coincidenciaActividadGeneral: RegExpExecArray | null
  esVistaEstudiantil: boolean
}

export function clasificarRuta(ruta: string): ClasificacionRuta {
  const esRutaAdmin = RUTAS_ADMIN.has(ruta)
    || /^\/admin\/solicitudes\/[0-9a-f-]{36}$/.test(ruta)
    || ruta === '/admin/actividades/nueva'
    || /^\/admin\/actividades\/[0-9a-f-]{36}\/editar$/.test(ruta)
    || /^\/admin\/videos\/[0-9a-f-]{36}\/editar$/.test(ruta)
    || /^\/admin\/catalogo\/[0-9a-f-]{36}(?:\/estructuras\/[0-9a-f-]{36})?$/.test(ruta)
    || /^\/admin\/catalogo\/[0-9a-f-]{36}\/explorar$/.test(ruta)
  const esRutaEspacioDocente = RUTAS_ESPACIO_DOCENTE.has(ruta)
    || /^\/docente\/cursos\/[0-9a-f-]{36}\/(invitar|participantes)$/.test(ruta)
    || /^\/docente\/estudiantes\/[0-9a-f-]{36}$/.test(ruta)
  const esRutaActividadDocenteLegada = ruta === '/docente/actividades/nueva'
    || /^\/docente\/actividades\/[0-9a-f-]{36}$/.test(ruta)
    || /^\/docente\/actividades\/[0-9a-f-]{36}\/editar$/.test(ruta)
  const coincidenciaUnirse = /^\/unirse(?:\/([A-Za-z0-9-]{1,64}))?$/.exec(ruta)
  const coincidenciaCursoEstudiante = /^\/cursos\/([0-9a-f-]{36})$/.exec(ruta)
  const coincidenciaPracticaUnificada = /^\/cursos\/([0-9a-f-]{36})\/practica$/.exec(ruta)
  const coincidenciaPracticaCurso = /^\/cursos\/([0-9a-f-]{36})\/practicas\/([0-9a-f-]{36})$/.exec(ruta)
  const coincidenciaExamenCurso = /^\/cursos\/([0-9a-f-]{36})\/examen$/.exec(ruta)
  const coincidenciaActividadGeneral = /^\/actividades\/([0-9a-f-]{36})$/.exec(ruta)
  const esRutaEducativaPrivada = ruta === '/perfil'
    || ruta === '/explorador/ojo'
    || ruta === '/actividades'
    || ruta === '/mis-cursos'
    || ruta === '/apuntes'
    || Boolean(coincidenciaCursoEstudiante)
    || Boolean(coincidenciaPracticaUnificada)
    || Boolean(coincidenciaPracticaCurso)
    || Boolean(coincidenciaExamenCurso)
    || Boolean(coincidenciaActividadGeneral)
  const esRutaPublicaDeAcceso = ruta === '/' || ruta === '/login' || ruta === '/registro'
  const esVistaEstudiantil = Boolean(coincidenciaUnirse)
    || ruta === '/mis-cursos'
    || ruta === '/apuntes'
    || ruta === '/explorador/ojo'
    || ruta === '/actividades'
    || Boolean(coincidenciaCursoEstudiante)
    || Boolean(coincidenciaPracticaUnificada)
    || Boolean(coincidenciaPracticaCurso)
    || Boolean(coincidenciaExamenCurso)
    || Boolean(coincidenciaActividadGeneral)

  return {
    esRutaAdmin,
    esRutaEspacioDocente,
    esRutaActividadDocenteLegada,
    esRutaEducativaPrivada,
    esRutaPublicaDeAcceso,
    coincidenciaUnirse,
    coincidenciaCursoEstudiante,
    coincidenciaPracticaUnificada,
    coincidenciaPracticaCurso,
    coincidenciaExamenCurso,
    coincidenciaActividadGeneral,
    esVistaEstudiantil,
  }
}

export function resolverDestinoIncompatible(
  ruta: string,
  clasificacion: ClasificacionRuta,
  sesion: Sesion | null,
  experiencia: Experiencia | null,
): string | null {
  if (!sesion) return null
  const esDocente = sesion.capacidades.includes('DOCENTE')
  const esAdmin = sesion.capacidades.includes('ADMIN')
  const inicioExperiencia = esAdmin
    ? '/admin'
    : experiencia === 'docente'
      ? (esDocente ? '/docente' : '/docente/solicitud')
      : '/catalogo'

  if (clasificacion.esRutaPublicaDeAcceso) return inicioExperiencia
  if (esAdmin && !clasificacion.esRutaAdmin && ruta !== '/500') return '/admin'
  if (!esAdmin && experiencia === 'docente' && (ruta === '/catalogo' || clasificacion.esRutaEducativaPrivada)) {
    return inicioExperiencia
  }
  if (!esAdmin && experiencia !== 'docente' && (clasificacion.esRutaEspacioDocente || ruta.startsWith('/docente/'))) {
    return '/catalogo'
  }
  return null
}
