// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { ICON_SIZES, rnSpacing } from '@ihui/design-tokens'
import { useMemo } from 'react'
import { FileText, FolderOpen, MessageSquare, Tag, User, FileCode } from 'lucide-react-native'
import { ScrollView, Text, View } from 'react-native'
import { Tappable, Refreshable } from '@ihui/ui-native'
import type { TFunction } from '../../types'
import { getTokens } from '../../theme/tokens'
import { EmptyState, ErrorState, ScreenSkeleton } from '../../components/ScreenStates'
import { createTagsStyles } from './tags-styles'
import type { TagCloudItem } from './TagsScreen'
import { PageShell } from '../../components/PageShell'
import { BrandHero } from '../../components/BrandHero'
import { formatDateByTemplateRaw } from '@ihui/shared/utils/date-utils'

export interface TagDetailResourceItem {
  id: string
  resourceType: string
  resourceId: string
  createdAt: string
}

export interface TagDetailScreenProps {
  t: TFunction
  colorScheme?: 'light' | 'dark'
  onBack: () => void
  loading?: boolean
  error?: string | null
  /** null = 已加载但标签不存在(web PageClient.tsx:105-119 notFound 分支的 RN 等价)。 */
  tag?: TagCloudItem | null
  resources?: TagDetailResourceItem[] | null
  resourcesLoading?: boolean
  onRefresh?: () => void
  /** 资源行点击(Web 承载器注入跳转:project→/workspace/:id、doc→/docs;RN 不传则不响应)。 */
  onOpenResource?: (item: TagDetailResourceItem) => void
}

/** 资源类型 → 分组标签键(与 web PageClient.tsx GROUP_KEY :55-61 同源,未知类型回退 groupOther)。 */
const GROUP_LABEL_KEYS: Record<string, string> = {
  project: 'tagsPage.groupProject',
  file: 'tagsPage.groupFile',
  doc: 'tagsPage.groupDoc',
  post: 'tagsPage.groupPost',
  comment: 'tagsPage.groupComment',
}

/** 资源类型 → 图标(与 web RESOURCE_ICON :40-47 同集)。 */
const RESOURCE_ICON: Record<string, typeof FileText> = {
  project: FolderOpen,
  file: FileText,
  doc: FileCode,
  post: FileText,
  comment: MessageSquare,
  user: User,
}

export function TagDetailScreen({
  t,
  onBack,
  colorScheme = 'light',
  loading = false,
  error = null,
  tag = null,
  resources,
  resourcesLoading = false,
  onRefresh,
  onOpenResource,
}: TagDetailScreenProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createTagsStyles(tk), [tk])

  const list = resources ?? []

  // 按 resourceType 分组,保持后端 createdAt 倒序的首现顺序(与 web :85-93 Map 分组同口径)。
  const groups = useMemo(() => {
    const map = new Map<string, TagDetailResourceItem[]>()
    for (const r of list) {
      const arr = map.get(r.resourceType) ?? []
      arr.push(r)
      map.set(r.resourceType, arr)
    }
    return Array.from(map.entries())
  }, [list])

  if (error && !loading) {
    return (
      <PageShell
        style={styles.container}
        onBack={onBack}
        backLabel={t('tagsPage.backToList')}
        title={tag ? tag.name : t('tagsPage.title')}
        colorScheme={colorScheme}
      >
        <ErrorState
          message={error}
          onRetry={onRefresh}
          retryLabel={t('tagsPage.refresh')}
          colorScheme={colorScheme}
        />
      </PageShell>
    )
  }

  if (loading && !tag) {
    return (
      <PageShell
        style={styles.container}
        onBack={onBack}
        backLabel={t('tagsPage.backToList')}
        title={t('tagsPage.title')}
        colorScheme={colorScheme}
      >
        <ScrollView contentContainerStyle={styles.scroll}>
          <ScreenSkeleton variant="card" count={1} colorScheme={colorScheme} />
        </ScrollView>
      </PageShell>
    )
  }

  if (!tag) {
    return (
      <PageShell
        style={styles.container}
        onBack={onBack}
        backLabel={t('tagsPage.backToList')}
        title={t('tagsPage.title')}
        colorScheme={colorScheme}
      >
        <View style={styles.card}>
          <EmptyState
            colorScheme={colorScheme}
            icon={Tag}
            title={t('tagsPage.notFound')}
            desc={t('tagsPage.backToList')}
          />
        </View>
      </PageShell>
    )
  }

  return (
    <PageShell
      style={styles.container}
      onBack={onBack}
      backLabel={t('tagsPage.backToList')}
      title={tag ? tag.name : t('tagsPage.title')}
      colorScheme={colorScheme}
    >
      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={
          onRefresh ? <Refreshable refreshing={loading} onRefresh={onRefresh} /> : undefined
        }
      >
        <>
          <BrandHero
            colorScheme={colorScheme}
            eyebrow="IHUI AI"
            title={tag.name}
            subtitle={`${t('tagsPage.resourceCount', { count: list.length })} · ${t('tagsPage.usageCount', { count: tag.usageCount })}`}
            style={{ marginBottom: rnSpacing.sm }}
            testID="tag-detail-hero"
          />
          {tag.description ? <Text style={styles.descText}>{tag.description}</Text> : null}
        </>

        {resourcesLoading ? (
          <ScreenSkeleton variant="card" count={1} colorScheme={colorScheme} />
        ) : (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>{t('tagsPage.resourcesTitle')}</Text>
            {list.length === 0 ? (
              <EmptyState
                bare
                bareSize="bodySm"
                barePadding="none"
                colorScheme={colorScheme}
                title={t('tagsPage.emptyResources')}
              />
            ) : (
              groups.map(([type, items]) => {
                const Icon = RESOURCE_ICON[type] ?? FileText
                return (
                  <View key={type} style={{ gap: rnSpacing['2xs'] }}>
                    <View style={styles.groupHead}>
                      <Icon size={ICON_SIZES.sm} color={tk.text.secondary} strokeWidth={2} />
                      <Text style={styles.groupLabel}>
                        {t(GROUP_LABEL_KEYS[type] ?? 'tagsPage.groupOther')}
                      </Text>
                      <Text style={styles.groupCount}>({items.length})</Text>
                    </View>
                    <View style={[styles.resourceList, styles.card]}>
                      {items.map((r) => {
                        const rowInner = (
                          <>
                            <Icon size={ICON_SIZES.md} color={tk.text.secondary} strokeWidth={2} />
                            <Text style={styles.resourceId} numberOfLines={1}>
                              {r.resourceId.slice(0, 8)}
                            </Text>
                            <Text style={styles.resourceDate}>
                              {formatDateByTemplateRaw(r.createdAt, 'MM-DD')}
                            </Text>
                          </>
                        )
                        return onOpenResource ? (
                          <Tappable
                            key={r.id}
                            onPress={() => onOpenResource(r)}
                            accessibilityRole="button"
                            accessibilityLabel={r.resourceId}
                            style={styles.resourceRow}
                          >
                            {rowInner}
                          </Tappable>
                        ) : (
                          <View key={r.id} style={styles.resourceRow}>
                            {rowInner}
                          </View>
                        )
                      })}
                    </View>
                  </View>
                )
              })
            )}
          </View>
        )}
      </ScrollView>
    </PageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
