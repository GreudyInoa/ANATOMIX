import { useEffect, useState } from 'react'
import { api, ApiError, type Sesion, type SolicitudDocente } from '../../lib/api'
import { textoError } from '../../lib/errores'
import { CargaDiferida } from '../../components/CargaDiferida'
import { EncabezadoDocente } from './DocenteUI'
import {
  ModalCambiarPasswordDocente,
  ModalEditarPerfilDocente,
  obtenerIniciales,
  type PerfilCuentaOut,
} from './ModalesCuentaDocente'
import './perfil-docente.css'

type ModalActivo = 'editar' | 'password' | null

function resolverEstadoAcceso(esDocente: boolean, solicitud: SolicitudDocente | null): {
  etiqueta: string
  descripcion: string
  tono: 'verde' | 'ambar' | 'violeta' | 'rojo' | 'neutro'
  etiquetaAccion: string
} {
  if (esDocente) {
    return {
      etiqueta: 'Habilitado',
      descripcion: 'Tu cuenta tiene acceso docente activo para gestionar cursos, actividades y estudiantes.',
      tono: 'verde',
      etiquetaAccion: 'Ver solicitud',
    }
  }
  if (solicitud?.estado === 'PENDIENTE') {
    return {
      etiqueta: 'En revisión',
      descripcion: 'Tu solicitud docente fue enviada y se encuentra pendiente de revisión administrativa.',
      tono: 'ambar',
      etiquetaAccion: 'Ver solicitud',
    }
  }
  if (solicitud?.estado === 'CORRECCION_SOLICITADA') {
    return {
      etiqueta: 'Corrección solicitada',
      descripcion: 'La administración indicó observaciones que debes revisar antes de reenviar tu solicitud.',
      tono: 'violeta',
      etiquetaAccion: 'Ver solicitud',
    }
  }
  if (solicitud?.estado === 'RECHAZADA') {
    return {
      etiqueta: 'Rechazada',
      descripcion: 'Tu última solicitud docente no fue aprobada. Puedes revisar el detalle y volver a postular.',
      tono: 'rojo',
      etiquetaAccion: 'Ver solicitud',
    }
  }
  if (solicitud?.estado === 'APROBADA') {
    return {
      etiqueta: 'Rol no vigente',
      descripcion: 'Tu solicitud fue aprobada, pero el rol docente no está habilitado actualmente en tu cuenta.',
      tono: 'ambar',
      etiquetaAccion: 'Ver solicitud',
    }
  }
  return {
    etiqueta: 'Sin solicitud',
    descripcion: 'Aún no has enviado una solicitud de verificación docente.',
    tono: 'neutro',
    etiquetaAccion: 'Solicitar acceso',
  }
}

export function PerfilDocente({
  sesion,
  solicitud,
  ir,
  onAbrirSolicitud,
  actualizarSesion,
}: {
  sesion: Sesion
  solicitud: SolicitudDocente | null
  ir: (destino: string) => void
  onAbrirSolicitud?: () => void
  actualizarSesion: (datos: Pick<Sesion, 'nombre'>) => void
}) {
  const [perfil, setPerfil] = useState<PerfilCuentaOut | null>(null)
  const [errorCarga, setErrorCarga] = useState('')
  const [modal, setModal] = useState<ModalActivo>(null)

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

  const esDocente = sesion.capacidades.includes('DOCENTE')
  const nombre = perfil?.nombre ?? sesion.nombre
  const iniciales = obtenerIniciales(nombre)
  const acceso = resolverEstadoAcceso(esDocente, solicitud)

  return <section className="perfilDocVista" aria-label="Mi perfil">
    <EncabezadoDocente
      titulo="Mi perfil"
      descripcion="Gestiona tu cuenta y tu seguridad."
    />

    {errorCarga && <p className="docenteAlerta" role="alert">{errorCarga}</p>}

    <div className="perfilDocPaneles">
      <article className="perfilDocTarjeta perfilDocIdentidad" aria-labelledby="perfilDocIdentidadTitulo">
        <div className="perfilDocIdentidadIzq">
          <span className="perfilDocAvatar" aria-hidden="true">{iniciales}</span>
          <div className="perfilDocIdentidadTexto">
            <div className="perfilDocNombreFila">
              <h2 id="perfilDocIdentidadTitulo">{nombre}</h2>
              <span className="perfilDocRolBadge">{esDocente ? 'Docente' : 'Cuenta personal'}</span>
            </div>
            <p className="perfilDocCorreo">
              {perfil?.email ?? (errorCarga ? 'Correo no disponible' : <CargaDiferida>Consultando correo…</CargaDiferida>)}
            </p>
          </div>
        </div>
        <div className="perfilDocIdentidadAccion">
          <button
            type="button"
            className="docenteBoton"
            disabled={!perfil}
            onClick={() => setModal('editar')}
          >
            Editar perfil
          </button>
        </div>
      </article>

      <div className="perfilDocFilaSecundaria">
        <article className="perfilDocTarjeta perfilDocSeccion" aria-labelledby="perfilDocAccesoTitulo">
          <div className="perfilDocSeccionCuerpo">
            <div className="perfilDocSeccionCabecera">
              <h2 id="perfilDocAccesoTitulo">Acceso docente</h2>
              <span className={`perfilDocEstadoPildora ${acceso.tono}`}>{acceso.etiqueta}</span>
            </div>
            <p>{acceso.descripcion}</p>
          </div>
          <div className="perfilDocSeccionAccion">
            <button
              type="button"
              className="docenteBoton secundario"
              onClick={() => {
                if (esDocente && onAbrirSolicitud) {
                  onAbrirSolicitud()
                  return
                }
                ir('/docente/solicitud')
              }}
            >
              {acceso.etiquetaAccion}
            </button>
          </div>
        </article>

        <article className="perfilDocTarjeta perfilDocSeccion" aria-labelledby="perfilDocSeguridadTitulo">
          <div className="perfilDocSeccionCuerpo">
            <div className="perfilDocSeccionCabecera">
              <h2 id="perfilDocSeguridadTitulo">Seguridad de la cuenta</h2>
            </div>
            <p>Gestiona la contraseña de tu cuenta.</p>
          </div>
          <div className="perfilDocSeccionAccion">
            <button
              type="button"
              className="docenteBoton secundario"
              onClick={() => setModal('password')}
            >
              Cambiar contraseña
            </button>
          </div>
        </article>
      </div>
    </div>

    {modal === 'editar' && perfil && (
      <ModalEditarPerfilDocente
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
      <ModalCambiarPasswordDocente onCerrar={() => setModal(null)} />
    )}
  </section>
}
