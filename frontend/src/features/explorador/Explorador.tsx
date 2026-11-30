import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import {
  AlwaysStencilFunc,
  BackSide,
  Box3,
  DecrementWrapStencilOp,
  DoubleSide,
  FrontSide,
  IncrementWrapStencilOp,
  MOUSE,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  NotEqualStencilFunc,
  Object3D,
  Plane,
  ReplaceStencilOp,
  Sphere,
  Vector3,
  type Intersection,
} from 'three'
import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib'
import { api, type Actividad, type AdminVideo, type Pagina } from '../../lib/api'
import { educacion, enfermedadesOculares, type EnfermedadOcular } from './educacion'
import { IconoEstructuraOjo } from './IconosAnatomiaOjo'
import { leerContextoCursoExplorador, limpiarContextoCursoExplorador } from '../estudiantes/anatomiaVisual'
import { prepararApunteDesdeExplorador } from '../apuntes/MisApuntes'
import {
  crearUuidExploracion,
  registrarEventoExploracion,
  type MetadatosExploracion,
  type TipoEventoExploracion,
} from './exploracionEventos'
import './explorador.css'

const UNIDAD_OJO_ID = '00000000-0000-0000-0000-000000000001'

type Structure = { structureId: string; label: string; meshKeys: string[]; visibleByDefault: boolean }
type Manifest = { organId: string; modelVersion?: string; reviewStatus: string; structures: Structure[] }
type SceneData = {
  manifest: Manifest
  scene: Object3D
  center: Vector3
  radius: number
  bytes: number
  ms: number
}
type ModoVisual = 'ensamblado' | 'corte' | 'capas' | 'transparencia'
type AcordeonSeccion = 'funcion' | 'datos' | 'enfermedades' | null
type GrupoIcono = 'principales' | 'internas' | 'medios' | 'soporte'
type GrupoEstructuras = {
  id: string
  titulo: string
  icono: GrupoIcono
  inicialAbierto: boolean
  estructuras: string[]
}

const GRUPOS_ESTRUCTURAS_OJO: GrupoEstructuras[] = [
  {
    id: 'principales',
    titulo: 'Estructuras principales',
    icono: 'principales',
    inicialAbierto: true,
    estructuras: ['cornea', 'iris', 'cristalino', 'retina', 'nervio_optico', 'esclerotica'],
  },
  {
    id: 'internas',
    titulo: 'Capas y regiones internas',
    icono: 'internas',
    inicialAbierto: false,
    estructuras: ['coroides', 'disco_optico', 'macula', 'fovea'],
  },
  {
    id: 'medios',
    titulo: 'Medios transparentes',
    icono: 'medios',
    inicialAbierto: false,
    estructuras: ['humor_acuoso', 'humor_vitreo'],
  },
  {
    id: 'soporte',
    titulo: 'Enfoque y soporte',
    icono: 'soporte',
    inicialAbierto: false,
    estructuras: ['pupila', 'cuerpo_ciliar', 'procesos_ciliares', 'ligamentos_suspensorios', 'limbo'],
  },
]

const ORDEN_ESTRUCTURAS = GRUPOS_ESTRUCTURAS_OJO.flatMap(g => g.estructuras)

function IconoGrupo({ tipo }: { tipo: GrupoIcono }) {
  if (tipo === 'principales') {
    return (
      <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="1.85" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M2 12s3.8-6.4 10-6.4S22 12 22 12s-3.8 6.4-10 6.4S2 12 2 12Z" />
        <circle cx="12" cy="12" r="3.1" />
        <circle cx="11" cy="11" r="0.8" fill="currentColor" stroke="none" />
      </svg>
    )
  }
  if (tipo === 'internas') {
    return (
      <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="1.85" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M15.5 4.2a8 8 0 1 1 0 15.6" />
        <path d="M14.2 7a5.2 5.2 0 1 1 0 10" />
        <path d="M4 12H2M6.2 7.5 4.8 6.2M6.2 16.5l-1.4 1.3" />
      </svg>
    )
  }
  if (tipo === 'medios') {
    return (
      <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="1.85" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M12 3.2C8.3 8 5.8 11.3 5.8 14.6a6.2 6.2 0 0 0 12.4 0c0-3.3-2.5-6.6-6.2-11.4Z" />
        <path d="M9.5 14.8a2.6 2.6 0 0 0 2.6 2.2" />
      </svg>
    )
  }
  return (
    <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="1.85" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="8" />
      <circle cx="12" cy="12" r="3.2" />
      <path d="M12 4v2.6M12 17.4V20M4 12h2.6M17.4 12H20" />
    </svg>
  )
}

function IconoAcordeon({ seccion }: { seccion: Exclude<AcordeonSeccion, null> }) {
  if (seccion === 'funcion') {
    return (
      <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <circle cx="12" cy="12" r="3.2" />
        <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.01a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51h.01a1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.01a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z" />
      </svg>
    )
  }
  if (seccion === 'datos') {
    return (
      <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M9 18h6" />
        <path d="M10 21.5h4" />
        <path d="M12 2.5a6.5 6.5 0 0 0-3.8 11.78c.7.52 1.15 1.32 1.25 2.22h5.1c.1-.9.55-1.7 1.25-2.22A6.5 6.5 0 0 0 12 2.5Z" />
      </svg>
    )
  }
  return (
    <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3.5" y="3.5" width="17" height="17" rx="4.5" />
      <path d="M12 8v8M8 12h8" />
    </svg>
  )
}

function IconoChevron({ abierto }: { abierto: boolean }) {
  return (
    <svg
      className={`expChevronSvg${abierto ? ' abierto' : ''}`}
      viewBox="0 0 24 24"
      width="15"
      height="15"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.1"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <polyline points="6 9 12 15 18 9" />
    </svg>
  )
}

const CAPAS_EXTERNAS = new Set(['esclerotica', 'coroides', 'cornea', 'limbo'])
const ESTRUCTURAS_INTERNAS = new Set([
  'cristalino', 'retina', 'coroides', 'humor_vitreo', 'humor_acuoso',
  'cuerpo_ciliar', 'procesos_ciliares', 'ligamentos_suspensorios',
  'disco_optico', 'macula', 'fovea',
])
const ESTRUCTURAS_SIN_CORTE = new Set(['disco_optico', 'fovea', 'nervio_optico'])
const COLORES_SECCION_SOLIDA: Record<string, string> = {
  coroides: '#3d1016',
  retina: '#b54232',
  cuerpo_ciliar: '#542126',
  cristalino: '#d8ecef',
  cornea: '#d2eef6',
}
const PLANO_CORTE = new Plane(new Vector3(1, 0, 0), 0.00065)

const DESPLAZAMIENTO_CAPAS: Record<string, [number, number, number]> = {
  cornea: [0, 0, 0.55],
  humor_acuoso: [0, 0, 0.36],
  limbo: [0, 0, 0.32],
  iris: [0, 0, 0.22],
  cristalino: [0, 0, 0.08],
  ligamentos_suspensorios: [0, 0, 0.04],
  cuerpo_ciliar: [0, 0.06, 0.02],
  procesos_ciliares: [0, -0.06, 0.02],
  humor_vitreo: [0, 0, -0.06],
  retina: [0, 0, -0.16],
  macula: [0, 0, -0.22],
  fovea: [0, 0, -0.24],
  disco_optico: [0, 0, -0.22],
  coroides: [0, 0, -0.28],
  esclerotica: [0, 0, -0.36],
  nervio_optico: [0, 0, -0.52],
}

function Escena({
  data,
  selected,
  hidden,
  isolated,
  opacity,
  visualMode,
  onSelect,
  controls,
  mode,
  resetSignal,
  calloutRef,
  mostrarEtiqueta3D,
}: {
  data: SceneData
  selected: string | null
  hidden: Set<string>
  isolated: string | null
  opacity: number
  visualMode: ModoVisual
  onSelect: (id: string) => void
  controls: React.RefObject<OrbitControlsImpl | null>
  mode: 'rotate' | 'pan'
  resetSignal: number
  calloutRef: React.RefObject<HTMLDivElement | null>
  mostrarEtiqueta3D: boolean
}) {
  const { camera, size } = useThree()
  const gesture = useRef({ x: 0, y: 0, dragged: false })
  const scene = useMemo(() => data.scene.clone(true), [data.scene])
  const keys = useMemo(
    () => new Map(data.manifest.structures.flatMap(s => s.meshKeys.map(key => [key, s.structureId]))),
    [data.manifest],
  )
  const puntoAnclaRef = useRef<Vector3 | null>(null)
  const tempVec = useMemo(() => new Vector3(), [])

  const basePositions = useMemo(() => {
    const mapa = new Map<string, Vector3>()
    scene.traverse(obj => {
      if (obj instanceof Mesh) mapa.set(obj.name, obj.position.clone())
    })
    return mapa
  }, [scene])

  const prevModeRef = useRef<ModoVisual>('ensamblado')

  useEffect(() => {
    const targetY = data.center.y - data.radius * 0.14
    const dist = Math.max(data.radius * 2.85, 0.036)
    camera.position.set(data.center.x + data.radius * 0.24, targetY + data.radius * 0.08, data.center.z + dist)
    camera.lookAt(data.center.x, targetY, data.center.z)
    camera.updateProjectionMatrix()
    if (controls.current) {
      controls.current.target.set(data.center.x, targetY, data.center.z)
      controls.current.update()
    }
  }, [camera, controls, data.center, data.radius, resetSignal])

  useEffect(() => {
    if (prevModeRef.current === visualMode) return
    const eraCorte = prevModeRef.current === 'corte'
    prevModeRef.current = visualMode
    const targetY = data.center.y - data.radius * 0.14
    const dist = Math.max(data.radius * 2.85, 0.036)
    if (visualMode === 'corte') {
      camera.position.set(data.center.x - dist * 0.78, targetY + data.radius * 0.14, data.center.z + dist * 0.62)
      camera.lookAt(data.center.x, targetY, data.center.z)
      controls.current?.target.set(data.center.x, targetY, data.center.z)
      controls.current?.update()
    } else if (eraCorte) {
      camera.position.set(data.center.x + data.radius * 0.24, targetY + data.radius * 0.08, data.center.z + dist)
      camera.lookAt(data.center.x, targetY, data.center.z)
      controls.current?.target.set(data.center.x, targetY, data.center.z)
      controls.current?.update()
    }
  }, [visualMode, camera, controls, data.center, data.radius])

  useEffect(() => {
    const factorExpansion = data.radius * 0.72
    const cajaSeleccion = new Box3()
    let tieneCaja = false

    scene.traverse(obj => {
      if (!(obj instanceof Mesh)) return
      const id = keys.get(obj.name)
      if (!id) return

      obj.visible = !hidden.has(id) && (!isolated || id === isolated)

      const basePos = basePositions.get(obj.name)
      if (basePos) {
        if (visualMode === 'capas') {
          const offset = DESPLAZAMIENTO_CAPAS[id] ?? [0, 0, 0]
          obj.position.set(
            basePos.x + offset[0] * factorExpansion,
            basePos.y + offset[1] * factorExpansion,
            basePos.z + offset[2] * factorExpansion,
          )
        } else {
          obj.position.copy(basePos)
        }
      }

      const source = data.scene.getObjectByName(obj.name) as Mesh | undefined
      const base = source?.material
      if (!(base instanceof MeshStandardMaterial)) return
      const mat = base.clone()

      if ((id === 'retina' || id === 'coroides') && !hidden.has('esclerotica') && !isolated && visualMode === 'ensamblado') {
        mat.color.multiplyScalar(0.005)
      }

      if (selected === id) {
        mat.emissive.set('#8659ff')
        mat.emissiveIntensity = 0.42
      }

      let opacidadFinal = mat.opacity
      if (visualMode === 'transparencia' && CAPAS_EXTERNAS.has(id) && selected !== id) {
        opacidadFinal = Math.min(opacidadFinal, 0.22)
      }
      if (visualMode === 'corte' && (id === 'humor_vitreo' || id === 'humor_acuoso')) {
        opacidadFinal = selected === id ? 0.28 : 0.012
      }
      if (selected === id && opacity < 1) {
        opacidadFinal = opacity
      }

      if (visualMode === 'corte' && !ESTRUCTURAS_SIN_CORTE.has(id)) {
        mat.clippingPlanes = [PLANO_CORTE]
        mat.clipShadows = true
        mat.side = DoubleSide
      }

      if (opacidadFinal < 0.999) {
        mat.transparent = true
        mat.opacity = opacidadFinal
        mat.depthWrite = false
      } else if (mat.transparent) {
        mat.depthWrite = false
      }

      obj.material = mat
      if (['cornea', 'limbo', 'cristalino', 'humor_acuoso', 'humor_vitreo'].includes(id)) {
        obj.renderOrder = { humor_vitreo: 1, cristalino: 2, humor_acuoso: 3, limbo: 4, cornea: 5 }[id] || 0
      }

      if (selected && obj.visible && (id === selected || (selected === 'pupila' && id === 'iris'))) {
        obj.updateWorldMatrix(true, false)
        cajaSeleccion.expandByObject(obj)
        tieneCaja = true
      }
    })

    if (tieneCaja && !cajaSeleccion.isEmpty()) {
      const centro = new Vector3()
      cajaSeleccion.getCenter(centro)
      if (selected !== 'pupila') {
        centro.y = centro.y + (cajaSeleccion.max.y - centro.y) * 0.55
      }
      puntoAnclaRef.current = centro
    } else {
      puntoAnclaRef.current = null
    }

    return () => scene.traverse(obj => {
      if (obj instanceof Mesh && obj.material instanceof MeshStandardMaterial) obj.material.dispose()
    })
  }, [scene, data.scene, data.radius, keys, basePositions, hidden, isolated, selected, opacity, visualMode])

  useFrame(() => {
    const el = calloutRef.current
    if (!el) return
    const ancla = puntoAnclaRef.current
    if (!mostrarEtiqueta3D || !ancla) {
      el.style.opacity = '0'
      return
    }
    tempVec.copy(ancla).project(camera)
    if (tempVec.z < -1 || tempVec.z > 1) {
      el.style.opacity = '0'
      return
    }
    const rawX = (tempVec.x * 0.5 + 0.5) * size.width
    const rawY = (-tempVec.y * 0.5 + 0.5) * size.height
    const margenX = 76
    const x = Math.max(margenX, Math.min(size.width - margenX, rawX))
    const y = Math.max(46, Math.min(size.height - 96, rawY - 18))
    el.style.transform = `translate3d(${Math.round(x)}px, ${Math.round(y)}px, 0) translate(-50%, -100%)`
    el.style.opacity = '1'
  })

  useEffect(() => {
    const down = (event: PointerEvent) => { gesture.current = { x: event.clientX, y: event.clientY, dragged: false } }
    const up = (event: PointerEvent) => {
      gesture.current.dragged = Math.hypot(event.clientX - gesture.current.x, event.clientY - gesture.current.y) > 5
    }
    window.addEventListener('pointerdown', down)
    window.addEventListener('pointerup', up)
    return () => {
      window.removeEventListener('pointerdown', down)
      window.removeEventListener('pointerup', up)
    }
  }, [])

  const tapasCorte = useMemo(() => {
    if (visualMode !== 'corte') return []
    const lista: { id: string; mesh: Mesh; color: string; orden: number }[] = []
    let idx = 0
    scene.traverse(obj => {
      if (!(obj instanceof Mesh)) return
      const id = keys.get(obj.name)
      if (!id || !(id in COLORES_SECCION_SOLIDA)) return
      if (hidden.has(id) || (isolated && isolated !== id)) return
      lista.push({
        id,
        mesh: obj,
        color: selected === id ? '#9b6bff' : COLORES_SECCION_SOLIDA[id],
        orden: 20 + idx * 3,
      })
      idx += 1
    })
    return lista
  }, [visualMode, scene, keys, hidden, isolated, selected])

  const matStencilBack = useMemo(() => new MeshBasicMaterial({
    side: BackSide,
    clippingPlanes: [PLANO_CORTE],
    colorWrite: false,
    depthWrite: false,
    depthTest: false,
    stencilWrite: true,
    stencilFunc: AlwaysStencilFunc,
    stencilFail: IncrementWrapStencilOp,
    stencilZFail: IncrementWrapStencilOp,
    stencilZPass: IncrementWrapStencilOp,
  }), [])

  const matStencilFront = useMemo(() => new MeshBasicMaterial({
    side: FrontSide,
    clippingPlanes: [PLANO_CORTE],
    colorWrite: false,
    depthWrite: false,
    depthTest: false,
    stencilWrite: true,
    stencilFunc: AlwaysStencilFunc,
    stencilFail: DecrementWrapStencilOp,
    stencilZFail: DecrementWrapStencilOp,
    stencilZPass: DecrementWrapStencilOp,
  }), [])

  return <>
    <ambientLight intensity={0.44} color="#f6f8ff" />
    <hemisphereLight args={['#f4f7ff', '#162044', 0.58]} />
    <directionalLight position={[-0.042, 0.048, 0.082]} intensity={2.75} color="#fffcf8" />
    <directionalLight position={[-0.068, -0.01, 0.032]} intensity={1.3} color="#eef4ff" />
    <directionalLight position={[0.052, -0.022, 0.036]} intensity={1.05} color="#f2f6ff" />
    <directionalLight position={[0.018, 0.038, -0.072]} intensity={1.2} color="#e8ecff" />
    <primitive
      object={scene}
      onClick={(e: { object: Object3D; intersections: Intersection[]; stopPropagation: () => void }) => {
        if (gesture.current.dragged) return
        if (visualMode === 'corte' && Array.isArray(e.intersections)) {
          const hitValido = e.intersections.find(hit => {
            const hitId = keys.get(hit.object.name)
            if (!hitId || !hit.object.visible) return false
            if (hitId === 'humor_vitreo' || hitId === 'humor_acuoso') return false
            if (!ESTRUCTURAS_SIN_CORTE.has(hitId) && PLANO_CORTE.distanceToPoint(hit.point) < -0.00002) {
              return false
            }
            return true
          })
          if (hitValido) {
            const hitId = keys.get(hitValido.object.name)
            if (hitId) {
              e.stopPropagation()
              onSelect(hitId)
            }
          }
          return
        }
        const id = keys.get(e.object.name)
        if (id) {
          e.stopPropagation()
          onSelect(id)
        }
      }}
    />
    {tapasCorte.map(item => (
      <group key={`corte-${item.id}`}>
        <mesh geometry={item.mesh.geometry} material={matStencilBack} renderOrder={item.orden} />
        <mesh geometry={item.mesh.geometry} material={matStencilFront} renderOrder={item.orden + 1} />
        <mesh
          position={[-0.00065, 0, 0]}
          rotation={[0, Math.PI * 0.5, 0]}
          renderOrder={item.orden + 2}
          onClick={ev => {
            if (gesture.current.dragged) return
            ev.stopPropagation()
            onSelect(item.id)
          }}
        >
          <planeGeometry args={[0.04, 0.04]} />
          <meshStandardMaterial
            color={item.color}
            roughness={0.55}
            metalness={0}
            side={DoubleSide}
            stencilWrite
            stencilRef={0}
            stencilFunc={NotEqualStencilFunc}
            stencilFail={ReplaceStencilOp}
            stencilZFail={ReplaceStencilOp}
            stencilZPass={ReplaceStencilOp}
          />
        </mesh>
      </group>
    ))}
    <OrbitControls
      ref={controls}
      enableDamping
      dampingFactor={0.08}
      minDistance={Math.max(data.radius * 1.4, 0.018)}
      maxDistance={Math.max(data.radius * 6.5, 0.16)}
      target={[data.center.x, data.center.y - data.radius * 0.14, data.center.z]}
      mouseButtons={{
        LEFT: mode === 'rotate' ? MOUSE.ROTATE : MOUSE.PAN,
        MIDDLE: MOUSE.DOLLY,
        RIGHT: mode === 'rotate' ? MOUSE.PAN : MOUSE.ROTATE,
      }}
    />
  </>
}

export function Explorador({ ir }: { ir: (a: string) => void }) {
  const [data, setData] = useState<SceneData | null>(null)
  const [error, setError] = useState('')
  const [selected, setSelected] = useState<string | null>(null)
  const [hidden, setHidden] = useState<Set<string>>(new Set())
  const [isolated, setIsolated] = useState<string | null>(null)
  const [opacity, setOpacity] = useState(1)
  const [mode, setMode] = useState<'rotate' | 'pan'>('rotate')
  const [visualMode, setVisualMode] = useState<ModoVisual>('ensamblado')
  const [acordeon, setAcordeon] = useState<AcordeonSeccion>('funcion')
  const [grupoAbierto, setGrupoAbierto] = useState<string | null>(
    () => GRUPOS_ESTRUCTURAS_OJO.find(g => g.inicialAbierto)?.id ?? 'principales',
  )
  const [menuCapas, setMenuCapas] = useState(false)
  const [ampliado, setAmpliado] = useState(false)
  const [modalAmpliada, setModalAmpliada] = useState(false)
  const [modalVr, setModalVr] = useState(false)
  const [videoReproduciendo, setVideoReproduciendo] = useState<AdminVideo | null>(null)
  const [enfermedadActiva, setEnfermedadActiva] = useState<EnfermedadOcular | null>(null)
  const [resetSignal, setResetSignal] = useState(0)
  const [videosPublicados, setVideosPublicados] = useState<AdminVideo[]>([])
  const [cantidadActividades, setCantidadActividades] = useState<number | null>(null)
  const [contextoCurso] = useState(() => leerContextoCursoExplorador())
  const [sesionExploracionId] = useState(() => crearUuidExploracion())
  const [registroIndisponible, setRegistroIndisponible] = useState(false)
  const [avisoRegistroOculto, setAvisoRegistroOculto] = useState(false)
  const inicioExploracionMsRef = useRef<number>(Date.now())
  const modeloVersionRef = useRef<string | null>(null)
  const controls = useRef<OrbitControlsImpl | null>(null)
  const capasRef = useRef<HTMLDivElement>(null)
  const calloutRef = useRef<HTMLDivElement>(null)
  const itemRefs = useRef<Map<string, HTMLButtonElement>>(new Map())

  function emitirEvento(
    tipoEvento: TipoEventoExploracion,
    estructuraMeshKey?: string | null,
    metadatos?: MetadatosExploracion,
    keepalive = false,
  ) {
    void registrarEventoExploracion(
      {
        sesionExploracionId,
        unidadId: UNIDAD_OJO_ID,
        organoSlug: 'ojo-humano',
        modeloVersion: modeloVersionRef.current,
        estructuraMeshKey,
        cursoId: contextoCurso?.cursoId ?? null,
        tipoEvento,
        metadatos,
      },
      disponible => {
        if (!disponible) {
          setRegistroIndisponible(true)
        } else {
          setRegistroIndisponible(false)
          setAvisoRegistroOculto(false)
        }
      },
      keepalive,
    )
  }

  useEffect(() => {
    const abort = new AbortController()
    async function load() {
      const start = performance.now()
      try {
        const manifestResponse = await fetch('/api/modelos/ojo/manifest', { credentials: 'same-origin', signal: abort.signal })
        if (!manifestResponse.ok) throw new Error('No se pudo cargar el inventario del ojo.')
        const manifest = await manifestResponse.json() as Manifest
        const response = await fetch('/api/modelos/ojo/archivo', { credentials: 'same-origin', signal: abort.signal })
        if (!response.ok) throw new Error('El modelo 3D no está disponible para esta sesión.')
        const buffer = await response.arrayBuffer()
        const gltf = await new GLTFLoader().parseAsync(buffer, '')
        const actual = new Set<string>()
        gltf.scene.traverse(o => { if (o instanceof Mesh) actual.add(o.name) })
        const missing = manifest.structures.flatMap(s => s.meshKeys).filter(k => !actual.has(k))
        if (missing.length) throw new Error(`Faltan mallas del inventario: ${missing.join(', ')}.`)

        const caja = new Box3().setFromObject(gltf.scene)
        const esfera = new Sphere()
        caja.getBoundingSphere(esfera)
        const center = esfera.center.clone()
        const radius = esfera.radius > 0 ? esfera.radius : 0.015

        if (!abort.signal.aborted) {
          const cargaMs = Math.round(performance.now() - start)
          modeloVersionRef.current = manifest.modelVersion ?? null
          inicioExploracionMsRef.current = Date.now()
          setData({ manifest, scene: gltf.scene, center, radius, bytes: buffer.byteLength, ms: cargaMs })
          emitirEvento('INICIO_EXPLORACION', null, { tiempoCargaMs: cargaMs, modoVisual: 'ensamblado' })
        }
      } catch (e) {
        if (!abort.signal.aborted) setError(e instanceof Error ? e.message : 'No se pudo abrir el modelo.')
      }
    }
    load()
    return () => abort.abort()
  }, [])

  useEffect(() => {
    let vigente = true
    api<AdminVideo[]>(`/api/videos/publicados?unidadId=${UNIDAD_OJO_ID}`)
      .then(lista => { if (vigente) setVideosPublicados(lista) })
      .catch(() => { if (vigente) setVideosPublicados([]) })
    api<Pagina<Actividad>>('/api/actividades/publicadas?page=0&size=1')
      .then(pagina => { if (vigente) setCantidadActividades(pagina.totalElements) })
      .catch(() => { if (vigente) setCantidadActividades(null) })
    return () => { vigente = false }
  }, [])

  useEffect(() => {
    return () => {
      if (!modeloVersionRef.current) return
      const duracionSegundos = Math.max(1, Math.round((Date.now() - inicioExploracionMsRef.current) / 1000))
      emitirEvento('FIN_EXPLORACION', null, { duracionSegundos }, true)
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (!menuCapas) return
    const clickFuera = (e: MouseEvent) => {
      if (capasRef.current && !capasRef.current.contains(e.target as Node)) setMenuCapas(false)
    }
    document.addEventListener('mousedown', clickFuera)
    return () => document.removeEventListener('mousedown', clickFuera)
  }, [menuCapas])

  useEffect(() => {
    const alEscape = (evento: KeyboardEvent) => {
      if (evento.key !== 'Escape') return
      if (enfermedadActiva) setEnfermedadActiva(null)
      else if (videoReproduciendo) setVideoReproduciendo(null)
      else if (modalAmpliada) setModalAmpliada(false)
      else if (modalVr) setModalVr(false)
      else if (menuCapas) setMenuCapas(false)
      else if (ampliado) cambiarAmpliado(false)
    }
    document.addEventListener('keydown', alEscape)
    return () => document.removeEventListener('keydown', alEscape)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enfermedadActiva, videoReproduciendo, modalAmpliada, modalVr, menuCapas, ampliado])

  useEffect(() => {
    if (!selected || ampliado) return
    const boton = itemRefs.current.get(selected)
    if (boton) {
      boton.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
    }
  }, [selected, grupoAbierto, ampliado])

  const structures = data?.manifest.structures || []
  const byId = useMemo(() => new Map(structures.map(s => [s.structureId, s])), [structures])
  const normalizar = (texto: string) => texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()

  const cursoEstructuraIds = useMemo(() => {
    const set = new Set<string>()
    if (!contextoCurso?.estructuras.length) return set
    const nombresCurso = new Set(contextoCurso.estructuras.map(e => normalizar(e.nombre)))
    for (const id of ORDEN_ESTRUCTURAS) {
      const nom = educacion[id]?.nombre
      if (nom && nombresCurso.has(normalizar(nom))) set.add(id)
    }
    return set
  }, [contextoCurso])

  const gruposVisibles = useMemo(
    () => GRUPOS_ESTRUCTURAS_OJO
      .map(grupo => ({
        ...grupo,
        estructuras: grupo.estructuras.filter(id => id === 'pupila' || byId.has(id) || !data),
      }))
      .filter(grupo => grupo.estructuras.length > 0),
    [byId, data],
  )

  const listaDisponible = useMemo(
    () => gruposVisibles.flatMap(grupo => grupo.estructuras),
    [gruposVisibles],
  )

  const info = selected ? educacion[selected] : null
  const enfermedadesLista = useMemo(() => {
    if (!info) return Object.values(enfermedadesOculares)
    return info.enfermedadesIds
      .map(id => enfermedadesOculares[id])
      .filter((e): e is EnfermedadOcular => Boolean(e))
  }, [info])

  const videoEstructura = useMemo(() => {
    if (!info || videosPublicados.length === 0) return null
    const objetivo = normalizar(info.nombre)
    return videosPublicados.find(v => v.estructuraNombre && normalizar(v.estructuraNombre) === objetivo)
      ?? videosPublicados.find(v => !v.estructuraId)
      ?? null
  }, [info, videosPublicados])

  function select(id: string, origenSeleccion: 'lista' | 'modelo_3d' | 'visor_ampliado' = 'modelo_3d') {
    setSelected(id)
    setOpacity(1)
    setAcordeon(actual => actual ?? 'funcion')
    const grupo = GRUPOS_ESTRUCTURAS_OJO.find(g => g.estructuras.includes(id))
    if (grupo) {
      setGrupoAbierto(grupo.id)
    }
    emitirEvento('SELECCION_ESTRUCTURA', id, {
      origenSeleccion,
      grupoAnatomico: grupo?.id ?? 'general',
      modoVisual: visualMode,
    })
  }

  function cambiarModoVisual(nuevoModo: ModoVisual) {
    setVisualMode(nuevoModo)
    emitirEvento('CAMBIO_MODO_VISUAL', selected, { modoVisual: nuevoModo })
  }

  function cambiarAmpliado(nuevoEstado: boolean) {
    setAmpliado(nuevoEstado)
    emitirEvento(nuevoEstado ? 'APERTURA_VISOR_AMPLIADO' : 'CIERRE_VISOR_AMPLIADO', selected, {
      ampliado: nuevoEstado,
      modoVisual: visualMode,
    })
  }

  function alternarAislamiento(id: string) {
    const siguiente = isolated === id ? null : id
    setIsolated(siguiente)
    emitirEvento('AISLAMIENTO_ESTRUCTURA', id, {
      aislada: siguiente === id,
      modoVisual: visualMode,
    })
  }

  function alternarGrupo(grupoId: string) {
    setGrupoAbierto(actual => actual === grupoId ? null : grupoId)
  }

  function navegarEstructura(delta: number) {
    if (listaDisponible.length === 0) return
    const idx = selected ? listaDisponible.indexOf(selected) : -1
    const siguiente = (idx + delta + listaDisponible.length) % listaDisponible.length
    select(listaDisponible[siguiente], 'visor_ampliado')
  }

  function alternarOculta(id: string) {
    if (id === 'pupila') return
    setHidden(prev => {
      const siguiente = new Set(prev)
      if (siguiente.has(id)) siguiente.delete(id)
      else siguiente.add(id)
      return siguiente
    })
  }

  function zoom(factor: number) {
    const c = controls.current
    if (!c) return
    c.object.position.sub(c.target).multiplyScalar(factor).add(c.target)
    c.update()
  }

  function restore() {
    setHidden(new Set())
    setIsolated(null)
    setOpacity(1)
    setVisualMode('ensamblado')
    setResetSignal(s => s + 1)
  }

  function tomarApunte() {
    prepararApunteDesdeExplorador({
      titulo: info ? `Apunte: ${info.nombre} (Ojo humano)` : 'Apunte sobre el ojo humano',
      categoriaAnatomica: 'Ojo humano',
      contenido: info ? `${info.nombre}: ${info.funcion}` : '',
    })
    ir('/apuntes')
  }

  const hayCambiosVisibilidad = hidden.size > 0 || isolated !== null || opacity < 1 || visualMode !== 'ensamblado'
  const estaOculta = selected ? hidden.has(selected) : false
  const esEstructuraInternaTapada = Boolean(
    selected
    && ESTRUCTURAS_INTERNAS.has(selected)
    && visualMode === 'ensamblado'
    && isolated !== selected
    && !hidden.has('esclerotica'),
  )
  const mostrarEtiqueta3D = Boolean(
    selected
    && info
    && !estaOculta
    && !esEstructuraInternaTapada
    && (!isolated || isolated === selected),
  )

  return <section className={`expFigma${ampliado ? ' ampliado' : ''}`} aria-label="Explorador anatómico del ojo humano">
    <svg className="expOndaFondo" viewBox="0 0 1100 180" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id="expOndaInf" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#b24bfb" stopOpacity="0.68" />
          <stop offset="52%" stopColor="#7d38eb" stopOpacity="0.46" />
          <stop offset="100%" stopColor="#31d6ed" stopOpacity="0.62" />
        </linearGradient>
        <filter id="expOndaBlur" x="-10%" y="-40%" width="120%" height="180%">
          <feGaussianBlur stdDeviation="4" />
        </filter>
      </defs>
      <path
        d="M -20 162 C 170 76, 360 72, 540 132 C 720 190, 910 144, 1120 104"
        fill="none"
        stroke="url(#expOndaInf)"
        strokeWidth="6"
        opacity="0.38"
        filter="url(#expOndaBlur)"
      />
      <path
        d="M -20 162 C 170 76, 360 72, 540 132 C 720 190, 910 144, 1120 104"
        fill="none"
        stroke="url(#expOndaInf)"
        strokeWidth="2.1"
      />
    </svg>

    <div className="expZonaPrincipal">
      {!ampliado && (
        <header className="expHeaderD03">
          <div className="expTituloOrgano">
            <span className="expOjoIconoCirculo" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" strokeWidth="1.9">
                <path d="M2 12s3.8-7 10-7 10 7 10 7-3.8 7-10 7-10-7-10-7Z" />
                <circle cx="12" cy="12" r="3" />
              </svg>
            </span>
            <div>
              <h1>Ojo humano</h1>
              <p>Explora sus estructuras y conoce sus funciones.</p>
            </div>
          </div>

          <div className="expHeaderAcciones">
            {contextoCurso && (
              <button
                type="button"
                className="expVolverCursoPill"
                onClick={() => {
                  const destino = `/cursos/${contextoCurso.cursoId}`
                  limpiarContextoCursoExplorador()
                  ir(destino)
                }}
              >
                ← {contextoCurso.cursoNombre}
              </button>
            )}
            <button type="button" className="expAmpliarPill" onClick={() => cambiarAmpliado(true)}>
              <span>Ampliar visor</span>
              <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <polyline points="15 3 21 3 21 9" />
                <polyline points="9 21 3 21 3 15" />
                <line x1="21" y1="3" x2="14" y2="10" />
                <line x1="3" y1="21" x2="10" y2="14" />
              </svg>
            </button>
          </div>
        </header>
      )}

      <div className="expCuerpoCentral">
        {!ampliado && (
          <aside className="expListaCol" aria-label="Estructuras anatómicas">
            <div className="expListaCabeza">
              <div className="expListaCabezaTit">
                <h2>Estructuras anatómicas</h2>
                <p className="expListaSub">
                  {listaDisponible.length} {listaDisponible.length === 1 ? 'estructura disponible' : 'estructuras disponibles'}
                </p>
              </div>
              {cursoEstructuraIds.size > 0 && (
                <span className="expEnfoqueCursoTag">● Enfoque ({cursoEstructuraIds.size})</span>
              )}
            </div>
            <div className="expGruposLista">
              {gruposVisibles.map(grupo => {
                const abierto = grupoAbierto === grupo.id
                const tieneActiva = selected !== null && grupo.estructuras.includes(selected)
                return (
                  <div key={grupo.id} className={`expGrupoBox${abierto ? ' abierto' : ''}${tieneActiva ? ' contieneActiva' : ''}`}>
                    <button
                      type="button"
                      className="expGrupoBtn"
                      aria-expanded={abierto}
                      onClick={() => alternarGrupo(grupo.id)}
                    >
                      <span className="expGrupoBtnIzq">
                        <span className="expGrupoIcono">
                          <IconoGrupo tipo={grupo.icono} />
                        </span>
                        <span className="expGrupoTitulo">{grupo.titulo}</span>
                      </span>
                      <span className="expGrupoBtnDer">
                        <span className="expGrupoBadge" aria-label={`${grupo.estructuras.length} estructuras`}>
                          {grupo.estructuras.length}
                        </span>
                        <IconoChevron abierto={abierto} />
                      </span>
                    </button>
                    {abierto && (
                      <ul className="expListaD03">
                        {grupo.estructuras.map(id => {
                          const activa = selected === id
                          const oculta = hidden.has(id)
                          const enCurso = cursoEstructuraIds.has(id)
                          return (
                            <li key={id} className={`expFilaD03${activa ? ' activa' : ''}${oculta ? ' oculta' : ''}`}>
                              <button
                                ref={el => {
                                  if (el) itemRefs.current.set(id, el)
                                  else itemRefs.current.delete(id)
                                }}
                                type="button"
                                className="expItemD03"
                                aria-pressed={activa}
                                onClick={() => select(id, 'lista')}
                              >
                                <span className={`expCirculo${enCurso ? ' curso' : ''}`} />
                                <span className="expItemTexto">{educacion[id]?.nombre || id}</span>
                              </button>
                            </li>
                          )
                        })}
                      </ul>
                    )}
                  </div>
                )
              })}
            </div>
            {hayCambiosVisibilidad && (
              <button type="button" className="expRestaurarMini" onClick={restore}>
                Restaurar vista
              </button>
            )}
          </aside>
        )}

        <div className="expCanvasCol" aria-label="Modelo tridimensional del ojo humano">
          {ampliado && (
            <>
              <div className="expAmpBarraSup">
                <div className="expAmpContexto">
                  {info ? (
                    <>
                      <span className="expAmpNombrePill">{info.nombre}</span>
                      <button
                        type="button"
                        className="expAmpInfoBtn"
                        onClick={() => setModalAmpliada(true)}
                      >
                        Ampliar información
                      </button>
                    </>
                  ) : (
                    <span className="expAmpNombrePill neutro">Ojo humano</span>
                  )}
                </div>
                <button
                  type="button"
                  className="expCerrarAmpBtn"
                  aria-label="Salir de visor ampliado"
                  title="Salir (Esc)"
                  onClick={() => cambiarAmpliado(false)}
                >
                  ×
                </button>
              </div>

              <button
                type="button"
                className="expAmpFlecha izq"
                aria-label="Estructura anterior"
                onClick={() => navegarEstructura(-1)}
              >
                ‹
              </button>
              <button
                type="button"
                className="expAmpFlecha der"
                aria-label="Estructura siguiente"
                onClick={() => navegarEstructura(1)}
              >
                ›
              </button>
            </>
          )}

          {registroIndisponible && !avisoRegistroOculto && (
            <div className="expAvisoTelemetria" role="status" aria-live="polite">
              <span>El registro técnico de exploración está temporalmente indisponible. Puedes continuar usando el visor.</span>
              <button
                type="button"
                aria-label="Ocultar aviso"
                onClick={() => setAvisoRegistroOculto(true)}
              >
                ×
              </button>
            </div>
          )}

          <div ref={calloutRef} className="expCallout3D" aria-live="polite">
            <span className="expCalloutDot" aria-hidden="true" />
            <span>{info?.nombre ?? ''}</span>
            {selected && isolated === selected && <small>Aislada</small>}
          </div>

          {!data && !error && (
            <div role="status" className="expCanvasMsg">
              <span className="expSpinner" aria-hidden="true" />
              <p>Cargando modelo anatómico 3D…</p>
            </div>
          )}

          {error && (
            <div role="alert" className="expCanvasMsg">
              <p>{error}</p>
              <button type="button" className="estBtnSecundario" onClick={() => location.reload()}>
                Reintentar
              </button>
            </div>
          )}

          {data && (
            <Canvas
              camera={{ position: [0, 0.004, 0.048], fov: 26, near: 0.0005, far: 2 }}
              gl={{ antialias: true, alpha: true, stencil: true }}
              onCreated={({ gl }) => {
                gl.toneMappingExposure = 1.0
                gl.localClippingEnabled = true
              }}
            >
              <Escena
                data={data}
                selected={selected}
                hidden={hidden}
                isolated={isolated}
                opacity={opacity}
                visualMode={visualMode}
                onSelect={select}
                controls={controls}
                mode={mode}
                resetSignal={resetSignal}
                calloutRef={calloutRef}
                mostrarEtiqueta3D={mostrarEtiqueta3D}
              />
            </Canvas>
          )}

          <div className="expDock" role="toolbar" aria-label="Herramientas del visor 3D">
            <button type="button" className="expDockBtn" aria-pressed={mode === 'rotate'} title="Rotar modelo" onClick={() => setMode('rotate')}>
              <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M21 12a9 9 0 1 1-2.64-6.36" />
                <polyline points="21 3 21 9 15 9" />
              </svg>
              <span>Rotar</span>
            </button>

            <button type="button" className="expDockBtn" title="Acercar cámara" onClick={() => zoom(0.84)}>
              <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <circle cx="11" cy="11" r="7" />
                <line x1="21" y1="21" x2="16.65" y2="16.65" />
                <line x1="11" y1="8" x2="11" y2="14" />
                <line x1="8" y1="11" x2="14" y2="11" />
              </svg>
              <span>Acercar</span>
            </button>

            <button type="button" className="expDockBtn" title="Alejar cámara" onClick={() => zoom(1.2)}>
              <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <circle cx="11" cy="11" r="7" />
                <line x1="21" y1="21" x2="16.65" y2="16.65" />
                <line x1="8" y1="11" x2="14" y2="11" />
              </svg>
              <span>Alejar</span>
            </button>

            <button type="button" className="expDockBtn" aria-pressed={mode === 'pan'} title="Desplazar vista" onClick={() => setMode('pan')}>
              <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <polyline points="5 9 2 12 5 15" />
                <polyline points="9 5 12 2 15 5" />
                <polyline points="15 19 12 22 9 19" />
                <polyline points="19 9 22 12 19 15" />
                <line x1="2" y1="12" x2="22" y2="12" />
                <line x1="12" y1="2" x2="12" y2="22" />
              </svg>
              <span>Mover</span>
            </button>

            <div className="expCapasWrap" ref={capasRef}>
              <button
                type="button"
                className="expDockBtn"
                aria-expanded={menuCapas}
                aria-pressed={hayCambiosVisibilidad || menuCapas}
                title="Modos de capas y visibilidad"
                onClick={() => setMenuCapas(v => !v)}
              >
                <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <polygon points="12 2 2 7 12 12 22 7 12 2" />
                  <polyline points="2 12 12 17 22 12" />
                  <polyline points="2 17 12 22 22 17" />
                </svg>
                <span>Capas</span>
              </button>

              {menuCapas && (
                <div className="expCapasPopover" role="dialog" aria-label="Controles de capas y visibilidad">
                  <span className="expCapasGrupo">Visualización</span>
                  <div className="expCapasModos">
                    <button
                      type="button"
                      className={visualMode === 'ensamblado' ? 'activo' : ''}
                      onClick={() => cambiarModoVisual('ensamblado')}
                    >
                      Ensamblado
                    </button>
                    <button
                      type="button"
                      className={visualMode === 'corte' ? 'activo' : ''}
                      onClick={() => cambiarModoVisual('corte')}
                    >
                      Corte anatómico
                    </button>
                    <button
                      type="button"
                      className={visualMode === 'capas' ? 'activo' : ''}
                      onClick={() => cambiarModoVisual('capas')}
                    >
                      Separación por capas
                    </button>
                    <button
                      type="button"
                      className={visualMode === 'transparencia' ? 'activo' : ''}
                      onClick={() => cambiarModoVisual('transparencia')}
                    >
                      Transparencias
                    </button>
                  </div>

                  <span className="expCapasSep" aria-hidden="true" />
                  <span className="expCapasGrupo">
                    {info ? `Estructura: ${info.nombre}` : 'Estructura seleccionada'}
                  </span>

                  {!selected || !info ? (
                    <p className="expCapasAviso">
                      Selecciona una estructura del listado o del modelo para ocultar, aislar o ajustar su opacidad.
                    </p>
                  ) : selected === 'pupila' ? (
                    <p className="expCapasAviso">
                      La pupila es una abertura delimitada por el iris y no posee malla independiente.
                    </p>
                  ) : (
                    <div className="expCapasSeleccionBox">
                      <div className="expCapasAcciones">
                        <button
                          type="button"
                          className={estaOculta ? 'activo' : ''}
                          onClick={() => alternarOculta(selected)}
                        >
                          {estaOculta ? 'Mostrar' : 'Ocultar'}
                        </button>
                        <button
                          type="button"
                          className={isolated === selected ? 'activo' : ''}
                          onClick={() => alternarAislamiento(selected)}
                        >
                          {isolated === selected ? 'Ver todo' : 'Aislar'}
                        </button>
                      </div>
                      <label className="expCapasOpacidad">
                        <span>Opacidad <strong>{Math.round(opacity * 100)}%</strong></span>
                        <input
                          type="range"
                          min="0.15"
                          max="1"
                          step="0.05"
                          value={opacity}
                          onChange={e => setOpacity(Number(e.target.value))}
                        />
                      </label>
                    </div>
                  )}

                  <span className="expCapasSep" aria-hidden="true" />
                  <button
                    type="button"
                    className="expCapasRestaurarBtn"
                    onClick={() => { restore(); setMenuCapas(false) }}
                  >
                    Restaurar visibilidad y cámara
                  </button>
                </div>
              )}
            </div>

            <span className="expDockSep" aria-hidden="true" />

            <button type="button" className="expVrBtn" title="Modo VR experimental" onClick={() => setModalVr(true)}>
              <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <rect x="2" y="7" width="20" height="10" rx="4" />
                <circle cx="8" cy="12" r="2" />
                <circle cx="16" cy="12" r="2" />
                <path d="M10 15h4" />
              </svg>
              <span>
                <strong>Modo VR</strong>
                <small>experimental</small>
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>

    {!ampliado && (
      <aside className="expPanelInfoD03" aria-label="Información educativa contextual">
        <svg className="expSeparadorCurvo" viewBox="0 0 88 860" preserveAspectRatio="none" aria-hidden="true">
          <defs>
            <linearGradient id="expLineaSep" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#31d6ed" stopOpacity="0.88" />
              <stop offset="28%" stopColor="#8d49f7" stopOpacity="0.96" />
              <stop offset="68%" stopColor="#c95dff" stopOpacity="0.94" />
              <stop offset="100%" stopColor="#5a38e6" stopOpacity="0.45" />
            </linearGradient>
            <filter id="expSepGlow" x="-60%" y="-4%" width="220%" height="108%">
              <feGaussianBlur stdDeviation="5.5" />
            </filter>
          </defs>
          <path
            d="M 78 0 C 30 92, 16 218, 28 360 C 42 520, 56 680, 26 860"
            fill="none"
            stroke="url(#expLineaSep)"
            strokeWidth="8"
            opacity="0.45"
            filter="url(#expSepGlow)"
          />
          <path
            d="M 78 0 C 30 92, 16 218, 28 360 C 42 520, 56 680, 26 860"
            fill="none"
            stroke="url(#expLineaSep)"
            strokeWidth="2.4"
          />
        </svg>

        <div className="expInfoScroll">
          {!info ? (
            <>
              <div className="expDerHeaderInicial">
                <IconoEstructuraOjo />
                <div>
                  <h2>Explora las estructuras</h2>
                  <p>Elige una parte del ojo para conocerla.</p>
                </div>
              </div>

              <div className="expTarjetaVaciaD03">
                <h3><span className="expPuntoVioleta" aria-hidden="true" />Selecciona una estructura</h3>
                <p>
                  Pulsa una parte del ojo o su nombre en la lista para descubrir qué hace, sus datos clave y enfermedades asociadas.
                </p>
                <span className="expAcentoLinea" aria-hidden="true" />
              </div>
            </>
          ) : (
            <>
              <div className="expDerHeaderFicha">
                <IconoEstructuraOjo estructuraId={selected} />
                <div className="expDerFichaTxt">
                  <h2>{info.nombre}</h2>
                  <p>{info.descripcion}</p>
                </div>
              </div>

              <div className="expAcordeones">
                <div className={`expAcordItem${acordeon === 'funcion' ? ' abierto' : ''}`}>
                  <button
                    type="button"
                    className="expAcordBtn"
                    aria-expanded={acordeon === 'funcion'}
                    onClick={() => setAcordeon(a => a === 'funcion' ? null : 'funcion')}
                  >
                    <span className="expAcordTitulo">
                      <span className="expAcordIcono"><IconoAcordeon seccion="funcion" /></span>
                      <span>Función</span>
                    </span>
                    <IconoChevron abierto={acordeon === 'funcion'} />
                  </button>
                  {acordeon === 'funcion' && (
                    <div className="expAcordCuerpo">
                      <p>{info.funcion}</p>
                      <button type="button" className="expLinkMas" onClick={() => setModalAmpliada(true)}>
                        Información ampliada →
                      </button>
                    </div>
                  )}
                </div>

                <div className={`expAcordItem${acordeon === 'datos' ? ' abierto' : ''}`}>
                  <button
                    type="button"
                    className="expAcordBtn"
                    aria-expanded={acordeon === 'datos'}
                    onClick={() => setAcordeon(a => a === 'datos' ? null : 'datos')}
                  >
                    <span className="expAcordTitulo">
                      <span className="expAcordIcono"><IconoAcordeon seccion="datos" /></span>
                      <span>Datos clave</span>
                    </span>
                    <IconoChevron abierto={acordeon === 'datos'} />
                  </button>
                  {acordeon === 'datos' && (
                    <div className="expAcordCuerpo">
                      <ul className="expDatosBullets">
                        {info.datosClave.map((d, i) => <li key={i}>{d}</li>)}
                      </ul>
                      <small className="expRelacionTxt">{info.relacionAnatomica}</small>
                    </div>
                  )}
                </div>

                <div className={`expAcordItem${acordeon === 'enfermedades' ? ' abierto' : ''}`}>
                  <button
                    type="button"
                    className="expAcordBtn"
                    aria-expanded={acordeon === 'enfermedades'}
                    onClick={() => setAcordeon(a => a === 'enfermedades' ? null : 'enfermedades')}
                  >
                    <span className="expAcordTitulo">
                      <span className="expAcordIcono"><IconoAcordeon seccion="enfermedades" /></span>
                      <span>Enfermedades comunes</span>
                    </span>
                    <IconoChevron abierto={acordeon === 'enfermedades'} />
                  </button>
                  {acordeon === 'enfermedades' && (
                    <div className="expAcordCuerpo">
                      <ul className="expEnfRows">
                        {enfermedadesLista.map(enf => (
                          <li key={enf.id}>
                            <button type="button" className="expEnfBtn" onClick={() => setEnfermedadActiva(enf)}>
                              <span>{enf.nombre}</span>
                              <span aria-hidden="true">›</span>
                            </button>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              </div>

              {videoEstructura ? (
                <button
                  type="button"
                  className="expVideoCard disponible"
                  onClick={() => setVideoReproduciendo(videoEstructura)}
                >
                  <span className="expVideoThumb" aria-hidden="true">
                    <span className="expPlayCirculo">
                      <svg viewBox="0 0 24 24" width="11" height="11" fill="currentColor" aria-hidden="true">
                        <polygon points="6 4 20 12 6 20 6 4" />
                      </svg>
                    </span>
                  </span>
                  <span className="expVideoMeta">
                    <strong>Video explicativo</strong>
                    <small>{videoEstructura.titulo}</small>
                  </span>
                </button>
              ) : (
                <div className="expVideoCard proximo" aria-label="Video explicativo próximamente">
                  <span className="expVideoThumb" aria-hidden="true">
                    <span className="expPlayCirculo">
                      <svg viewBox="0 0 24 24" width="11" height="11" fill="currentColor" aria-hidden="true">
                        <polygon points="6 4 20 12 6 20 6 4" />
                      </svg>
                    </span>
                  </span>
                  <span className="expVideoMeta">
                    <span className="expVideoMetaTop">
                      <strong>Video explicativo</strong>
                      <span className="expVideoProximoBadge">Próximamente</span>
                    </span>
                    <small>Próximamente incorporaremos videos para complementar tu aprendizaje.</small>
                  </span>
                </div>
              )}
            </>
          )}

          <div className="expAccionesPanel">
            {cantidadActividades !== null && cantidadActividades > 0 ? (
              <button type="button" className="expCtaActividad" onClick={() => ir('/actividades')}>
                Comenzar actividad →
              </button>
            ) : (
              <button type="button" className="expCtaActividadProximo" disabled aria-disabled="true">
                Actividades próximamente
              </button>
            )}
            <button type="button" className="expCtaApunte" onClick={tomarApunte}>
              Tomar apunte {info ? `de ${info.nombre.toLowerCase()}` : 'en Mis apuntes'}
            </button>
          </div>
        </div>
      </aside>
    )}

    {modalAmpliada && info && createPortal(
      <div className="estModalFondo" role="presentation" onClick={e => { if (e.target === e.currentTarget) setModalAmpliada(false) }}>
        <div className="estModalCaja expModalD10" role="dialog" aria-modal="true" aria-labelledby="d10Titulo">
          <div className="expD10Top">
            <div>
              <h2 id="d10Titulo">{info.nombre} · información ampliada</h2>
              <p>Conoce cómo funciona y descubre información importante sobre la visión.</p>
            </div>
            <button type="button" className="apModalX" style={{ position: 'static' }} aria-label="Cerrar" onClick={() => setModalAmpliada(false)}>×</button>
          </div>
          <div className="expD10Grid">
            <div className="expD10ColIzq">
              <IconoEstructuraOjo estructuraId={selected} grande />
              <h3>{info.nombre}</h3>
              <p>{info.informacionAmpliada}</p>
            </div>
            <div className="expD10ColDer">
              <div className="expD10Card">
                <h4 className="expD10CardTit"><IconoAcordeon seccion="funcion" /> Función</h4>
                <p>{info.funcion}</p>
              </div>
              <div className="expD10Card">
                <h4 className="expD10CardTit"><IconoAcordeon seccion="datos" /> Datos clave</h4>
                <p>{info.datosClave.join(' ')}</p>
              </div>
              <div className="expD10Card">
                <h4 className="expD10CardTit"><IconoAcordeon seccion="enfermedades" /> Enfermedades comunes del ojo</h4>
                <div className="expD10Chips">
                  {enfermedadesLista.map(enf => (
                    <button
                      key={enf.id}
                      type="button"
                      onClick={() => { setModalAmpliada(false); setEnfermedadActiva(enf) }}
                    >
                      <span>{enf.nombre}</span>
                      <span aria-hidden="true">›</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
          <p className="expModalNotaPie">Contenido educativo de referencia para 1.º medio en Chile.</p>
        </div>
      </div>,
      document.body,
    )}

    {enfermedadActiva && createPortal(
      <div className="estModalFondo" role="presentation" onClick={e => { if (e.target === e.currentTarget) setEnfermedadActiva(null) }}>
        <div className="estModalCaja expModalEnf" role="dialog" aria-modal="true" aria-labelledby="enfModalTit">
          <div className="expEnfModalTop">
            <div className="expEnfModalId">
              <IconoEstructuraOjo estructuraId={selected} />
              <div>
                <h2 id="enfModalTit">{enfermedadActiva.nombre}</h2>
                <span>{enfermedadActiva.subtitulo}</span>
              </div>
            </div>
            <button type="button" className="expCerrarPill" onClick={() => setEnfermedadActiva(null)}>
              × Cerrar
            </button>
          </div>

          <p className="expEnfIntro">{enfermedadActiva.resumen}</p>
          <span className="expEnfLinea" aria-hidden="true" />

          <div className="expEnfGrid4">
            <article className="expEnfBox">
              <h3><span className="expPuntoVioleta" aria-hidden="true" />¿Qué es?</h3>
              <p>{enfermedadActiva.queEs}</p>
            </article>
            <article className="expEnfBox">
              <h3><span className="expPuntoVioleta" aria-hidden="true" />Síntomas</h3>
              <p>{enfermedadActiva.sintomas}</p>
            </article>
            <article className="expEnfBox">
              <h3><span className="expPuntoVioleta" aria-hidden="true" />Causas frecuentes</h3>
              <p>{enfermedadActiva.causasFrecuentes}</p>
            </article>
            <article className="expEnfBox">
              <h3><span className="expPuntoVioleta" aria-hidden="true" />Atención y cuidado</h3>
              <p>{enfermedadActiva.atencionYCuidado}</p>
            </article>
          </div>

          <p className="expModalNotaPie">Información educativa: no reemplaza una evaluación profesional.</p>

          <div className="expEnfModalPie">
            <button type="button" className="expEntendidoBtn" onClick={() => setEnfermedadActiva(null)}>
              Entendido ✓
            </button>
          </div>
        </div>
      </div>,
      document.body,
    )}

    {videoReproduciendo && createPortal(
      <div className="estModalFondo" role="presentation" onClick={e => { if (e.target === e.currentTarget) setVideoReproduciendo(null) }}>
        <div className="estModalCaja expModalVideo" role="dialog" aria-modal="true" aria-labelledby="vidRealTit">
          <div className="expD10Top">
            <div>
              <h2 id="vidRealTit">{videoReproduciendo.titulo}</h2>
              <p>{videoReproduciendo.fuente}{videoReproduciendo.licencia ? ` · ${videoReproduciendo.licencia}` : ''}</p>
            </div>
            <button type="button" className="apModalX" style={{ position: 'static' }} aria-label="Cerrar" onClick={() => setVideoReproduciendo(null)}>×</button>
          </div>
          <iframe
            className="expVideoIframe"
            src={`https://www.youtube-nocookie.com/embed/${videoReproduciendo.youtubeVideoId}`}
            title={videoReproduciendo.titulo}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
          />
          <p className="expModalNotaPie">{videoReproduciendo.descripcion}</p>
        </div>
      </div>,
      document.body,
    )}

    {modalVr && createPortal(
      <div className="estModalFondo" role="presentation" onClick={e => { if (e.target === e.currentTarget) setModalVr(false) }}>
        <div className="estModalCaja expModalVr" role="dialog" aria-modal="true" aria-labelledby="vrModalTit">
          <div className="expVrTop">
            <div className="expVrTitulo">
              <span className="expVrIconoBox" aria-hidden="true">
                <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.9">
                  <rect x="2" y="7" width="20" height="10" rx="4" />
                  <circle cx="8" cy="12" r="2" />
                  <circle cx="16" cy="12" r="2" />
                </svg>
              </span>
              <h2 id="vrModalTit">Modo VR</h2>
            </div>
            <span className="expVrBadge">● EXPERIMENTAL</span>
          </div>

          <p className="expVrDesc">
            La realidad virtual es una función opcional prevista para ANATOMIX. Todavía no está implementada en el proyecto.
          </p>

          <strong className="expVrSub">Para una futura experiencia VR se necesitarían:</strong>
          <div className="expVrGrid2">
            <div className="expEnfBox">
              <h3>Visor compatible</h3>
              <p>Dispositivo preparado para realidad virtual.</p>
            </div>
            <div className="expEnfBox">
              <h3>Navegador con WebXR</h3>
              <p>Compatibilidad, permisos y seguridad.</p>
            </div>
          </div>

          <p className="expVrNota">Por ahora puedes seguir explorando el ojo desde la vista 3D convencional.</p>
          <div className="expEnfModalPie">
            <button type="button" className="expEntendidoBtn" onClick={() => setModalVr(false)}>
              Entendido ✓
            </button>
          </div>
        </div>
      </div>,
      document.body,
    )}
  </section>
}
