import { AdminProximamente } from './AdminProximamente'

export function AdminPapelera({ onVolverGeneral }: { onVolverGeneral?: () => void }) {
  return <AdminProximamente
    titulo="Papelera administrativa"
    subtitulo="Recuperación de actividades educativas y videos generales eliminados lógicamente."
    descripcion="Muy pronto podrás recuperar aquí los contenidos generales enviados a papelera sin afectar cursos privados ni apuntes personales."
    onVolverGeneral={onVolverGeneral}
    icono={
      <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
        <polyline points="3 6 5 6 21 6" />
        <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
        <path d="M10 11v6M14 11v6" />
      </svg>
    }
  />
}
