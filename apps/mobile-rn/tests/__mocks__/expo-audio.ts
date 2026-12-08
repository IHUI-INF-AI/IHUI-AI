// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * expo-audio 测试替身。
 *
 * 为什么必须有:真包入口链式 import 'expo'(主包)的 winter runtime
 * (`expo/src/winter/runtime.ts` 顶部 `require('./ImportMetaRegistry')`),pnpm 严格布局下
 * 该内部模块在 vitest 解析期命中不了 ⇒ 任何 transitively import expo-audio 的测试文件
 * 在**收集期**整体加载失败("Test Files 1 failed / Tests no tests")。收口在配置层
 * (vitest.config.ts alias),与 expo-device / expo-blur / expo-file-system 同型。
 *
 * 覆盖面按 src 里实际用到的成员给(不是全量 API):
 *   useAudioPlayer / useAudioPlayerStatus / setAudioModeAsync / createAudioPlayer
 *   (src/platform/audio.ts 门面 re-export 的四个,VoiceBubble 走前两个)。
 * 播放器状态默认 isPlaying:false / isLoaded:false —— 非播放中的静态态,渲染 VoiceBubble
 * 不触发真播放,用例只钉"播放/暂停图标切换"那层逻辑。
 *
 * 2026-12-05 补:录音面(useAudioRecorder / RecordingPresets / AudioModule)。
 * 所有 AI 对话页的输入卡都内嵌麦克风后,`use-voice-recorder.ts` 在收集期就要取这三件;
 * 缺一件就是整套件加载失败(不是用例失败)。权限恒 granted:false ⇒ 录音路径走"无权限"
 * 分支,任何用例都不会真的开麦。
 */

import { useRef } from 'react'

/** 录音预设:只给 hook 拿一个稳定对象,数值不被测试断言 */
export const RecordingPresets = {
  HIGH_QUALITY: {
    extension: '.m4a',
    sampleRate: 44100,
    numberOfChannels: 1,
    bitRate: 128000,
  },
  LOW_QUALITY: { extension: '.m4a', sampleRate: 22050, numberOfChannels: 1, bitRate: 64000 },
}

/** 录音权限门面:恒拒绝(测试环境不开麦) */
export const AudioModule = {
  requestRecordingPermissionsAsync: async () => ({ granted: false, status: 'denied' }),
  getRecordingPermissionsAsync: async () => ({ granted: false, status: 'denied' }),
  setAudioModeAsync: async (_mode?: Record<string, unknown>) => {},
}

export interface MockAudioRecorder {
  prepareToRecordAsync: () => Promise<void>
  record: () => void
  stop: () => Promise<void>
  uri: string | null
  isRecording: boolean
}

/**
 * useAudioRecorder 替身:必须**引用稳定**(真 hook 返回同一实例)——
 * useVoiceRecorder 把 recorder 放进 useCallback 依赖,每次渲染新对象会让
 * start/stop 身份每次变化,触发调用方 effect 重跑。
 */
export function useAudioRecorder(_preset?: unknown): MockAudioRecorder {
  const ref = useRef<MockAudioRecorder | null>(null)
  if (ref.current === null) {
    ref.current = {
      prepareToRecordAsync: async () => {},
      record: () => {},
      stop: async () => {},
      uri: null,
      isRecording: false,
    }
  }
  return ref.current
}

export function useAudioPlayer(_source?: string | number | null) {
  return {
    play: () => {},
    pause: () => {},
    stop: () => {},
    replace: () => {},
    release: () => {},
    seekTo: () => {},
    volume: 1,
    isLoaded: false,
    playing: false,
  }
}

export function useAudioPlayerStatus(_player?: unknown) {
  return {
    isLoaded: false,
    isPlaying: false,
    isBuffering: false,
    didJustFinish: false,
    currentTime: 0,
    duration: 0,
  }
}

export async function setAudioModeAsync(_mode?: Record<string, unknown>): Promise<void> {}

export function createAudioPlayer(_source?: string | number | null) {
  return {
    play: () => {},
    pause: () => {},
    stop: () => {},
    release: () => {},
    seekTo: () => {},
    isLoaded: false,
    playing: false,
  }
}

export default {
  useAudioPlayer,
  useAudioPlayerStatus,
  setAudioModeAsync,
  createAudioPlayer,
  useAudioRecorder,
  RecordingPresets,
  AudioModule,
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
