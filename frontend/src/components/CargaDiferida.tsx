import { useEffect, useState, type ReactNode } from 'react'

export function CargaDiferida({ children, demora = 400 }: { children: ReactNode; demora?: number }) {
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    const temporizador = window.setTimeout(() => setVisible(true), demora)
    return () => window.clearTimeout(temporizador)
  }, [demora])

  return visible ? children : null
}
