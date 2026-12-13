import type { ReactNode } from 'react'
import { CargaDiferida } from './CargaDiferida'
import { obtenerIniciales } from './perfilCuenta'
import iconoSeguridad from '../assets/perfil/escudo-verificado.svg'

export function PerfilCuentaPaneles({ nombre, email, rol, perfilCargado, errorCarga, onEditar, onCambiarPassword, complemento, seguridadHorizontal = false }: {
  nombre: string
  email?: string
  rol: string
  perfilCargado: boolean
  errorCarga: boolean
  onEditar: () => void
  onCambiarPassword: () => void
  complemento?: ReactNode
  seguridadHorizontal?: boolean
}) {
  const contenidoSeguridad = <div className="perfilDocSeccionCuerpo">
    <div className="perfilDocSeccionCabecera"><h2 id="perfilDocSeguridadTitulo">Seguridad de la cuenta</h2></div>
    <p>Gestiona la contraseña de tu cuenta.</p>
  </div>

  return <div className="perfilDocPaneles">
    <article className="perfilDocTarjeta perfilDocIdentidad" aria-labelledby="perfilDocIdentidadTitulo">
      <div className="perfilDocIdentidadIzq">
        <span className="perfilDocAvatar" aria-hidden="true">{obtenerIniciales(nombre)}</span>
        <div className="perfilDocIdentidadTexto">
          <div className="perfilDocNombreFila">
            <h2 id="perfilDocIdentidadTitulo">{nombre}</h2>
            <span className="perfilDocRolBadge">{rol}</span>
          </div>
          <p className="perfilDocCorreo">{email ?? (errorCarga ? 'Correo no disponible' : <CargaDiferida>Consultando correo…</CargaDiferida>)}</p>
        </div>
      </div>
      <div className="perfilDocIdentidadAccion">
        <button type="button" className="docenteBoton" disabled={!perfilCargado} onClick={onEditar}>Editar perfil</button>
      </div>
    </article>

    <div className={`perfilDocFilaSecundaria${complemento ? '' : ' unaColumna'}`}>
      {complemento}
      <article className={`perfilDocTarjeta perfilDocSeccion${seguridadHorizontal ? ' perfilDocSeccionHorizontal' : ''}`} aria-labelledby="perfilDocSeguridadTitulo">
        {seguridadHorizontal ? <div className="perfilDocSeccionContenido">
          <span className="perfilDocSeguridadIcono" aria-hidden="true"><img src={iconoSeguridad} alt="" /></span>
          {contenidoSeguridad}
        </div> : contenidoSeguridad}
        <div className="perfilDocSeccionAccion">
          <button type="button" className="docenteBoton secundario" onClick={onCambiarPassword}>Cambiar contraseña</button>
        </div>
      </article>
    </div>
  </div>
}
