// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * `@/platform/camera` 的小程序腿唯一实现。
 *
 * 小程序没有可挂载的 CameraView 取景组件,硬件扫码走 Taro 的 `scanCode` 命令式能力。
 * 这里把 RN 壳屏期望的「相机视图 + 扫到回调」适配成:挂载后自动调起原生扫码面板,
 * 扫到二维码后把结果交给 `onBarcodeScanned`;用户取消时弹窗询问是否重扫,不静默留黑屏。
 * 权限面如实返回已授权(扫码面板由宿主系统自行处理相机权限),不再让 RN 屏卡在
 * 「永久被拒」分支。调用方仍是 `ScanLoginScreen` / `EduAttendanceScanScreen` 原屏,
 * 端上不另写一套扫码解析与接口逻辑。
 */
import Taro from '@tarojs/taro'
import { Text, View } from 'react-native'
import { useCallback, useEffect, useRef, useState, type ReactElement } from 'react'

interface BarcodeScanResult {
  type: string
  data: string
}

interface CameraViewProps {
  children?: ReactElement | null
  style?: unknown
  facing?: 'front' | 'back'
  barcodeScannerSettings?: { barcodeTypes?: string[] }
  onBarcodeScanned?: (event: BarcodeScanResult) => void
  [key: string]: unknown
}

type GrantedPermission = {
  granted: true
  status: 'granted'
  canAskAgain: true
  expires: 'never'
}

const GRANTED: GrantedPermission = {
  granted: true,
  status: 'granted',
  canAskAgain: true,
  expires: 'never',
}

export function CameraView({ onBarcodeScanned }: CameraViewProps): ReactElement {
  const callbackRef = useRef(onBarcodeScanned)
  callbackRef.current = onBarcodeScanned
  const activeRef = useRef(false)
  const mountedRef = useRef(true)
  const [hint, setHint] = useState('正在调起扫码…')

  const openScanner = useCallback(async () => {
    if (activeRef.current || !callbackRef.current) return
    activeRef.current = true
    setHint('正在调起扫码…')
    try {
      const res = await Taro.scanCode({ scanType: ['qrCode'] })
      activeRef.current = false
      if (!mountedRef.current) return
      setHint('扫码完成')
      const cb = callbackRef.current
      if (cb) cb({ type: res.scanType || 'QR_CODE', data: res.result })
    } catch (err) {
      activeRef.current = false
      if (!mountedRef.current) return
      const errMsg = String((err as { errMsg?: string } | null)?.errMsg ?? '')
      if (/cancel/i.test(errMsg)) {
        setHint('已取消扫码')
        const modal = await Taro.showModal({
          title: '扫码',
          content: '尚未完成扫码，是否重新扫描？',
          confirmText: '重新扫码',
          cancelText: '取消',
        }).catch(() => null)
        if (modal?.confirm && mountedRef.current) void openScanner()
        return
      }
      setHint('当前环境无法调起扫码')
    }
  }, [])

  useEffect(() => {
    mountedRef.current = true
    const timer = setTimeout(() => {
      void openScanner()
    }, 250)
    return () => {
      mountedRef.current = false
      clearTimeout(timer)
    }
  }, [openScanner])

  return (
    <View
      style={{
        position: 'absolute',
        top: 0,
        right: 0,
        bottom: 0,
        left: 0,
        backgroundColor: '#000',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Text style={{ color: '#FFFFFF' }}>{hint}</Text>
    </View>
  )
}

export function useCameraPermissions(): [GrantedPermission, () => Promise<GrantedPermission>] {
  return [GRANTED, async () => GRANTED]
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠