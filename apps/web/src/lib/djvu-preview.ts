// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * DjVu 页面像素解码(2026-12-28 第八档)。
 * 复用开源 djvu-rs 0.46.0(MIT,pure-Rust WASM,不含 GPL)解码器,原样内嵌在 djvu-codec/ 下,
 * 浏览器按需加载 SIMD/标量变体把 DjVu 分层像素渲染为 RGBA 画面。
 * 仅浏览器环境执行,Node/测试环境返回 null 保留元数据信息卡。
 */

export interface DjvuDecodedPreview {
  readonly width: number
  readonly height: number
  readonly pixels: Uint8ClampedArray
  readonly pageCount: number
  readonly dpi: number
  readonly textLength: number
  readonly textExcerpt: string
  readonly note: string
}

const MAX_INPUT_BYTES = 64 * 1024 * 1024
const MAX_SIDE = 2400
const MAX_PIXELS = 12_000_000
const HARD_PIXEL_LIMIT = 24_000_000
const TEXT_EXCERPT_LIMIT = 600

function browserDecoderAvailable(): boolean {
  const userAgent = typeof navigator !== 'undefined' ? navigator.userAgent : ''
  // 测试用的 jsdom/happy-dom 也挂着 window/WebAssembly 壳,不能当真实浏览器去加载解码器。
  const testWindow =
    typeof window !== 'undefined'
      ? (window as unknown as { happyDOM?: unknown; jsdom?: unknown })
      : null
  if (testWindow && (testWindow.happyDOM !== undefined || testWindow.jsdom !== undefined))
    return false
  if (/jsdom|happy-dom/i.test(userAgent)) return false
  return (
    typeof window !== 'undefined' &&
    typeof document !== 'undefined' &&
    typeof WebAssembly !== 'undefined'
  )
}

/** 把 DjVu 文档第 1 页渲染为 RGBA 像素;非浏览器环境返回 null。 */
export async function decodeDjvuPreview(bytes: Uint8Array): Promise<DjvuDecodedPreview | null> {
  if (!browserDecoderAvailable()) return null
  if (bytes.length === 0) throw new Error('DjVu 文件为空')
  if (bytes.length > MAX_INPUT_BYTES) {
    throw new Error(`文件过大（${(bytes.length / 1024 / 1024).toFixed(1)} MB），已停止解码`)
  }
  const codec = await import('./djvu-codec/djvu_rs.js')
  await codec.default()
  const doc = codec.WasmDocument.from_bytes(bytes)
  try {
    const pageCount = doc.page_count()
    if (pageCount <= 0) throw new Error('DjVu 文档不含页面')
    const page = doc.page(0)
    try {
      const nativeDpi = page.dpi() > 0 ? page.dpi() : 150
      let dpi = Math.min(Math.max(nativeDpi, 150), 200)
      let width = page.width_at(dpi)
      let height = page.height_at(dpi)
      while (dpi > 24 && (width > MAX_SIDE || height > MAX_SIDE || width * height > MAX_PIXELS)) {
        dpi = Math.max(24, Math.floor(dpi * 0.8))
        width = page.width_at(dpi)
        height = page.height_at(dpi)
      }
      if (width <= 0 || height <= 0) throw new Error('DjVu 页面尺寸无效')
      if (width * height > HARD_PIXEL_LIMIT) {
        throw new Error(`页面像素数超过安全上限（${width} × ${height}）`)
      }
      const pixels = page.render(dpi)
      if (pixels.length !== width * height * 4) {
        throw new Error('DjVu 渲染结果与页面尺寸不一致')
      }
      const text = (page.text() ?? '').trim()
      return {
        width,
        height,
        pixels,
        pageCount,
        dpi,
        textLength: text.length,
        textExcerpt: text.slice(0, TEXT_EXCERPT_LIMIT),
        note: `${width} × ${height} · 第 1/${pageCount} 页 · DjVu 分层像素渲染 · djvu-rs WASM`,
      }
    } finally {
      page.free()
    }
  } finally {
    doc.free()
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
