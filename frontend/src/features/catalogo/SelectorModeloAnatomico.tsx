import { SelectorBuscable } from '../../components/SelectorBuscable'
import type { ItemCatalogo } from '../docente/AnatomiaCurso'

type Props = {
  id?: string
  valor: string
  modelos: ItemCatalogo[]
  obligatorio?: boolean
  etiquetaValorHistorico?: string | null
  deshabilitado?: boolean
  preferirAbajo?: boolean
  miniaturaEnValor?: boolean
  etiquetaVacia?: string
  onChange: (valor: string) => void
}

export function SelectorModeloAnatomico({ id, valor, modelos, obligatorio = false, etiquetaValorHistorico,
  deshabilitado, preferirAbajo, miniaturaEnValor, etiquetaVacia, onChange }: Props) {
  return <SelectorBuscable
    id={id}
    valor={valor}
    opciones={modelos.map(modelo => ({
      valor: modelo.modeloId ?? `proximo:${modelo.clave}`,
      etiqueta: modelo.disponible && modelo.modeloId ? modelo.nombre : `${modelo.nombre} · Próximamente`,
      imagen: modelo.imagen,
      deshabilitada: !modelo.disponible || !modelo.modeloId,
    }))}
    etiquetaVacia={etiquetaVacia ?? (obligatorio ? 'Selecciona un modelo' : 'General (sin modelo anatómico)')}
    vacioSoloPlaceholder={obligatorio}
    etiquetaValorHistorico={etiquetaValorHistorico}
    deshabilitado={deshabilitado}
    preferirAbajo={preferirAbajo}
    miniaturaEnValor={miniaturaEnValor}
    ariaLabel="Modelo anatómico"
    onChange={onChange}
  />
}
