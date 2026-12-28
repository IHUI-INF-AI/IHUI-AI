// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import type { RefObject } from 'react'

interface PreviewCanvasProps {
  iframeRef: RefObject<HTMLIFrameElement | null>
  srcDoc: string
  currentWidth: number
  currentHeight?: number
  showFrame: boolean
  deviceRadius: number
}

export function PreviewCanvas({
  iframeRef,
  srcDoc,
  currentWidth,
  currentHeight,
  showFrame,
  deviceRadius,
}: PreviewCanvasProps) {
  // 非桌面设备(手机/平板)使用固定高度匹配设备视口;桌面/自定义保留 flex 撑满。
  const hasFixedHeight = currentHeight !== null
  return (
    <section
      style={{
        flex: 1,
        // 画布允许收缩但不允许被压没:工作区 806px 宽时保留至少 160px 预览区(原先会被挤到 16px)。
        minWidth: 160,
        display: 'flex',
        flexDirection: 'column',
        overflow: 'auto',
        padding: 8,
      }}
    >
      {/* image-border-exempt: 网页设计预览设备外框用于模拟设备边界，属于界面框架而非媒体描边 */}
      <div
        style={{
          width: '100%',
          maxWidth: currentWidth,
          height: hasFixedHeight ? currentHeight : undefined,
          margin: '0 auto',
          flex: hasFixedHeight ? '0 0 auto' : '1 1 auto',
          minHeight: 0,
          border: '1px solid var(--border)',
          borderRadius: showFrame ? deviceRadius : 8,
          overflow: 'hidden',
          background: 'var(--card)',
          display: 'flex',
          flexDirection: 'column',
          boxShadow: showFrame ? '0 2px 8px rgba(0,0,0,0.06)' : 'none',
          transition: 'max-width 0.2s ease, height 0.2s ease, border-radius 0.2s ease',
        }}
      >
        <iframe
          ref={iframeRef}
          srcDoc={srcDoc}
          title="设计预览"
          // srcDoc 内容由用户/AI 生成。不给 sandbox 时它继承父窗口同源 ⇒ 内嵌脚本可读
          // window.parent.document、localStorage、会话 cookie,一次 XSS 即换登录态。
          // allow-scripts 足够:画布内的注入脚本只用 postMessage 与自身 document,
          // 父侧也只调 contentWindow.postMessage(不读 contentDocument)。
          sandbox="allow-scripts"
          style={{
            flex: 1,
            border: 'none',
            background: 'var(--card)',
            width: '100%',
            height: '100%',
          }}
        />
      </div>
    </section>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
