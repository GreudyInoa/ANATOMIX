import isotipo from '../assets/portada/isotipo-anatomix.svg'

export function MarcaNavbar({ destino, ir, className }: { destino: string; ir: (ruta: string) => void; className: string }) {
  return <a href={destino} className={className} onClick={evento => { if (evento.button === 0 && !evento.ctrlKey && !evento.metaKey && !evento.shiftKey && !evento.altKey) { evento.preventDefault(); ir(destino) } }}><img src={isotipo} alt="" /><span>ANATOMIX</span></a>
}
