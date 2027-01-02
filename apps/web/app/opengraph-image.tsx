// @font-doc — 文档/导出保真字体,非界面字号;禁止在此加 UI 文本。
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { ImageResponse } from 'next/og'
import { rnRadius } from '@ihui/design-tokens'

const size = { width: 1200, height: 630 }

export const dynamic = 'force-static'


type OgFontWeight = 400 | 500 | 700
async function loadOgFonts(): Promise<
  Array<{ name: string; data: ArrayBuffer; weight: OgFontWeight; style: 'normal' }>
> {
  const specs: Array<{ file: string; weight: OgFontWeight }> = [
    { file: 'HarmonyOS_Sans_SC.ttf', weight: 400 },
    { file: 'HarmonyOS_Sans_SC_Medium.ttf', weight: 500 },
    { file: 'HarmonyOS_Sans_SC_Bold.ttf', weight: 700 },
  ]
  const roots = [
    path.join(process.cwd(), 'public', 'fonts'),
    path.join(process.cwd(), 'apps', 'web', 'public', 'fonts'),
  ]
  const fonts: Array<{ name: string; data: ArrayBuffer; weight: OgFontWeight; style: 'normal' }> = []
  for (const spec of specs) {
    for (const root of roots) {
      try {
        const buf = await readFile(path.join(root, spec.file))
        fonts.push({
          name: 'HarmonyOS Sans SC',
          data: buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer,
          weight: spec.weight,
          style: 'normal',
        })
        break
      } catch {
        // 尝试下一个候选目录
      }
    }
  }
  if (fonts.length !== specs.length) {
    throw new Error(
      `Open Graph 项目字库缺失：需要 ${specs.length} 档，实际仅加载 ${fonts.length} 档（HarmonyOS Sans SC）`,
    )
  }
  return fonts
}

export default async function Image() {
  const fonts = await loadOgFonts()
  return new ImageResponse(
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        padding: '80px',
        background: 'linear-gradient(135deg, #1E3A5F 0%, #6B21A8 100%)',
        fontFamily: "'HarmonyOS Sans SC', sans-serif",
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          width: '88px',
          height: '88px',
          borderRadius: rnRadius.xl,
          backgroundColor: '#FAF8F3',
          fontSize: '52px',
          fontWeight: 700,
          color: '#1E3A5F',
          marginBottom: '40px',
        }}
      >
        IHUI
      </div>
      <div
        style={{
          fontSize: '64px',
          fontWeight: 700,
          color: '#FAF8F3',
          marginBottom: '20px',
          lineHeight: 1.2,
        }}
      >
        IHUI AI - Full-Stack AI Platform
      </div>
      <div
        style={{
          fontSize: '32px',
          fontWeight: 400,
          color: '#FAF8F3',
          opacity: 0.85,
          marginBottom: '60px',
        }}
      >
        Multi-Platform · Full Model Catalog · Open API
      </div>
      <div
        style={{
          fontSize: '28px',
          fontWeight: 500,
          color: '#FAF8F3',
          opacity: 0.7,
          marginTop: 'auto',
        }}
      >
        aizhs.top
      </div>
    </div>,
    { ...size, ...(fonts.length ? { fonts } : {}) },
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
