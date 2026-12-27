// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { beforeEach, describe, expect, it, vi } from 'vitest'

// 录音器与上传接口全部打桩:判的是识别器自己的会话状态机,不是 Taro/网络。
const hoisted = vi.hoisted(() => {
  const stopCallbacks: Array<(res: { tempFilePath: string }) => void> = []
  const frameCallbacks: Array<(res: { frameBuffer: ArrayBuffer }) => void> = []
  const recorder = {
    start: vi.fn(),
    stop: vi.fn(),
    onStop: (cb: (res: { tempFilePath: string }) => void) => {
      stopCallbacks.push(cb)
    },
    onFrameRecorded: (cb: (res: { frameBuffer: ArrayBuffer }) => void) => {
      frameCallbacks.push(cb)
    },
    onError: vi.fn(),
  }
  const upload = vi.fn()
  return { stopCallbacks, frameCallbacks, recorder, upload }
})

vi.mock('@tarojs/taro', () => ({
  default: { getRecorderManager: () => hoisted.recorder },
}))
vi.mock('@ihui/api-client/endpoints/voice-stt.taro', () => ({
  voiceSttFromTaro: hoisted.upload,
}))
vi.mock('@/i18n', () => ({ t: (key: string) => key }))
vi.mock('../auth', () => ({ getToken: () => 'test-token' }))
vi.mock('../api-config', () => ({ AI_SERVICE_BASE_URL: 'http://default-ai.local' }))

import { StreamingRecognizer, pcmFrameDb } from '../streaming-recognizer'

/** 模拟 Taro 在录音真正停止后回调 onStop(可能晚于 cancel/卸载) */
function emitStop(tempFilePath: string) {
  for (const cb of hoisted.stopCallbacks) cb({ tempFilePath })
}

/** 模拟 Taro 达到 frameSize 后回调录音分片 */
function emitFrame(frameBuffer: ArrayBuffer) {
  for (const cb of hoisted.frameCallbacks) cb({ frameBuffer })
}

/** 让上传 Promise 与会话复核逻辑走完一轮微任务 */
function flush() {
  return new Promise<void>((resolve) => setTimeout(resolve, 0))
}

beforeEach(() => {
  vi.clearAllMocks()
  hoisted.stopCallbacks.length = 0
  hoisted.frameCallbacks.length = 0
  hoisted.upload.mockReset()
})

describe('StreamingRecognizer 取消竞态', () => {
  // BUG 根因: cancel() 清空状态后,晚到的 onStop 仍会 finalizeRecognition ⇒ 上传 + 回填
  it('取消后晚到的 onStop 不得发请求、不得回填', async () => {
    const recognizer = new StreamingRecognizer()
    const onFinal = vi.fn()
    recognizer.on('final', onFinal)

    await recognizer.startRecognizing()
    recognizer.cancel()
    // 卸载(VoiceInput 的 cleanup 调 cancel)后,原生 onStop 才到达
    emitStop('cancelled.mp3')
    await flush()

    expect(hoisted.upload).not.toHaveBeenCalled()
    expect(recognizer.getResult()).toBe('')
    expect(onFinal).not.toHaveBeenCalled()
  })

  it('晚到 onStop 不得影响下一次录音:旧会话被丢弃,新会话仍能正常上传', async () => {
    const recognizer = new StreamingRecognizer()
    const onFinal = vi.fn()
    recognizer.on('final', onFinal)

    await recognizer.startRecognizing()
    recognizer.cancel()
    await recognizer.startRecognizing()

    // 属于被取消会话的 onStop 此刻才到 —— 既不能上传,也不能把新会话的录音状态改掉
    emitStop('late-old.mp3')
    await flush()
    expect(hoisted.upload).not.toHaveBeenCalled()
    expect(recognizer.getIsRecording()).toBe(true)

    hoisted.upload.mockResolvedValueOnce('新会话文本')
    recognizer.stopRecognizing()
    emitStop('new.mp3')
    await flush()

    expect(hoisted.upload).toHaveBeenCalledTimes(1)
    expect(recognizer.getResult()).toBe('新会话文本')
    expect(onFinal).toHaveBeenCalledWith('新会话文本')
  })

  it('正常停止仍上传一次并回填一次(修复不误伤正常路径)', async () => {
    const recognizer = new StreamingRecognizer()
    const onFinal = vi.fn()
    recognizer.on('final', onFinal)

    await recognizer.startRecognizing()
    hoisted.upload.mockResolvedValueOnce('你好')
    recognizer.stopRecognizing()
    emitStop('normal.mp3')
    await flush()

    expect(hoisted.upload).toHaveBeenCalledTimes(1)
    expect(recognizer.getResult()).toBe('你好')
    expect(onFinal).toHaveBeenCalledTimes(1)
    expect(onFinal).toHaveBeenCalledWith('你好')
  })

  it('上传途中被取消:晚到的转写结果不得回填', async () => {
    const recognizer = new StreamingRecognizer()
    const onFinal = vi.fn()
    recognizer.on('final', onFinal)

    let resolveUpload!: (text: string) => void
    hoisted.upload.mockImplementationOnce(
      () =>
        new Promise<string>((resolve) => {
          resolveUpload = resolve
        }),
    )

    await recognizer.startRecognizing()
    recognizer.stopRecognizing()
    emitStop('in-flight.mp3')
    await flush()
    expect(hoisted.upload).toHaveBeenCalledTimes(1)

    recognizer.cancel()
    resolveUpload('迟到文本')
    await flush()

    expect(recognizer.getResult()).toBe('')
    expect(onFinal).not.toHaveBeenCalled()
  })

  it('空结果也触发 done 收尾：没有文字时宿主仍能把转写态复位', async () => {
    const recognizer = new StreamingRecognizer()
    const onDone = vi.fn()
    recognizer.on('done', onDone)

    await recognizer.startRecognizing()
    hoisted.upload.mockResolvedValueOnce('')
    recognizer.stopRecognizing()
    emitStop('empty.mp3')
    await flush()

    expect(recognizer.getResult()).toBe('')
    expect(onDone).toHaveBeenCalledTimes(1)
  })
})

describe('StreamingRecognizer.configure', () => {
  it('配置真实透传给上传调用,且 undefined 不覆盖内置默认值', async () => {
    const recognizer = new StreamingRecognizer()
    recognizer.configure({ aiServiceUrl: 'http://custom-ai.local', language: 'en' })

    await recognizer.startRecognizing()
    hoisted.upload.mockResolvedValueOnce('')
    recognizer.stopRecognizing()
    emitStop('cfg.mp3')
    await flush()

    expect(hoisted.upload).toHaveBeenCalledWith(
      'cfg.mp3',
      expect.objectContaining({
        aiServiceUrl: 'http://custom-ai.local',
        language: 'en',
        token: 'test-token',
      }),
    )

    // VoiceInput 的 prop 缺省时会传 undefined —— 不能把默认值冲掉
    recognizer.configure({ aiServiceUrl: undefined, language: undefined })
    await recognizer.startRecognizing()
    hoisted.upload.mockResolvedValueOnce('')
    recognizer.stopRecognizing()
    emitStop('cfg2.mp3')
    await flush()

    expect(hoisted.upload).toHaveBeenLastCalledWith(
      'cfg2.mp3',
      expect.objectContaining({
        aiServiceUrl: 'http://custom-ai.local',
        language: 'en',
      }),
    )
  })
})

describe('StreamingRecognizer 连续对话静音断句', () => {
  /** 10KB 帧 = 5120 个 s16le 样本 ≈ 0.32 秒 @16k */
  const SPEECH_FRAME = new Int16Array(5120).fill(3000).buffer
  const SILENCE_FRAME = new ArrayBuffer(10 * 1024)

  it('连续模式改用 PCM 录音并开帧回调：mp3 帧算不了音量', async () => {
    const recognizer = new StreamingRecognizer()
    await recognizer.startRecognizing({ autoStopOnSilenceMs: 1200 })

    expect(hoisted.recorder.start).toHaveBeenCalledWith(
      expect.objectContaining({ format: 'PCM', frameSize: 10, duration: 60_000 }),
    )
  })

  it('说过话后连续静音够久自动停止，不需要用户再点一下', async () => {
    const recognizer = new StreamingRecognizer()
    await recognizer.startRecognizing({ autoStopOnSilenceMs: 1200 })

    emitFrame(SPEECH_FRAME)
    for (let i = 0; i < 4; i += 1) emitFrame(SILENCE_FRAME)
    // 4 帧 × 0.32s = 1.28s ≥ 1.2s，触发 stop（onStop 由 mock 手动模拟）
    expect(hoisted.recorder.stop).toHaveBeenCalledTimes(1)
  })

  it('一直没开口不自动停：刚开启连续对话不能被切掉', async () => {
    const recognizer = new StreamingRecognizer()
    await recognizer.startRecognizing({ autoStopOnSilenceMs: 1200 })

    for (let i = 0; i < 5; i += 1) emitFrame(SILENCE_FRAME)
    expect(hoisted.recorder.stop).not.toHaveBeenCalled()
  })

  it('pcmFrameDb:说话帧在阈值之上，静音帧被判 -160', () => {
    expect(pcmFrameDb(SPEECH_FRAME)).toBeGreaterThan(-40)
    expect(pcmFrameDb(SILENCE_FRAME)).toBe(-160)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
