/**
 * SSE 帧解析器（2026-12-04 立；2026-12-22 上移到 @ihui/shared/master/chat）。
 *
 * 同一份切帧判据现在住在共享层，Web 的整帧解析与 RN/小程序的流式切帧共用一处，
 * 不再在「半帧」「\r\n」「data 多行」这几个坑上分叉。本文件只保留既有导出名，
 * 避免改所有引用方。
 */
import { createSseFrameParser, type SseFrame } from '@ihui/shared/master/chat'

export type SseEvent = SseFrame
export type SseChunkConsumer = (chunk: string) => void

export function createSseParser(onEvent: (event: SseEvent) => void): SseChunkConsumer {
  return createSseFrameParser(onEvent)
}
