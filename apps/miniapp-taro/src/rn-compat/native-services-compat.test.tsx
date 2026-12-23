// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { afterEach, describe, expect, it, vi } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

const hoisted = vi.hoisted(() => ({
  videoProps: null as null | Record<string, unknown>,
  viewProps: null as null | Record<string, unknown>,
  scanCode: vi.fn(),
  createVideoContext: vi.fn(() => ({
    play: vi.fn(),
    pause: vi.fn(),
    seek: vi.fn(),
    playbackRate: vi.fn(),
    requestFullScreen: vi.fn(),
    exitFullScreen: vi.fn(),
  })),
}))

vi.mock('@tarojs/taro', () => ({
  default: {
    scanCode: (...args: unknown[]) => hoisted.scanCode(...args),
    createVideoContext: (...args: unknown[]) => hoisted.createVideoContext(...args),
  },
}))

vi.mock('@tarojs/components', () => ({
  Video: (props: Record<string, unknown>) => {
    hoisted.videoProps = props
    return createElement('div', null, String(props.src ?? ''))
  },
}))

vi.mock('./primitives', () => ({
  View: (props: Record<string, unknown>) => {
    hoisted.viewProps = props
    return createElement('div', null, props.children as never)
  },
}))

import NativeVideo from './native-video'
import { CameraView, getCameraPermissionsAsync, requestCameraPermissionsAsync, useCameraPermissions } from './expo-camera'
import * as Updates from './expo-updates'
import * as Notifications from './expo-notifications'
import * as IntentLauncher from './expo-intent-launcher'
import { captureRef, captureScreen } from './react-native-view-shot'
import { mediaDevices, RTCPeerConnection } from './react-native-webrtc'
import { initLlama } from './llama-rn'
import { speak, isSpeakingAsync } from './expo-speech'

afterEach(() => {
  hoisted.videoProps = null
  hoisted.viewProps = null
  hoisted.scanCode.mockReset()
  hoisted.createVideoContext.mockClear()
  vi.restoreAllMocks()
})

describe('小程序原生能力承载（视频/相机）', () => {
  it('react-native-video 用 Taro Video 渲染并把加载/进度事件翻译成 RN 契约', () => {
    const onLoad = vi.fn()
    const onProgress = vi.fn()
    const html = renderToStaticMarkup(
      createElement(NativeVideo, {
        source: { uri: 'https://cdn.example.com/a.mp4' },
        paused: true,
        controls: true,
        resizeMode: 'cover',
        onLoad,
        onProgress,
      }),
    )
    expect(html).toContain('https://cdn.example.com/a.mp4')
    expect(hoisted.videoProps?.autoplay).toBe(false)
    expect(hoisted.videoProps?.controls).toBe(true)
    expect(hoisted.videoProps?.objectFit).toBe('cover')

    const loaded = hoisted.videoProps?.onLoadedMetaData as (e: unknown) => void
    loaded({ detail: { duration: 12 } })
    expect(onLoad).toHaveBeenCalledWith({ duration: 12, currentTime: 0 })

    const timeUpdate = hoisted.videoProps?.onTimeUpdate as (e: unknown) => void
    timeUpdate({ detail: { currentTime: 3.5, duration: 12 } })
    expect(onProgress).toHaveBeenCalledWith({ currentTime: 3.5, seekableDuration: 12 })
  })

  it('expo-camera 权限视为已授权，CameraView 可挂载并暴露点击重试入口', async () => {
    function PermissionProbe() {
      const [permission] = useCameraPermissions()
      return createElement('span', null, `${permission.granted}-${permission.status}`)
    }
    expect(renderToStaticMarkup(createElement(PermissionProbe))).toContain('true-granted')
    await expect(getCameraPermissionsAsync()).resolves.toMatchObject({ granted: true })
    await expect(requestCameraPermissionsAsync()).resolves.toMatchObject({ status: 'granted' })

    const html = renderToStaticMarkup(createElement(CameraView, { style: { flex: 1 } }))
    expect(html).toContain('<div')
    expect(typeof hoisted.viewProps?.onPress).toBe('function')
  })
})

describe('小程序平台边界替身（通知/热更/Intent/截图/WebRTC/端侧模型/朗读）', () => {
  it('expo-updates 关闭开关，OTA 状态机只能走 unsupported', async () => {
    expect(Updates.isEnabled).toBe(false)
    expect(Updates.isEmbeddedLaunch).toBe(true)
    const sub = Updates.addUpdatesStateChangeListener(() => undefined)
    expect(typeof sub.remove).toBe('function')
    await expect(Updates.checkForUpdateAsync()).rejects.toThrow()
  })

  it('expo-notifications 如实返回未授权，取 token 与本地排程报错', async () => {
    expect(Notifications.AndroidImportance.HIGH).toBeGreaterThan(Notifications.AndroidImportance.DEFAULT)
    await expect(Notifications.getPermissionsAsync()).resolves.toMatchObject({
      status: 'denied',
      granted: false,
    })
    await expect(Notifications.setNotificationChannelAsync('default', {})).resolves.toBeUndefined()
    await expect(Notifications.getExpoPushTokenAsync()).rejects.toThrow()
    expect(typeof Notifications.addNotificationReceivedListener(() => undefined).remove).toBe('function')
  })

  it('expo-intent-launcher / llama.rn / react-native-webrtc 明确不可用而不静默成功', async () => {
    await expect(IntentLauncher.startActivityAsync('android.settings.ACCESSIBILITY_SETTINGS')).rejects.toThrow()
    await expect(initLlama({ model: 'x' })).rejects.toThrow(/llama\.rn/)
    expect(() => new RTCPeerConnection()).toThrow()
    await expect(mediaDevices.getUserMedia()).rejects.toThrow()
    await expect(mediaDevices.enumerateDevices()).resolves.toEqual([])
  })

  it('react-native-view-shot 与 web stub 同口径返回空字符串并只告警一次', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    await expect(captureRef({}, { format: 'png' })).resolves.toBe('')
    await expect(captureScreen()).resolves.toBe('')
    expect(warn).toHaveBeenCalledTimes(1)
  })

  it('expo-speech 兜底替身触发 onError，不假装已朗读', async () => {
    const onError = vi.fn()
    speak('你好', { onError })
    expect(onError).toHaveBeenCalledTimes(1)
    await expect(isSpeakingAsync()).resolves.toBe(false)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
