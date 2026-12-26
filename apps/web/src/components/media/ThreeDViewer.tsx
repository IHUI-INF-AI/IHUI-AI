// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useTranslations } from 'next-intl'
import dynamic from 'next/dynamic'
import { Canvas, useLoader } from '@react-three/fiber'
import { OrbitControls, Grid, useGLTF, useProgress, Html } from '@react-three/drei'
import { Loader2, RotateCcw } from 'lucide-react'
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

function GLTFModel({ url }: { url: string }) {
  const { scene } = useGLTF(url)
  return <primitive object={scene} />
}

function OBJModel({ url }: { url: string }) {
  const obj = useLoader(OBJLoader, url)
  return <primitive object={obj} />
}

function STLModel({ url }: { url: string }) {
  const geom = useLoader(STLLoader, url)
  return (
    <mesh geometry={geom}>
      <meshStandardMaterial color="#9ca3af" />
    </mesh>
  )
}

function PLYModel({ url }: { url: string }) {
  const geom = useLoader(PLYLoader, url)
  return (
    <mesh geometry={geom}>
      <meshStandardMaterial color="#9ca3af" />
    </mesh>
  )
}

function FBXModel({ url }: { url: string }) {
  const group = useLoader(FBXLoader, url)
  return <primitive object={group} />
}

function ColladaModel({ url }: { url: string }) {
  const collada = useLoader(ColladaLoader, url)
  if (!collada?.scene) return null
  return <primitive object={collada.scene} />
}

function TDSModel({ url }: { url: string }) {
  const group = useLoader(TDSLoader, url)
  return <primitive object={group} />
}

function ThreeMFModel({ url }: { url: string }) {
  const group = useLoader(ThreeMFLoader, url)
  return <primitive object={group} />
}

function AMFModel({ url }: { url: string }) {
  const group = useLoader(AMFLoader, url)
  return <primitive object={group} />
}

function VRMLModel({ url }: { url: string }) {
  const group = useLoader(VRMLLoader, url)
  return <primitive object={group} />
}

function Model({ url, format }: { url: string; format: string }) {
  if (format === 'glb' || format === 'gltf') return <GLTFModel url={url} />
  if (format === 'obj') return <OBJModel url={url} />
  if (format === 'stl') return <STLModel url={url} />
  if (format === 'ply') return <PLYModel url={url} />
  if (format === 'fbx') return <FBXModel url={url} />
  if (format === 'dae') return <ColladaModel url={url} />
  if (format === '3ds') return <TDSModel url={url} />
  if (format === '3mf') return <ThreeMFModel url={url} />
  if (format === 'amf') return <AMFModel url={url} />
  if (format === 'wrl' || format === 'vrml') return <VRMLModel url={url} />
  return null
}

function SceneLoader() {
  const { progress } = useProgress()
  return (
    <Html center>
      <div className="flex items-center gap-2 rounded-md bg-background px-3 py-1.5 text-body text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" />
        <span>{Math.round(progress)}%</span>
      </div>
    </Html>
  )
}

function ThreeDViewerImpl({ url, format = 'glb', className }: ThreeDViewerProps) {
  const t = useTranslations('a11y')
  const [autoRotate, setAutoRotate] = React.useState(true)

  return (
    <div className={cn('relative h-full w-full bg-muted/30', className)}>
      <ErrorBoundary
        resetKeys={[url, format]}
        fallback={
          <div className="flex h-full w-full items-center justify-center p-4">
            <PreviewErrorCard failure="corrupt" ext={format} href={url} className="max-w-md" />
          </div>
        }
      >
        <Canvas camera={{ position: [3, 3, 3], fov: 50 }}>
          <ambientLight intensity={0.6} />
          <directionalLight position={[5, 5, 5]} intensity={1.2} />
          <React.Suspense fallback={<SceneLoader />}>
            <Model url={url} format={format ?? 'glb'} />
          </React.Suspense>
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
