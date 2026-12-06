// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * rn-shell-replace-plugin.ts —— 只在“请求发起方是 RN 侧模块”时改写的解析插件。
 *
 * 要解决的问题:RN 壳(apps/mobile-rn/src/screens/*.tsx)写的是**相对**请求
 * `../i18n` 与 `../context/ThemeContext`，以及 RN 自己的 `@/...` 别名。小程序要承载这些壳，
 * 相对请求要接到端内真相源(i18n/theme/auth/drawer)，`@/...` 则必须仍按 RN 的 tsconfig
 * (`"@/*": ["./src/*"]`)解析到 `apps/mobile-rn/src/` —— Taro 的 `@` 指向小程序 src，
 * 若按小程序别名解析，RN 共享组件里的 `@/lib/generated/semantic-icons` 会直接找不到。
 *
 * 为什么不用 resolve.alias:alias 按请求字符串前缀匹配，管不到“谁发起的”，会把端内
 * 自己那条 `../i18n`(src/api/index.ts)一起改掉；而按路径 alias 又碰不到相对请求。
 * 为什么不自建第二份 i18n/主题:§0.6 单一真相源 —— 词包与主题偏好各只有一份，再建必漂移。
 *
 * 判据口径:**按发起上下文判定，不按请求文本猜**。`result.context` 是发起模块所在目录的
 * 物理路径 ⇒ 只有 RN 侧目录里的请求被改写，其余一端原样不动。
 *
 * 为什么不 require('webpack') 取 NormalModuleReplacementPlugin:端内没装 webpack 直依赖
 * (pnpm 隔离布局下 require('webpack') 不可解析，实测 MODULE_NOT_FOUND)，而 workspace 里
 * 同时存在 5.91.0 与 5.109.2 两枚 —— 加直依赖有引入第二实例的风险。本插件只用 compiler
 * 传进来的对象，零新依赖。
 */
interface RewriteEntry {
  /**
   * 真相源模块的**绝对路径(不含扩展名)**。相对请求解析后去扩展名、去结尾 `/index`,
   * 与之相等才改写 ⇒ `'../i18n'`、`'../../i18n'`、`'../i18n/index'` 三种写法一律命中。
   */
  base: string
  /** 替换目标(绝对路径) */
  to: string
}

interface ResolveDataLike {
  request?: string
  context?: string
  contextInfo?: { issuer?: string }
}

export class RnShellReplacePlugin {
  private readonly rules: RewriteEntry[]
  private readonly rootMarker: string

  constructor(rules: RewriteEntry[], rootMarker: string) {
    this.rules = rules
    this.rootMarker = rootMarker
  }

  apply(compiler: {
    options: { context?: string }
    hooks: { normalModuleFactory: { tap: (name: string, fn: (nmf: unknown) => void) => void } }
  }) {
    void compiler.options
    compiler.hooks.normalModuleFactory.tap('RnShellReplacePlugin', (nmf: unknown) => {
      const factory = nmf as {
        hooks: {
          beforeResolve: { tap: (name: string, fn: (data: ResolveDataLike) => void) => void }
        }
      }
      factory.hooks.beforeResolve.tap('RnShellReplacePlugin', (data: ResolveDataLike) => {
        if (!data || typeof data.request !== 'string') return
        const issuer = data.context ?? data.contextInfo?.issuer ?? ''
        // 只对 RN 端目录里发起的请求生效(路径分隔符两种都认,Windows 反斜杠是这里的大头)
        const issuerFwd = issuer.replace(/\\/g, '/')
        const fromRn = issuerFwd.includes(this.rootMarker)
        if (!fromRn) return
        // RN 自己的 `@/` 别名:按 RN 的 tsconfig(`"@/*": ["./src/*"]`)落到 RN 源码根,
        // 不能落到 Taro 的 `@`(小程序 src)。否则 `@/lib/generated/semantic-icons` 这类
        // RN 共享组件的真实依赖会被解析到小程序里不存在的路径。
        if (data.request.startsWith('@/')) {
          const idx = issuerFwd.indexOf(this.rootMarker)
          if (idx < 0) return
          const rnSrcRoot = issuerFwd.slice(0, idx + this.rootMarker.length)
          data.request = rnSrcRoot + data.request.slice(2)
          return
        }
        if (!data.request.startsWith('.')) return // 其余裸包名交给 alias 那一层
        const asFile = /\.[mc]?[jt]sx?$/i.test(issuerFwd)
        const dir = asFile ? posixDirname(issuer) : issuer
        // 请求串本身也可能是反斜杠形态(Windows 上手写或经工具插出来的),不归一就会把
        // `..\..\i18n` 整串当成一个路径段 ⇒ 永远算不出落点。
        const key = normalizeModuleKey(posixResolve(dir, data.request.replace(/\\/g, '/')))
        const hit = this.rules.find((r) => key === normalizeModuleKey(r.base))
        if (hit) data.request = hit.to
      })
    })
  }
}

/** 归一:反斜杠→正斜杠、去扩展名、去结尾 `/index`(目录形态与显式 index 写法同解)。 */
export function normalizeModuleKey(p: string): string {
  const fwd = p.replace(/\\/g, '/')
  const noExt = fwd.replace(/\.(tsx?|jsx?|mjs|cjs|json)$/i, '')
  return noExt.replace(/\/index$/i, '')
}

/** 零依赖路径算子:全程 POSIX 形态比较,不引 path(Windows 反斜杠在上面已归一)。 */
function posixDirname(p: string): string {
  const fwd = p.replace(/\\/g, '/')
  const i = fwd.lastIndexOf('/')
  return i <= 0 ? '/' : fwd.slice(0, i)
}

function posixResolve(dir: string, rel: string): string {
  const joined = (dir.replace(/\\/g, '/') + '/' + rel).replace(/\/{2,}/g, '/')
  // 根形态要保住:posix 的 `/`、Windows 的 `D:/`、以及相对形态三者比较时不能互相冒充
  const absRoot = joined.startsWith('/') ? '/' : /^[a-z]:\//i.test(joined) ? joined.slice(0, 3) : ''
  const rest = absRoot ? joined.slice(absRoot.length) : joined
  const out: string[] = []
  for (const seg of rest.split('/')) {
    if (seg === '' || seg === '.') continue
    if (seg === '..') out.pop()
    else out.push(seg)
  }
  return absRoot + out.join('/')
}

export const __test__ = { RnShellReplacePlugin, normalizeModuleKey, posixResolve, posixDirname }
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
