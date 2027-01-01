/** 原生远控统计：连接尚未出帧时以零尺寸占位。 */
export interface NativeRemoteControlStats {
  state: 'idle' | 'connecting' | 'waiting' | 'streaming' | 'error'
  fps: number
  width: number
  height: number
  latencyMs?: number
}

export const INITIAL_NATIVE_REMOTE_STATS: NativeRemoteControlStats = {
  state: 'connecting',
  fps: 0,
  width: 0,
  height: 0,
  latencyMs: -1,
}
