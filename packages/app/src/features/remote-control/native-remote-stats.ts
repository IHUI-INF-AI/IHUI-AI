/** 原生远控统计：连接尚未出帧时以零尺寸占位。 */
export interface NativeRemoteControlStats {
  state: 'idle' | 'connecting' | 'waiting' | 'streaming' | 'error'
  fps: number
  width: number
  height: number
  latencyMs?: number
  /** 原生每次收到 pong 递增的样本序号；共享屏据此只在真正的新 RTT 样本上做平滑与抖动统计。 */
  latencySeq?: number
  /** 当前传输通道：直连（点对点 WebRTC DataChannel）或中继（WebSocket 公网中继）。 */
  link?: 'relay' | 'p2p'
}

export const INITIAL_NATIVE_REMOTE_STATS: NativeRemoteControlStats = {
  state: 'connecting',
  fps: 0,
  width: 0,
  height: 0,
  latencyMs: -1,
  link: 'relay',
}
