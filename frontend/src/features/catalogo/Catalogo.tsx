import { useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type TransitionEvent } from 'react'
import type { Sesion } from '../../lib/api'
import { CabeceraPublica } from '../../components/CabeceraPublica'
import { ModalAccesible } from '../../components/ModalAccesible'
import { NavbarEstudiante } from '../../components/NavbarEstudiante'
import { limpiarContextoCursoExplorador } from '../estudiantes/anatomiaVisual'
import curvas from '../../assets/portada/curvas-luminosas.svg'
import ojo from '../../assets/catalogo/ojo.webp'
import corazon from '../../assets/catalogo/corazon.webp'
import oido from '../../assets/catalogo/oido.webp'
import pulmones from '../../assets/catalogo/pulmones.webp'
import craneo from '../../assets/catalogo/craneo.webp'
import iconoAcceso from '../../assets/catalogo/icono-acceso.svg'
import './catalogo.css'

type Props = {
  ir: (ruta: string) => void
  acceso: (ruta: string) => void
  salir: () => void
  sesion: Sesion | null
  sesionPendiente?: boolean
}

type Modulo = {
  clave: string
  nombre: string
  organo: string
  imagen: string
  ancho: number
  alto: number
  disponible: boolean
  detalle?: string
  copia?: boolean
}

// Los extremos repiten solo la imagen para que la secuencia visual sea continua.
// Las copias nunca ofrecen acciones ni aparecen en la navegación accesible.
const modulos: Modulo[] = [
  { clave: 'craneo-inicio', nombre: 'Sistema óseo', organo: 'craneo', imagen: craneo, ancho: 640, alto: 640, disponible: false, copia: true },
  { clave: 'ojo', nombre: 'Ojo humano', organo: 'ojo', imagen: ojo, ancho: 800, alto: 789, disponible: true, detalle: 'Explora sus partes y funciones.' },
  { clave: 'corazon', nombre: 'Corazón', organo: 'corazon', imagen: corazon, ancho: 640, alto: 640, disponible: false },
  { clave: 'oido', nombre: 'Oído', organo: 'oido', imagen: oido, ancho: 640, alto: 640, disponible: false },
  { clave: 'pulmones', nombre: 'Sistema respiratorio', organo: 'pulmones', imagen: pulmones, ancho: 640, alto: 640, disponible: false },
  { clave: 'craneo-final', nombre: 'Sistema óseo', organo: 'craneo', imagen: craneo, ancho: 640, alto: 640, disponible: false },
  { clave: 'ojo-final', nombre: 'Ojo humano', organo: 'ojo', imagen: ojo, ancho: 800, alto: 789, disponible: true, copia: true },
]

export function Catalogo({ ir, acceso, salir, sesion, sesionPendiente = false }: Props) {
  const [posicion, setPosicion] = useState(0)
  const [modalAbierto, setModalAbierto] = useState(false)
  const botonOjo = useRef<HTMLButtonElement>(null)
  const posicionVisual = useRef(0)
  const destinoPendiente = useRef(0)
  const animando = useRef(false)
  const gestoInicioRef = useRef<{ x: number; y: number } | null>(null)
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

  function alIniciarGesto(evento: PointerEvent<HTMLDivElement>) {
    if ((evento.target as HTMLElement).closest('button, a')) {
      gestoInicioRef.current = null
      return
    }
    gestoInicioRef.current = { x: evento.clientX, y: evento.clientY }
  }

  function alTerminarGesto(evento: PointerEvent<HTMLDivElement>) {
    const inicio = gestoInicioRef.current
    gestoInicioRef.current = null
    if (!inicio) return
    const dx = evento.clientX - inicio.x
    const dy = evento.clientY - inicio.y
    if (Math.abs(dx) >= 42 && Math.abs(dx) > Math.abs(dy)) {
      mover(dx < 0 ? 1 : -1)
    }
  }

  function cerrarModal() {
    setModalAbierto(false)
    setTimeout(() => botonOjo.current?.focus(), 0)
  }

  function irRegistro() {
    sessionStorage.setItem('anatomix-retorno', '/explorador/ojo')
    ir('/registro')
  }

  return <section className={`catalogoCanvas${sesionPendiente ? ' sesionPendiente' : ''}`} aria-label="Catálogo anatómico">
    <img className="catalogoCurvas" src={curvas} alt="" />
    {sesion ? (
      <NavbarEstudiante ruta="/catalogo" sesion={sesion} ir={ir} salir={salir} />
    ) : (
      <CabeceraPublica
        ir={ir}
        destinoMarca="/"
        ariaLabelNav="Navegación principal"
        enlaces={[
          { ruta: '/', etiqueta: 'Inicio' },
          { ruta: '/catalogo', etiqueta: 'Explorar', activo: true },
        ]}
        mostrarLogin
      />
    )}
    <div className="catalogoContenido">
      <div className="catalogoIntroduccion"><h1>Módulos de aprendizaje</h1><p>Elige un tema para explorar en 3D</p></div>
      <div className="catalogoListaMovil" aria-label="Módulos de aprendizaje">
        <article className="catalogoOjoMovil" aria-label="Ojo humano, disponible">
          <span className="catalogoDisponibleInsignia">DISPONIBLE</span>
          <img src={ojo} alt="" width={1024} height={1024} fetchPriority="high" />
          <h2>Ojo humano</h2>
          <p>Explora sus partes y funciones.</p>
          <button type="button" className="catalogoExplorar" onClick={() => { if (sesion) { limpiarContextoCursoExplorador(); ir('/explorador/ojo') } else setModalAbierto(true) }}>Explorar <span aria-hidden="true">→</span></button>
        </article>
        <div className="catalogoProximosMovil">
          {modulos.filter(modulo => !modulo.disponible && !modulo.copia).map(modulo => (
            <article key={modulo.clave} className="catalogoProximoMovil" aria-label={`${modulo.nombre}, próximamente`}>
              <img src={modulo.imagen} alt="" width={modulo.ancho} height={modulo.alto} loading="lazy" />
              <div><h2>{modulo.nombre}</h2><span><span className="catalogoCandado" aria-hidden="true" /> Próximamente</span></div>
            </article>
          ))}
        </div>
      </div>
      <div className="catalogoCarrusel" role="region" aria-roledescription="carrusel" aria-label="Módulos de aprendizaje" onKeyDown={teclado}>
        <div
          className="catalogoEscena"
          onPointerDown={alIniciarGesto}
          onPointerUp={alTerminarGesto}
          onPointerCancel={() => { gestoInicioRef.current = null }}
        >
          <div className="catalogoPista" style={{ '--posicion': posicion } as CSSProperties} onTransitionEnd={terminarPaso}>
            {modulos.map((modulo, indice) => {
              const central = indice >= posicion + 1 && indice <= posicion + 3
              const lateral = indice === posicion || indice === posicion + 4
              const etapa = central ? 'central' : lateral ? 'lateral' : 'oculta'
              const esLcp = modulo.clave === 'ojo'
              return <article key={modulo.clave} data-modulo={modulo.organo} data-etapa={etapa} className={`catalogoTarjeta ${modulo.disponible ? 'catalogoDisponible' : ''}`} aria-label={`${modulo.nombre}, ${modulo.disponible ? 'disponible' : 'próximamente'}`} aria-hidden={!central}>
                <div className="catalogoImagen">
                  <img
                    src={modulo.imagen}
                    alt=""
                    width={modulo.ancho}
                    height={modulo.alto}
                    draggable="false"
                    decoding="async"
                    fetchPriority={esLcp ? 'high' : (!central ? 'low' : undefined)}
                    loading={!esLcp && !central ? 'lazy' : undefined}
                  />
                </div>
                <div className="catalogoTarjetaCuerpo">
                  <h2>{modulo.nombre}</h2>
                  {modulo.detalle && <p>{modulo.detalle}</p>}
                </div>
                <div className="catalogoTarjetaPie">
                  {modulo.disponible && !modulo.copia
                    ? <button ref={botonOjo} type="button" className="catalogoExplorar" tabIndex={central ? 0 : -1} onClick={() => { if (sesion) { limpiarContextoCursoExplorador(); ir('/explorador/ojo') } else setModalAbierto(true) }}>Explorar <span aria-hidden="true">→</span></button>
                    : <span className="catalogoProximamente" aria-label={`${modulo.nombre}: próximamente`}><span className="catalogoCandado" aria-hidden="true" />Próximamente</span>}
                </div>
              </article>
            })}
          </div>
        </div>
        <div className="catalogoControles" aria-label="Controles del carrusel">
          <button type="button" className="catalogoFlecha catalogoAnterior" aria-label="Módulos anteriores" disabled={posicion === 0} onClick={() => mover(-1)}><span aria-hidden="true">‹</span></button>
          <div className="catalogoIndicadores" aria-label="Posición del carrusel">
            {Array.from({ length: maximo + 1 }, (_, indice) => (
              <button
                key={indice}
                type="button"
                aria-label={`Mostrar posición ${indice + 1} de ${maximo + 1}`}
                aria-current={indice === posicion ? 'true' : undefined}
                onClick={() => cambiar(indice)}
              />
            ))}
          </div>
          <button type="button" className="catalogoFlecha" aria-label="Módulos siguientes" disabled={posicion === maximo} onClick={() => mover(1)}><span aria-hidden="true">›</span></button>
        </div>
        <span className="sr-only" role="status">Posición {posicion + 1} de {maximo + 1}. {modulos.slice(posicion + 1, posicion + 4).map(modulo => modulo.nombre).join(', ')}.</span>
      </div>
    </div>

    <ModalAccesible
      abierto={modalAbierto}
      onCerrar={cerrarModal}
      variante="acceso"
      ocultarCabecera
      ariaLabelledBy="catalogoModalTitulo"
      ariaDescribedBy="catalogoModalDescripcion"
      labelCerrar="Cerrar modal"
    >
      <img className="catalogoIconoModal" src={iconoAcceso} alt="" />
      <h2 id="catalogoModalTitulo" className="catalogoModalTitulo">Explora el ojo humano en 3D</h2>
      <p id="catalogoModalDescripcion" className="catalogoModalDescripcion">
        El catálogo está abierto a todos. Para entrar al explorador 3D necesitas crear una cuenta o iniciar sesión.
      </p>
      <div className="catalogoAccionesModal">
        <button type="button" className="catalogoCrearCuenta" onClick={irRegistro}>Crear cuenta para explorar</button>
        <div className="catalogoAccionesSecundarias">
          <button type="button" className="catalogoIniciarModal" onClick={() => acceso('/explorador/ojo')}>Iniciar sesión</button>
          <button type="button" className="catalogoVolverModal" onClick={cerrarModal}>Volver al catálogo</button>
        </div>
      </div>
    </ModalAccesible>
  </section>
}
