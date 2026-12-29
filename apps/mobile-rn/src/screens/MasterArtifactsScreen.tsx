// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * AI 总管 ·「这次对话的产物」(mobile-rn 宿主,2026-12-09 立)。
 *
 * 屏体在 `@ihui/rn-app`（与小程序同一份），本文件只做宿主该做的事：
 * 按会话取产物、把接口字段收敛成视图契约、把"打开"落到本端能力上。
 *
 * 打开为什么不是简单给个链接：Node 的下载端点要求 `Authorization` 头，
 * 系统浏览器不会替我们带。所以先用 expo-file-system 带 token 下到缓存，
 * 再换 `content://` 交给系统阅读器 —— 这与 apk-update 的直装是同一条腿。
 * 打不开（文件类型系统没有阅读器）时不弹原生窗，屏里给一行"去网页版试试"。
 */
import { useEffect } from 'react'
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'

import { fetchApi } from '@ihui/api-client'
import {
  MasterArtifactsScreen as SharedMasterArtifactsScreen,
  useMasterArtifacts,
  type MasterArtifactApiPayload,
  type MasterArtifactView,
} from '@ihui/rn-app'

import { useTheme } from '../context/ThemeContext'
import { useI18n } from '../i18n'
import { WEB_BASE_URL } from '../lib/config'
import { getToken } from '../lib/token'
import type { RootStackParamList } from '../navigation/RootNavigator'
import * as FileSystem from '../platform/fs'

import { openExternal } from '@ihui/ui-native/open-external'
import { appAlert } from '../components/BottomPops'
type Nav = NativeStackNavigationProp<RootStackParamList, 'MasterArtifacts'>
type Route = RouteProp<RootStackParamList, 'MasterArtifacts'>

/** 落盘文件名：产物名可能带路径分隔符和奇怪符号，只留安全字符，空名回落到 id。 */
function safeFileName(name: string, fallback: string): string {
  const cleaned = name.replace(/[\\/:*?"<>|]+/g, '_').trim()
  return cleaned.length > 0 ? cleaned.slice(0, 80) : fallback
}

export function MasterArtifactsScreen() {
  const navigation = useNavigation<Nav>()
  const route = useRoute<Route>()
  const sessionId = route.params?.sessionId ?? null
  const { resolvedTheme } = useTheme()
  const { t } = useI18n()

  const artifacts = useMasterArtifacts({
    load: async (id) => {
      const res = await fetchApi<MasterArtifactApiPayload>(`${WEB_BASE_URL}/api/master/artifacts`, {
        params: { sessionId: id },
      })
      if (!res.success) throw new Error()
      return res.data ?? {}
    },
  })
  const { sync } = artifacts

  useEffect(() => {
    void sync(sessionId)
  }, [sessionId, sync])

  const openArtifact = async (item: MasterArtifactView) => {
    const token = getToken()
    if (!token) throw new Error('missing-token')
    const destination = new FileSystem.File(
      FileSystem.Paths.cache,
      safeFileName(item.name, `${item.id}.txt`),
    )
    const downloaded = await FileSystem.File.downloadFileAsync(
      `${WEB_BASE_URL}/api/artifacts/${encodeURIComponent(item.id)}/download`,
      destination,
      { headers: { Authorization: `Bearer ${token}` }, idempotent: true },
    )
    // getContentUriAsync 属于 expo-file-system 的 legacy 面，平台门面单独挂在 LegacyFs 上；
    // 直接调 FileSystem.getContentUriAsync 在新版根 API 里不存在（tsc 会报 TS2339）。
    const contentUri = await FileSystem.LegacyFs.getContentUriAsync(downloaded.uri)
    await openExternal(contentUri, () => appAlert(t('common.cannotOpenLink')))
  }

  return (
    <SharedMasterArtifactsScreen
      t={(key, values) => t(key, values as Record<string, string | number> | undefined)}
      colorScheme={resolvedTheme}
      items={artifacts.items}
      runCount={artifacts.runCount}
      loading={artifacts.loading}
      error={artifacts.error}
      hasSession={!!sessionId}
      onRefresh={() => void artifacts.refresh()}
      onBack={() => navigation.goBack()}
      onOpenArtifact={openArtifact}
      testID="master-artifacts-screen"
    />
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
