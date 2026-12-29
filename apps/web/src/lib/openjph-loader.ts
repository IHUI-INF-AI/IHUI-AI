/**
 * OpenJPH(HTJ2K) 浏览器 WASM 加载器。
 * 代码本体来自 MIT 许可的 @cornerstonejs/codec-openjph，静态资源放在 /vendor/openjph/ 下，
 * 按需注入经典脚本并以同源 fetch 的 wasmBinary 初始化，避免打包器处理 Emscripten 胶水代码。
 */

export interface OpenJphFrameInfo {
  width: number
  height: number
  bitsPerSample: number
  componentCount: number
  isSigned: boolean
  isUsingColorTransform?: boolean
}

export interface OpenJphDecoder {
  getEncodedBuffer(length: number): Uint8Array
  decode(): void
  getFrameInfo(): OpenJphFrameInfo
  getDecodedBuffer(): Uint8Array
  delete(): void
}

export interface OpenJphCodecModule {
  HTJ2KDecoder?: new () => OpenJphDecoder
}

type OpenJphFactory = (options: { wasmBinary: ArrayBuffer }) => Promise<OpenJphCodecModule>

declare global {
  interface Window {
    Module?: OpenJphFactory
  }
}

let loadPromise: Promise<OpenJphCodecModule> | null = null
let scriptPromise: Promise<void> | null = null

export function canUseOpenJphCodec(): boolean {
  return typeof window !== 'undefined' && typeof document !== 'undefined'
}

function loadScript(): Promise<void> {
  if (window.Module) return Promise.resolve()
  if (scriptPromise) return scriptPromise
  scriptPromise = new Promise<void>((resolve, reject) => {
    const fail = (message: string) => {
      scriptPromise = null
      reject(new Error(message))
    }
    const existing = document.querySelector<HTMLScriptElement>('script[data-ihui-openjph="1"]')
    if (existing) {
      if (existing.dataset.loaded === '1') {
        resolve()
      } else {
        existing.addEventListener('load', () => resolve(), { once: true })
        existing.addEventListener(
          'error',
          () => {
            existing.remove()
            fail('OpenJPH 脚本加载失败')
          },
          { once: true },
        )
      }
      return
    }
    const script = document.createElement('script')
    script.src = '/vendor/openjph/openjphjs.js'
    script.async = true
    script.dataset.ihuiOpenjph = '1'
    script.addEventListener(
      'load',
      () => {
        script.dataset.loaded = '1'
        resolve()
      },
      { once: true },
    )
    script.addEventListener(
      'error',
      () => {
        script.remove()
        fail('OpenJPH 脚本加载失败')
      },
      { once: true },
    )
    document.head.appendChild(script)
  })
  return scriptPromise
}

export async function loadOpenJphCodec(): Promise<OpenJphCodecModule> {
  if (!canUseOpenJphCodec()) throw new Error('当前环境不支持浏览器 WASM 解码')
  if (loadPromise) return loadPromise
  loadPromise = (async () => {
    await loadScript()
    const factory = window.Module
    if (typeof factory !== 'function') throw new Error('OpenJPH 脚本未导出初始化函数')
    const response = await fetch('/vendor/openjph/openjphjs.wasm')
    if (!response.ok) throw new Error(`OpenJPH WASM 加载失败（HTTP ${response.status}）`)
    const wasmBinary = await response.arrayBuffer()
    const module = await factory({ wasmBinary })
    if (!module.HTJ2KDecoder) throw new Error('OpenJPH 模块缺少 HTJ2KDecoder')
    return module
  })()
  loadPromise.catch(() => {
    loadPromise = null
  })
  return loadPromise
}
