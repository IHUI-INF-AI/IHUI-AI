// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​
'use client'

import * as React from 'react'
import type { useWallboardModel } from './use-wallboard-model'

export type WallboardModel = ReturnType<typeof useWallboardModel>

const WallboardContext = React.createContext<WallboardModel | null>(null)

export function WallboardProvider({
  value,
  children,
}: {
  value: WallboardModel
  children: React.ReactNode
}) {
  return <WallboardContext.Provider value={value}>{children}</WallboardContext.Provider>
}

export function useWallboardModelContext(): WallboardModel {
  const ctx = React.useContext(WallboardContext)
  if (!ctx) throw new Error('WallboardProvider missing')
  return ctx
}
