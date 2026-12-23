// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * rn-compat/expo-modules-core.ts —— `expo-modules-core` 在小程序端的边界替身。
 *
 * 小程序没有 Expo 原生模块注册表，真包入口还是未编译 TS（进图必炸）。这里只提供
 * RN 壳会用到的最小同步接口：查询原生模块的调用统一抛明确错误，由调用方按既有
 * try/catch 降级（如健康模块返回 null、朗读回退服务端播报）；普通 JS 侧能力
 * 如 `registerWebModule`、`Platform` 保持可用，便于共享代码继续按原名称调用。
 */
/** 小程序端不存在 Expo 原生模块；显式抛错，让调用方的既有降级分支生效。 */
export function requireNativeModule<T = Record<string, unknown>>(name: string): T {
  throw new Error(`小程序端没有 Expo 原生模块「${name}」，请走端内承载实现`)
}

export function requireOptionalNativeModule<T = Record<string, unknown>>(_name: string): T | null {
  return null
}

export function requireNativeViewManager(name: string): never {
  throw new Error(`小程序端没有 Expo 原生视图「${name}」，请走 Taro 原生组件承载`)
}

export const NativeModulesProxy: Record<string, unknown> = {}

export class CodedError extends Error {
  code: string

  constructor(code: string, message?: string) {
    super(message ?? code)
    this.name = 'CodedError'
    this.code = code
  }
}

export class UnavailabilityError extends CodedError {
  constructor(moduleName: string, propertyName: string) {
    super('ERR_UNAVAILABLE', `${moduleName}.${propertyName} 在当前端不可用`)
    this.name = 'UnavailabilityError'
  }
}

/** 共享代码里只做事件订阅的模块可继续运行；小程序端不产生原生事件。 */
export class EventEmitter<T = unknown> {
  addListener(_eventName: string, _listener: (payload: T) => void): { remove: () => void } {
    return { remove: () => undefined }
  }

  removeAllListeners(_eventName?: string): void {}

  emit(_eventName: string, _payload?: T): void {}
}

export class SharedObject {
  release(): void {}
}

export class SharedRef<T = unknown> extends SharedObject {
  constructor(public readonly nativeRef: T) {
    super()
  }
}

/** Web 模块注册在小程序端没有原生宿主，原样返回模块对象即可。 */
export function registerWebModule<T>(module: T): T {
  return module
}

export const isRunningInExpoGo = false
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
