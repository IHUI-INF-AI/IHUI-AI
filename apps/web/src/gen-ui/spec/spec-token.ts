// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import { apiOrThrow } from '@/lib/api'

/**
 * 生成式 UI 的 spec token 目前只有前端调用位，服务端还没有签发/校验路由。
 * 这里不伪造令牌，也不拦截写入：先保持旧的直写路径，等 `/api/gen-ui/spec-token`
 * 与写接口校验真正落地后，只需替换本模块的实现。
 */
export function retainSpecToken(_specId: string): () => void {
  return () => undefined
}

export async function getSpecToken(_specId: string): Promise<string | null> {
  return null
}

export async function specWriteApiOrThrow<T>(
  _specId: string,
  path: string,
  init: Parameters<typeof apiOrThrow<T>>[1] = {},
): Promise<T> {
  return apiOrThrow<T>(path, init)
}
