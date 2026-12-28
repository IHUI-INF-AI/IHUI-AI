/**
 * Magpie Artifacts `sample` 错误类型（2026-12-24 第 428 批）。
 *
 * 从 sample-api 抽出的独立错误类，供并发槽位模块与 HTTP 入口共用；
 * sample-api 继续原样 re-export，既有调用方不需要改导入路径。
 */
export class ArtifactSampleError extends Error {
  readonly status: number
  readonly code: string
  readonly reason?: string
  constructor(status: number, code: string, message: string, reason?: string) {
    super(message)
    this.name = 'ArtifactSampleError'
    this.status = status
    this.code = code
    this.reason = reason
  }
}
