import { AdminProximamente } from './AdminProximamente'

export function AdminActividades({ onVolverGeneral }: { onVolverGeneral?: () => void }) {
  return <AdminProximamente
    titulo="Actividades educativas"
    subtitulo="Gestión centralizada de actividades educativas generales de ANATOMIX."
    descripcion="Muy pronto podrás crear, editar, publicar y archivar aquí las actividades educativas generales independientes de los cursos privados."
    onVolverGeneral={onVolverGeneral}
    icono={
      <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
        <path d="M9 11l3 3L22 4" />
        <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
      </svg>
    }
  />
}
