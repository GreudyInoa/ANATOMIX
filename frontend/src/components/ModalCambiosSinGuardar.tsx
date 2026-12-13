import { ModalAccesible } from './ModalAccesible'
import './modal-cambios-sin-guardar.css'

type Props = {
  abierto: boolean
  descripcion: string
  onContinuar: () => void
  onDescartar: () => void
  bloqueado?: boolean
  claseBoton?: string
}

export function ModalCambiosSinGuardar({ abierto, descripcion, onContinuar, onDescartar, bloqueado = false, claseBoton = '' }: Props) {
  return <ModalAccesible
    abierto={abierto}
    onCerrar={onContinuar}
    titulo="Cambios sin guardar"
    descripcion={descripcion}
    icono={<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M10.3 3.8 1.9 18.2a2 2 0 0 0 1.7 3h16.8a2 2 0 0 0 1.7-3L13.7 3.8a2 2 0 0 0-3.4 0Z"/><path d="M12 9v5m0 3h.01"/></svg>}
    tamano="compacto"
    claseAdicional="axModalSalida"
    cerrarBloqueado={bloqueado}
    pie={<>
      <button type="button" className={claseBoton} disabled={bloqueado} onClick={onContinuar}>Continuar editando</button>
      <button type="button" className={`${claseBoton} axModalSalirPeligro`} disabled={bloqueado} onClick={onDescartar}>Descartar y salir</button>
    </>}
  />
}
