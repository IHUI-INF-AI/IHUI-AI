// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
import { Button } from '@ihui/ui-native'

import { useMemo, useState } from 'react'
import { ScrollView, Text, View } from 'react-native'
import { RefreshCw } from 'lucide-react-native'
import { PageShell } from '../../components/PageShell'
import { BrandHero } from '../../components/BrandHero'
import { EmptyState, ErrorState, ScreenSkeleton } from '../../components/ScreenStates'
import { ErrorToast } from '../../components/ErrorToast'
import { getTokens } from '../../theme/tokens'
import { MasterArtifactCard } from './master-artifacts-card'
import type { MasterArtifactView } from './use-master-artifacts'
import { createArtifactStyles } from './master-artifacts-styles'
import { rnSpacing } from '@ihui/design-tokens'
import { NAVBAR_ACTION_GLYPH_PX } from '@ihui/shared/ui/navbar-spec'
import { Refreshable } from '@ihui/ui-native'

/**
 * AI 总管 ·「这次对话的产物」共享屏（2026-12-09 立）。
 *
 * 动机：总管派活常常是为了"产出文件"（报告、表格、图片），Web 早已有
 * `MasterConversationArtifactsPanel`，但 RN 与小程序打开总管只能看到聊天气泡——
 * 手机上完全不知道这次对话到底生成了什么、能不能打开。这里把"看 + 打开"整块上收：
 * 摘要、卡片、状态、产出者、版本、更新时间全部由屏内自算，数据与回调由宿主注入。
 *
 * 边界：
 * - 取数不进屏：宿主用 `useMasterArtifacts` 管状态，屏只吃 `items`；
 * - 打开动作不写死：`onOpenArtifact` 由宿主决定（RN 走系统浏览器、小程序走文件预览），
 *   不传就不出按钮，窄屏宿主可以只保留看的形态；
 * - 空态分三种：还没开始对话 / 开始了但没产物 / 读取失败，三者文案不同，
 *   不让用户把"刚开新对话"误读成"总管没干活"。
 */
export interface MasterArtifactsScreenProps {
  t: (key: string, values?: Record<string, unknown>) => string
  colorScheme: 'light' | 'dark'
  items: MasterArtifactView[]
  /** 参与产出的运行次数；与 count 一起做摘要，0 时只报产物数。 */
  runCount?: number
  loading?: boolean
  error?: string | null
  /** 是否已有可查的会话；false 表示用户还没开始对话。 */
  hasSession?: boolean
  onRefresh?: () => void
  onBack?: () => void
  onOpenArtifact?: (item: MasterArtifactView) => void | Promise<void>
  title?: string
  emptyHint?: string
  testID?: string
}

export function MasterArtifactsScreen({
  t,
  colorScheme,
  items,
  runCount = 0,
  loading = false,
  error = null,
  hasSession = true,
  onRefresh,
  onBack,
  onOpenArtifact,
  title,
  emptyHint,
  testID,
}: MasterArtifactsScreenProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createArtifactStyles(tk), [tk])
  const [openError, setOpenError] = useState<string | null>(null)

  const summary =
    items.length === 0
      ? ''
      : runCount > 0
        ? t('masterArtifacts.summaryWithRuns', { count: items.length, runs: runCount })
        : t('masterArtifacts.summary', { count: items.length })

  const showSkeleton = loading && items.length === 0
  const showError = !loading && !!error && items.length === 0
  const showNoSession = !loading && !error && !hasSession
  const showEmpty = !loading && !error && hasSession && items.length === 0

  return (
    <PageShell
      colorScheme={colorScheme}
      title={title ?? t('masterArtifacts.title')}
      onBack={onBack}
      actions={
        onRefresh ? (
          <Button
            variant="icon-muted"
            size="icon-lg"
            onPress={() => void onRefresh()}
            accessibilityLabel={t('masterArtifacts.refresh')}
            hitSlop={8}
          >
            <RefreshCw size={NAVBAR_ACTION_GLYPH_PX} color={tk.text.medium} />
          </Button>
        ) : undefined
      }
    >
      <BrandHero
        colorScheme={colorScheme}
        eyebrow="IHUI AI"
        title={title ?? t('masterArtifacts.title')}
        style={{ marginBottom: rnSpacing.sm }}
        testID="master-hero"
      />
      <View style={styles.body} testID={testID}>
        {showSkeleton ? (
          <ScreenSkeleton colorScheme={colorScheme} variant="card" count={3} />
        ) : null}

        {showError ? (
          <ErrorState
            message={error === 'load-failed' ? t('masterArtifacts.loadFailed') : error}
            onRetry={() => {
              onRefresh?.()
            }}
            colorScheme={colorScheme}
          />
        ) : null}

        {showNoSession ? (
          <EmptyState
            glyph="◎"
            title={t('masterArtifacts.noSession')}
            desc={t('masterArtifacts.noSessionHint')}
            colorScheme={colorScheme}
          />
        ) : null}

        {showEmpty ? (
          <EmptyState
            glyph="◎"
            title={t('masterArtifacts.empty')}
            desc={emptyHint ?? t('masterArtifacts.emptyHint')}
            colorScheme={colorScheme}
          />
        ) : null}

        {items.length > 0 ? (
          <ScrollView
            style={styles.list}
            contentContainerStyle={styles.listContent}
            refreshControl={
              onRefresh ? (
                <Refreshable refreshing={loading} onRefresh={() => void onRefresh()} />
              ) : undefined
            }
          >
            {summary ? <Text style={styles.summary}>{summary}</Text> : null}
            {openError ? <ErrorToast message={openError} /> : null}
            {items.map((item) => (
              <MasterArtifactCard
                key={item.id}
                item={item}
                t={t}
                tk={tk}
                styles={styles}
                onOpenArtifact={onOpenArtifact}
                onError={setOpenError}
              />
            ))}
          </ScrollView>
        ) : null}
      </View>
    </PageShell>
  )
}
