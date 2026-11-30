import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type TransitionEvent } from 'react'
import type { Sesion } from '../../lib/api'
import { MarcaNavbar } from '../../components/MarcaNavbar'
import { NavbarEstudiante } from '../../components/NavbarEstudiante'
import { limpiarContextoCursoExplorador } from '../estudiantes/anatomiaVisual'
import curvas from '../../assets/portada/curvas-luminosas.svg'
import ojo from '../../assets/catalogo/ojo.png'
import corazon from '../../assets/catalogo/corazon.png'
import oido from '../../assets/catalogo/oido.png'
import pulmones from '../../assets/catalogo/pulmones.png'
import craneo from '../../assets/catalogo/craneo.png'
import iconoAcceso from '../../assets/catalogo/icono-acceso.svg'
import './catalogo.css'

type Props = {
  ir: (ruta: string) => void
  acceso: (ruta: string) => void
  salir: () => void
  sesion: Sesion | null
}

type Modulo = {
  clave: string
  nombre: string
  organo: string
  imagen: string
  disponible: boolean
  detalle?: string
  copia?: boolean
}

// Los extremos repiten solo la imagen para que la secuencia visual sea continua.
// Las copias nunca ofrecen acciones ni aparecen en la navegación accesible.
const modulos: Modulo[] = [
  { clave: 'craneo-inicio', nombre: 'Sistema óseo', organo: 'craneo', imagen: craneo, disponible: false, copia: true },
  { clave: 'ojo', nombre: 'Ojo humano', organo: 'ojo', imagen: ojo, disponible: true, detalle: 'Explora sus partes y funciones.' },
  { clave: 'corazon', nombre: 'Corazón', organo: 'corazon', imagen: corazon, disponible: false },
  { clave: 'oido', nombre: 'Oído', organo: 'oido', imagen: oido, disponible: false },
  { clave: 'pulmones', nombre: 'Sistema respiratorio', organo: 'pulmones', imagen: pulmones, disponible: false },
  { clave: 'craneo-final', nombre: 'Sistema óseo', organo: 'craneo', imagen: craneo, disponible: false },
  { clave: 'ojo-final', nombre: 'Ojo humano', organo: 'ojo', imagen: ojo, disponible: true, copia: true },
]

function ModalAcceso({ cerrar, registro, login }: { cerrar: () => void; registro: () => void; login: () => void }) {
  const dialogo = useRef<HTMLDialogElement>(null)
  const botonCerrar = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    const elemento = dialogo.current
    if (!elemento) return
    elemento.showModal()
    botonCerrar.current?.focus()
    return () => { if (elemento.open) elemento.close() }
  }, [])

  return <dialog ref={dialogo} className="catalogoDialogo" aria-labelledby="catalogoModalTitulo" aria-describedby="catalogoModalDescripcion" onCancel={evento => { evento.preventDefault(); cerrar() }} onClick={evento => { if (evento.target === evento.currentTarget) cerrar() }}>
    <button ref={botonCerrar} type="button" className="catalogoCerrarModal" aria-label="Cerrar modal" onClick={cerrar}>×</button>
    <img className="catalogoIconoModal" src={iconoAcceso} alt="" />
    <h2 id="catalogoModalTitulo">Explora el ojo humano en 3D</h2>
    <p id="catalogoModalDescripcion">El catálogo está abierto a todos. Para entrar al explorador 3D necesitas crear una cuenta o iniciar sesión.</p>
    <div className="catalogoAccionesModal">
      <button type="button" className="catalogoCrearCuenta" onClick={registro}>Crear cuenta para explorar</button>
      <div className="catalogoAccionesSecundarias">
        <button type="button" className="catalogoIniciarModal" onClick={login}>Iniciar sesión</button>
        <button type="button" className="catalogoVolverModal" onClick={cerrar}>Volver al catálogo</button>
      </div>
    </div>
  </dialog>
}

function ModalCreditosModelo({ cerrar }: { cerrar: () => void }) {
  const dialogo = useRef<HTMLDialogElement>(null)
  const botonCerrar = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    const elemento = dialogo.current
    if (!elemento) return
    elemento.showModal()
    botonCerrar.current?.focus()
    return () => { if (elemento.open) elemento.close() }
  }, [])

  return <dialog
    ref={dialogo}
    className="catalogoDialogo catalogoDialogoCreditos"
    aria-labelledby="catalogoCreditosTitulo"
    onCancel={evento => { evento.preventDefault(); cerrar() }}
    onClick={evento => { if (evento.target === evento.currentTarget) cerrar() }}
  >
    <button ref={botonCerrar} type="button" className="catalogoCerrarModal" aria-label="Cerrar créditos del modelo" onClick={cerrar}>×</button>
    <h2 id="catalogoCreditosTitulo">Créditos y licencia del modelo 3D</h2>
    <p className="catalogoCreditosSub">Procedencia y trazabilidad técnica del módulo Ojo humano (ANATOMIX Eye V1).</p>
    <dl className="catalogoCreditosDl">
      <div>
        <dt>Base geométrica</dt>
        <dd>
          <a href="https://humanatlas.io/3d-reference-library" target="_blank" rel="noopener noreferrer">
            Human Reference Atlas (HRA) / HuBMAP Consortium
          </a>{' '}
          — Eye Female Right v1.3
        </dd>
      </div>
      <div>
        <dt>Licencia</dt>
        <dd>CC BY 4.0 (Human Reference Atlas); nervio óptico con revisión de distribución pendiente.</dd>
      </div>
      <div>
        <dt>Versión del activo</dt>
        <dd>1.1.0-review (respaldo 1.0.1-review conservado)</dd>
      </div>
      <div>
        <dt>Modificaciones realizadas</dt>
        <dd>
          Soldado topológico y suavizado de normales, apertura sellada del borde esclerocorneal, mapeo UV anatómico, 16 materiales PBR con texturas procedurales propias (aproximación visual educativa para estroma del iris, esclerótica, limbo, coroides y arcadas vasculares retinianas) y geometría propia reconstruida del nervio óptico retrobulbar.
        </dd>
      </div>
      <div>
        <dt>Estado de validación</dt>
        <dd>Modelo candidato en revisión técnica (pendiente de validación anatómica experta, revisión definitiva de licencia del derivado y pruebas en móvil físico).</dd>
      </div>
    </dl>
    <div className="catalogoCreditosPie">
      <button type="button" className="catalogoVolverModal" onClick={cerrar}>Cerrar</button>
    </div>
  </dialog>
}

export function Catalogo({ ir, acceso, salir, sesion }: Props) {
  const [posicion, setPosicion] = useState(0)
  const [modalAbierto, setModalAbierto] = useState(false)
  const [creditosAbierto, setCreditosAbierto] = useState(false)
  const botonOjo = useRef<HTMLButtonElement>(null)
  const botonCreditos = useRef<HTMLButtonElement>(null)
  const posicionVisual = useRef(0)
  const destinoPendiente = useRef(0)
  const animando = useRef(false)
  const maximo = 2

  function iniciarPaso() {
    const actual = posicionVisual.current
    const destino = destinoPendiente.current
    if (actual === destino) { animando.current = false; return }
    const siguiente = actual + Math.sign(destino - actual)
    animando.current = true
    posicionVisual.current = siguiente
    setPosicion(siguiente)
  }
  function solicitar(nueva: number) {
    const destino = Math.min(maximo, Math.max(0, nueva))
    destinoPendiente.current = destino
    if (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches) {
      animando.current = false
      posicionVisual.current = destino
      setPosicion(destino)
      return
    }
    if (!animando.current) iniciarPaso()
  }
  function cambiar(nueva: number) { solicitar(nueva) }
  function mover(direccion: number) { solicitar(destinoPendiente.current + direccion) }
  function terminarPaso(evento: TransitionEvent<HTMLDivElement>) {
    if (evento.target !== evento.currentTarget || evento.propertyName !== 'transform') return
    animando.current = false
    iniciarPaso()
  }
  function teclado(evento: KeyboardEvent<HTMLElement>) {
    if (evento.key === 'ArrowRight') { evento.preventDefault(); mover(1) }
    else if (evento.key === 'ArrowLeft') { evento.preventDefault(); mover(-1) }
    else if (evento.key === 'Home') { evento.preventDefault(); cambiar(0) }
    else if (evento.key === 'End') { evento.preventDefault(); cambiar(maximo) }
  }
  function cerrarModal() {
    setModalAbierto(false)
    setTimeout(() => botonOjo.current?.focus(), 0)
  }
  function cerrarCreditos() {
    setCreditosAbierto(false)
    setTimeout(() => botonCreditos.current?.focus(), 0)
  }
  function irRegistro() {
    sessionStorage.setItem('anatomix-retorno', '/explorador/ojo')
    ir('/registro')
  }
  function enlace(ruta: string, texto: string, clase = '') {
    return <a href={ruta} className={clase} onClick={evento => {
      if (evento.button === 0 && !evento.ctrlKey && !evento.metaKey && !evento.shiftKey && !evento.altKey) {
        evento.preventDefault(); ir(ruta)
      }
    }}>{texto}</a>
  }

  return <section className="catalogoCanvas" aria-label="Catálogo anatómico">
    <img className="catalogoCurvas" src={curvas} alt="" />
    {sesion ? (
      <NavbarEstudiante ruta="/catalogo" sesion={sesion} ir={ir} salir={salir} />
    ) : (
      <header className="catalogoHeader">
        <MarcaNavbar destino="/" ir={ir} className="catalogoMarca" />
        <nav className="catalogoNav" aria-label="Navegación principal">
          {enlace('/', 'Inicio')}
          {enlace('/catalogo', 'Explorar', 'catalogoActivo')}
        </nav>
        <div className="catalogoCuenta">{enlace('/login', 'Iniciar sesión', 'catalogoLogin')}</div>
      </header>
    )}
    <div className="catalogoContenido">
      <div className="catalogoIntroduccion"><h1>Módulos de aprendizaje</h1><p>Elige un tema para explorar en 3D</p></div>
      <div className="catalogoCarrusel" role="region" aria-roledescription="carrusel" aria-label="Módulos de aprendizaje" onKeyDown={teclado}>
        <div className="catalogoEscena">
          <div className="catalogoPista" style={{ '--posicion': posicion } as CSSProperties} onTransitionEnd={terminarPaso}>
            {modulos.map((modulo, indice) => {
              const central = indice >= posicion + 1 && indice <= posicion + 3
              const lateral = indice === posicion || indice === posicion + 4
              const etapa = central ? 'central' : lateral ? 'lateral' : 'oculta'
              return <article key={modulo.clave} data-modulo={modulo.organo} data-etapa={etapa} className={`catalogoTarjeta ${modulo.disponible ? 'catalogoDisponible' : ''}`} aria-label={`${modulo.nombre}, ${modulo.disponible ? 'disponible' : 'próximamente'}`} aria-hidden={!central}>
                <div className="catalogoImagen"><img src={modulo.imagen} alt="" draggable="false" /></div>
                <h2>{modulo.nombre}</h2>
                {modulo.detalle && <p>{modulo.detalle}</p>}
                {modulo.disponible && !modulo.copia
                  ? <button ref={botonOjo} type="button" className="catalogoExplorar" tabIndex={central ? 0 : -1} onClick={() => { if (sesion) { limpiarContextoCursoExplorador(); ir('/explorador/ojo') } else setModalAbierto(true) }}>Explorar <span aria-hidden="true">→</span></button>
                  : <span className="catalogoProximamente" aria-label={`${modulo.nombre}: próximamente`}><span className="catalogoCandado" aria-hidden="true" />Próximamente</span>}
              </article>
            })}
          </div>
        </div>
        <div className="catalogoControles" aria-label="Controles del carrusel">
          <button type="button" className="catalogoFlecha catalogoAnterior" aria-label="Módulos anteriores" disabled={posicion === 0} onClick={() => mover(-1)}><span aria-hidden="true">‹</span></button>
          <div className="catalogoIndicadores" aria-label="Posición del carrusel">{Array.from({ length: maximo + 1 }, (_, indice) => <button key={indice} type="button" aria-label={`Mostrar posición ${indice + 1} de ${maximo + 1}`} aria-current={indice === posicion ? 'true' : undefined} onClick={() => cambiar(indice)} />)}</div>
          <button type="button" className="catalogoFlecha" aria-label="Módulos siguientes" disabled={posicion === maximo} onClick={() => mover(1)}><span aria-hidden="true">›</span></button>
        </div>
        <span className="sr-only" role="status">Posición {posicion + 1} de {maximo + 1}. {modulos.slice(posicion + 1, posicion + 4).map(modulo => modulo.nombre).join(', ')}.</span>
      </div>
      <div className="catalogoPieCreditos">
        <button
          ref={botonCreditos}
          type="button"
          className="catalogoCreditosBtn"
          onClick={() => setCreditosAbierto(true)}
        >
          Créditos y licencia del modelo 3D
        </button>
      </div>
    </div>
    {modalAbierto && <ModalAcceso cerrar={cerrarModal} registro={irRegistro} login={() => acceso('/explorador/ojo')} />}
    {creditosAbierto && <ModalCreditosModelo cerrar={cerrarCreditos} />}
  </section>
}
