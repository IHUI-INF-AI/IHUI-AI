// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useCallback, useEffect, useState } from 'react'
import { useNavigation } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { getTools } from '@ihui/api-client'
import { ToolsScreen as SharedToolsScreen } from '@ihui/rn-app'
import type { ToolCategory, ToolRow } from '@ihui/rn-app'
import { useI18n } from '../i18n'
import { useTheme } from '../context/ThemeContext'
import { appAlert } from '../components/BottomPops'
import type { RootStackParamList } from '../navigation/RootNavigator'

import { openExternal } from '@ihui/ui-native/open-external'
import { planToolOpen } from '../lib/tools-open'
type NavigationProp = NativeStackNavigationProp<RootStackParamList>

const KNOWN_CATEGORIES = new Set<ToolCategory>(['ai', 'dev', 'efficiency'])

/**
 * RN 端「工具中心」薄壳 —— 承载 web /tools(GET /api/tools 三分类工具目录)。
 * 渲染全部委托共享屏 `packages/app/src/features/tools/ToolsScreen.tsx`,本文件只管平台侧:
 * 取词、主题、导航落点:站内工具优先进原生屏，表外或无专属原生屏的页面交给系统浏览器打开完整网址。
 */
export function ToolsScreen() {
  const navigation = useNavigation<NavigationProp>()
  const { t } = useI18n()
  const { resolvedTheme } = useTheme()
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [tools, setTools] = useState<ToolRow[] | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await getTools({ pageSize: 100 })
      if (!res.success || !res.data || !Array.isArray(res.data.list)) {
        setError(t('toolsPage.fetchFailed'))
        setTools(null)
        return
      }
      // 与 web 端同口径的防御式校验:缺 id/name 或分类不在 ai/dev/efficiency 的行直接丢弃。
      const rows: ToolRow[] = []
      for (const item of res.data.list) {
        if (!item || typeof item.id !== 'string' || typeof item.name !== 'string') continue
        const category = item.category as ToolCategory | undefined
        if (!category || !KNOWN_CATEGORIES.has(category)) continue
        rows.push({
          id: item.id,
          name: item.name,
          description: typeof item.description === 'string' ? item.description : '',
          url: typeof item.url === 'string' ? item.url : '',
          category,
        })
      }
      setTools(rows)
    } catch {
      setError(t('toolsPage.fetchFailed'))
      setTools(null)
    } finally {
      setLoading(false)
    }
  }, [t])

  useEffect(() => {
    void load()
  }, [load])

  const onOpenTool = useCallback(
    (tool: ToolRow) => {
      const plan = planToolOpen(tool.url)
      if (!plan) return
      if (plan.kind === 'native') {
        // 路由名来自既有映射表（已由 company-native-routes 测试钉住真实注册）
        navigation.navigate({ name: plan.target.route, params: plan.target.params } as never)
        return
      }
      void openExternal(plan.url, () => appAlert(t('toolsPage.openFailed')))
    },
    [navigation, t],
  )

  return (
    <SharedToolsScreen
      t={t}
      colorScheme={resolvedTheme}
      onBack={() => navigation.goBack()}
      loading={loading}
      error={error}
      tools={tools ?? undefined}
      onRefresh={() => void load()}
      onOpenTool={onOpenTool}
    />
  )
}

export default ToolsScreen
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
