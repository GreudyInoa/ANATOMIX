import iconoPerfil from '../assets/docente/perfil.svg'
import './perfil-menu.css'

export function PerfilBoton({ destino, ir }: { destino: string; ir: (ruta: string) => void }) {
  return <button type="button" className="perfilBoton" aria-label="Ir a mi perfil" onClick={() => ir(destino)}><img src={iconoPerfil} alt="" /></button>
}
