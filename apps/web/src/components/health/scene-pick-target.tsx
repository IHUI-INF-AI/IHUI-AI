// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
'use client'

/* eslint-disable react/no-unknown-property -- R3F 原生 three.js 元素属性由 react-three-fiber 解释 */

import * as React from 'react'
import type * as THREE from 'three'
import type { ThreeElements } from '@react-three/fiber'

export type ScenePickEvent = {
  stopPropagation: () => void
  object: THREE.Object3D
  point: THREE.Vector3
}

type PointerStopEvent = { stopPropagation: () => void }

function useScenePointerHandlers(
  pickable: boolean,
  pointerFeedback: boolean,
  onPick?: (event: ScenePickEvent) => void,
) {
  const handleClick = React.useCallback(
    (event: ScenePickEvent) => {
      if (!pickable) return
      event.stopPropagation()
      onPick?.(event)
    },
    [pickable, onPick],
  )
  const handlePointerOver = React.useCallback(
    (event: PointerStopEvent) => {
      if (!pickable) return
      event.stopPropagation()
      document.body.style.cursor = 'pointer'
    },
    [pickable],
  )
  const handlePointerOut = React.useCallback(() => {
    document.body.style.cursor = ''
  }, [])
  return {
    handleClick,
    handlePointerOver: pointerFeedback ? handlePointerOver : undefined,
    handlePointerOut: pointerFeedback ? handlePointerOut : undefined,
  }
}

type PickableGroupProps = Omit<ThreeElements['group'], 'onClick' | 'onPointerOver' | 'onPointerOut'> & {
  pickable?: boolean
  pointerFeedback?: boolean
  onPick?: (event: ScenePickEvent) => void
}

/** 解剖 3D 场景的统一组级拾取层：停止射线穿透、可点守卫与手型指针反馈只在这里维护一份。 */
export function PickableGroup({
  pickable = true,
  pointerFeedback = true,
  onPick,
  children,
  ...props
}: PickableGroupProps) {
  const handlers = useScenePointerHandlers(pickable, pointerFeedback, onPick)
  return (
    <group
      {...props}
      onClick={handlers.handleClick}
      onPointerOver={handlers.handlePointerOver}
      onPointerOut={handlers.handlePointerOut}
    >
      {children}
    </group>
  )
}

type PickableMeshProps = Omit<ThreeElements['mesh'], 'onClick' | 'onPointerOver' | 'onPointerOut'> & {
  pickable?: boolean
  pointerFeedback?: boolean
  onPick?: (event: ScenePickEvent) => void
}

/** 解剖 3D 场景的统一网格级拾取层（主网格/命中体共用同一个基座）。 */
export function PickableMesh({
  pickable = true,
  pointerFeedback = true,
  onPick,
  children,
  ...props
}: PickableMeshProps) {
  const handlers = useScenePointerHandlers(pickable, pointerFeedback, onPick)
  return (
    <mesh
      {...props}
      onClick={handlers.handleClick}
      onPointerOver={handlers.handlePointerOver}
      onPointerOut={handlers.handlePointerOut}
    >
      {children}
    </mesh>
  )
}
