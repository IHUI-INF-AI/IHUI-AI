import { createRequire } from 'node:module'

const requireFromScriptsLib = createRequire(import.meta.url)
let cachedTypeScript

/**
 * 惰性加载仓内 TypeScript 编译器。
 *
 * 静态 import 会让只做文件枚举/文本扫描的调用方在未安装 node_modules 的 CI 作业里
 * 模块加载期直接失败；只有真正需要 AST 的调用路径才应取它。缓存与错误文案在各 RN
 * 静态分析器之间保持同一份，避免多个模块各自维护加载状态。
 */
export function loadTypeScript() {
  if (cachedTypeScript === undefined) {
    try {
      cachedTypeScript = requireFromScriptsLib('typescript')
    } catch (error) {
      throw new Error(
        `typescript 未安装或不可解析(AST 解析面不可用):${error?.message ?? error}`,
      )
    }
  }
  return cachedTypeScript
}
