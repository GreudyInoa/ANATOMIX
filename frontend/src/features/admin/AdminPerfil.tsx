import { useEffect, useState } from 'react'
import { api, ApiError, type Sesion } from '../../lib/api'
import { textoError } from '../../lib/errores'
import { PerfilCuentaPaneles } from '../../components/PerfilCuentaPaneles'
import { ModalCambiarPasswordCuenta, ModalEditarPerfilCuenta, type PerfilCuentaOut } from '../perfil/ModalesCuentaCompartidos'
import { AdminEncabezado } from './AdminEncabezado'
import '../docente/perfil-docente.css'

export function AdminPerfil({ sesion, actualizarSesion }: {
  sesion: Sesion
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
        if (vigente && !(fallo instanceof ApiError && fallo.status === 401)) setErrorCarga(textoError(fallo))
      })
    return () => { vigente = false }
  }, [])

  return <section className="perfilDocVista" aria-label="Mi perfil">
    <AdminEncabezado titulo="Mi perfil" descripcion="Gestiona tu cuenta y tu seguridad." />
    {errorCarga && <p className="adminAlerta error" role="alert">{errorCarga}</p>}
    <PerfilCuentaPaneles nombre={perfil?.nombre ?? sesion.nombre} email={perfil?.email} rol="Administrador"
      perfilCargado={Boolean(perfil)} errorCarga={Boolean(errorCarga)}
      onEditar={() => setModal('editar')} onCambiarPassword={() => setModal('password')}
      seguridadHorizontal />
    {modal === 'editar' && perfil && <ModalEditarPerfilCuenta perfil={perfil} onCerrar={() => setModal(null)}
      onGuardado={actualizado => {
        setPerfil(actualizado)
        actualizarSesion({ nombre: actualizado.nombre })
        setModal(null)
      }} />}
    {modal === 'password' && <ModalCambiarPasswordCuenta onCerrar={() => setModal(null)} />}
  </section>
}
