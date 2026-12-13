import { SelectorBuscable } from '../../components/SelectorBuscable'
import type { ItemCatalogo } from '../docente/AnatomiaCurso'

type Props = {
  modelos: ItemCatalogo[]
  modeloId: string
  estado?: string
  orden: string
  mostrarEstado: boolean
  tipo: 'actividad' | 'video'
  onModelo: (valor: string) => void
  onEstado: (valor: string) => void
  onOrden: (valor: string) => void
}

export function SelectoresFiltroRecursos({ modelos, modeloId, estado = '', orden, mostrarEstado, tipo, onModelo, onEstado, onOrden }: Props) {
  return <>
    <div className="bibActCampoFiltro"><span>Modelo anatómico</span><SelectorBuscable
      valor={modeloId} etiquetaVacia="Todos" ariaLabel="Filtrar por modelo anatómico" miniaturaEnValor
      etiquetaValorHistorico="Modelo seleccionado"
      opciones={modelos.map(modelo => ({
        valor: modelo.modeloId ?? `proximo:${modelo.clave}`,
        etiqueta: `${modelo.nombre}${modelo.disponible ? '' : ' · Próximamente'}`,
        imagen: modelo.imagen,
        deshabilitada: !modelo.disponible || !modelo.modeloId,
      }))}
      onChange={onModelo}
    /></div>
    {mostrarEstado && <div className="bibActCampoFiltro"><span>Estado</span><SelectorBuscable
      valor={estado} etiquetaVacia="Todos" ariaLabel="Filtrar por estado" buscable={false}
      opciones={[{ valor: 'BORRADOR', etiqueta: 'Borrador' }, { valor: 'PUBLICADA', etiqueta: tipo === 'actividad' ? 'Publicada' : 'Publicado' }, { valor: 'ARCHIVADA', etiqueta: tipo === 'actividad' ? 'Archivada' : 'Archivado' }]}
      onChange={onEstado}
    /></div>}
    <div className="bibActCampoFiltro"><span>Orden</span><SelectorBuscable
      valor={orden} etiquetaVacia="Más recientes" ariaLabel="Ordenar recursos" buscable={false} vacioSoloPlaceholder
      opciones={[{ valor: 'actualizadoEn,desc', etiqueta: 'Más recientes' }, { valor: 'titulo,asc', etiqueta: 'Título A–Z' }, { valor: 'creadoEn,asc', etiqueta: 'Más antiguos' }]}
      onChange={onOrden}
    /></div>
  </>
}
