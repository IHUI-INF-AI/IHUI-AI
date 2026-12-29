// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import {
  Check,
  Copy,
  Globe,
  History,
  Layers,
  Pencil,
  Plus,
  Search,
  SlidersHorizontal,
  Trash2,
  X,
} from 'lucide-react'
import { toast } from 'sonner'
import { Loading, Button, Input, NativeSelect, Switch } from '@ihui/ui-react'
import { SearchInput } from '@ihui/ui-react/search-input'
import {
  dockedBrowserContainerCheckProxy,
  dockedBrowserContainerCreate,
  dockedBrowserContainerDelete,
  dockedBrowserContainerRename,
  dockedBrowserContainerSelect,
  dockedBrowserContainerUpdate,
  getDockedBrowserContainers,
  type DockedBrowserContainer,
  type DockedBrowserContainersState,
  type DockedBrowserProxyCheckInput,
  type DockedBrowserProxyCheckResult,
  type DockedBrowserTab,
} from '@/lib/tauri-bridge'

type Translate = (key: string, values?: Record<string, string | number>) => string

interface DockContainersMenuProps {
  t: Translate
  x: number
  y: number
  /** 当前界面语言（传给出口 IP 检测服务，控制归属地展示语言） */
  locale?: string
  menuRef?: React.RefObject<HTMLDivElement | null>
  containers: DockedBrowserContainer[]
  active: string
  onClose: () => void
  onChanged: (state: DockedBrowserContainersState) => void
  onOpenTabIn: (containerId: string) => void
}

/**
 * 身份容器管理浮层：每个容器拥有独立的 Cookie / 本地存储 / 登录态，
 * 可切换、新建、重命名、删除，并支持「在指定容器中新建标签」。
 */
export function DockContainersMenu({
  t,
  x,
  y,
  locale = 'zh-CN',
  menuRef,
  containers,
  active,
  onClose,
  onChanged,
  onOpenTabIn,
}: DockContainersMenuProps) {
  const [newName, setNewName] = React.useState('')
  const [editingId, setEditingId] = React.useState<string | null>(null)
  const [editName, setEditName] = React.useState('')
  const [pendingDeleteId, setPendingDeleteId] = React.useState<string | null>(null)
  const [envId, setEnvId] = React.useState<string | null>(null)
  const [envUa, setEnvUa] = React.useState('')
  const [envTz, setEnvTz] = React.useState('')
  const [envLocale, setEnvLocale] = React.useState('')
  const [envCpu, setEnvCpu] = React.useState('')
  const [envMemory, setEnvMemory] = React.useState('')
  const [envStorageQuota, setEnvStorageQuota] = React.useState('')
  const [envGlVendor, setEnvGlVendor] = React.useState('')
  const [envGlRenderer, setEnvGlRenderer] = React.useState('')
  const [envScreenW, setEnvScreenW] = React.useState('')
  const [envScreenH, setEnvScreenH] = React.useState('')
  const [envDpr, setEnvDpr] = React.useState('')
  const [envColorDepth, setEnvColorDepth] = React.useState('')
  const [envCanvasNoise, setEnvCanvasNoise] = React.useState(false)
  const [envTextMetricsNoise, setEnvTextMetricsNoise] = React.useState(false)
  const [envAudioNoise, setEnvAudioNoise] = React.useState(false)
  const [envAudioSampleRate, setEnvAudioSampleRate] = React.useState('')
  const [envMediaCodecProfile, setEnvMediaCodecProfile] = React.useState('')
  const [envWebglNoise, setEnvWebglNoise] = React.useState(false)
  const [envClientRectsNoise, setEnvClientRectsNoise] = React.useState(false)
  const [envPlatform, setEnvPlatform] = React.useState('')
  const [envDisableWebRtc, setEnvDisableWebRtc] = React.useState(false)
  const [envConnectionType, setEnvConnectionType] = React.useState('')
  const [envDisableGpu, setEnvDisableGpu] = React.useState(false)
  const [envLanIp, setEnvLanIp] = React.useState('')
  const [envWebrtcPublicIp, setEnvWebrtcPublicIp] = React.useState('')
  const [envFontProfile, setEnvFontProfile] = React.useState('')
  const [envSpeechVoices, setEnvSpeechVoices] = React.useState('')
  const [envWebgpuProfile, setEnvWebgpuProfile] = React.useState('')
  const [envKeyboardLayout, setEnvKeyboardLayout] = React.useState('')
  const [envColorScheme, setEnvColorScheme] = React.useState('')
  const [envReducedMotion, setEnvReducedMotion] = React.useState('')
  const [envContrast, setEnvContrast] = React.useState('')
  const [envReducedTransparency, setEnvReducedTransparency] = React.useState('')
  const [envForcedColors, setEnvForcedColors] = React.useState('')
  const [envInvertedColors, setEnvInvertedColors] = React.useState('')
  const [envColorGamut, setEnvColorGamut] = React.useState('')
  const [envDynamicRange, setEnvDynamicRange] = React.useState('')
  const [envPrefersReducedData, setEnvPrefersReducedData] = React.useState('')
  const [envNotificationPermission, setEnvNotificationPermission] = React.useState('')
  const [envCameraPermission, setEnvCameraPermission] = React.useState('')
  const [envMicrophonePermission, setEnvMicrophonePermission] = React.useState('')
  const [envClipboardPermission, setEnvClipboardPermission] = React.useState('')
  const [envTouchPoints, setEnvTouchPoints] = React.useState('')
  const [envDnt, setEnvDnt] = React.useState('')
  const [envPlugins, setEnvPlugins] = React.useState('')
  const [envCameraCount, setEnvCameraCount] = React.useState('')
  const [envMicCount, setEnvMicCount] = React.useState('')
  const [envSpeakerCount, setEnvSpeakerCount] = React.useState('')
  const [envGeoLat, setEnvGeoLat] = React.useState('')
  const [envGeoLon, setEnvGeoLon] = React.useState('')
  const [envGeoAcc, setEnvGeoAcc] = React.useState('')
  const [envBatteryLevel, setEnvBatteryLevel] = React.useState('')
  const [envBatteryCharging, setEnvBatteryCharging] = React.useState('')
  const [envDisableSensors, setEnvDisableSensors] = React.useState(false)
  const [proxyProtocol, setProxyProtocol] = React.useState('http')
  const [proxyHost, setProxyHost] = React.useState('')
  const [proxyPort, setProxyPort] = React.useState('')
  const [proxyUser, setProxyUser] = React.useState('')
  const [proxyPass, setProxyPass] = React.useState('')
  const [proxyCheckBusy, setProxyCheckBusy] = React.useState(false)
  const [proxyCheckResult, setProxyCheckResult] =
    React.useState<DockedBrowserProxyCheckResult | null>(null)
  const [proxyCheckError, setProxyCheckError] = React.useState<string | null>(null)
  const [busy, setBusy] = React.useState(false)
  const renameInputRef = React.useRef<HTMLInputElement>(null)

  React.useEffect(() => {
    if (editingId) renameInputRef.current?.focus()
  }, [editingId])

  const refresh = React.useCallback(async () => {
    const next = await getDockedBrowserContainers()
    onChanged(next)
  }, [onChanged])

  const handleSelect = async (id: string) => {
    if (busy) return
    if (id === active) {
      onClose()
      return
    }
    setBusy(true)
    const err = await dockedBrowserContainerSelect(id)
    setBusy(false)
    if (err) {
      toast.error(t('dockContainerFailed', { error: err }))
      return
    }
    await refresh()
    toast.success(t('dockContainerSwitched'))
    onClose()
  }

  const handleCreate = async () => {
    const name = newName.trim()
    if (!name || busy) return
    setBusy(true)
    const err = await dockedBrowserContainerCreate(name)
    setBusy(false)
    if (err) {
      toast.error(t('dockContainerFailed', { error: err }))
      return
    }
    setNewName('')
    await refresh()
    toast.success(t('dockContainerCreated', { name }))
  }

  const startRename = (c: DockedBrowserContainer) => {
    setPendingDeleteId(null)
    setEditingId(c.id)
    setEditName(c.name)
  }

  const submitRename = async (c: DockedBrowserContainer) => {
    const name = editName.trim()
    if (!name || busy) return
    if (name === c.name) {
      setEditingId(null)
      return
    }
    setBusy(true)
    const err = await dockedBrowserContainerRename(c.id, name)
    setBusy(false)
    if (err) {
      toast.error(t('dockContainerFailed', { error: err }))
      return
    }
    setEditingId(null)
    await refresh()
    toast.success(t('dockContainerRenamed'))
  }

  const startEnv = (c: DockedBrowserContainer) => {
    setPendingDeleteId(null)
    setEditingId(null)
    if (envId === c.id) {
      setEnvId(null)
      return
    }
    setEnvId(c.id)
    setEnvUa(c.userAgent ?? '')
    setEnvTz(c.timezone ?? '')
    setEnvLocale(c.locale ?? '')
    setEnvCpu(c.cpuCores ? String(c.cpuCores) : '')
    setEnvMemory(c.deviceMemory ? String(c.deviceMemory) : '')
    setEnvStorageQuota(c.storageQuotaMb ? String(c.storageQuotaMb) : '')
    setEnvGlVendor(c.webglVendor ?? '')
    setEnvGlRenderer(c.webglRenderer ?? '')
    setEnvScreenW(c.screenWidth != null ? String(c.screenWidth) : '')
    setEnvScreenH(c.screenHeight != null ? String(c.screenHeight) : '')
    setEnvDpr(c.devicePixelRatio != null ? String(c.devicePixelRatio) : '')
    setEnvColorDepth(c.screenColorDepth != null ? String(c.screenColorDepth) : '')
    setEnvCanvasNoise(c.canvasNoise === true)
    setEnvTextMetricsNoise(c.textMetricsNoise === true)
    setEnvAudioNoise(c.audioNoise === true)
    setEnvAudioSampleRate(c.audioSampleRate != null ? String(c.audioSampleRate) : '')
    setEnvMediaCodecProfile(c.mediaCodecProfile ?? '')
    setEnvWebglNoise(c.webglNoise === true)
    setEnvClientRectsNoise(c.clientRectsNoise === true)
    setEnvPlatform(c.platform ?? '')
    setEnvDisableWebRtc(c.disableWebRtc === true)
    setEnvConnectionType(c.connectionType ?? '')
    setEnvDisableGpu(c.disableGpu === true)
    setEnvLanIp(c.lanIp ?? '')
    setEnvWebrtcPublicIp(c.webrtcPublicIp ?? '')
    setEnvFontProfile(c.fontProfile ?? '')
    setEnvSpeechVoices(c.speechVoices ?? '')
    setEnvWebgpuProfile(c.webgpuProfile ?? '')
    setEnvKeyboardLayout(c.keyboardLayout ?? '')
    setEnvColorScheme(c.colorScheme ?? '')
    setEnvReducedMotion(c.reducedMotion ?? '')
    setEnvContrast(c.contrast ?? '')
    setEnvReducedTransparency(c.reducedTransparency ?? '')
    setEnvForcedColors(c.forcedColors ?? '')
    setEnvInvertedColors(c.invertedColors ?? '')
    setEnvColorGamut(c.colorGamut ?? '')
    setEnvDynamicRange(c.dynamicRange ?? '')
    setEnvPrefersReducedData(c.prefersReducedData ?? '')
    setEnvNotificationPermission(c.notificationPermission ?? '')
    setEnvCameraPermission(c.cameraPermission ?? '')
    setEnvMicrophonePermission(c.microphonePermission ?? '')
    setEnvClipboardPermission(c.clipboardPermission ?? '')
    setEnvTouchPoints(c.maxTouchPoints != null ? String(c.maxTouchPoints) : '')
    setEnvDnt(c.doNotTrack ?? '')
    setEnvPlugins(c.pluginsMode ?? '')
    setEnvCameraCount(c.cameraCount != null ? String(c.cameraCount) : '')
    setEnvMicCount(c.microphoneCount != null ? String(c.microphoneCount) : '')
    setEnvSpeakerCount(c.speakerCount != null ? String(c.speakerCount) : '')
    setEnvGeoLat(c.geoLatitude != null ? String(c.geoLatitude) : '')
    setEnvGeoLon(c.geoLongitude != null ? String(c.geoLongitude) : '')
    setEnvGeoAcc(c.geoAccuracy != null ? String(c.geoAccuracy) : '')
    setEnvBatteryLevel(c.batteryLevel != null ? String(c.batteryLevel) : '')
    setEnvBatteryCharging(c.batteryCharging == null ? '' : c.batteryCharging ? '1' : '0')
    setEnvDisableSensors(c.disableSensors === true)
    setProxyProtocol(c.proxy?.protocol || 'http')
    setProxyHost(c.proxy?.host ?? '')
    setProxyPort(c.proxy?.port ? String(c.proxy.port) : '')
    setProxyUser(c.proxy?.username ?? '')
    setProxyPass('')
    setProxyCheckBusy(false)
    setProxyCheckResult(null)
    setProxyCheckError(null)
  }

  const checkProxy = async (c: DockedBrowserContainer) => {
    if (busy || proxyCheckBusy) return
    const host = proxyHost.trim()
    if (!host) return
    const portNum = Number(proxyPort.trim())
    if (!Number.isInteger(portNum) || portNum < 1 || portNum > 65535) {
      setProxyCheckResult(null)
      setProxyCheckError(t('dockContainerProxyPortInvalid'))
      return
    }
    const input: DockedBrowserProxyCheckInput = {
      protocol: proxyProtocol,
      host,
      port: portNum,
      username: proxyUser.trim(),
    }
    if (!(proxyPass === '' && c.proxy?.hasPassword)) {
      input.password = proxyPass
    }
    setProxyCheckBusy(true)
    setProxyCheckResult(null)
    setProxyCheckError(null)
    const { result, error } = await dockedBrowserContainerCheckProxy(c.id, input, locale)
    setProxyCheckBusy(false)
    if (error || !result) {
      setProxyCheckError(error || 'unknown error')
      return
    }
    setProxyCheckResult(result)
  }

  const submitEnv = async (c: DockedBrowserContainer, clearFlag = false) => {
    if (busy) return
    if (clearFlag) {
      setBusy(true)
      const err = await dockedBrowserContainerUpdate(c.id, { clear: true })
      setBusy(false)
      if (err) {
        toast.error(t('dockContainerFailed', { error: err }))
        return
      }
      setEnvUa('')
      setEnvTz('')
      setEnvLocale('')
      setEnvCpu('')
      setEnvMemory('')
      setEnvStorageQuota('')
      setEnvGlVendor('')
      setEnvGlRenderer('')
      setEnvScreenW('')
      setEnvScreenH('')
      setEnvDpr('')
      setEnvCanvasNoise(false)
      setEnvTextMetricsNoise(false)
      setEnvAudioNoise(false)
      setEnvAudioSampleRate('')
      setEnvMediaCodecProfile('')
      setEnvPlatform('')
      setEnvDisableWebRtc(false)
      setEnvTouchPoints('')
      setEnvDnt('')
      setEnvPlugins('')
      setEnvCameraCount('')
      setEnvMicCount('')
      setEnvSpeakerCount('')
      setEnvGeoLat('')
      setEnvGeoLon('')
      setEnvGeoAcc('')
      setEnvBatteryLevel('')
      setEnvBatteryCharging('')
      setEnvDisableSensors(false)
      setEnvDisableGpu(false)
      setEnvLanIp('')
      setEnvWebrtcPublicIp('')
      setEnvFontProfile('')
      setEnvSpeechVoices('')
      setEnvWebgpuProfile('')
      setEnvKeyboardLayout('')
      setEnvColorScheme('')
      setEnvReducedMotion('')
      setEnvContrast('')
      setEnvReducedTransparency('')
      setEnvForcedColors('')
      setEnvInvertedColors('')
      setEnvColorGamut('')
      setEnvDynamicRange('')
      setEnvPrefersReducedData('')
      setEnvNotificationPermission('')
      setEnvCameraPermission('')
      setEnvMicrophonePermission('')
      setEnvClipboardPermission('')
      setEnvId(null)
      await refresh()
      toast.success(t('dockContainerEnvSaved'))
      return
    }
    const host = proxyHost.trim()
    let portNum = 0
    if (host) {
      portNum = Number(proxyPort.trim())
      if (!Number.isInteger(portNum) || portNum < 1 || portNum > 65535) {
        toast.error(t('dockContainerProxyPortInvalid'))
        return
      }
    }
    const cpuRaw = envCpu.trim()
    if (cpuRaw && (!/^\d+$/.test(cpuRaw) || Number(cpuRaw) < 1 || Number(cpuRaw) > 128)) {
      toast.error(t('dockContainerCpuInvalid'))
      return
    }
    const memoryRaw = envMemory.trim()
    if (
      memoryRaw &&
      (!/^\d+$/.test(memoryRaw) || Number(memoryRaw) < 1 || Number(memoryRaw) > 64)
    ) {
      toast.error(t('dockContainerMemoryInvalid'))
      return
    }
    const glVendorRaw = envGlVendor.trim()
    const glRendererRaw = envGlRenderer.trim()
    const screenWRaw = envScreenW.trim()
    const screenHRaw = envScreenH.trim()
    if (
      (screenWRaw &&
        (!/^\d+$/.test(screenWRaw) || Number(screenWRaw) < 800 || Number(screenWRaw) > 7680)) ||
      (screenHRaw &&
        (!/^\d+$/.test(screenHRaw) || Number(screenHRaw) < 600 || Number(screenHRaw) > 4320))
    ) {
      toast.error(t('dockContainerScreenInvalid'))
      return
    }
    const dprRaw = envDpr.trim()
    if (
      dprRaw &&
      (!/^\d+(?:\.\d{1,2})?$/.test(dprRaw) || Number(dprRaw) < 0.5 || Number(dprRaw) > 4)
    ) {
      toast.error(t('dockContainerDprInvalid'))
      return
    }
    const colorDepthRaw = envColorDepth.trim()
    if (colorDepthRaw && !['16', '24', '30', '32'].includes(colorDepthRaw)) {
      toast.error(t('dockContainerScreenColorDepthInvalid'))
      return
    }
    const connectionTypeRaw = envConnectionType.trim()
    if (connectionTypeRaw && !['slow-2g', '2g', '3g', '4g'].includes(connectionTypeRaw)) {
      toast.error(t('dockContainerNetworkTypeInvalid'))
      return
    }
    const lanIpRaw = envLanIp.trim()
    const lanParts = lanIpRaw ? lanIpRaw.split('.').map(Number) : []
    const lanIpValid =
      !lanIpRaw ||
      (lanParts.length === 4 &&
        lanParts.every((n) => Number.isInteger(n) && n >= 0 && n <= 255) &&
        (lanParts[0]! === 10 ||
          (lanParts[0]! === 172 && lanParts[1]! >= 16 && lanParts[1]! <= 31) ||
          (lanParts[0]! === 192 && lanParts[1]! === 168) ||
          (lanParts[0]! === 169 && lanParts[1]! === 254)))
    if (!lanIpValid) {
      toast.error(t('dockContainerLanIpInvalid'))
      return
    }
    const publicIpRaw = envWebrtcPublicIp.trim()
    const publicParts = publicIpRaw ? publicIpRaw.split('.').map(Number) : []
    const publicIpValid =
      !publicIpRaw ||
      (publicParts.length === 4 &&
        publicParts.every((n) => Number.isInteger(n) && n >= 0 && n <= 255) &&
        publicParts[0]! !== 0 &&
        publicParts[0]! !== 10 &&
        publicParts[0]! !== 127 &&
        publicParts[0]! < 224 &&
        !(publicParts[0]! === 100 && publicParts[1]! >= 64 && publicParts[1]! <= 127) &&
        !(publicParts[0]! === 169 && publicParts[1]! === 254) &&
        !(publicParts[0]! === 172 && publicParts[1]! >= 16 && publicParts[1]! <= 31) &&
        !(publicParts[0]! === 192 && publicParts[1]! === 168) &&
        !(
          publicParts[0]! === 192 &&
          publicParts[1]! === 0 &&
          (publicParts[2]! === 0 || publicParts[2]! === 2)
        ) &&
        !(publicParts[0]! === 198 && (publicParts[1]! === 18 || publicParts[1]! === 19)) &&
        !(publicParts[0]! === 198 && publicParts[1]! === 51 && publicParts[2]! === 100) &&
        !(publicParts[0]! === 203 && publicParts[1]! === 0 && publicParts[2]! === 113))
    if (!publicIpValid) {
      toast.error(t('dockContainerWebrtcPublicIpInvalid'))
      return
    }
    if (envFontProfile && !['windows', 'macos', 'minimal'].includes(envFontProfile)) {
      toast.error(t('dockContainerFontProfileInvalid'))
      return
    }
    if (envSpeechVoices && !['windows', 'macos', 'silent'].includes(envSpeechVoices)) {
      toast.error(t('dockContainerSpeechVoicesInvalid'))
      return
    }
    if (
      envWebgpuProfile &&
      !['nvidia-rtx3060', 'amd-rx6700xt', 'intel-iris-xe', 'apple-m2', 'disabled'].includes(
        envWebgpuProfile,
      )
    ) {
      toast.error(t('dockContainerWebgpuProfileInvalid'))
      return
    }
    if (envKeyboardLayout && !['us', 'uk', 'de', 'fr'].includes(envKeyboardLayout)) {
      toast.error(t('dockContainerKeyboardLayoutInvalid'))
      return
    }
    if (envStorageQuota && !['512', '1024', '2048', '4096', '8192'].includes(envStorageQuota)) {
      toast.error(t('dockContainerStorageQuotaInvalid'))
      return
    }
    if (envAudioSampleRate && !['44100', '48000'].includes(envAudioSampleRate)) {
      toast.error(t('dockContainerAudioSampleRateInvalid'))
      return
    }
    if (
      envMediaCodecProfile &&
      !['standard', 'extended', 'minimal'].includes(envMediaCodecProfile)
    ) {
      toast.error(t('dockContainerMediaCodecInvalid'))
      return
    }
    if (envColorScheme && !['light', 'dark'].includes(envColorScheme)) {
      toast.error(t('dockContainerColorSchemeInvalid'))
      return
    }
    if (envReducedMotion && !['reduce', 'no-preference'].includes(envReducedMotion)) {
      toast.error(t('dockContainerReducedMotionInvalid'))
      return
    }
    if (envContrast && !['more', 'less', 'no-preference'].includes(envContrast)) {
      toast.error(t('dockContainerContrastInvalid'))
      return
    }
    if (envReducedTransparency && !['reduce', 'no-preference'].includes(envReducedTransparency)) {
      toast.error(t('dockContainerReducedTransparencyInvalid'))
      return
    }
    if (envForcedColors && !['active', 'none'].includes(envForcedColors)) {
      toast.error(t('dockContainerForcedColorsInvalid'))
      return
    }
    if (envInvertedColors && !['inverted', 'none'].includes(envInvertedColors)) {
      toast.error(t('dockContainerInvertedColorsInvalid'))
      return
    }
    if (envColorGamut && !['srgb', 'p3', 'rec2020'].includes(envColorGamut)) {
      toast.error(t('dockContainerColorGamutInvalid'))
      return
    }
    if (envDynamicRange && !['standard', 'high'].includes(envDynamicRange)) {
      toast.error(t('dockContainerDynamicRangeInvalid'))
      return
    }
    if (envPrefersReducedData && !['reduce', 'no-preference'].includes(envPrefersReducedData)) {
      toast.error(t('dockContainerPrefersReducedDataInvalid'))
      return
    }
    if (
      envNotificationPermission &&
      !['granted', 'denied', 'default'].includes(envNotificationPermission)
    ) {
      toast.error(t('dockContainerNotificationPermissionInvalid'))
      return
    }
    if (envCameraPermission && !['granted', 'denied', 'default'].includes(envCameraPermission)) {
      toast.error(t('dockContainerCameraPermissionInvalid'))
      return
    }
    if (
      envMicrophonePermission &&
      !['granted', 'denied', 'default'].includes(envMicrophonePermission)
    ) {
      toast.error(t('dockContainerMicrophonePermissionInvalid'))
      return
    }
    if (
      envClipboardPermission &&
      !['granted', 'denied', 'default'].includes(envClipboardPermission)
    ) {
      toast.error(t('dockContainerClipboardPermissionInvalid'))
      return
    }
    const touchRaw = envTouchPoints.trim()
    if (touchRaw && (!/^\d+$/.test(touchRaw) || Number(touchRaw) > 10)) {
      toast.error(t('dockContainerTouchInvalid'))
      return
    }
    const camRaw = envCameraCount.trim()
    const micRaw = envMicCount.trim()
    const spkRaw = envSpeakerCount.trim()
    const mediaCountsValid = [camRaw, micRaw, spkRaw].every(
      (raw) => !raw || (/^\d+$/.test(raw) && Number(raw) <= 8),
    )
    if (!mediaCountsValid) {
      toast.error(t('dockContainerMediaCountInvalid'))
      return
    }
    const latRaw = envGeoLat.trim()
    const lonRaw = envGeoLon.trim()
    const geoAccRaw = envGeoAcc.trim()
    const geoNumPattern = /^-?\d+(?:\.\d{1,6})?$/
    if (
      Boolean(latRaw) !== Boolean(lonRaw) ||
      (latRaw &&
        (!geoNumPattern.test(latRaw) ||
          !geoNumPattern.test(lonRaw) ||
          Number(latRaw) < -90 ||
          Number(latRaw) > 90 ||
          Number(lonRaw) < -180 ||
          Number(lonRaw) > 180))
    ) {
      toast.error(t('dockContainerGeoInvalid'))
      return
    }
    const clearingExistingGeo =
      !latRaw && !lonRaw && (c.geoLatitude != null || c.geoLongitude != null)
    if (
      geoAccRaw &&
      !clearingExistingGeo &&
      (!latRaw || !/^\d+$/.test(geoAccRaw) || Number(geoAccRaw) < 1 || Number(geoAccRaw) > 100000)
    ) {
      toast.error(t('dockContainerGeoAccuracyInvalid'))
      return
    }
    const batteryRaw = envBatteryLevel.trim()
    const batteryChargingRaw = envBatteryCharging.trim()
    const clearingExistingBattery = !batteryRaw && c.batteryLevel != null
    if (
      (batteryRaw &&
        (!/^\d+$/.test(batteryRaw) ||
          Number(batteryRaw) > 100 ||
          (batteryChargingRaw !== '1' && batteryChargingRaw !== '0'))) ||
      (!batteryRaw && !clearingExistingBattery && Boolean(batteryChargingRaw))
    ) {
      toast.error(t('dockContainerBatteryInvalid'))
      return
    }
    const patch: Parameters<typeof dockedBrowserContainerUpdate>[1] = {
      userAgent: envUa.trim(),
      timezone: envTz.trim(),
      locale: envLocale.trim(),
    }
    if (cpuRaw || c.cpuCores != null) patch.cpuCores = cpuRaw
    if (memoryRaw || c.deviceMemory != null) patch.deviceMemory = memoryRaw
    if (envStorageQuota || c.storageQuotaMb != null) {
      patch.storageQuotaMb = envStorageQuota
    }
    if (glVendorRaw || c.webglVendor) patch.webglVendor = glVendorRaw
    if (glRendererRaw || c.webglRenderer) patch.webglRenderer = glRendererRaw
    if (screenWRaw || c.screenWidth != null) patch.screenWidth = screenWRaw
    if (screenHRaw || c.screenHeight != null) patch.screenHeight = screenHRaw
    if (dprRaw || c.devicePixelRatio != null) patch.devicePixelRatio = dprRaw
    if (colorDepthRaw || c.screenColorDepth != null) patch.screenColorDepth = colorDepthRaw
    if (envCanvasNoise || c.canvasNoise != null) patch.canvasNoise = envCanvasNoise
    if (envTextMetricsNoise || c.textMetricsNoise != null) {
      patch.textMetricsNoise = envTextMetricsNoise
    }
    if (envAudioNoise || c.audioNoise != null) patch.audioNoise = envAudioNoise
    if (envAudioSampleRate || c.audioSampleRate != null) {
      patch.audioSampleRate = envAudioSampleRate
    }
    if (envMediaCodecProfile || c.mediaCodecProfile) {
      patch.mediaCodecProfile = envMediaCodecProfile
    }
    if (envWebglNoise || c.webglNoise != null) patch.webglNoise = envWebglNoise
    if (envClientRectsNoise || c.clientRectsNoise != null) {
      patch.clientRectsNoise = envClientRectsNoise
    }
    if (envPlatform || c.platform) patch.platform = envPlatform
    if (envDisableWebRtc || c.disableWebRtc != null) patch.disableWebRtc = envDisableWebRtc
    if (connectionTypeRaw || c.connectionType) patch.connectionType = connectionTypeRaw
    if (envDisableGpu || c.disableGpu != null) patch.disableGpu = envDisableGpu
    if (lanIpRaw || c.lanIp) patch.lanIp = lanIpRaw
    if (publicIpRaw || c.webrtcPublicIp) patch.webrtcPublicIp = publicIpRaw
    if (envFontProfile || c.fontProfile) patch.fontProfile = envFontProfile
    if (envSpeechVoices || c.speechVoices) patch.speechVoices = envSpeechVoices
    if (envWebgpuProfile || c.webgpuProfile) patch.webgpuProfile = envWebgpuProfile
    if (envKeyboardLayout || c.keyboardLayout) patch.keyboardLayout = envKeyboardLayout
    if (envColorScheme || c.colorScheme) patch.colorScheme = envColorScheme
    if (envReducedMotion || c.reducedMotion) patch.reducedMotion = envReducedMotion
    if (envContrast || c.contrast) patch.contrast = envContrast
    if (envReducedTransparency || c.reducedTransparency) {
      patch.reducedTransparency = envReducedTransparency
    }
    if (envForcedColors || c.forcedColors) patch.forcedColors = envForcedColors
    if (envInvertedColors || c.invertedColors) patch.invertedColors = envInvertedColors
    if (envColorGamut || c.colorGamut) patch.colorGamut = envColorGamut
    if (envDynamicRange || c.dynamicRange) patch.dynamicRange = envDynamicRange
    if (envPrefersReducedData || c.prefersReducedData) {
      patch.prefersReducedData = envPrefersReducedData
    }
    if (envNotificationPermission || c.notificationPermission) {
      patch.notificationPermission = envNotificationPermission
    }
    if (envCameraPermission || c.cameraPermission) {
      patch.cameraPermission = envCameraPermission
    }
    if (envMicrophonePermission || c.microphonePermission) {
      patch.microphonePermission = envMicrophonePermission
    }
    if (envClipboardPermission || c.clipboardPermission) {
      patch.clipboardPermission = envClipboardPermission
    }
    if (envTouchPoints.trim() || c.maxTouchPoints != null) patch.maxTouchPoints = touchRaw
    if (envDnt || c.doNotTrack) patch.doNotTrack = envDnt
    if (envPlugins || c.pluginsMode) patch.pluginsMode = envPlugins
    if (camRaw || c.cameraCount != null) patch.cameraCount = camRaw
    if (micRaw || c.microphoneCount != null) patch.microphoneCount = micRaw
    if (spkRaw || c.speakerCount != null) patch.speakerCount = spkRaw
    if (latRaw || c.geoLatitude != null || c.geoLongitude != null) {
      patch.geoLatitude = latRaw
      patch.geoLongitude = lonRaw
    }
    if (latRaw || lonRaw) {
      if (geoAccRaw || c.geoAccuracy != null) patch.geoAccuracy = geoAccRaw
    }
    if (batteryRaw || c.batteryLevel != null) patch.batteryLevel = batteryRaw
    if (batteryRaw && batteryChargingRaw) {
      patch.batteryCharging = batteryChargingRaw === '1'
    }
    if (envDisableSensors || c.disableSensors != null) patch.disableSensors = envDisableSensors
    if (host) {
      patch.proxyProtocol = proxyProtocol
      patch.proxyHost = host
      patch.proxyPort = portNum
      patch.proxyUsername = proxyUser.trim()
      if (!(proxyPass === '' && c.proxy?.hasPassword)) {
        patch.proxyPassword = proxyPass
      }
    } else if (c.proxy) {
      patch.clearProxy = true
    }
    setBusy(true)
    const err = await dockedBrowserContainerUpdate(c.id, patch)
    setBusy(false)
    if (err) {
      toast.error(t('dockContainerFailed', { error: err }))
      return
    }
    setEnvId(null)
    setProxyCheckResult(null)
    setProxyCheckError(null)
    await refresh()
    toast.success(t(host ? 'dockContainerProxySaved' : 'dockContainerEnvSaved'))
  }

  const clearProxy = async (c: DockedBrowserContainer) => {
    if (busy || !c.proxy) return
    setBusy(true)
    const err = await dockedBrowserContainerUpdate(c.id, { clearProxy: true })
    setBusy(false)
    if (err) {
      toast.error(t('dockContainerFailed', { error: err }))
      return
    }
    setProxyProtocol('http')
    setProxyHost('')
    setProxyPort('')
    setProxyUser('')
    setProxyPass('')
    setProxyCheckResult(null)
    setProxyCheckError(null)
    await refresh()
    toast.success(t('dockContainerProxyCleared'))
  }

  const handleDelete = async (c: DockedBrowserContainer) => {
    if (busy) return
    if (pendingDeleteId !== c.id) {
      setPendingDeleteId(c.id)
      return
    }
    setBusy(true)
    const err = await dockedBrowserContainerDelete(c.id)
    setBusy(false)
    setPendingDeleteId(null)
    if (err) {
      toast.error(t('dockContainerFailed', { error: err }))
      return
    }
    await refresh()
    toast.success(t('dockContainerDeleted', { name: c.name }))
  }

  return (
    <div
      ref={menuRef}
      role="dialog"
      aria-label={t('dockContainersTitle')}
      data-testid="dock-containers-menu"
      className="absolute z-[1400] w-80 max-w-[calc(100cqw-1rem)] rounded-md border border-line-container-strong bg-popover p-2 shadow-elevation-lg"
      style={{ left: x, top: y }}
    >
      <div className="flex items-start justify-between gap-2 px-1 pb-1.5">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 text-label font-medium text-foreground">
            <Layers aria-hidden="true" className="h-3.5 w-3.5" />
            {t('dockContainersTitle')}
          </div>
          <div className="mt-0.5 text-size-caption leading-relaxed text-muted-foreground">
            {t('dockContainerIsolationHint')}
          </div>
        </div>
        <Button
          type="button"
          size="icon-2xs"
          variant="icon-muted"
          aria-label={t('close')}
          onClick={onClose}
        >
          <X aria-hidden="true" className="h-3.5 w-3.5" />
        </Button>
      </div>

      <div className="max-h-[min(40rem,78vh)] space-y-0.5 overflow-y-auto">
        {containers.map((c) => {
          const isActive = c.id === active
          const isEditing = editingId === c.id
          const isEnv = envId === c.id
          const confirmDelete = pendingDeleteId === c.id
          return (
            <div key={c.id} className="space-y-1">
              <div
                data-testid={`dock-container-row-${c.id}`}
                className={
                  isActive
                    ? 'flex items-center gap-1.5 rounded-md bg-accent px-2 py-1.5'
                    : 'flex items-center gap-1.5 rounded-md px-2 py-1.5 hover:bg-muted/50'
                }
              >
                {isEditing ? (
                  <>
                    <Input
                      ref={renameInputRef}
                      value={editName}
                      maxLength={24}
                      aria-label={t('dockContainerRename')}
                      onChange={(e) => setEditName(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault()
                          void submitRename(c)
                        } else if (e.key === 'Escape') {
                          e.preventDefault()
                          setEditingId(null)
                        }
                      }}
                      className="h-7 min-w-0 flex-1 text-label"
                    />
                    <Button
                      type="button"
                      size="icon-2xs"
                      variant="icon-muted"
                      disabled={busy || !editName.trim()}
                      aria-label={t('dockContainerRenameConfirm')}
                      onClick={() => void submitRename(c)}
                    >
                      <Check aria-hidden="true" className="h-3.5 w-3.5" />
                    </Button>
                  </>
                ) : (
                  <>
                    <Button
                      variant="bare"
                      size="auto"
                      type="button"
                      className="flex min-w-0 flex-1 items-center gap-1.5 text-left"
                      disabled={busy}
                      onClick={() => void handleSelect(c.id)}
                    >
                      <span
                        aria-hidden="true"
                        className={
                          isActive
                            ? 'flex h-4 w-4 shrink-0 items-center justify-center rounded-md bg-brand text-white'
                            : 'h-4 w-4 shrink-0 rounded-md border border-line-container'
                        }
                      >
                        {isActive ? <Check className="h-3 w-3" /> : null}
                      </span>
                      <span className="min-w-0 flex-1 truncate text-label text-foreground">
                        {c.name}
                      </span>
                      {c.proxy ? (
                        <span
                          className="shrink-0 text-muted-foreground"
                          data-tooltip={`${c.proxy.protocol}://${c.proxy.host}:${c.proxy.port}`}
                          aria-label={`${t('dockContainerProxy')}: ${c.proxy.protocol}://${c.proxy.host}:${c.proxy.port}`}
                        >
                          <Globe aria-hidden="true" className="h-3 w-3" />
                        </span>
                      ) : null}
                      {c.default || c.id === 'default' ? (
                        <span className="shrink-0 rounded-md bg-muted px-1 py-0.5 text-size-badge text-muted-foreground">
                          {t('dockContainerDefault')}
                        </span>
                      ) : null}
                    </Button>
                    <Button
                      type="button"
                      size="icon-2xs"
                      variant="icon-muted"
                      disabled={busy}
                      aria-label={`${t('dockContainerOpenTab')}: ${c.name}`}
                      data-tooltip={t('dockContainerOpenTab')}
                      onClick={() => {
                        onClose()
                        onOpenTabIn(c.id)
                      }}
                    >
                      <Plus aria-hidden="true" className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      type="button"
                      size="icon-2xs"
                      variant="icon-muted"
                      disabled={busy}
                      aria-label={`${t('dockContainerRename')}: ${c.name}`}
                      data-tooltip={t('dockContainerRename')}
                      onClick={() => startRename(c)}
                    >
                      <Pencil aria-hidden="true" className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      type="button"
                      size="icon-2xs"
                      variant="icon-muted"
                      disabled={busy}
                      aria-label={`${t('dockContainerEnv')}: ${c.name}`}
                      onClick={() => startEnv(c)}
                    >
                      <SlidersHorizontal aria-hidden="true" className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      type="button"
                      size={confirmDelete ? '2xs' : 'icon-2xs'}
                      variant={confirmDelete ? 'destructive' : 'icon-muted'}
                      disabled={busy || c.default || c.id === 'default'}
                      aria-label={
                        confirmDelete
                          ? t('dockContainerDeleteConfirm')
                          : `${t('dockContainerDelete')}: ${c.name}`
                      }
                      data-tooltip={t('dockContainerDelete')}
                      onClick={() => void handleDelete(c)}
                    >
                      {confirmDelete ? (
                        t('dockContainerDeleteConfirmShort')
                      ) : (
                        <Trash2 aria-hidden="true" className="h-3.5 w-3.5" />
                      )}
                    </Button>
                  </>
                )}
              </div>
              {isEnv ? (
                <div
                  data-testid={`dock-container-env-${c.id}`}
                  className="space-y-1.5 rounded-md bg-muted/40 p-2"
                >
                  <div className="text-size-caption leading-relaxed text-muted-foreground">
                    {t('dockContainerEnvHint')}
                  </div>
                  <Input
                    value={envUa}
                    maxLength={512}
                    aria-label={t('dockContainerUserAgent')}
                    placeholder={t('dockContainerUserAgentPlaceholder')}
                    onChange={(e) => setEnvUa(e.target.value)}
                    className="h-7 text-label"
                  />
                  <div className="flex items-center gap-1.5">
                    <Input
                      value={envTz}
                      maxLength={64}
                      aria-label={t('dockContainerTimezone')}
                      placeholder={t('dockContainerTimezonePlaceholder')}
                      onChange={(e) => setEnvTz(e.target.value)}
                      className="h-7 min-w-0 flex-1 text-label"
                    />
                    <Input
                      value={envLocale}
                      maxLength={35}
                      aria-label={t('dockContainerLocale')}
                      placeholder={t('dockContainerLocalePlaceholder')}
                      onChange={(e) => setEnvLocale(e.target.value)}
                      className="h-7 min-w-0 flex-1 text-label"
                    />
                  </div>
                  <div className="space-y-1.5 pt-1.5">
                    <div className="text-size-caption font-medium text-foreground">
                      {t('dockContainerHardwareFingerprint')}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Input
                        value={envCpu}
                        inputMode="numeric"
                        maxLength={3}
                        aria-label={t('dockContainerCpuCores')}
                        placeholder={t('dockContainerCpuCoresPlaceholder')}
                        onChange={(e) =>
                          setEnvCpu(e.target.value.replace(/[^0-9]/g, '').slice(0, 3))
                        }
                        className="h-7 min-w-0 flex-1 text-label"
                      />
                      <Input
                        value={envMemory}
                        inputMode="numeric"
                        maxLength={2}
                        aria-label={t('dockContainerDeviceMemory')}
                        placeholder={t('dockContainerDeviceMemoryPlaceholder')}
                        onChange={(e) =>
                          setEnvMemory(e.target.value.replace(/[^0-9]/g, '').slice(0, 2))
                        }
                        className="h-7 min-w-0 flex-1 text-label"
                      />
                    </div>
                    <label className="flex items-center justify-between gap-2">
                      <span className="text-size-caption text-muted-foreground">
                        {t('dockContainerStorageQuota')}
                      </span>
                      <NativeSelect
                        value={envStorageQuota}
                        aria-label={t('dockContainerStorageQuota')}
                        onChange={(e) => setEnvStorageQuota(e.target.value)}
                        className="h-7 w-[132px] shrink-0 px-2 text-label"
                      >
                        <option value="">{t('dockContainerPlatformDefault')}</option>
                        <option value="512">512 MB</option>
                        <option value="1024">1 GB</option>
                        <option value="2048">2 GB</option>
                        <option value="4096">4 GB</option>
                        <option value="8192">8 GB</option>
                      </NativeSelect>
                    </label>
                    <div className="flex items-center gap-1.5">
                      <Input
                        value={envGlVendor}
                        maxLength={160}
                        aria-label={t('dockContainerWebglVendor')}
                        placeholder={t('dockContainerWebglVendorPlaceholder')}
                        onChange={(e) => setEnvGlVendor(e.target.value)}
                        className="h-7 min-w-0 flex-1 text-label"
                      />
                      <Input
                        value={envGlRenderer}
                        maxLength={160}
                        aria-label={t('dockContainerWebglRenderer')}
                        placeholder={t('dockContainerWebglRendererPlaceholder')}
                        onChange={(e) => setEnvGlRenderer(e.target.value)}
                        className="h-7 min-w-0 flex-1 text-label"
                      />
                    </div>
                    <label className="flex items-center justify-between gap-2">
                      <span className="text-size-caption text-muted-foreground">
                        {t('dockContainerWebgpuProfile')}
                      </span>
                      <NativeSelect
                        value={envWebgpuProfile}
                        aria-label={t('dockContainerWebgpuProfile')}
                        onChange={(e) => setEnvWebgpuProfile(e.target.value)}
                        className="h-7 w-[132px] shrink-0 px-2 text-label"
                      >
                        <option value="">{t('dockContainerPlatformDefault')}</option>
                        <option value="nvidia-rtx3060">
                          {t('dockContainerWebgpuNvidiaRtx3060')}
                        </option>
                        <option value="amd-rx6700xt">{t('dockContainerWebgpuAmdRx6700xt')}</option>
                        <option value="intel-iris-xe">{t('dockContainerWebgpuIntelIrisXe')}</option>
                        <option value="apple-m2">{t('dockContainerWebgpuAppleM2')}</option>
                        <option value="disabled">{t('dockContainerWebgpuDisabled')}</option>
                      </NativeSelect>
                    </label>
                  </div>
                  <div className="space-y-1.5 pt-1.5">
                    <div className="text-size-caption font-medium text-foreground">
                      {t('dockContainerSystemNetworkFingerprint')}
                    </div>
                    <NativeSelect
                      value={envPlatform}
                      aria-label={t('dockContainerPlatform')}
                      onChange={(e) => setEnvPlatform(e.target.value)}
                      className="h-7 px-2 text-label"
                    >
                      <option value="">{t('dockContainerPlatformDefault')}</option>
                      <option value="Win32">{t('dockContainerPlatformWindows')}</option>
                      <option value="MacIntel">{t('dockContainerPlatformMac')}</option>
                      <option value="Linux x86_64">{t('dockContainerPlatformLinux')}</option>
                    </NativeSelect>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-size-caption text-muted-foreground">
                        {t('dockContainerDisableWebRtc')}
                      </span>
                      <Switch
                        size="sm"
                        aria-label={t('dockContainerDisableWebRtc')}
                        checked={envDisableWebRtc}
                        onCheckedChange={setEnvDisableWebRtc}
                      />
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-size-caption text-muted-foreground">
                        {t('dockContainerDisableGpu')}
                      </span>
                      <Switch
                        size="sm"
                        aria-label={t('dockContainerDisableGpu')}
                        checked={envDisableGpu}
                        onCheckedChange={setEnvDisableGpu}
                      />
                    </div>
                    <label className="flex items-center justify-between gap-2">
                      <span className="text-size-caption text-muted-foreground">
                        {t('dockContainerNetworkType')}
                      </span>
                      <NativeSelect
                        value={envConnectionType}
                        aria-label={t('dockContainerNetworkType')}
                        onChange={(e) => setEnvConnectionType(e.target.value)}
                        className="h-7 w-[132px] shrink-0 px-2 text-label"
                      >
                        <option value="">{t('dockContainerPlatformDefault')}</option>
                        <option value="4g">4G</option>
                        <option value="3g">3G</option>
                        <option value="2g">2G</option>
                        <option value="slow-2g">Slow 2G</option>
                      </NativeSelect>
                    </label>
                    <label className="flex items-center justify-between gap-2">
                      <span className="text-size-caption text-muted-foreground">
                        {t('dockContainerLanIp')}
                      </span>
                      <Input
                        value={envLanIp}
                        maxLength={15}
                        aria-label={t('dockContainerLanIp')}
                        placeholder="192.168.1.100"
                        onChange={(e) => setEnvLanIp(e.target.value)}
                        className="h-7 w-[132px] shrink-0 text-label"
                      />
                    </label>
                    <label className="flex items-center justify-between gap-2">
                      <span className="text-size-caption text-muted-foreground">
                        {t('dockContainerWebrtcPublicIp')}
                      </span>
                      <Input
                        value={envWebrtcPublicIp}
                        maxLength={15}
                        aria-label={t('dockContainerWebrtcPublicIp')}
                        placeholder="8.8.8.8"
                        onChange={(e) => setEnvWebrtcPublicIp(e.target.value)}
                        className="h-7 w-[132px] shrink-0 text-label"
                      />
                    </label>
                    <label className="flex items-center justify-between gap-2">
                      <span className="text-size-caption text-muted-foreground">
                        {t('dockContainerFontProfile')}
                      </span>
                      <NativeSelect
                        value={envFontProfile}
                        aria-label={t('dockContainerFontProfile')}
                        onChange={(e) => setEnvFontProfile(e.target.value)}
                        className="h-7 w-[132px] shrink-0 px-2 text-label"
                      >
                        <option value="">{t('dockContainerPlatformDefault')}</option>
                        <option value="windows">{t('dockContainerFontProfileWindows')}</option>
                        <option value="macos">{t('dockContainerFontProfileMacos')}</option>
                        <option value="minimal">{t('dockContainerFontProfileMinimal')}</option>
                      </NativeSelect>
                    </label>
                  </div>
                  <div className="space-y-1.5 pt-1.5">
                    <div className="text-size-caption font-medium text-foreground">
                      {t('dockContainerDeviceFingerprint')}
                    </div>
                    <div className="grid grid-cols-[104px_minmax(0,1fr)] gap-1.5">
                      <label className="block space-y-0.5">
                        <span className="block text-size-badge text-muted-foreground">
                          {t('dockContainerMaxTouchPoints')}
                        </span>
                        <Input
                          value={envTouchPoints}
                          inputMode="numeric"
                          maxLength={2}
                          aria-label={t('dockContainerMaxTouchPoints')}
                          placeholder="0-10"
                          onChange={(e) =>
                            setEnvTouchPoints(e.target.value.replace(/[^0-9]/g, '').slice(0, 2))
                          }
                          className="h-7 text-label"
                        />
                      </label>
                      <label className="block min-w-0 space-y-0.5">
                        <span className="block text-size-badge text-muted-foreground">
                          {t('dockContainerPluginsMode')}
                        </span>
                        <NativeSelect
                          value={envPlugins}
                          aria-label={t('dockContainerPluginsMode')}
                          onChange={(e) => setEnvPlugins(e.target.value)}
                          className="h-7 px-2 text-label"
                        >
                          <option value="">{t('dockContainerPlatformDefault')}</option>
                          <option value="pdf">{t('dockContainerPluginsPdf')}</option>
                          <option value="none">{t('dockContainerPluginsNone')}</option>
                        </NativeSelect>
                      </label>
                    </div>
                    <div className="grid grid-cols-3 gap-1.5">
                      <label className="block min-w-0 space-y-0.5">
                        <span className="block text-size-badge text-muted-foreground">
                          {t('dockContainerCameraCount')}
                        </span>
                        <Input
                          value={envCameraCount}
                          inputMode="numeric"
                          maxLength={1}
                          aria-label={t('dockContainerCameraCount')}
                          placeholder="0-8"
                          onChange={(e) =>
                            setEnvCameraCount(e.target.value.replace(/[^0-9]/g, '').slice(0, 1))
                          }
                          className="h-7 text-label"
                        />
                      </label>
                      <label className="block min-w-0 space-y-0.5">
                        <span className="block text-size-badge text-muted-foreground">
                          {t('dockContainerMicrophoneCount')}
                        </span>
                        <Input
                          value={envMicCount}
                          inputMode="numeric"
                          maxLength={1}
                          aria-label={t('dockContainerMicrophoneCount')}
                          placeholder="0-8"
                          onChange={(e) =>
                            setEnvMicCount(e.target.value.replace(/[^0-9]/g, '').slice(0, 1))
                          }
                          className="h-7 text-label"
                        />
                      </label>
                      <label className="block min-w-0 space-y-0.5">
                        <span className="block text-size-badge text-muted-foreground">
                          {t('dockContainerSpeakerCount')}
                        </span>
                        <Input
                          value={envSpeakerCount}
                          inputMode="numeric"
                          maxLength={1}
                          aria-label={t('dockContainerSpeakerCount')}
                          placeholder="0-8"
                          onChange={(e) =>
                            setEnvSpeakerCount(e.target.value.replace(/[^0-9]/g, '').slice(0, 1))
                          }
                          className="h-7 text-label"
                        />
                      </label>
                    </div>
                    <label className="flex items-center justify-between gap-2">
                      <span className="text-size-caption text-muted-foreground">
                        {t('dockContainerCameraPermission')}
                      </span>
                      <NativeSelect
                        value={envCameraPermission}
                        aria-label={t('dockContainerCameraPermission')}
                        onChange={(e) => setEnvCameraPermission(e.target.value)}
                        className="h-7 w-[132px] shrink-0 px-2 text-label"
                      >
                        <option value="">{t('dockContainerPlatformDefault')}</option>
                        <option value="granted">{t('dockContainerNotificationGranted')}</option>
                        <option value="denied">{t('dockContainerNotificationDenied')}</option>
                        <option value="default">{t('dockContainerNotificationDefault')}</option>
                      </NativeSelect>
                    </label>
                    <label className="flex items-center justify-between gap-2">
                      <span className="text-size-caption text-muted-foreground">
                        {t('dockContainerMicrophonePermission')}
                      </span>
                      <NativeSelect
                        value={envMicrophonePermission}
                        aria-label={t('dockContainerMicrophonePermission')}
                        onChange={(e) => setEnvMicrophonePermission(e.target.value)}
                        className="h-7 w-[132px] shrink-0 px-2 text-label"
                      >
                        <option value="">{t('dockContainerPlatformDefault')}</option>
                        <option value="granted">{t('dockContainerNotificationGranted')}</option>
                        <option value="denied">{t('dockContainerNotificationDenied')}</option>
                        <option value="default">{t('dockContainerNotificationDefault')}</option>
                      </NativeSelect>
                    </label>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-size-caption text-muted-foreground">
                        {t('dockContainerDoNotTrack')}
                      </span>
                      <NativeSelect
                        value={envDnt}
                        aria-label={t('dockContainerDoNotTrack')}
                        onChange={(e) => setEnvDnt(e.target.value)}
                        className="h-7 w-[132px] shrink-0 px-2 text-label"
                      >
                        <option value="">{t('dockContainerPlatformDefault')}</option>
                        <option value="1">{t('dockContainerDntOn')}</option>
                        <option value="0">{t('dockContainerDntOff')}</option>
                      </NativeSelect>
                    </div>
                    <label className="flex items-center justify-between gap-2">
                      <span className="text-size-caption text-muted-foreground">
                        {t('dockContainerSpeechVoices')}
                      </span>
                      <NativeSelect
                        value={envSpeechVoices}
                        aria-label={t('dockContainerSpeechVoices')}
                        onChange={(e) => setEnvSpeechVoices(e.target.value)}
                        className="h-7 w-[132px] shrink-0 px-2 text-label"
                      >
                        <option value="">{t('dockContainerPlatformDefault')}</option>
                        <option value="windows">{t('dockContainerSpeechVoicesWindows')}</option>
                        <option value="macos">{t('dockContainerSpeechVoicesMacos')}</option>
                        <option value="silent">{t('dockContainerSpeechVoicesSilent')}</option>
                      </NativeSelect>
                    </label>
                    <label className="flex items-center justify-between gap-2">
                      <span className="text-size-caption text-muted-foreground">
                        {t('dockContainerKeyboardLayout')}
                      </span>
                      <NativeSelect
                        value={envKeyboardLayout}
                        aria-label={t('dockContainerKeyboardLayout')}
                        onChange={(e) => setEnvKeyboardLayout(e.target.value)}
                        className="h-7 w-[132px] shrink-0 px-2 text-label"
                      >
                        <option value="">{t('dockContainerPlatformDefault')}</option>
                        <option value="us">{t('dockContainerKeyboardUs')}</option>
                        <option value="uk">{t('dockContainerKeyboardUk')}</option>
                        <option value="de">{t('dockContainerKeyboardDe')}</option>
                        <option value="fr">{t('dockContainerKeyboardFr')}</option>
                      </NativeSelect>
                    </label>
                  </div>
                  <div className="space-y-1.5 pt-1.5">
                    <div className="text-size-caption font-medium text-foreground">
                      {t('dockContainerDisplayPrefs')}
                    </div>
                    <div className="grid grid-cols-1 gap-1.5">
                      <label className="flex items-center justify-between gap-2">
                        <span className="text-size-caption text-muted-foreground">
                          {t('dockContainerColorScheme')}
                        </span>
                        <NativeSelect
                          value={envColorScheme}
                          aria-label={t('dockContainerColorScheme')}
                          onChange={(e) => setEnvColorScheme(e.target.value)}
                          className="h-7 w-[132px] shrink-0 px-2 text-label"
                        >
                          <option value="">{t('dockContainerPlatformDefault')}</option>
                          <option value="light">{t('dockContainerColorSchemeLight')}</option>
                          <option value="dark">{t('dockContainerColorSchemeDark')}</option>
                        </NativeSelect>
                      </label>
                      <label className="flex items-center justify-between gap-2">
                        <span className="text-size-caption text-muted-foreground">
                          {t('dockContainerReducedMotion')}
                        </span>
                        <NativeSelect
                          value={envReducedMotion}
                          aria-label={t('dockContainerReducedMotion')}
                          onChange={(e) => setEnvReducedMotion(e.target.value)}
                          className="h-7 w-[132px] shrink-0 px-2 text-label"
                        >
                          <option value="">{t('dockContainerPlatformDefault')}</option>
                          <option value="reduce">{t('dockContainerReducedMotionReduce')}</option>
                          <option value="no-preference">
                            {t('dockContainerReducedMotionNoPreference')}
                          </option>
                        </NativeSelect>
                      </label>
                      <label className="flex items-center justify-between gap-2">
                        <span className="text-size-caption text-muted-foreground">
                          {t('dockContainerContrast')}
                        </span>
                        <NativeSelect
                          value={envContrast}
                          aria-label={t('dockContainerContrast')}
                          onChange={(e) => setEnvContrast(e.target.value)}
                          className="h-7 w-[132px] shrink-0 px-2 text-label"
                        >
                          <option value="">{t('dockContainerPlatformDefault')}</option>
                          <option value="more">{t('dockContainerContrastMore')}</option>
                          <option value="less">{t('dockContainerContrastLess')}</option>
                          <option value="no-preference">
                            {t('dockContainerContrastNoPreference')}
                          </option>
                        </NativeSelect>
                      </label>
                      <label className="flex items-center justify-between gap-2">
                        <span className="text-size-caption text-muted-foreground">
                          {t('dockContainerReducedTransparency')}
                        </span>
                        <NativeSelect
                          value={envReducedTransparency}
                          aria-label={t('dockContainerReducedTransparency')}
                          onChange={(e) => setEnvReducedTransparency(e.target.value)}
                          className="h-7 w-[132px] shrink-0 px-2 text-label"
                        >
                          <option value="">{t('dockContainerPlatformDefault')}</option>
                          <option value="reduce">
                            {t('dockContainerReducedTransparencyReduce')}
                          </option>
                          <option value="no-preference">
                            {t('dockContainerReducedTransparencyNoPreference')}
                          </option>
                        </NativeSelect>
                      </label>
                      <label className="flex items-center justify-between gap-2">
                        <span className="text-size-caption text-muted-foreground">
                          {t('dockContainerForcedColors')}
                        </span>
                        <NativeSelect
                          value={envForcedColors}
                          aria-label={t('dockContainerForcedColors')}
                          onChange={(e) => setEnvForcedColors(e.target.value)}
                          className="h-7 w-[132px] shrink-0 px-2 text-label"
                        >
                          <option value="">{t('dockContainerPlatformDefault')}</option>
                          <option value="active">{t('dockContainerForcedColorsActive')}</option>
                          <option value="none">{t('dockContainerForcedColorsNone')}</option>
                        </NativeSelect>
                      </label>
                      <label className="flex items-center justify-between gap-2">
                        <span className="text-size-caption text-muted-foreground">
                          {t('dockContainerInvertedColors')}
                        </span>
                        <NativeSelect
                          value={envInvertedColors}
                          aria-label={t('dockContainerInvertedColors')}
                          onChange={(e) => setEnvInvertedColors(e.target.value)}
                          className="h-7 w-[132px] shrink-0 px-2 text-label"
                        >
                          <option value="">{t('dockContainerPlatformDefault')}</option>
                          <option value="inverted">
                            {t('dockContainerInvertedColorsInverted')}
                          </option>
                          <option value="none">{t('dockContainerInvertedColorsNone')}</option>
                        </NativeSelect>
                      </label>
                      <label className="flex items-center justify-between gap-2">
                        <span className="text-size-caption text-muted-foreground">
                          {t('dockContainerColorGamut')}
                        </span>
                        <NativeSelect
                          value={envColorGamut}
                          aria-label={t('dockContainerColorGamut')}
                          onChange={(e) => setEnvColorGamut(e.target.value)}
                          className="h-7 w-[132px] shrink-0 px-2 text-label"
                        >
                          <option value="">{t('dockContainerPlatformDefault')}</option>
                          <option value="srgb">{t('dockContainerColorGamutSrgb')}</option>
                          <option value="p3">{t('dockContainerColorGamutP3')}</option>
                          <option value="rec2020">{t('dockContainerColorGamutRec2020')}</option>
                        </NativeSelect>
                      </label>
                      <label className="flex items-center justify-between gap-2">
                        <span className="text-size-caption text-muted-foreground">
                          {t('dockContainerDynamicRange')}
                        </span>
                        <NativeSelect
                          value={envDynamicRange}
                          aria-label={t('dockContainerDynamicRange')}
                          onChange={(e) => setEnvDynamicRange(e.target.value)}
                          className="h-7 w-[132px] shrink-0 px-2 text-label"
                        >
                          <option value="">{t('dockContainerPlatformDefault')}</option>
                          <option value="standard">{t('dockContainerDynamicRangeStandard')}</option>
                          <option value="high">{t('dockContainerDynamicRangeHigh')}</option>
                        </NativeSelect>
                      </label>
                      <label className="flex items-center justify-between gap-2">
                        <span className="text-size-caption text-muted-foreground">
                          {t('dockContainerPrefersReducedData')}
                        </span>
                        <NativeSelect
                          value={envPrefersReducedData}
                          aria-label={t('dockContainerPrefersReducedData')}
                          onChange={(e) => setEnvPrefersReducedData(e.target.value)}
                          className="h-7 w-[132px] shrink-0 px-2 text-label"
                        >
                          <option value="">{t('dockContainerPlatformDefault')}</option>
                          <option value="reduce">
                            {t('dockContainerPrefersReducedDataReduce')}
                          </option>
                          <option value="no-preference">
                            {t('dockContainerPrefersReducedDataNoPreference')}
                          </option>
                        </NativeSelect>
                      </label>
                    </div>
                  </div>
                  <div className="space-y-1.5 pt-1.5">
                    <div className="text-size-caption font-medium text-foreground">
                      {t('dockContainerLocationStatusFingerprint')}
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      <label className="block min-w-0 space-y-0.5">
                        <span className="block text-size-badge text-muted-foreground">
                          {t('dockContainerGeoLatitude')}
                        </span>
                        <Input
                          value={envGeoLat}
                          inputMode="decimal"
                          maxLength={12}
                          aria-label={t('dockContainerGeoLatitude')}
                          placeholder="-90 ~ 90"
                          onChange={(e) =>
                            setEnvGeoLat(e.target.value.replace(/[^0-9.-]/g, '').slice(0, 12))
                          }
                          className="h-7 text-label"
                        />
                      </label>
                      <label className="block min-w-0 space-y-0.5">
                        <span className="block text-size-badge text-muted-foreground">
                          {t('dockContainerGeoLongitude')}
                        </span>
                        <Input
                          value={envGeoLon}
                          inputMode="decimal"
                          maxLength={12}
                          aria-label={t('dockContainerGeoLongitude')}
                          placeholder="-180 ~ 180"
                          onChange={(e) =>
                            setEnvGeoLon(e.target.value.replace(/[^0-9.-]/g, '').slice(0, 12))
                          }
                          className="h-7 text-label"
                        />
                      </label>
                    </div>
                    <label className="block space-y-0.5">
                      <span className="block text-size-badge text-muted-foreground">
                        {t('dockContainerGeoAccuracy')}
                      </span>
                      <Input
                        value={envGeoAcc}
                        inputMode="numeric"
                        maxLength={6}
                        aria-label={t('dockContainerGeoAccuracy')}
                        placeholder="1-100000"
                        onChange={(e) =>
                          setEnvGeoAcc(e.target.value.replace(/[^0-9]/g, '').slice(0, 6))
                        }
                        className="h-7 text-label"
                      />
                    </label>
                    <div className="grid grid-cols-2 gap-1.5">
                      <label className="block min-w-0 space-y-0.5">
                        <span className="block text-size-badge text-muted-foreground">
                          {t('dockContainerBatteryLevel')}
                        </span>
                        <Input
                          value={envBatteryLevel}
                          inputMode="numeric"
                          maxLength={3}
                          aria-label={t('dockContainerBatteryLevel')}
                          placeholder="0-100"
                          onChange={(e) =>
                            setEnvBatteryLevel(e.target.value.replace(/[^0-9]/g, '').slice(0, 3))
                          }
                          className="h-7 text-label"
                        />
                      </label>
                      <label className="block min-w-0 space-y-0.5">
                        <span className="block text-size-badge text-muted-foreground">
                          {t('dockContainerBatteryCharging')}
                        </span>
                        <NativeSelect
                          value={envBatteryCharging}
                          aria-label={t('dockContainerBatteryCharging')}
                          onChange={(e) => setEnvBatteryCharging(e.target.value)}
                          className="h-7 px-2 text-label"
                        >
                          <option value="">{t('dockContainerPlatformDefault')}</option>
                          <option value="1">{t('dockContainerBatteryChargingOn')}</option>
                          <option value="0">{t('dockContainerBatteryChargingOff')}</option>
                        </NativeSelect>
                      </label>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-size-caption text-muted-foreground">
                        {t('dockContainerDisableSensors')}
                      </span>
                      <Switch
                        size="sm"
                        aria-label={t('dockContainerDisableSensors')}
                        checked={envDisableSensors}
                        onCheckedChange={setEnvDisableSensors}
                      />
                    </div>
                    <label className="flex items-center justify-between gap-2">
                      <span className="text-size-caption text-muted-foreground">
                        {t('dockContainerNotificationPermission')}
                      </span>
                      <NativeSelect
                        value={envNotificationPermission}
                        aria-label={t('dockContainerNotificationPermission')}
                        onChange={(e) => setEnvNotificationPermission(e.target.value)}
                        className="h-7 w-[132px] shrink-0 px-2 text-label"
                      >
                        <option value="">{t('dockContainerPlatformDefault')}</option>
                        <option value="granted">{t('dockContainerNotificationGranted')}</option>
                        <option value="denied">{t('dockContainerNotificationDenied')}</option>
                        <option value="default">{t('dockContainerNotificationDefault')}</option>
                      </NativeSelect>
                    </label>
                    <label className="flex items-center justify-between gap-2">
                      <span className="text-size-caption text-muted-foreground">
                        {t('dockContainerClipboardPermission')}
                      </span>
                      <NativeSelect
                        value={envClipboardPermission}
                        aria-label={t('dockContainerClipboardPermission')}
                        onChange={(e) => setEnvClipboardPermission(e.target.value)}
                        className="h-7 w-[132px] shrink-0 px-2 text-label"
                      >
                        <option value="">{t('dockContainerPlatformDefault')}</option>
                        <option value="granted">{t('dockContainerNotificationGranted')}</option>
                        <option value="denied">{t('dockContainerNotificationDenied')}</option>
                        <option value="default">{t('dockContainerNotificationDefault')}</option>
                      </NativeSelect>
                    </label>
                  </div>
                  <div className="space-y-1.5 pt-1.5">
                    <div className="text-size-caption font-medium text-foreground">
                      {t('dockContainerScreenMediaFingerprint')}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Input
                        value={envScreenW}
                        inputMode="numeric"
                        maxLength={4}
                        aria-label={t('dockContainerScreenWidth')}
                        placeholder={t('dockContainerScreenWidthPlaceholder')}
                        onChange={(e) =>
                          setEnvScreenW(e.target.value.replace(/[^0-9]/g, '').slice(0, 4))
                        }
                        className="h-7 min-w-0 flex-1 text-label"
                      />
                      <Input
                        value={envScreenH}
                        inputMode="numeric"
                        maxLength={4}
                        aria-label={t('dockContainerScreenHeight')}
                        placeholder={t('dockContainerScreenHeightPlaceholder')}
                        onChange={(e) =>
                          setEnvScreenH(e.target.value.replace(/[^0-9]/g, '').slice(0, 4))
                        }
                        className="h-7 min-w-0 flex-1 text-label"
                      />
                      <Input
                        value={envDpr}
                        inputMode="decimal"
                        maxLength={4}
                        aria-label={t('dockContainerDevicePixelRatio')}
                        placeholder={t('dockContainerDprPlaceholder')}
                        onChange={(e) =>
                          setEnvDpr(e.target.value.replace(/[^0-9.]/g, '').slice(0, 4))
                        }
                        className="h-7 w-[72px] shrink-0 text-label"
                      />
                    </div>
                    <label className="flex items-center justify-between gap-2">
                      <span className="text-size-caption text-muted-foreground">
                        {t('dockContainerScreenColorDepth')}
                      </span>
                      <NativeSelect
                        value={envColorDepth}
                        aria-label={t('dockContainerScreenColorDepth')}
                        onChange={(e) => setEnvColorDepth(e.target.value)}
                        className="h-7 w-[132px] shrink-0 px-2 text-label"
                      >
                        <option value="">{t('dockContainerPlatformDefault')}</option>
                        <option value="16">16 bit</option>
                        <option value="24">24 bit</option>
                        <option value="30">30 bit</option>
                        <option value="32">32 bit</option>
                      </NativeSelect>
                    </label>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-size-caption text-muted-foreground">
                        {t('dockContainerCanvasNoise')}
                      </span>
                      <Switch
                        size="sm"
                        aria-label={t('dockContainerCanvasNoise')}
                        checked={envCanvasNoise}
                        onCheckedChange={setEnvCanvasNoise}
                      />
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-size-caption text-muted-foreground">
                        {t('dockContainerTextMetricsNoise')}
                      </span>
                      <Switch
                        size="sm"
                        aria-label={t('dockContainerTextMetricsNoise')}
                        checked={envTextMetricsNoise}
                        onCheckedChange={setEnvTextMetricsNoise}
                      />
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-size-caption text-muted-foreground">
                        {t('dockContainerAudioNoise')}
                      </span>
                      <Switch
                        size="sm"
                        aria-label={t('dockContainerAudioNoise')}
                        checked={envAudioNoise}
                        onCheckedChange={setEnvAudioNoise}
                      />
                    </div>
                    <label className="flex items-center justify-between gap-2">
                      <span className="text-size-caption text-muted-foreground">
                        {t('dockContainerAudioSampleRate')}
                      </span>
                      <NativeSelect
                        value={envAudioSampleRate}
                        aria-label={t('dockContainerAudioSampleRate')}
                        onChange={(e) => setEnvAudioSampleRate(e.target.value)}
                        className="h-7 w-[132px] shrink-0 px-2 text-label"
                      >
                        <option value="">{t('dockContainerPlatformDefault')}</option>
                        <option value="44100">44100 Hz</option>
                        <option value="48000">48000 Hz</option>
                      </NativeSelect>
                    </label>
                    <label className="flex items-center justify-between gap-2">
                      <span className="text-size-caption text-muted-foreground">
                        {t('dockContainerMediaCodecProfile')}
                      </span>
                      <NativeSelect
                        value={envMediaCodecProfile}
                        aria-label={t('dockContainerMediaCodecProfile')}
                        onChange={(e) => setEnvMediaCodecProfile(e.target.value)}
                        className="h-7 w-[132px] shrink-0 px-2 text-label"
                      >
                        <option value="">{t('dockContainerPlatformDefault')}</option>
                        <option value="standard">{t('dockContainerMediaCodecStandard')}</option>
                        <option value="extended">{t('dockContainerMediaCodecExtended')}</option>
                        <option value="minimal">{t('dockContainerMediaCodecMinimal')}</option>
                      </NativeSelect>
                    </label>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-size-caption text-muted-foreground">
                        {t('dockContainerWebglNoise')}
                      </span>
                      <Switch
                        size="sm"
                        aria-label={t('dockContainerWebglNoise')}
                        checked={envWebglNoise}
                        onCheckedChange={setEnvWebglNoise}
                      />
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-size-caption text-muted-foreground">
                        {t('dockContainerClientRectsNoise')}
                      </span>
                      <Switch
                        size="sm"
                        aria-label={t('dockContainerClientRectsNoise')}
                        checked={envClientRectsNoise}
                        onCheckedChange={setEnvClientRectsNoise}
                      />
                    </div>
                  </div>
                  <div className="space-y-1.5 pt-1.5">
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="text-size-caption font-medium text-foreground">
                        {t('dockContainerProxy')}
                      </span>
                      <div className="flex items-center gap-1">
                        <Button
                          type="button"
                          size="2xs"
                          variant="ghost"
                          disabled={busy || proxyCheckBusy || !proxyHost.trim()}
                          onClick={() => void checkProxy(c)}
                        >
                          {proxyCheckBusy ? (
                            <Loading iconOnly size="md" className="h-3 w-3" />
                          ) : null}
                          {proxyCheckBusy
                            ? t('dockContainerProxyChecking')
                            : t('dockContainerProxyCheck')}
                        </Button>
                        {c.proxy ? (
                          <Button
                            type="button"
                            size="2xs"
                            variant="ghost"
                            disabled={busy || proxyCheckBusy}
                            onClick={() => void clearProxy(c)}
                          >
                            {t('dockContainerProxyClear')}
                          </Button>
                        ) : null}
                      </div>
                    </div>
                    <div className="text-size-caption leading-relaxed text-muted-foreground">
                      {t('dockContainerProxyHint')}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <NativeSelect
                        value={proxyProtocol}
                        aria-label={t('dockContainerProxyProtocol')}
                        onChange={(e) => setProxyProtocol(e.target.value)}
                        className="h-7 w-[72px] shrink-0 px-2 text-label"
                      >
                        <option value="http">HTTP</option>
                        <option value="https">HTTPS</option>
                        <option value="socks5">SOCKS5</option>
                      </NativeSelect>
                      <Input
                        value={proxyHost}
                        maxLength={253}
                        aria-label={t('dockContainerProxyHost')}
                        placeholder={t('dockContainerProxyHostPlaceholder')}
                        onChange={(e) => setProxyHost(e.target.value)}
                        className="h-7 min-w-0 flex-1 text-label"
                      />
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Input
                        value={proxyPort}
                        inputMode="numeric"
                        maxLength={5}
                        aria-label={t('dockContainerProxyPort')}
                        placeholder={t('dockContainerProxyPortPlaceholder')}
                        onChange={(e) =>
                          setProxyPort(e.target.value.replace(/[^0-9]/g, '').slice(0, 5))
                        }
                        className="h-7 w-[72px] shrink-0 text-label"
                      />
                      <Input
                        value={proxyUser}
                        maxLength={256}
                        aria-label={t('dockContainerProxyUsername')}
                        placeholder={t('dockContainerProxyUsernamePlaceholder')}
                        onChange={(e) => setProxyUser(e.target.value)}
                        className="h-7 min-w-0 flex-1 text-label"
                      />
                    </div>
                    <Input
                      type="password"
                      value={proxyPass}
                      maxLength={256}
                      autoComplete="new-password"
                      aria-label={t('dockContainerProxyPassword')}
                      placeholder={
                        c.proxy?.hasPassword
                          ? t('dockContainerProxyPasswordKeep')
                          : t('dockContainerProxyPasswordPlaceholder')
                      }
                      onChange={(e) => setProxyPass(e.target.value)}
                      className="h-7 text-label"
                    />
                    {proxyCheckError ? (
                      <div
                        role="alert"
                        data-testid="dock-proxy-check-error"
                        className="rounded-md bg-background px-2 py-1 text-size-caption leading-relaxed text-destructive"
                      >
                        {t('dockContainerProxyCheckFailed', { error: proxyCheckError })}
                      </div>
                    ) : null}
                    {proxyCheckResult ? (
                      <div
                        data-testid="dock-proxy-check-result"
                        className="rounded-md bg-background px-2 py-1 text-size-caption leading-relaxed text-foreground"
                      >
                        {proxyCheckResult.location
                          ? t('dockContainerProxyCheckResult', {
                              ip: proxyCheckResult.ip,
                              location: proxyCheckResult.location,
                              ms: proxyCheckResult.latencyMs,
                            })
                          : t('dockContainerProxyCheckResultNoLocation', {
                              ip: proxyCheckResult.ip,
                              ms: proxyCheckResult.latencyMs,
                            })}
                      </div>
                    ) : null}
                  </div>
                  <div className="flex items-center justify-between gap-1.5">
                    <Button
                      type="button"
                      size="2xs"
                      variant="ghost"
                      disabled={busy}
                      onClick={() => void submitEnv(c, true)}
                    >
                      {t('dockContainerEnvClear')}
                    </Button>
                    <div className="flex items-center gap-1">
                      <Button
                        type="button"
                        size="2xs"
                        variant="tertiary"
                        disabled={busy}
                        onClick={() => setEnvId(null)}
                      >
                        {t('dockContainerEnvCancel')}
                      </Button>
                      <Button
                        type="button"
                        size="2xs"
                        disabled={busy}
                        onClick={() => void submitEnv(c)}
                      >
                        {t('dockContainerEnvSave')}
                      </Button>
                    </div>
                  </div>
                </div>
              ) : null}
            </div>
          )
        })}
      </div>

      <div className="mt-2 pt-2">
        <div className="flex items-center gap-1.5">
          <Input
            value={newName}
            maxLength={24}
            aria-label={t('dockContainerNew')}
            placeholder={t('dockContainerNamePlaceholder')}
            onChange={(e) => setNewName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                void handleCreate()
              }
            }}
            className="h-7 min-w-0 flex-1 text-label"
          />
          <Button
            type="button"
            size="2xs"
            variant="tertiary"
            disabled={busy || !newName.trim()}
            onClick={() => void handleCreate()}
          >
            <Plus aria-hidden="true" className="h-3.5 w-3.5" />
            {t('dockContainerCreate')}
          </Button>
        </div>
      </div>
    </div>
  )
}

interface DockTabSearchMenuProps {
  t: Translate
  x: number
  y: number
  menuRef?: React.RefObject<HTMLDivElement | null>
  tabs: DockedBrowserTab[]
  containers: DockedBrowserContainer[]
  onClose: () => void
  onSelectTab: (id: number) => void
  onDuplicateTab: (id: number) => void
  onReopenClosedTab: () => void
}

/** 标签搜索与管理浮层：搜索全部标签、切换/复制标签、重开关闭过的标签。 */
export function DockTabSearchMenu({
  t,
  x,
  y,
  menuRef,
  tabs,
  containers,
  onClose,
  onSelectTab,
  onDuplicateTab,
  onReopenClosedTab,
}: DockTabSearchMenuProps) {
  const [query, setQuery] = React.useState('')
  const containerNames = React.useMemo(() => {
    const map = new Map<string, string>()
    for (const c of containers) map.set(c.id, c.name)
    return map
  }, [containers])

  const keyword = query.trim().toLowerCase()
  const matched = React.useMemo(() => {
    if (!keyword) return tabs
    return tabs.filter((tab) => {
      const name = containerNames.get(tab.container || 'default') || ''
      return (
        (tab.title || '').toLowerCase().includes(keyword) ||
        (tab.url || '').toLowerCase().includes(keyword) ||
        name.toLowerCase().includes(keyword)
      )
    })
  }, [tabs, keyword, containerNames])

  return (
    <div
      ref={menuRef}
      role="dialog"
      aria-label={t('dockTabSearchTitle')}
      data-testid="dock-tab-search-menu"
      className="absolute z-[1400] w-80 max-w-[calc(100cqw-1rem)] rounded-md border border-line-container-strong bg-popover p-2 shadow-elevation-lg"
      style={{ left: x, top: y }}
    >
      <div className="flex items-center justify-between gap-2 px-1 pb-1.5">
        <div className="flex items-center gap-1.5 text-label font-medium text-foreground">
          <Search aria-hidden="true" className="h-3.5 w-3.5" />
          {t('dockTabSearchTitle')}
        </div>
        <Button
          type="button"
          size="2xs"
          variant="tertiary"
          className="gap-1"
          onClick={() => {
            onClose()
            onReopenClosedTab()
          }}
        >
          <History aria-hidden="true" className="h-3.5 w-3.5" />
          {t('dockReopenClosedTab')}
        </Button>
      </div>
      <SearchInput
        autoFocus
        value={query}
        aria-label={t('dockTabSearchTitle')}
        placeholder={t('dockTabSearchPlaceholder')}
        onChange={(e) => setQuery(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && matched[0]) {
            e.preventDefault()
            onClose()
            onSelectTab(matched[0].id)
          }
        }}
        wrapperClassName="mb-1.5 w-full"
      />
      <div className="max-h-64 space-y-0.5 overflow-y-auto">
        {matched.length === 0 ? (
          <div className="px-2 py-5 text-center text-label text-muted-foreground">
            {t('dockTabSearchEmpty')}
          </div>
        ) : (
          matched.map((tab) => {
            const cid = tab.container || 'default'
            const cname = containerNames.get(cid) || cid
            return (
              <div
                key={tab.id}
                className={
                  tab.active
                    ? 'flex items-center gap-1 rounded-md bg-accent px-2 py-1.5'
                    : 'flex items-center gap-1 rounded-md px-2 py-1.5 hover:bg-muted/50'
                }
              >
                <Button
                  variant="bare"
                  size="auto"
                  type="button"
                  className="min-w-0 flex-1 text-left"
                  onClick={() => {
                    onClose()
                    onSelectTab(tab.id)
                  }}
                >
                  <div className="truncate text-label text-foreground">
                    {tab.title || tab.url || `#${tab.id}`}
                  </div>
                  <div className="truncate text-size-badge text-muted-foreground">
                    {cname} · {tab.url}
                  </div>
                </Button>
                <Button
                  type="button"
                  size="icon-2xs"
                  variant="icon-muted"
                  aria-label={`${t('dockDuplicateTab')}: ${tab.title || tab.url}`}
                  data-tooltip={t('dockDuplicateTab')}
                  onClick={() => {
                    onClose()
                    onDuplicateTab(tab.id)
                  }}
                >
                  <Copy aria-hidden="true" className="h-3.5 w-3.5" />
                </Button>
              </div>
            )
          })
        )}
      </div>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
