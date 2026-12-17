// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
// i18n-content-exempt-file: RN端组件UI文案,按AGENTS §19 RN端不强制t(),硬编码中文为历史常态(2026-11-15全量豁免清零) until 2027-05-31

/**
 * 压缩边界回看条(批次 3,2026-11-06)。
 *
 * 挂在压缩状态条(`ChatCompactionBanner`)下方:状态条说"压缩了什么量",这里回答
 * "压缩前保留了哪几段、丢掉了哪个下标区间"。
 *  - head/anchor/tail 三锚点顺序固定,缺席槽位不渲染占位行(不假装回看过);
 *  - 摘录来自服务端 preservedSegment(≤200 字符),端内只 trim,不二次截断成不可读片段;
 *  - 默认收起,点标题展开;刷新/换端后由屏幕查询 `/compaction-boundaries` 回填。
 */
import { t as tStatic } from '../../i18n'
import { useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { STROKE_WIDTH, rnType, FONT_WEIGHTS, rnRadiusFor, rnSpacing } from '@ihui/design-tokens'
import type { CompactBoundary } from '@ihui/shared'
import { boundaryAnchorLines, formatRemovedRange } from '../../utils/compaction-boundary'
import { tokens } from '../../theme/active-tokens'
import { rpx } from '../../utils/rpx'
import { Tappable } from '@ihui/ui-native'
import { EmptyState } from '@ihui/rn-app'

export interface CompactionBoundaryNoteProps {
  boundary: CompactBoundary
}

export function CompactionBoundaryNote({ boundary }: CompactionBoundaryNoteProps) {
  const [expanded, setExpanded] = useState(false)
  const lines = boundaryAnchorLines(boundary)
  const removedText = formatRemovedRange(boundary.removedRange)
  if (lines.length === 0 && !removedText) return null
  return (
    <View style={styles.card} testID="compaction-boundary-note">
      <Tappable
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        style={styles.header}
        onPress={() => setExpanded((value) => !value)}
      >
        <Text style={styles.title}>{tStatic('uiText.compactionKeySnippets')}</Text>
        <Text style={styles.toggle}>{expanded ? '收起' : '查看压缩前关键片段'}</Text>
      </Tappable>
      {expanded ? (
        <View style={styles.body}>
          {removedText ? <Text style={styles.removed}>{removedText}</Text> : null}
          {lines.map((line) => (
            <View key={line.slot} style={styles.anchorRow}>
              <Text style={styles.anchorMeta}>
                {`${line.label} · #${line.index} · ${line.role}`}
              </Text>
              <Text style={styles.excerpt} numberOfLines={3}>
                {line.excerpt}
              </Text>
            </View>
          ))}
          {lines.length === 0 ? (
            <EmptyState
              title={tStatic('uiText.compactionNoSnippets')}
              bare
              bareSize="caption"
              bareTone="medium"
              barePadding="none"
            />
          ) : null}
        </View>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  card: {
    marginHorizontal: rnSpacing.md,
    marginBottom: rnSpacing.xs,
    paddingHorizontal: rnSpacing['sm-loose'],
    paddingVertical: rnSpacing['xs-loose'],
    borderRadius: rnRadiusFor.card,
    backgroundColor: tokens.surface.muted,
    borderWidth: STROKE_WIDTH.hairline,
    borderColor: tokens.stroke.default,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: rnSpacing['xs-loose'],
  },
  title: {
    fontSize: rnType.caption.size,
    lineHeight: rnType.caption.lineHeight,
    fontWeight: FONT_WEIGHTS.semibold,
    color: tokens.text.primary,
  },
  toggle: {
    fontSize: rnType.caption.size,
    color: tokens.brandAccent.deep,
  },
  body: {
    marginTop: rnSpacing['xs-loose'],
    gap: rnSpacing['xs-loose'],
  },
  removed: {
    fontSize: rnType.caption.size,
    lineHeight: rnType.caption.lineHeight,
    color: tokens.text.secondary,
  },
  anchorRow: {
    gap: rnSpacing['2xs'],
  },
  anchorMeta: {
    fontSize: rnType.caption.size,
    fontWeight: FONT_WEIGHTS.semibold,
    color: tokens.text.primary,
  },
  excerpt: {
    fontSize: rnType.caption.size,
    lineHeight: rpx(32),
    color: tokens.text.secondary,
  },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
