// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
import { FONT_WEIGHTS, rnSpacing, rnSpacingFor, rnType } from '@ihui/design-tokens'

import { useMemo } from 'react'
import { ScrollView, StyleSheet, Text, View, type TextStyle, type ViewStyle } from 'react-native'
import type { TFunction } from '@ihui/types'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import { BackChevron } from '../../components/BackChevron'
import { ErrorState, ScreenSkeleton } from '../../components/ScreenStates'
import { PageShell } from '../../components/PageShell'
import { BrandHero } from '../../components/BrandHero'
import { cardSurface } from '@ihui/ui-native'

/**
 * 文档详情(结构对齐 @ihui/api-client KnowledgeDocDetail,wrapper 直接传其值)。
 */
export interface KnowledgeDocDetailItem {
  id: number
  title: string
  sourceType: string
  chunkCount: number
  createdAt: string | null
  sourcePath: string | null
  contentHash: string | null
}

/**
 * 切片预览项(结构对齐 @ihui/api-client KnowledgeChunkPreview)。
 */
export interface KnowledgeChunkPreviewItem {
  id: number
  chunkIndex: number
  content: string
}

/**
 * KnowledgeDocScreen 知识库文档详情(共享层)props 契约。
 * 平台无关:getKnowledgeDoc / getKnowledgeDocChunks 数据流、路由参数、导航由 wrapper 注入。
 */
export interface KnowledgeDocScreenProps {
  t: TFunction
  /** 标题(来自路由参数,顶部居中展示) */
  title: string
  /** 文档详情(加载中或失败为 null) */
  doc: KnowledgeDocDetailItem | null
  /** 切片预览(wrapper 拉取前 10 条,失败时为空数组) */
  chunks: KnowledgeChunkPreviewItem[]
  /** 首屏加载中(整屏 loading) */
  loading: boolean
  /** 加载失败文案(非空在内容区渲染错误态 + 重试) */
  error: string
  /** 错误态重试 */
  onRetry: () => void
  /** 顶部返回 */
  onBack: () => void
  colorScheme?: 'light' | 'dark'
}

/**
 * KnowledgeDocScreen 知识库文档详情(共享层)
 *
 * 2026-09-15 承接 mobile-rn KnowledgeDocScreen 1:1 迁移(详情 + 切片预览):
 * - 结构:顶部导航行(返回/标题/占位)→ 内容区:元信息(切片数与日期 + 来源类型)
 *   → 切片预览区块(切片序号 + 内容卡)→ 加载失败错误态(文案 + 重试)
 * - 平台无关:API、导航由 wrapper 注入
 * - 样式:getTokens(colorScheme) 语义 token(零 hex),对齐原屏 tailwind 间距(dp)
 * - i18n:沿用 knowledgeDoc. 与 common.(mobile-rn i18n 既有 key)
 */
export function KnowledgeDocScreen({
  t,
  title,
  doc,
  chunks,
  loading,
  error,
  onRetry,
  onBack,
  colorScheme = 'light',
}: KnowledgeDocScreenProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])

  if (loading) {
    return (
      <View style={styles.container}>
        <ScreenSkeleton variant="list" count={4} colorScheme={colorScheme} />
      </View>
    )
  }

  return (
    <PageShell
      style={styles.container}
      header={
        <PageShell.Header>
          <BackChevron onPress={onBack} label={t('common.back')} colorScheme={colorScheme} />
          <Text numberOfLines={1}>{title}</Text>
          <View style={styles.headerSpacer} />
        </PageShell.Header>
      }
    >
      <BrandHero
        colorScheme={colorScheme}
        eyebrow="IHUI AI"
        title={t('knowledgeDoc.preview')}
        style={{ marginBottom: rnSpacing.sm }}
        testID="knowledge-base-hero"
      />
      {/* 顶部导航行:返回 / 标题(路由参数)/ 右侧占位 */}

      <ScrollView style={styles.scroll}>
        {error ? (
          <ErrorState
            message={error}
            onRetry={onRetry}
            retryLabel={t('knowledgeDoc.retry')}
            colorScheme={colorScheme}
          />
        ) : doc ? (
          <>
            <Text style={styles.metaText}>
              {doc.chunkCount} {t('knowledgeDoc.chunksTotal')}
              {doc.createdAt ? ` · ${String(doc.createdAt).slice(0, 10)}` : ''}
            </Text>
            <Text style={styles.metaText}>
              {t('knowledgeDoc.source')}: {doc.sourceType}
            </Text>

            <Text style={styles.previewTitle}>{t('knowledgeDoc.preview')}</Text>
            {chunks.length === 0 ? (
              <Text style={styles.noChunks}>{t('knowledgeDoc.noChunks')}</Text>
            ) : (
              chunks.map((c) => (
                <View key={c.id} style={styles.chunkCard}>
                  <Text style={styles.chunkIndex}>#{c.chunkIndex + 1}</Text>
                  <Text style={styles.chunkContent}>{c.content}</Text>
                </View>
              ))
            )}
          </>
        ) : null}
      </ScrollView>
    </PageShell>
  )
}

/**
 * 样式:对齐原 RN nativewind 布局(px-4/pt-2/mt-5/leading-6/text-xs 等),
 * 全部颜色走 AppThemeTokens 语义 token,零 hex。
 */
function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: tk.surface.bg,
    },
    /* 顶部导航行 */
    headerBar: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: rnSpacing.lg,
      paddingTop: rnSpacing.md,
      paddingBottom: rnSpacing.sm,
    },
    headerTitle: {
      maxWidth: '60%',
      fontSize: rnType.title.size,
      lineHeight: rnType.title.lineHeight,
      fontWeight: FONT_WEIGHTS.medium,
      color: tk.text.primary,
    },
    headerSpacer: {
      width: 40,
    },
    /* 内容区 */
    scroll: {
      flex: 1,
      paddingTop: rnSpacingFor.pagePadTop,
    },
    metaText: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      color: tk.text.medium,
    },
    previewTitle: {
      marginTop: rnSpacing.xl,
      marginBottom: rnSpacing.sm,
      fontSize: rnType.body.size,
      fontWeight: FONT_WEIGHTS.medium,
      color: tk.text.medium,
    },
    noChunks: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.medium,
    },
    chunkCard: {
      ...cardSurface(tk),
      marginBottom: rnSpacingFor.cardGap,
      padding: rnSpacing.md,
    },
    chunkIndex: {
      fontSize: rnType.label.size,
      color: tk.text.medium,
    },
    chunkContent: {
      marginTop: rnSpacing.xs,
      fontSize: rnType.body.size,
      lineHeight: rnType.title.lineHeight,
      color: tk.text.medium,
    },
  } satisfies Record<string, ViewStyle | TextStyle>)
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
