import { ModalAccesible } from './ModalAccesible'
import './modal-cerrar-sesion.css'

type Props = { abierto: boolean; cerrando: boolean; error?: string; onCerrar: () => void; onConfirmar: () => void }

export function ModalCerrarSesion({ abierto, cerrando, error, onCerrar, onConfirmar }: Props) {
  return <ModalAccesible abierto={abierto} onCerrar={onCerrar} cerrarBloqueado={cerrando} titulo="Cerrar sesión" descripcion="¿Quieres cerrar tu sesión de ANATOMIX?" tamano="compacto" claseAdicional="axCerrarSesionModal" icono={<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5M21 12H9"/></svg>} pie={<><button type="button" className="axCerrarSesionSecundario" disabled={cerrando} onClick={onCerrar}>Cancelar</button><button type="button" className="axCerrarSesionPrimario" disabled={cerrando} aria-busy={cerrando || undefined} onClick={onConfirmar}>{cerrando ? 'Cerrando…' : 'Cerrar sesión'}</button></>}>
    {error && <p role="alert" className="axCerrarSesionError">{error}</p>}
  </ModalAccesible>
}
