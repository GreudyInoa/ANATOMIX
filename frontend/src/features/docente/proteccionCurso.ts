import type { Curso } from '../../lib/api'

export function esCursoFinalizado(curso: Curso | null | undefined): boolean {
  return Boolean(curso && (curso.finalizado || curso.estado === 'FINALIZADO'))
}

export function esCursoProtegido(curso: Curso | null | undefined): boolean {
  if (!curso) return false
  if (typeof curso.protegidoAcademicamente === 'boolean') return curso.protegidoAcademicamente
  return esCursoFinalizado(curso)
    || (curso.cantidadInscritos ?? 0) > 0
    || Boolean(curso.tieneHistorialAcademico)
}

export function motivoBloqueoBorrador(curso: Curso | null | undefined): string | null {
  if (!curso || curso.estado === 'BORRADOR') return null
  if (esCursoFinalizado(curso)) {
    return 'No puedes devolver a borrador un curso finalizado.'
  }
  if ((curso.cantidadInscritos ?? 0) > 0) {
    return 'No puedes devolver a borrador un curso con estudiantes inscritos.'
  }
  if (curso.tieneHistorialAcademico || curso.puedeVolverABorrador === false) {
    return 'Este curso conserva historial académico y no puede volver a borrador.'
  }
  return null
}

export function motivoBloqueoEliminacion(curso: Curso | null | undefined): string | null {
  if (!curso) return null
  if (esCursoFinalizado(curso)) {
    return 'No puedes eliminar un curso finalizado.'
  }
  if ((curso.cantidadInscritos ?? 0) > 0) {
    return 'No puedes eliminar un curso con estudiantes inscritos.'
  }
  if (curso.tieneHistorialAcademico || curso.protegidoAcademicamente) {
    return 'Este curso conserva historial académico y no puede enviarse a la papelera.'
  }
  return null
}

export function motivoBloqueoAnatomia(curso: Curso | null | undefined): string {
  if (esCursoFinalizado(curso)) {
    return 'No puedes modificar los modelos anatómicos de un curso finalizado.'
  }
  if ((curso?.cantidadInscritos ?? 0) > 0) {
    return 'No puedes modificar los modelos anatómicos de un curso con estudiantes inscritos.'
  }
  return 'No puedes modificar los modelos anatómicos de un curso que conserva historial académico.'
}

export function motivoBloqueoPracticas(curso: Curso | null | undefined): string {
  if (esCursoFinalizado(curso)) {
    return 'No puedes modificar las prácticas de un curso finalizado.'
  }
  if ((curso?.cantidadInscritos ?? 0) > 0) {
    return 'No puedes modificar las prácticas de un curso con estudiantes inscritos.'
  }
  return 'No puedes modificar las prácticas de un curso que conserva historial académico.'
}

export function motivoBloqueoExamen(curso: Curso | null | undefined): string {
  if (esCursoFinalizado(curso)) {
    return 'No puedes modificar el examen final de un curso finalizado.'
  }
  if ((curso?.cantidadInscritos ?? 0) > 0) {
    return 'No puedes modificar el examen final de un curso con estudiantes inscritos.'
  }
  return 'No puedes modificar el examen final de un curso que conserva historial académico.'
}

export function motivoBloqueoMaterial(curso: Curso | null | undefined, accion: 'eliminar' | 'sustituir'): string {
  if (esCursoFinalizado(curso)) {
    return `No puedes ${accion} materiales educativos de un curso finalizado.`
  }
  if ((curso?.cantidadInscritos ?? 0) > 0) {
    return `No puedes ${accion} materiales educativos de un curso con estudiantes inscritos.`
  }
  return `No puedes ${accion} materiales educativos de un curso que conserva historial académico.`
}
