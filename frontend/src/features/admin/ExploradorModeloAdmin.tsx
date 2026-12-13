import { useEffect, useState } from 'react'
import { api, type AdminCatalogo } from '../../lib/api'
import { textoError } from '../../lib/errores'
import { Explorador } from '../explorador/Explorador'
import { modeloAnatomicoUtilizable, moduloAnatomico } from '../catalogo/modulosAnatomicos'

type Seleccion = { unidadId: string; nombre: string; slug: string; version: string }

export function ExploradorModeloAdmin({ modeloId, ir }: { modeloId: string; ir: (ruta: string) => void }) {
  const [seleccion, setSeleccion] = useState<Seleccion | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let vigente = true
    api<AdminCatalogo>('/api/admin/catalogo').then(catalogo => {
      if (!vigente) return
      const unidad = catalogo.unidades.find(item => item.modelos.some(modelo => modelo.id === modeloId))
      const modelo = unidad?.modelos.find(item => item.id === modeloId)
      const modulo = unidad && moduloAnatomico(unidad.slug, unidad.nombre)
      if (!unidad || !modelo || !modeloAnatomicoUtilizable(modelo.estado) || !modulo?.disponible) {
        setError('El modelo 3D no está disponible para explorar.')
        return
      }
      setSeleccion({ unidadId: unidad.id, nombre: unidad.nombre, slug: modulo.organo, version: modelo.versionActivo })
    }).catch(fallo => { if (vigente) setError(textoError(fallo, 'No se pudo consultar el modelo.')) })
    return () => { vigente = false }
  }, [modeloId])

  if (error) return <section role="alert"><p>{error}</p><button type="button" onClick={() => ir(`/admin/catalogo/${modeloId}`)}>Volver al detalle anatómico</button></section>
  if (!seleccion) return <p role="status">Cargando modelo 3D…</p>
  return <Explorador ir={ir} modeloAdmin={{ ...seleccion, id: modeloId, regreso: `/admin/catalogo/${modeloId}` }} />
}
