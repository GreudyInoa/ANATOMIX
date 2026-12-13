import { ModalAccesible } from './ModalAccesible'
import './papelera-acciones.css'

export type AccionPapelera = 'restaurar' | 'eliminar'
export type TipoPapelera = 'curso' | 'actividad' | 'video'

export function IconoLupaPapelera() {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.6-3.6"/></svg>
}

export function IconoRecursoPapelera({ tipo }: { tipo: TipoPapelera }) {
  if (tipo === 'video') return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m10 9 5 3-5 3z"/></svg>
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 3h9l4 4v14H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z"/><path d="M15 3v5h4M8 12h8M8 16h6"/></svg>
}

function IconoRestaurar() {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7L3 8" /><path d="M3 3v5h5" /></svg>
}

export function IconoPapelera() {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><polyline points="3 6 5 6 21 6" /><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" /><path d="M10 11v6M14 11v6" /><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" /></svg>
}

export function AccionesPapelera({ nombre, ocupado, restaurarDeshabilitado = false, onRestaurar, onEliminar }: {
  nombre: string
  ocupado: boolean
  restaurarDeshabilitado?: boolean
  onRestaurar: () => void
  onEliminar: () => void
}) {
  return <div className="papAccionesFila">
    <button type="button" className="papBtnRestaurar" aria-label={`Restaurar ${nombre}`} title={restaurarDeshabilitado ? 'El plazo de recuperación venció' : 'Restaurar'} disabled={ocupado || restaurarDeshabilitado} onClick={onRestaurar}><IconoRestaurar /></button>
    <button type="button" className="papBtnRestaurar papBtnEliminar" aria-label={`Eliminar permanentemente ${nombre}`} title="Eliminar permanentemente" disabled={ocupado} onClick={onEliminar}><IconoPapelera /></button>
  </div>
}

export function ConfirmacionPapelera({ accion, nombre, tipo, ocupado, error, onCerrar, onConfirmar }: {
  accion: AccionPapelera
  nombre: string
  tipo: TipoPapelera
  ocupado: boolean
  error: string
  onCerrar: () => void
  onConfirmar: () => void
}) {
  const eliminar = accion === 'eliminar'
  return <ModalAccesible abierto titulo={eliminar ? 'Eliminar permanentemente' : `Restaurar ${tipo}`} icono={eliminar ? <IconoPapelera /> : <IconoRestaurar />} onCerrar={onCerrar} cerrarBloqueado={ocupado} claseAdicional={`papModalConfirmacion ${eliminar ? 'papModalEliminar' : 'papModalRestaurar'}`} pie={<>
    <button type="button" className="papModalBtn" disabled={ocupado} onClick={onCerrar}>Cancelar</button>
    <button type="button" className={`papModalBtn ${eliminar ? 'peligro' : 'principal'}`} disabled={ocupado} aria-busy={ocupado || undefined} onClick={onConfirmar}>{eliminar ? 'Eliminar definitivamente' : 'Restaurar'}</button>
  </>}>
    <p>{eliminar ? `Este ${tipo} se eliminará definitivamente y no podrás recuperarlo.` : `El ${tipo} volverá como borrador.`}</p>
    <div className="papModalRecurso"><IconoRecursoPapelera tipo={tipo} /><span><strong>{nombre}</strong><small>{tipo[0].toUpperCase() + tipo.slice(1)}</small></span></div>
    {error && <p role="alert" className="papModalError">{error}</p>}
  </ModalAccesible>
}
