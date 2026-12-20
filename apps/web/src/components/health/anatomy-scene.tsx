// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/* eslint-disable react/no-unknown-property -- R3F 原生 three.js 元素属性由 react-three-fiber 解释 */

// 健康板块 · 3D 解剖场景（R3F）：分系统 GLB 懒加载 + 点选拾取 + 经络/筋膜示意管线。
// 模型来源：Z-Anatomy / BodyParts3D（CC BY-SA 4.0），见 public/anatomy/ATTRIBUTION.md。

import * as React from 'react'
import { Canvas, useThree } from '@react-three/fiber'
import { Html, OrbitControls } from '@react-three/drei'
import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import {
  ANATOMY_LAYERS,
  FASCIA_LINES,
  FASCIA_STRUCTURES,
  FASCIA_STRUCTURE_BY_ID,
  MERIDIANS,
  type AnatomyLayerDef,
  type AnatomyLayerId,
  type AnatomySelection,
  type FasciaCategory,
  type Vec3,
} from '@ihui/shared/health'

export type AnatomyViewDir = 'front' | 'back' | 'left' | 'right' | 'home'

export interface ViewCommand {
  dir: AnatomyViewDir
  seq: number
}

interface AnatomySceneProps {
  visibleLayers: AnatomyLayerId[]
  selection: AnatomySelection | null
  labelText: string
  viewCommand: ViewCommand
  autoRotate: boolean
  onSelect: (selection: AnatomySelection) => void
}

function extractAnatomyId(obj: THREE.Object3D): string | null {
  let cur: THREE.Object3D | null = obj
  while (cur) {
    const id = cur.userData?.anatomyId
    if (typeof id === 'string' && id.length > 0) return id
    cur = cur.parent
  }
  const prefix = (obj.name || '').split('__')[0]
  return prefix || null
}

const glbSceneCache = new Map<string, Promise<THREE.Group>>()

/** 模型以 gzip 压缩的 GLB 存放（体积减小近 60%，便于仓库与首屏传输），加载时解压并由 three 重建光滑法线。 */
async function loadGlbScene(file: string): Promise<THREE.Group> {
  const res = await fetch(`/anatomy/${file}.glb.gz`)
  if (!res.ok) throw new Error(`模型加载失败：${res.status}`)
  let buffer = await res.arrayBuffer()
  const head = new Uint8Array(buffer, 0, Math.min(2, buffer.byteLength))
  if (head.length >= 2 && head[0] === 0x1f && head[1] === 0x8b) {
    const stream = new Blob([buffer]).stream().pipeThrough(new DecompressionStream('gzip'))
    buffer = await new Response(stream).arrayBuffer()
  }
  const loader = new GLTFLoader()
  const gltf = await loader.parseAsync(buffer, '/anatomy/')
  gltf.scene.traverse((obj) => {
    const mesh = obj as THREE.Mesh
    if (!mesh.isMesh || !mesh.geometry) return
    if (!mesh.geometry.attributes.normal) mesh.geometry.computeVertexNormals()
  })
  return gltf.scene
}

function useGlbScene(file: string): THREE.Group | null {
  const [scene, setScene] = React.useState<THREE.Group | null>(null)
  React.useEffect(() => {
    let alive = true
    setScene(null)
    let pending = glbSceneCache.get(file)
    if (!pending) {
      pending = loadGlbScene(file)
      glbSceneCache.set(file, pending)
    }
    pending
      .then((loaded) => {
        if (alive) setScene(loaded)
      })
      .catch(() => {
        glbSceneCache.delete(file)
      })
    return () => {
      alive = false
    }
  }, [file])
  return scene
}

/** 单个 GLB 分系统图层：保留原始材质与节点名称，点选时从节点 extras 取 anatomyId。 */
function GlbFileLayer({
  file,
  visible,
  pickable,
  transparentShell,
  onPick,
}: {
  file: string
  visible: boolean
  pickable: boolean
  transparentShell: boolean
  onPick: (id: string, point: [number, number, number]) => void
}) {
  const scene = useGlbScene(file)
  const shellMaterial = React.useMemo(() => {
    if (!transparentShell) return null
    return new THREE.MeshStandardMaterial({
      color: '#93a4b8',
      transparent: true,
      opacity: 0.14,
      roughness: 0.95,
      metalness: 0,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  }, [transparentShell])

  React.useEffect(() => {
    if (!scene) return
    scene.traverse((obj) => {
      const mesh = obj as THREE.Mesh
      if (!mesh.isMesh) return
      if (shellMaterial) mesh.material = shellMaterial
      if (!pickable) mesh.raycast = () => {}
      mesh.frustumCulled = false
      const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
      for (const m of materials) {
        const std = m as THREE.MeshStandardMaterial
        if (std && 'roughness' in std) {
          std.roughness = Math.min(1, (std.roughness ?? 0.6) + 0.1)
        }
        if (std && 'flatShading' in std) {
          std.flatShading = false
          std.needsUpdate = true
        }
      }
    })
    return () => {
      if (shellMaterial) shellMaterial.dispose()
    }
  }, [scene, shellMaterial, pickable])
  if (!scene) return null

  const handleClick = (e: {
    stopPropagation: () => void
    object: THREE.Object3D
    point: THREE.Vector3
  }) => {
    if (!pickable) return
    e.stopPropagation()
    const id = extractAnatomyId(e.object)
    if (!id) return
    onPick(id, [e.point.x, e.point.y, e.point.z])
  }

  return (
    <group
      visible={visible}
      onClick={handleClick}
      onPointerOver={(e) => {
        if (!pickable) return
        e.stopPropagation()
        document.body.style.cursor = 'pointer'
      }}
      onPointerOut={() => {
        document.body.style.cursor = ''
      }}
    >
      <primitive object={scene} />
    </group>
  )
}

/** 经络 / 筋膜与筋骨示意图层：世界坐标为米，Y 向上（0 脚底，约 1.72 头顶）。 */
const FASCIA_CATEGORY_COLOR: Record<FasciaCategory, string> = {
  chain: '#38bdf8',
  fascia: '#22d3ee',
  tendon: '#f97316',
  ligament: '#a3e635',
  aponeurosis: '#c084fc',
  retinaculum: '#facc15',
}

function TubeOverlay({
  items,
  kind,
  color,
  visible,
  activeId,
  onPick,
}: {
  items: Array<{ id: string; paths: Vec3[][]; category?: FasciaCategory }>
  kind: 'meridian' | 'fascia'
  color: string
  visible: boolean
  activeId: string | null
  onPick: (selection: AnatomySelection, point: [number, number, number]) => void
}) {
  const tubes = React.useMemo(
    () =>
      items.flatMap((item) =>
        item.paths.map((path, index) => {
          const points = path.map(([x, y, z]) => new THREE.Vector3(x, y, z))
          const curve = new THREE.CatmullRomCurve3(points, false, 'centripetal', 0.5)
          const radius =
            kind === 'meridian'
              ? 0.0065
              : item.category === 'chain'
                ? 0.0055
                : item.category === 'ligament'
                  ? 0.0038
                  : 0.0045
          const tubeColor = item.category ? FASCIA_CATEGORY_COLOR[item.category] : color
          return {
            key: `${item.id}-${index}`,
            id: item.id,
            color: tubeColor,
            main: new THREE.TubeGeometry(curve, 48, radius, 6, false),
            hit: new THREE.TubeGeometry(curve, 28, 0.02, 4, false),
          }
        }),
      ),
    [items, kind, color],
  )

  React.useEffect(
    () => () => {
      tubes.forEach((t) => {
        t.main.dispose()
        t.hit.dispose()
      })
    },
    [tubes],
  )

  if (!visible) return null

  const emit = (e: { stopPropagation: () => void; point: THREE.Vector3 }, id: string) => {
    e.stopPropagation()
    onPick({ kind, id }, [e.point.x, e.point.y, e.point.z])
  }

  return (
    <group>
      {tubes.map((t) => {
        const active = activeId === t.id
        return (
          <group key={t.key}>
            <mesh geometry={t.main} onClick={(e) => emit(e, t.id)}>
              <meshStandardMaterial
                color={active ? '#f59e0b' : t.color}
                emissive={active ? '#f59e0b' : t.color}
                emissiveIntensity={active ? 1.3 : 0.45}
                transparent
                opacity={active ? 1 : 0.8}
                roughness={0.45}
              />
            </mesh>
            <mesh
              geometry={t.hit}
              onClick={(e) => emit(e, t.id)}
              onPointerOver={(e) => {
                e.stopPropagation()
                document.body.style.cursor = 'pointer'
              }}
              onPointerOut={() => {
                document.body.style.cursor = ''
              }}
            >
              <meshBasicMaterial transparent opacity={0} depthWrite={false} />
            </mesh>
          </group>
        )
      })}
    </group>
  )
}

/** 相机预设视角：由外部命令驱动（正面/背面/左右/复位）。 */
function CameraRig({ command }: { command: ViewCommand }) {
  const camera = useThree((s) => s.camera)
  const controls = useThree((s) => s.controls) as {
    target: THREE.Vector3
    update: () => void
  } | null

  React.useEffect(() => {
    const center = new THREE.Vector3(0, 0.92, 0)
    const presets: Record<AnatomyViewDir, [number, number, number]> = {
      front: [0, 0.98, 2.75],
      back: [0, 0.98, -2.75],
      left: [2.75, 0.98, 0],
      right: [-2.75, 0.98, 0],
      home: [0.85, 1.2, 2.55],
    }
    const p = presets[command.dir]
    camera.position.set(p[0], p[1], p[2])
    if (controls) {
      controls.target.copy(center)
      controls.update()
    } else {
      camera.lookAt(center)
    }
  }, [command, camera, controls])

  return null
}

function midpointOf(path: Vec3[]): [number, number, number] {
  return path[Math.floor(path.length / 2)] ?? [0, 1.2, 0]
}

const MERIDIAN_OVERLAY_ITEMS = MERIDIANS.map((m) => ({ id: m.id, paths: [m.path] }))
const FASCIA_OVERLAY_ITEMS = [
  ...FASCIA_LINES.map((f) => ({ id: f.id, paths: [f.path], category: 'chain' as const })),
  ...FASCIA_STRUCTURES.map((s) => ({ id: s.id, paths: s.paths, category: s.category })),
]

export default function AnatomyScene({
  visibleLayers,
  selection,
  labelText,
  viewCommand,
  autoRotate,
  onSelect,
}: AnatomySceneProps) {
  const [mounted, setMounted] = React.useState<AnatomyLayerId[]>(() => [...visibleLayers])
  const [pickedPoint, setPickedPoint] = React.useState<[number, number, number] | null>(null)

  React.useEffect(() => {
    setMounted((prev) => {
      const next = new Set(prev)
      let changed = false
      for (const id of visibleLayers) {
        if (!next.has(id)) {
          next.add(id)
          changed = true
        }
      }
      return changed ? Array.from(next) : prev
    })
  }, [visibleLayers])

  React.useEffect(() => {
    document.body.style.cursor = ''
    return () => {
      document.body.style.cursor = ''
    }
  }, [])

  const activeMeridian = selection?.kind === 'meridian' ? selection.id : null
  const activeFascia = selection?.kind === 'fascia' ? selection.id : null

  const marker = React.useMemo<[number, number, number] | null>(() => {
    if (!selection) return null
    if (selection.kind === 'meridian') {
      const m = MERIDIANS.find((x) => x.id === selection.id)
      return m ? midpointOf(m.path) : null
    }
    if (selection.kind === 'fascia') {
      const s = FASCIA_STRUCTURE_BY_ID[selection.id]
      if (s) return midpointOf(s.path)
      const f = FASCIA_LINES.find((x) => x.id === selection.id)
      return f ? midpointOf(f.path) : null
    }
    return pickedPoint
  }, [selection, pickedPoint])

  const handleAnatomyPick = React.useCallback(
    (id: string, point: [number, number, number]) => {
      setPickedPoint(point)
      onSelect({ kind: 'anatomy', id })
    },
    [onSelect],
  )

  const handleOverlayPick = React.useCallback(
    (sel: AnatomySelection) => {
      setPickedPoint(null)
      onSelect(sel)
    },
    [onSelect],
  )

  const glbLayers = ANATOMY_LAYERS.filter(
    (l): l is AnatomyLayerDef => !l.overlay && l.files.length > 0,
  )

  return (
    <Canvas
      camera={{ position: [0.85, 1.2, 2.55], fov: 32, near: 0.05, far: 40 }}
      dpr={[1, 2]}
      gl={{ antialias: true, alpha: true, preserveDrawingBuffer: true }}
      className="h-full w-full"
    >
      <ambientLight intensity={1.05} />
      <hemisphereLight args={['#ffffff', '#64748b', 0.55]} />
      <directionalLight position={[2.5, 4.5, 5]} intensity={1.5} />
      <directionalLight position={[-3.5, 2, -3]} intensity={0.65} />

      {glbLayers.map((layer) =>
        mounted.includes(layer.id) ? (
          <React.Suspense key={layer.id} fallback={null}>
            {layer.files.map((file) => (
              <GlbFileLayer
                key={file}
                file={file}
                visible={visibleLayers.includes(layer.id)}
                pickable={layer.id !== 'body'}
                transparentShell={file === 'body-shell'}
                onPick={handleAnatomyPick}
              />
            ))}
          </React.Suspense>
        ) : null,
      )}

      <TubeOverlay
        items={MERIDIAN_OVERLAY_ITEMS}
        kind="meridian"
        color="#14b8a6"
        visible={visibleLayers.includes('meridians')}
        activeId={activeMeridian}
        onPick={handleOverlayPick}
      />
      <TubeOverlay
        items={FASCIA_OVERLAY_ITEMS}
        kind="fascia"
        color="#38bdf8"
        visible={visibleLayers.includes('fascia')}
        activeId={activeFascia}
        onPick={handleOverlayPick}
      />

      {selection && marker && labelText ? (
        <Html position={marker} center style={{ pointerEvents: 'none' }} zIndexRange={[20, 0]}>
          <div className="whitespace-nowrap rounded-md bg-background/95 px-2.5 py-1 text-label font-medium text-foreground shadow-elevation-sm">
            {labelText}
          </div>
        </Html>
      ) : null}

      <CameraRig command={viewCommand} />
      <OrbitControls
        makeDefault
        target={[0, 0.92, 0]}
        enablePan={false}
        enableDamping
        dampingFactor={0.08}
        minDistance={1.1}
        maxDistance={5.2}
        minPolarAngle={0.25}
        maxPolarAngle={Math.PI - 0.25}
        autoRotate={autoRotate}
        autoRotateSpeed={1.25}
      />
    </Canvas>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
