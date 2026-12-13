import { BibliotecaActividades } from '../docente/BibliotecaActividades'

export function AdminActividades({ ruta = '/admin/actividades', ir = () => {} }: {
  ruta?: string
  ir?: (destino: string) => void
}) {
  return <BibliotecaActividades ambito="admin" rutaAdmin={ruta} irAdmin={ir} />
}
