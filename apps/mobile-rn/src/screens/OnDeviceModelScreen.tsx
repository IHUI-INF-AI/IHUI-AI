// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useEffect, useState } from 'react'
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native'
import { useNavigation } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { FONT_WEIGHTS, rnControlHeight, rnRadius, rnSpacing, rnType } from '@ihui/design-tokens'
import { tokens } from '../theme/active-tokens'
import { NavBar } from '../components/NavBar'
import { NavChrome } from '../components/NavChrome'
import { appAlert } from '../components/BottomPops'
import * as DocumentPicker from '@/platform/document-picker'
import { ensureOnDeviceReady, getOnDeviceStatus } from '../lib/on-device'
import { DEFAULT_ON_DEVICE_MODEL, resolveModelDownloadUrl } from '../lib/on-device/model-catalog'
import {
  deleteModelFile,
  downloadModel,
  getModelBytes,
  hasModelFile,
  importModelFromUri,
} from '../lib/on-device/model-store'
import type { RootStackParamList } from '../navigation/RootNavigator'

type Nav = NativeStackNavigationProp<RootStackParamList>

function mb(bytes: number | null): string {
  if (!bytes || bytes <= 0) return '0 MB'
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`
}

function stateText(state: string): string {
  switch (state) {
    case 'ready':
      return '已加载，可离线推理'
    case 'no_model':
      return '未找到模型文件'
    case 'no_engine':
      return '推理引擎不可用'
    case 'unsupported':
      return '本机不支持端侧模型'
    case 'loading':
      return '正在加载模型'
    default:
      return '尚未初始化'
  }
}

export default function OnDeviceModelScreen() {
  const navigation = useNavigation<Nav>()
  const [present, setPresent] = useState(false)
  const [bytes, setBytes] = useState<number | null>(null)
  const [state, setState] = useState('idle')
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState(0)
  const [progressBytes, setProgressBytes] = useState(0)
  const [message, setMessage] = useState('')

  const url = resolveModelDownloadUrl()

  const refresh = () => {
    setPresent(hasModelFile())
    setBytes(getModelBytes())
    setState(getOnDeviceStatus().state)
  }

  useEffect(() => {
    refresh()
    // 进页即尝试加载已有模型：用户从文件管理器导入后回来，不用再点一次
    void ensureOnDeviceReady().then(() => refresh())
  }, [])

  const startDownload = async () => {
    if (!url) {
      appAlert('没有下载地址', '这一版没有配置模型下载源，请用“从手机导入”选择 .gguf 文件。')
      return
    }
    setBusy(true)
    setMessage('')
    setProgress(0)
    try {
      const r = await downloadModel(url, (p) => {
        setProgressBytes(p.bytesWritten)
        if (p.bytesTotal) setProgress(Math.min(1, p.bytesWritten / p.bytesTotal))
      })
      if (!r.ok) {
        appAlert('下载失败', r.error ?? '网络中断或空间不足，请重试。')
        return
      }
      refresh()
      setMessage('下载完成，正在加载模型…')
      const ready = await ensureOnDeviceReady()
      refresh()
      setMessage(
        ready ? '模型已就绪，可在断网时做意图识别。' : '模型已下载，但加载失败，请重试或换机。',
      )
    } finally {
      setBusy(false)
    }
  }

  const startImport = async () => {
    try {
      const picked = await DocumentPicker.getDocumentAsync({
        type: '*/*',
        copyToCacheDirectory: true,
        multiple: false,
      })
      if (picked.canceled || !picked.assets?.[0]?.uri) return
      setBusy(true)
      setMessage('正在导入模型…')
      const ok = await importModelFromUri(picked.assets[0].uri)
      if (!ok) {
        appAlert('导入失败', '文件无法复制到应用目录，请确认是 .gguf 且空间足够。')
        return
      }
      refresh()
      const ready = await ensureOnDeviceReady()
      refresh()
      setMessage(ready ? '模型已导入并就绪。' : '模型已导入，但加载失败。')
    } finally {
      setBusy(false)
    }
  }

  const removeModel = () => {
    appAlert('删除端侧模型', '删除后离线意图识别会回落到关键词规则，确定删除？', [
      { text: '取消', style: 'cancel' },
      {
        text: '删除',
        style: 'destructive',
        onPress: () => {
          void (async () => {
            await deleteModelFile()
            refresh()
            setMessage('模型文件已删除。')
          })()
        },
      },
    ])
  }

  return (
    <View style={styles.container}>
      <NavChrome>
        <NavBar title="端侧模型" onBack={() => navigation.goBack()} />
      </NavChrome>
      <ScrollView contentContainerStyle={styles.body}>
        <View style={styles.card}>
          <Text style={styles.modelName}>{DEFAULT_ON_DEVICE_MODEL.displayName}</Text>
          <Text style={styles.meta}>
            约 1.06 GB · 最低 {DEFAULT_ON_DEVICE_MODEL.minMemoryGb}GB 内存 · 上下文{' '}
            {DEFAULT_ON_DEVICE_MODEL.maxContextTokens} tokens
          </Text>
          <View style={styles.row}>
            <Text style={styles.label}>文件状态</Text>
            <Text style={styles.value}>{present ? `已下载 ${mb(bytes)}` : '未下载'}</Text>
          </View>
          <View style={styles.row}>
            <Text style={styles.label}>运行状态</Text>
            <Text style={styles.value}>{stateText(state)}</Text>
          </View>
          {!url ? <Text style={styles.warn}>本版未配置下载源，仅支持从手机本地导入。</Text> : null}
        </View>

        {busy && progress > 0 ? (
          <View style={styles.card}>
            <Text style={styles.label}>下载进度</Text>
            <View style={styles.progressTrack}>
              <View style={[styles.progressFill, { width: `${Math.round(progress * 100)}%` }]} />
            </View>
            <Text style={styles.meta}>
              {mb(progressBytes)} / 约 1056 MB（{Math.round(progress * 100)}%）
            </Text>
          </View>
        ) : null}

        {message ? <Text style={styles.message}>{message}</Text> : null}

        <TouchableOpacity
          style={[styles.primaryBtn, (busy || present || !url) && styles.disabledBtn]}
          disabled={busy || present || !url}
          onPress={() => void startDownload()}
          activeOpacity={0.8}
        >
          {busy && progress > 0 ? (
            <ActivityIndicator color={tokens.surface.onBrand} />
          ) : (
            <Text style={styles.primaryText}>
              {present ? '模型已下载' : '下载模型（约 1.06GB）'}
            </Text>
          )}
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.secondaryBtn, busy && styles.disabledBtn]}
          disabled={busy}
          onPress={() => void startImport()}
          activeOpacity={0.8}
        >
          <Text style={styles.secondaryText}>从手机导入 .gguf 文件</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.secondaryBtn, (busy || !present) && styles.disabledBtn]}
          disabled={busy || !present}
          onPress={() => {
            setMessage('正在重新加载…')
            void ensureOnDeviceReady().then(() => {
              refresh()
              setMessage(
                getOnDeviceStatus().state === 'ready' ? '模型已就绪。' : '加载失败，请重试。',
              )
            })
          }}
          activeOpacity={0.8}
        >
          <Text style={styles.secondaryText}>重新加载模型</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.deleteBtn, (busy || !present) && styles.disabledBtn]}
          disabled={busy || !present}
          onPress={removeModel}
          activeOpacity={0.8}
        >
          <Text style={styles.deleteText}>删除模型文件</Text>
        </TouchableOpacity>

        <Text style={styles.footnote}>
          模型只在本机运行，不上传对话内容。下载建议在 Wi-Fi 下进行；文件较大，首次加载需要几秒。
        </Text>
      </ScrollView>
    </View>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: tokens.surface.bg },
  body: { padding: rnSpacing.lg, gap: rnSpacing.md, paddingBottom: rnSpacing['3xl'] },
  card: {
    backgroundColor: tokens.surface.card,
    borderRadius: rnRadius['2xl'],
    padding: rnSpacing.lg,
    gap: rnSpacing.sm,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: tokens.border.light,
  },
  modelName: { ...rnType.title, color: tokens.text.primary },
  meta: { ...rnType.caption, color: tokens.text.secondary, lineHeight: 20 },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: rnSpacing.md },
  label: { ...rnType.body, color: tokens.text.secondary },
  value: { ...rnType.body, color: tokens.text.primary, flexShrink: 1, textAlign: 'right' },
  warn: { ...rnType.caption, color: tokens.danger.deepText, marginTop: rnSpacing.xs },
  message: { ...rnType.body, color: tokens.brandAccent.deep },
  progressTrack: {
    height: 8,
    borderRadius: rnRadius.lg,
    backgroundColor: tokens.surface.muted,
    overflow: 'hidden',
  },
  progressFill: { height: 8, borderRadius: rnRadius.lg, backgroundColor: tokens.brandAccent.deep },
  primaryBtn: {
    minHeight: rnControlHeight.touch,
    borderRadius: rnRadius.xl,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: tokens.brandAccent.deep,
  },
  primaryText: {
    ...rnType.body,
    color: tokens.surface.onBrand,
    fontWeight: FONT_WEIGHTS.semibold,
  },
  secondaryBtn: {
    minHeight: rnControlHeight.touch,
    borderRadius: rnRadius.xl,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: tokens.surface.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: tokens.border.light,
  },
  secondaryText: { ...rnType.body, color: tokens.text.primary },
  deleteBtn: { minHeight: rnControlHeight.medium, alignItems: 'center', justifyContent: 'center' },
  deleteText: { ...rnType.body, color: tokens.danger.deepText },
  disabledBtn: { opacity: 0.45 },
  footnote: {
    ...rnType.caption,
    color: tokens.text.secondary,
    lineHeight: 20,
    marginTop: rnSpacing.sm,
  },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
