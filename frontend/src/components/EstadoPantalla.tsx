import type { ReactNode } from 'react'

type Props = {
  etiqueta?: string
  titulo?: string
  descripcion: string
  rol?: 'status' | 'alert'
  acciones?: ReactNode
}

export function EstadoPantalla({ etiqueta, titulo, descripcion, rol, acciones }: Props) {
  return (
    <div className="axEstadoWrap">
      <section className="axEstadoCaja" role={rol}>
        {etiqueta && <p className="axInsignia">{etiqueta}</p>}
        {titulo && <h1>{titulo}</h1>}
        <p>{descripcion}</p>
        {acciones && <div className="axEstadoAcciones">{acciones}</div>}
      </section>
    </div>
  )
}
