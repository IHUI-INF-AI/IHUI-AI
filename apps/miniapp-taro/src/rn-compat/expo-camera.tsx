// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * rn-compat/expo-camera.tsx —— `expo-camera` 在小程序端的承载。
 *
 * 微信/支付宝小程序没有可嵌入页面的原生相机取景组件，但提供宿主扫码页
 * `Taro.scanCode({ onlyFromCamera: true, scanType: ['qrCode'] })`。RN 壳的
 * `ScanLoginScreen` / `EduAttendanceScanScreen` 进入相机分支后由本组件自动拉起宿主扫码，
 * 扫到结果按 `onBarcodeScanned({ data })` 回调，与 RN 契约一致；用户取消后点击画面可重试。
 *
 * 平台边界:小程序无法同时自定义取景框内嵌预览，扫码画面由宿主全屏承载；权限由
 * 宿主扫码页自动申请，`useCameraPermissions` 返回已授权以直接进入扫码流程。
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import Taro from '@tarojs/taro'
import { View } from './primitives'

export interface CameraPermissionResponse {
  granted: boolean
  status: 'granted' | 'denied' | 'undetermined'
  canAskAgain: boolean
  expires: 'never'
}

export interface CameraViewProps {
  style?: unknown
  facing?: 'back' | 'front'
  barcodeScannerSettings?: { barcodeTypes?: string[] }
  onBarcodeScanned?: (event: { data: string; type: string }) => void | Promise<void>
  onMountError?: (event: { message: string }) => void
  children?: unknown
  [key: string]: unknown
}

const GRANTED: CameraPermissionResponse = {
  granted: true,
  status: 'granted',
  canAskAgain: true,
  expires: 'never',
}

export async function getCameraPermissionsAsync(): Promise<CameraPermissionResponse> {
  return GRANTED
}

export async function requestCameraPermissionsAsync(): Promise<CameraPermissionResponse> {
  return GRANTED
}

export function useCameraPermissions(): [
  CameraPermissionResponse,
  () => Promise<CameraPermissionResponse>,
] {
  const [permission] = useState<CameraPermissionResponse>(GRANTED)
  const requestPermission = useCallback(async () => GRANTED, [])
  return [permission, requestPermission]
}

export function CameraView(props: CameraViewProps) {
  const { style, onBarcodeScanned, onMountError } = props
  const mountedRef = useRef(true)
  const scanningRef = useRef(false)
  const callbackRef = useRef(onBarcodeScanned)
  callbackRef.current = onBarcodeScanned
  const mountErrorRef = useRef(onMountError)
  mountErrorRef.current = onMountError

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
    }
  }, [])

  const startScan = useCallback(async () => {
    if (scanningRef.current || typeof callbackRef.current !== 'function') return
    scanningRef.current = true
    try {
      const result = await Taro.scanCode({
        onlyFromCamera: true,
        scanType: ['qrCode'],
      })
      if (!mountedRef.current) return
      const data = String(result?.result ?? '')
      if (!data) return
      await callbackRef.current?.({ data, type: String(result?.scanType ?? 'qrCode') })
    } catch (err) {
      if (!mountedRef.current) return
      const message = String((err as { errMsg?: string })?.errMsg ?? '')
      // 用户主动返回/取消不算挂载失败，保留页面可再次点击重试
      if (message && !/cancel|取消/i.test(message)) {
        mountErrorRef.current?.({ message })
      }
    } finally {
      scanningRef.current = false
    }
  }, [])

  const enabled = typeof onBarcodeScanned === 'function'
  useEffect(() => {
    if (!enabled) return
    void startScan()
  }, [enabled, startScan])

  return <View style={style} onPress={() => void startScan()} />
}

export default { CameraView, useCameraPermissions, getCameraPermissionsAsync, requestCameraPermissionsAsync }
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
