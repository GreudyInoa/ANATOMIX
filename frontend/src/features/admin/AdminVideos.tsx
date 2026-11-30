import { AdminProximamente } from './AdminProximamente'

export function AdminVideos({ onVolverGeneral }: { onVolverGeneral?: () => void }) {
  return <AdminProximamente
    titulo="Videos educativos"
    subtitulo="Gestión de videos educativos generales vinculados por unidad y estructura anatómica."
    descripcion="Muy pronto podrás gestionar aquí los videos educativos generales de ANATOMIX y su vinculación con el catálogo anatómico."
    onVolverGeneral={onVolverGeneral}
    icono={
      <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
        <polygon points="23 7 16 12 23 17 23 7" />
        <rect x="1" y="5" width="15" height="14" rx="2" />
      </svg>
    }
  />
}
