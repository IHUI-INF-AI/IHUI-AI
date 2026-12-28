// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 镜像 packages/app/src/features/master/MasterArtifactsScreen.tsx

/**
 * AI 总管 ·「这次对话的产物」小程序页（2026-12-09 立）。
 *
 * 屏体在 `@ihui/rn-app`（三端同一份），本页只做宿主该做的事：
 * 取数 → 打开动作落到 Taro 的能力上。走 deep path 引屏与 hook ——
 * 包根会把整棵 app 模块图拉进主包（主包硬上限 2,097,152 B）。
 */
import { useEffect } from 'react'
import Taro, { useRouter } from '@tarojs/taro'

import { fetchApi } from '@ihui/api-client'
import { MasterArtifactsScreen as SharedMasterArtifactsScreen } from '@ihui/rn-app/features/master/MasterArtifactsScreen'
import {
  useMasterArtifacts,
  type MasterArtifactApiPayload,
  type MasterArtifactView,
} from '@ihui/rn-app/features/master/use-master-artifacts'

import ThemeRoot from '@/components/ThemeRoot'
import { useI18n } from '@/i18n'
import { useTheme } from '@/rn-compat/theme'
import { BASE_URL } from '@/utils/api-config'
import { getToken } from '@/utils/auth'

function MasterArtifactsShell() {
  const { t } = useI18n()
  const { resolvedTheme } = useTheme()
  const router = useRouter()
  const sessionId = router.params.sessionId ?? null

  const artifacts = useMasterArtifacts({
    load: async (id) => {
      const res = await fetchApi<MasterArtifactApiPayload>(`${BASE_URL}/master/artifacts`, {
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

  /**
   * 打开产物：Taro 的 downloadFile 能带 Authorization 头（系统浏览器给不了），
   * 下到临时文件再交给系统阅读器。openDocument 对 md/txt 这类纯文本可能没有
   * 阅读器，失败由共享屏显示「去网页版试试」，不弹原生窗。
   */
  const openArtifact = async (item: MasterArtifactView) => {
    const token = getToken()
    if (!token) throw new Error('missing-token')
    const res = await Taro.downloadFile({
      url: `${BASE_URL}/artifacts/${encodeURIComponent(item.id)}/download`,
      header: { Authorization: `Bearer ${token}` },
    })
    if (res.statusCode !== 200) throw new Error('download-failed')
    await Taro.openDocument({ filePath: res.tempFilePath, showMenu: true })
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
      onBack={() => {
        if (Taro.getCurrentPages().length > 1) void Taro.navigateBack({ delta: 1 })
      }}
      onOpenArtifact={openArtifact}
      testID="master-artifacts-screen"
    />
  )
}

export default function MasterArtifactsPage() {
  return (
    <ThemeRoot>
      <MasterArtifactsShell />
    </ThemeRoot>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
