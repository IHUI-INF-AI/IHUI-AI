/**
 * Artifacts 服务端脚本转译（对齐上游 internal/artifact/jsx.go）：
 * - 支持 `.jsx` / `.tsx` / `.ts` 文本文件按请求转译（esbuild，替代上游内嵌 Sucrase）；
 * - 经典 JSX 运行时（React.createElement / React.Fragment），配合离线 React 库使用；
 * - 源码上限 2 MiB；SHA-256 结果缓存上限 32 MiB；同一时刻最多两路并发编译，排队最多 15 秒；
 * - `?raw=1` 或二进制 `.ts`（视频分段）不经过本转译器。
 */
import { createHash } from 'node:crypto'
import { build, transform } from 'esbuild'
import { staticHtmlControlsStyleTag } from '@ihui/shared/design/static-html-controls'
import { ihuiStaticFontsStyleTag } from '@ihui/shared/design/static-html-fonts'
import { ArtifactError } from './relay-magpie-artifacts.js'

export const ARTIFACT_SCRIPT_MAX_SOURCE = 2 << 20
export const ARTIFACT_SCRIPT_CACHE_MAX = 32 << 20
export const ARTIFACT_SCRIPT_CONCURRENCY = 2
const QUEUE_TIMEOUT_MS = 15_000

interface CacheEntry {
  code: string
  bytes: number
}

const cache = new Map<string, CacheEntry>()
let cacheBytes = 0
let active = 0
const waiters: Array<() => void> = []

export function isCompilableArtifactScript(filePath: string): boolean {
  const lower = filePath.toLowerCase()
  if (lower.endsWith('.d.ts')) return false
  return lower.endsWith('.jsx') || lower.endsWith('.tsx') || lower.endsWith('.ts')
}

export function isTextScriptBuffer(filePath: string, bytes: Buffer): boolean {
  if (!isCompilableArtifactScript(filePath)) return false
  if (!filePath.toLowerCase().endsWith('.ts')) return true
  // .ts 也可能是 MPEG-TS 视频分段：含 NUL 字节按二进制原样服务。
  return !bytes.includes(0)
}

function loaderFor(filePath: string): 'jsx' | 'tsx' | 'ts' {
  const lower = filePath.toLowerCase()
  if (lower.endsWith('.jsx')) return 'jsx'
  if (lower.endsWith('.tsx')) return 'tsx'
  return 'ts'
}

function cacheKeyOf(filePath: string, source: string): string {
  return createHash('sha256').update(loaderFor(filePath)).update('\0').update(source).digest('hex')
}

function remember(key: string, code: string): void {
  const bytes = Buffer.byteLength(code, 'utf8')
  if (bytes > ARTIFACT_SCRIPT_CACHE_MAX) return
  const existing = cache.get(key)
  if (existing) {
    cacheBytes -= existing.bytes
    cache.delete(key)
  }
  cache.set(key, { code, bytes })
  cacheBytes += bytes
  while (cacheBytes > ARTIFACT_SCRIPT_CACHE_MAX && cache.size > 0) {
    const oldest = cache.keys().next().value
    if (oldest === undefined) break
    const entry = cache.get(oldest)
    if (entry) cacheBytes -= entry.bytes
    cache.delete(oldest)
  }
}

async function withCompileTurn<T>(task: () => Promise<T>): Promise<T> {
  if (active >= ARTIFACT_SCRIPT_CONCURRENCY) {
    await new Promise<void>((resolve, reject) => {
      let settled = false
      const waiter = () => {
        if (settled) return
        settled = true
        clearTimeout(timer)
        resolve()
      }
      const timer = setTimeout(() => {
        if (settled) return
        settled = true
        const index = waiters.indexOf(waiter)
        if (index >= 0) waiters.splice(index, 1)
        reject(new ArtifactError('busy', 'script compile queue is busy; try again soon'))
      }, QUEUE_TIMEOUT_MS)
      timer.unref?.()
      waiters.push(waiter)
    })
  }
  active += 1
  try {
    return await task()
  } finally {
    active -= 1
    const next = waiters.shift()
    if (next) next()
  }
}

export async function compileArtifactScript(source: string, filePath: string): Promise<string> {
  if (!isCompilableArtifactScript(filePath)) {
    throw new ArtifactError('bad_path', `${JSON.stringify(filePath)} is not a JSX/TSX/TS script`)
  }
  if (Buffer.byteLength(source, 'utf8') > ARTIFACT_SCRIPT_MAX_SOURCE) {
    throw new ArtifactError('too_large', 'script source is larger than 2 MiB')
  }
  const key = cacheKeyOf(filePath, source)
  const hit = cache.get(key)
  if (hit) {
    // 命中即刷新 LRU 次序
    cache.delete(key)
    cache.set(key, hit)
    return hit.code
  }
  const loader = loaderFor(filePath)
  const code = await withCompileTurn(async () => {
    try {
      const result = await transform(source, {
        loader,
        jsx: 'transform',
        jsxFactory: 'React.createElement',
        jsxFragment: 'React.Fragment',
        target: 'es2020',
        sourcefile: filePath,
        logLevel: 'silent',
      })
      return result.code
    } catch (e) {
      const details = (e as { errors?: Array<{ text?: string }> }).errors
      const firstError = Array.isArray(details) ? details[0] : undefined
      const first =
        e instanceof Error
          ? (String(firstError?.text || e.message).split('\n')[0] ?? '').slice(0, 300)
          : String(e)
      throw new ArtifactError('bad_request', `script compile failed: ${first}`)
    }
  })
  remember(key, code)
  return code
}

/** 编译结果缓存只用于运行期加速，不落盘；测试与诊断可现读。 */
export function artifactScriptCacheStats(): { entries: number; bytes: number; active: number } {
  return { entries: cache.size, bytes: cacheBytes, active }
}

export function clearArtifactScriptCache(): void {
  cache.clear()
  cacheBytes = 0
}

/** 离线库地址前缀：本地页面走 `/a/_libs/`，分享页由 HTML 重写为 `/s/<id>/_libs/`。 */
export const ARTIFACT_REACT_LIB_SCRIPTS = [
  'tailwind.js',
  'react.js',
  'react-dom.js',
  'lucide.js',
] as const

const REACT_GLOBAL_MODULES = new Set([
  'react',
  'react-dom',
  'react-dom/client',
  'react/jsx-runtime',
  'react/jsx-dev-runtime',
  'lucide-react',
])

/** 离线 UMD 全局库：esbuild 打包时把模块导入绑定到页面已加载的全局，脚本标签按需补齐。 */
const OFFLINE_GLOBAL_MODULES: Record<string, { global: string; lib: string }> = {
  pele: { global: 'pele', lib: 'pele.js' },
  mermaid: { global: 'mermaid', lib: 'mermaid.js' },
  d3: { global: 'd3', lib: 'd3.js' },
  three: { global: 'THREE', lib: 'three-188.js' },
  recharts: { global: 'Recharts', lib: 'recharts.js' },
  papaparse: { global: 'Papa', lib: 'papaparse.js' },
  lodash: { global: '_', lib: 'lodash.js' },
  'chart.js': { global: 'Chart', lib: 'chart.js' },
  katex: { global: 'katex', lib: 'katex.js' },
  marked: { global: 'marked', lib: 'marked.js' },
}

function offlineLibScriptsForSource(source: string): string[] {
  const found: string[] = []
  const add = (spec: string) => {
    const entry = OFFLINE_GLOBAL_MODULES[spec]
    if (entry && !found.includes(entry.lib)) found.push(entry.lib)
  }
  for (const re of [
    /\bfrom\s*["']([^"']+)["']/g,
    /\bimport\s*\(\s*["']([^"']+)["']\s*\)/g,
    /\brequire\s*\(\s*["']([^"']+)["']\s*\)/g,
    /(?:^|[;\n])\s*import\s*["']([^"']+)["']/g,
  ]) {
    for (const match of source.matchAll(re)) add(match[1]!)
  }
  return found
}

function standaloneReactPlugin(): {
  name: string
  setup: (b: {
    onResolve: (opts: { filter: RegExp }, cb: (args: { path: string }) => unknown) => void
    onLoad: (
      opts: { filter: RegExp; namespace: string },
      cb: (args: { path: string }) => unknown,
    ) => void
  }) => void
} {
  return {
    name: 'magpie-standalone-react',
    setup(b) {
      b.onResolve({ filter: /.*/ }, (args) => {
        if (!REACT_GLOBAL_MODULES.has(args.path) && !OFFLINE_GLOBAL_MODULES[args.path]) {
          return {
            errors: [
              {
                text: `standalone React artifact cannot import ${JSON.stringify(args.path)}; inline the code or publish a supporting-files artifact`,
              },
            ],
          }
        }
        return { path: args.path, namespace: 'magpie-global' }
      })
      b.onLoad({ filter: /.*/, namespace: 'magpie-global' }, (args) => {
        if (args.path === 'react') {
          return { contents: 'module.exports = globalThis.React;', loader: 'js' }
        }
        if (args.path.startsWith('react-dom')) {
          return { contents: 'module.exports = globalThis.ReactDOM;', loader: 'js' }
        }
        if (args.path === 'lucide-react') {
          return { contents: 'module.exports = globalThis.LucideReact || {};', loader: 'js' }
        }
        const offline = OFFLINE_GLOBAL_MODULES[args.path]
        if (offline) {
          return {
            contents: `module.exports = globalThis.${offline.global} || {};\n`,
            loader: 'js',
          }
        }
        return {
          contents: `
const R = globalThis.React;
function jsx(type, props, key) {
  const p = Object.assign({}, props || {});
  if (key !== undefined) p.key = key;
  return R.createElement(type, p);
}
exports.Fragment = R.Fragment;
exports.jsx = jsx;
exports.jsxs = jsx;
exports.jsxDEV = jsx;
`,
          loader: 'js',
        }
      })
    },
  }
}

/**
 * 独立 React `.jsx`/`.tsx` 文件编译：类型与 JSX 全部去掉，React/ReactDOM/Lucide 及离线 UMD 库绑定到离线全局，
 * 输出可直接放进 `<script>` 的单文件 IIFE（导出挂在 `__MagpieEntry` 上供外壳挂载）。
 */
export async function compileStandaloneReact(source: string, filePath: string): Promise<string> {
  if (Buffer.byteLength(source, 'utf8') > ARTIFACT_SCRIPT_MAX_SOURCE) {
    throw new ArtifactError('too_large', 'script source is larger than 2 MiB')
  }
  const loader = filePath.toLowerCase().endsWith('.jsx') ? 'jsx' : 'tsx'
  const key = createHash('sha256')
    .update('standalone-react\0' + loader)
    .update('\0')
    .update(source)
    .digest('hex')
  const hit = cache.get(key)
  if (hit) {
    cache.delete(key)
    cache.set(key, hit)
    return hit.code
  }
  const code = await withCompileTurn(async () => {
    try {
      const result = await build({
        stdin: { contents: source, sourcefile: filePath, loader },
        bundle: true,
        write: false,
        format: 'iife',
        globalName: '__MagpieEntry',
        platform: 'browser',
        target: ['es2020'],
        minify: true,
        legalComments: 'none',
        jsx: 'transform',
        jsxFactory: 'React.createElement',
        jsxFragment: 'React.Fragment',
        define: { 'process.env.NODE_ENV': '"production"' },
        logLevel: 'silent',
        plugins: [standaloneReactPlugin() as never],
      })
      const raw = result.outputFiles[0]?.text ?? ''
      return raw.replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\!--')
    } catch (e) {
      const details = (e as { errors?: Array<{ text?: string }> }).errors
      const firstError = Array.isArray(details) ? details[0] : undefined
      const first =
        e instanceof Error
          ? (String(firstError?.text || e.message).split('\n')[0] ?? '').slice(0, 300)
          : String(e)
      throw new ArtifactError('bad_request', `script compile failed: ${first}`)
    }
  })
  remember(key, code)
  return code
}

/** 独立 React 组件的离线 HTML 外壳：React/ReactDOM/Tailwind/Lucide 全部走本地库，无外网 CDN。 */
export async function wrapStandaloneReactArtifact(
  source: string,
  filePath: string,
): Promise<string> {
  const code = await compileStandaloneReact(source, filePath)
  const libs = [...ARTIFACT_REACT_LIB_SCRIPTS, ...offlineLibScriptsForSource(source)]
    .map((name) => `<script src="/a/_libs/${name}"></script>`)
    .join('\n')
  return `<!doctype html>
<html lang="en">
<head>
${staticHtmlControlsStyleTag()}${ihuiStaticFontsStyleTag()}
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
${libs}
<style>html,body{margin:0;padding:0}#root{min-height:100vh}</style>
</head>
<body>
<div id="root"></div>
<script>
${code}
(function () {
  var entry = globalThis.__MagpieEntry || {};
  var app = entry.default || entry.App;
  if (!app) {
    for (var key in entry) {
      var value = entry[key];
      if (typeof value === 'function' || (value && typeof value === 'object' && value.$$typeof)) {
        app = value;
        break;
      }
    }
  }
  if (!app || !globalThis.React || !globalThis.ReactDOM) return;
  var rootEl = document.getElementById('root');
  if (!rootEl) return;
  var element = globalThis.React.isValidElement(app)
    ? app
    : globalThis.React.createElement(app);
  globalThis.ReactDOM.createRoot(rootEl).render(element);
})();
</script>
</body>
</html>`
}
