import { useEffect, useState } from 'react'
import { api, ApiError, type Sesion } from '../../lib/api'
import { textoError } from '../../lib/errores'
import { PerfilCuentaPaneles } from '../../components/PerfilCuentaPaneles'
import { AdminEncabezado } from '../admin/AdminEncabezado'
import {
  ModalCambiarPasswordCuenta,
  ModalEditarPerfilCuenta,
  type PerfilCuentaOut,
} from './ModalesCuentaCompartidos'
import curvasLuminosas from '../../assets/portada/curvas-luminosas.svg'
import curvaSuperior from '../../assets/login/curva-superior.svg'
import '../docente/docente-079.css'
import '../docente/perfil-docente.css'
import './perfil.css'

export function Perfil({
  sesion,
  actualizarSesion,
}: {
  sesion: Sesion
  contexto?: 'educativo' | 'docente' | 'admin'
  estado?: string | null
  ir?: (ruta: string) => void
  salir?: () => void
  actualizarSesion: (datos: Pick<Sesion, 'nombre'>) => void
}) {
  const [perfil, setPerfil] = useState<PerfilCuentaOut | null>(null)
  const [errorCarga, setErrorCarga] = useState('')
  const [modal, setModal] = useState<'editar' | 'password' | null>(null)

  useEffect(() => {
    let vigente = true
    api<PerfilCuentaOut>('/api/me')
      .then(datos => { if (vigente) setPerfil(datos) })
      .catch(fallo => {
        if (vigente && !(fallo instanceof ApiError && fallo.status === 401)) {
          setErrorCarga(textoError(fallo))
        }
      })
    return () => { vigente = false }
  }, [])

  return (
    <section className="perfilEstShell" aria-label="Mi perfil">
      <div className="docenteFondoDecorativo" aria-hidden="true">
        <span className="docenteFondoHalo docenteFondoHaloSupDer" />
        <span className="docenteFondoHalo docenteFondoHaloInfIzq" />
        <span className="docenteFondoHalo docenteFondoHaloInfDer" />
        <img className="docenteFondoCurvaSupDer" src={curvaSuperior} alt="" decoding="async" />
        <img className="docenteFondoCurvasBase" src={curvasLuminosas} alt="" decoding="async" />
      </div>
      <div className="perfilEstContenedor perfilDocVista">
        <AdminEncabezado
          titulo="Mi perfil"
          descripcion="Gestiona tu cuenta y tu seguridad."
        />

        {errorCarga && <p className="perfilEstAlerta" role="alert">{errorCarga}</p>}

        <PerfilCuentaPaneles
          nombre={perfil?.nombre ?? sesion.nombre}
          email={perfil?.email}
          rol="Estudiante"
          perfilCargado={Boolean(perfil)}
          errorCarga={Boolean(errorCarga)}
          onEditar={() => setModal('editar')}
          onCambiarPassword={() => setModal('password')}
          seguridadHorizontal
        />

        {modal === 'editar' && perfil && (
          <ModalEditarPerfilCuenta
            perfil={perfil}
            onCerrar={() => setModal(null)}
            onGuardado={actualizado => {
              setPerfil(actualizado)
              actualizarSesion({ nombre: actualizado.nombre })
              setModal(null)
            }}
          />
        )}

        {modal === 'password' && (
          <ModalCambiarPasswordCuenta onCerrar={() => setModal(null)} />
        )}
      </div>
    </section>
  )
}
