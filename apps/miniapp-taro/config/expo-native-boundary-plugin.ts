// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * expo-native-boundary-plugin.ts —— 小程序/H5 构建面的 Expo 原生依赖硬边界。
 *
 * 背景(2026-11-28 实测):expo SDK 57 的 `expo-modules-core` 包 `main` 指向
 * `src/index.ts`,发的是**未编译 TS**。Taro webpack 不转译 node_modules 里的 `.ts`,
 * 任何一条未收口的 Expo 真包 import 都会把该文件拖进图,整轮死在
 * `ModuleParseError: Unexpected token (5:7) / export type *`。
 *
 * 收口方式不是逐个包记 alias(会漏),而是在解析层立硬边界:只要构建图里出现**真实**
 * `node_modules/expo-modules-core/` 资源,立即报出「谁 import 的、请求是什么」并中止,
 * 逼迫后续新增的 Expo 依赖走 `src/rn-compat/*` 承载面 + config alias,而不是再次
 * 把问题留到 92% 的产物阶段。替身自身不在 `node_modules/expo-modules-core` 路径下,
 * 不会被误伤。
 */
interface ResolvedDataLike {
  request?: string
  resource?: string
  context?: string
  createData?: { contextInfo?: { issuer?: string } }
}

export class ExpoNativeBoundaryPlugin {
  apply(compiler: {
    hooks: { normalModuleFactory: { tap: (name: string, fn: (nmf: unknown) => void) => void } }
  }) {
    compiler.hooks.normalModuleFactory.tap('ExpoNativeBoundaryPlugin', (nmf: unknown) => {
      const factory = nmf as {
        hooks: {
          afterResolve: { tap: (name: string, fn: (data: ResolvedDataLike) => void) => void }
        }
      }
      factory.hooks.afterResolve.tap('ExpoNativeBoundaryPlugin', (data: ResolvedDataLike) => {
        const resource = (data.resource || '').replace(/\\/g, '/')
        if (!resource.includes('/node_modules/expo-modules-core/')) return
        const issuer = data.createData?.contextInfo?.issuer || data.context || '(unknown issuer)'
        throw new Error(
          `[miniapp] 真实 expo-modules-core 进入构建图: ${issuer} -> ${data.request || resource}\n` +
            '该包发未编译 TS，Taro webpack 不转译 node_modules/.ts。请把该 Expo 依赖收口到 ' +
            'apps/miniapp-taro/src/rn-compat/ 的承载面，并在 config/index.ts 的 h5/mini alias 同源登记。',
        )
      })
    })
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
