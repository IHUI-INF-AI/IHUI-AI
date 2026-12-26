// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import * as THREE from 'three'
import { useTranslations } from 'next-intl'
import dynamic from 'next/dynamic'
import { Canvas } from '@react-three/fiber'
import { OrbitControls, Grid } from '@react-three/drei'
import { Loader2, RotateCcw } from 'lucide-react'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { AMFLoader } from 'three/examples/jsm/loaders/AMFLoader.js'
import { ColladaLoader } from 'three/examples/jsm/loaders/ColladaLoader.js'
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js'
import { OBJLoader } from 'three/examples/jsm/loaders/OBJLoader.js'
import { PLYLoader } from 'three/examples/jsm/loaders/PLYLoader.js'
import { STLLoader } from 'three/examples/jsm/loaders/STLLoader.js'
import { TDSLoader } from 'three/examples/jsm/loaders/TDSLoader.js'
import { ThreeMFLoader } from 'three/examples/jsm/loaders/3MFLoader.js'
import { VRMLLoader } from 'three/examples/jsm/loaders/VRMLLoader.js'
import { cn } from '@/lib/utils'
import { Tooltip } from '@/components/feedback'
import { PreviewErrorCard } from '@/components/file-preview/preview-error-card'
import { ErrorBoundary } from '@/components/common/ErrorBoundary'
import { Button } from '@ihui/ui-react'

interface ThreeDViewerProps {
  url: string
  format?: string
  className?: string
}

/**
 * 在 DOM 主树里先显式加载并解析模型，成功后再挂 <Canvas>。
 * 原因：R3F Canvas 内部是独立 React 根，useLoader 的解析错误会在跨根重抛时绕开普通错误边界、
 * 打穿整页；这里用 Promise 显式收口，损坏文件只落预览错误卡，不影响文档工作区其余界面。
 */
async function loadThreeModel(url: string, format: string): Promise<THREE.Object3D> {
  if (format === 'glb' || format === 'gltf') {
    const gltf = await new GLTFLoader().loadAsync(url)
    return gltf.scene
  }
  if (format === 'obj') return new OBJLoader().loadAsync(url)
  if (format === 'fbx') return new FBXLoader().loadAsync(url)
  if (format === 'dae') {
    const collada = await new ColladaLoader().loadAsync(url)
    if (!collada?.scene) throw new Error('Collada 模型缺少场景')
    return collada.scene
  }
  if (format === '3ds') return new TDSLoader().loadAsync(url)
  if (format === '3mf') return new ThreeMFLoader().loadAsync(url)
  if (format === 'amf') return new AMFLoader().loadAsync(url)
  if (format === 'wrl' || format === 'vrml') return new VRMLLoader().loadAsync(url)
  if (format === 'stl' || format === 'ply') {
    const geometry =
      format === 'stl' ? await new STLLoader().loadAsync(url) : await new PLYLoader().loadAsync(url)
    return new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ color: '#9ca3af' }))
  }
  throw new Error(`不支持的 3D 格式:${format}`)
}

function ThreeDViewerImpl({ url, format = 'glb', className }: ThreeDViewerProps) {
  const t = useTranslations('a11y')
  const [autoRotate, setAutoRotate] = React.useState(true)
  const [model, setModel] = React.useState<THREE.Object3D | null>(null)
  const [failed, setFailed] = React.useState(false)

  React.useEffect(() => {
    let cancelled = false
    setModel(null)
    setFailed(false)
    void loadThreeModel(url, format)
      .then((loaded) => {
        if (!cancelled) setModel(loaded)
      })
      .catch(() => {
        if (!cancelled) setFailed(true)
      })
    return () => {
      cancelled = true
    }
  }, [url, format])

  return (
    <div className={cn('relative h-full w-full bg-muted/30', className)}>
      {failed ? (
        <div className="flex min-h-[320px] h-full w-full items-center justify-center p-4">
          <PreviewErrorCard failure="corrupt" ext={format} href={url} className="max-w-md" />
        </div>
      ) : !model ? (
        <div className="flex min-h-[320px] h-full w-full items-center justify-center gap-2 p-4 text-body text-muted-foreground">
          <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
          <span>正在解析 3D 模型…</span>
        </div>
      ) : (
        <ErrorBoundary
          resetKeys={[url, format]}
          fallback={
            <div className="flex min-h-[320px] h-full w-full items-center justify-center p-4">
              <PreviewErrorCard failure="corrupt" ext={format} href={url} className="max-w-md" />
            </div>
          }
        >
          <Canvas camera={{ position: [3, 3, 3], fov: 50 }}>
            <ambientLight intensity={0.6} />
            <directionalLight position={[5, 5, 5]} intensity={1.2} />
            <primitive object={model} />
            <Grid
              args={[20, 20]}
              cellSize={0.5}
              cellThickness={0.5}
              cellColor="#d1d5db"
              sectionSize={2.5}
              sectionThickness={1}
              sectionColor="#6b7280"
              fadeDistance={25}
              infiniteGrid
            />
            <OrbitControls
              autoRotate={autoRotate}
              autoRotateSpeed={1.5}
              enablePan={false}
              minDistance={1}
              maxDistance={20}
            />
          </Canvas>
        </ErrorBoundary>
      )}
      <Tooltip content={autoRotate ? t('stopAutoRotate') : t('autoRotate')}>
        <Button
          size="icon-3xs"
          onClick={() => setAutoRotate((v) => !v)}
          className={cn(
            'absolute right-2 top-2 border border-line-container bg-background shadow-elevation-sm',
            autoRotate && 'text-primary',
          )}
          variant="icon-muted"
        >
          <RotateCcw />
        </Button>
      </Tooltip>
    </div>
  )
}

export const ThreeDViewer = dynamic(() => Promise.resolve(ThreeDViewerImpl), {
  ssr: false,
  loading: () => (
    <div className="flex h-full w-full items-center justify-center">
      <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
    </div>
  ),
}) as React.ComponentType<ThreeDViewerProps>
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
