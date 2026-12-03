import type { Metadata, Viewport } from 'next'
import type { ReactNode } from 'react'

export const metadata: Metadata = {
  title: 'AI 总管 · 移动端',
  description: '在手机上直接给总管派活、看任务和交付物',
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  viewportFit: 'cover',
}

export default function MobileMasterLayout({ children }: { children: ReactNode }) {
  return children
}
