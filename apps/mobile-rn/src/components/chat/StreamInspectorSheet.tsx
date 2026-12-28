// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 原始 SSE 流帧检查器(移动形态,对齐 Web `stream-inspector.tsx`)。
 *
 * 数据面不新开采集层:直接消费 `@ihui/api-client` 的 stream-frame-log 环形缓冲
 * (默认关闭,手动开启;最多 2000 帧)。移动端只做三件 Web 也做的事:
 *  - 开/停采集、按 kind 过滤、清空;
 *  - 逐帧查看 seq/相对时间/类型/字节/原文,展开看最多 2000 字;
 *  - 复制单帧或把整段 JSONL 交给系统分享面板。
 *
 * 关闭面板即停采集,避免后台静默累积对话原文。
 */
import { FlatList, StyleSheet, Text, View } from 'react-native'
import BottomPops from '../BottomPops'
import {
  STROKE_WIDTH,
  ICON_SIZES,
  FONT_WEIGHTS,
  rnRadiusFor,
  rnSpacing,
  rnType,
} from '@ihui/design-tokens'
import { exportStreamFramesJsonl, type RawStreamFrame } from '@ihui/api-client'
import {
  formatStreamFrameRawPreview,
  STREAM_FRAME_RENDER_CAP,
  useStreamInspector,
} from '@ihui/shared/hooks'
import { Copy, Download, Play, Square, Trash2 } from 'lucide-react-native'
import { CloseButton, Button, Tappable } from '@ihui/ui-native'
import { useShare } from '../../share/share-service'
import type { TFunction } from '@ihui/types'
import { tokens } from '../../theme/active-tokens'
import { CategoryMenu, EmptyState } from '@ihui/rn-app'

import { DIALOG_HEIGHT_RATIOS } from '../../lib/dialog-geometry'
import { useTheme } from '../../context/ThemeContext'

import { copyText } from '../../lib/clipboard-copy'

type StreamInspectorToast = (
  message: string,
  type?: 'info' | 'success' | 'warning' | 'error',
) => void

interface StreamInspectorSheetProps {
  visible: boolean
  t: TFunction
  onClose: () => void
  onToast?: StreamInspectorToast
}

export function StreamInspectorSheet({ visible, t, onClose, onToast }: StreamInspectorSheetProps) {
  const { resolvedTheme } = useTheme()
  const share = useShare()
  // 弹层高度单一出口(R12):不在 StyleSheet 里写 Dimensions.get —— 那个值取一次就定死
  // 限高档(nearFull)由 BottomPops 底座按 heightRatio 承接,件内不再自持 hook
  const {
    on,
    total,
    kindFilter,
    setKindFilter,
    expandedSeq,
    setExpandedSeq,
    kinds,
    visibleFrames,
    toggle,
    clear: handleClear,
  } = useStreamInspector({ active: visible, stopCaptureOnHide: true })

  const handleCopy = (frame: RawStreamFrame) => {
    try {
      copyText(frame.raw)
      onToast?.(t('chat.streamInspectorCopied'), 'success')
    } catch {
      onToast?.(t('chat.streamInspectorCopyFailed'), 'error')
    }
  }

  const handleExport = () => {
    const text = exportStreamFramesJsonl()
    if (!text) {
      onToast?.(t('chat.streamInspectorExportEmpty'), 'info')
      return
    }
    void share({ title: 'ihui-sse-frames.jsonl', text }).then((outcome) => {
      if (outcome === 'shared') onToast?.(t('chat.streamInspectorExported'), 'success')
    })
  }

  return (
    <BottomPops
      visible={visible}
      onClose={onClose}
      showHeader={false}
      scroll={false}
      heightRatio={DIALOG_HEIGHT_RATIOS.nearFull}
    >
      <View style={styles.sheet}>
        <View style={styles.header}>
          <View style={styles.headerText}>
            <Text style={styles.title}>{t('chat.streamInspectorTitle')}</Text>
            <Text style={styles.subtitle}>{t('chat.streamInspectorSubtitle')}</Text>
          </View>
          <CloseButton hitSlop={8} onPress={onClose} accessibilityLabel={t('common.close')} />
        </View>

        <FlatList
          style={styles.list}
          data={visibleFrames}
          keyExtractor={(item) => String(item.seq)}
          contentContainerStyle={styles.listContent}
          ListHeaderComponent={
            <View style={styles.controls}>
              <View style={styles.actionRow}>
                <Button
                  variant={on ? 'destructive-soft' : 'tertiary'}
                  size="mini"
                  style={styles.action}
                  onPress={toggle}
                  accessibilityRole="button"
                >
                  {on ? (
                    <Square size={ICON_SIZES.sm} color={tokens.danger.deepText} />
                  ) : (
                    <Play size={ICON_SIZES.sm} color={tokens.text.primary} />
                  )}
                  <Text style={[styles.actionText, on && styles.actionStopText]}>
                    {t(on ? 'chat.streamInspectorStop' : 'chat.streamInspectorStart')}
                  </Text>
                </Button>
                <Button
                  variant="tertiary"
                  size="mini"
                  style={styles.action}
                  onPress={handleExport}
                  accessibilityRole="button"
                >
                  <Download size={ICON_SIZES.sm} color={tokens.text.primary} />
                  <Text style={styles.actionText}>{t('chat.streamInspectorExport')}</Text>
                </Button>
                <Button
                  variant="tertiary"
                  size="mini"
                  style={styles.action}
                  onPress={handleClear}
                  accessibilityRole="button"
                >
                  <Trash2 size={ICON_SIZES.sm} color={tokens.text.primary} />
                  <Text style={styles.actionText}>{t('chat.streamInspectorClear')}</Text>
                </Button>
              </View>

              <Text style={styles.count}>
                {t('chat.streamInspectorCount', {
                  total,
                  shown: visibleFrames.length,
                })}
              </Text>

              {/* sheet-flex-ok: 横向筛选条只占固定高度，不参与纵向弹性分配 */}
              {/* 事件类型筛选统一走共享 CategoryMenu(横滑条);''=全部 */}
              <CategoryMenu
                items={[
                  { id: '', label: t('chat.streamInspectorFilterAll') },
                  ...kinds.map((kind) => ({ id: kind, label: kind })),
                ]}
                selectedId={kindFilter}
                onSelect={setKindFilter}
                colorScheme={resolvedTheme}
                testID="stream-inspector-kind-bar"
              />
            </View>
          }
          renderItem={({ item }) => (
            <FrameRow
              frame={item}
              t={t}
              expanded={expandedSeq === item.seq}
              onToggle={() => setExpandedSeq(expandedSeq === item.seq ? null : item.seq)}
              onCopy={() => handleCopy(item)}
            />
          )}
          ListEmptyComponent={
            <EmptyState
              colorScheme={resolvedTheme}
              title={on ? t('chat.streamInspectorWaiting') : t('chat.streamInspectorHint')}
              bare
              bareSize="bodySm"
              bareTone="secondary"
              barePadding="xl"
            />
          }
          ListFooterComponent={
            total > STREAM_FRAME_RENDER_CAP ? (
              <Text style={styles.footerNote}>
                {t('chat.streamInspectorTruncated', { n: STREAM_FRAME_RENDER_CAP })}
              </Text>
            ) : null
          }
        />
      </View>
    </BottomPops>
  )
}

function FrameRow({
  frame,
  t,
  expanded,
  onToggle,
  onCopy,
}: {
  frame: RawStreamFrame
  t: TFunction
  expanded: boolean
  onToggle: () => void
  onCopy: () => void
}) {
  return (
    <View style={styles.frame}>
      <Tappable
        style={styles.frameHead}
        onPress={onToggle}
        accessibilityRole="button"
        accessibilityLabel={t(
          expanded ? 'chat.streamInspectorCollapse' : 'chat.streamInspectorExpand',
        )}
      >
        <Text style={styles.seq}>#{frame.seq}</Text>
        <Text style={styles.time}>{(frame.atMs / 1000).toFixed(2)}s</Text>
        <Text style={styles.kind} numberOfLines={1}>
          {frame.kind}
        </Text>
        <Text style={styles.bytes}>{frame.bytes}B</Text>
        <Text style={styles.rawPreview} numberOfLines={1}>
          {frame.raw}
        </Text>
        <Button
          variant="icon-muted"
          size="icon-3xs"
          hitSlop={6}
          onPress={(e) => {
            e.stopPropagation()
            onCopy()
          }}

          accessibilityLabel={t('chat.streamInspectorCopyOne')}
        >
          <Copy size={ICON_SIZES.sm} color={tokens.text.secondary} />
        </Button>
      </Tappable>
      {expanded ? (
        <Text style={styles.rawFull}>{formatStreamFrameRawPreview(frame.raw)}</Text>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  // 底色/圆角/投影/限高由 BottomPops 底座统一提供(showHeader=false + scroll=false + nearFull);
  // 本件只保留内容内边距与满高布局,让 FlatList 在底座封顶高度内自己滚。
  sheet: {
    flex: 1,
    paddingHorizontal: rnSpacing.md,
    paddingTop: rnSpacing.md,
    paddingBottom: rnSpacing.lg,
  },
  header: {
    flexShrink: 0,
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: rnSpacing.sm,
    marginBottom: rnSpacing.sm,
  },
  headerText: {
    flex: 1,
    gap: rnSpacing.xs,
  },
  title: {
    fontSize: rnType.title.size,
    fontWeight: FONT_WEIGHTS.semibold,
    color: tokens.text.primary,
  },
  subtitle: {
    fontSize: rnType.caption.size,
    lineHeight: rnType.caption.lineHeight,
    color: tokens.text.secondary,
  },
  controls: {
    gap: rnSpacing.sm,
    marginBottom: rnSpacing.sm,
  },
  actionRow: {
    flexDirection: 'row',
    gap: rnSpacing.xs,
  },
  action: {
    gap: rnSpacing.xs,
  },
  actionText: {
    fontSize: rnType.caption.size,
    lineHeight: rnType.caption.lineHeight,
    color: tokens.text.primary,
  },
  actionStopText: {
    color: tokens.danger.deepText,
  },
  count: {
    fontSize: rnType.caption.size,
    color: tokens.text.secondary,
  },
  listContent: {
    paddingBottom: rnSpacing.sm,
  },
  list: {
    flex: 1,
  },
  frame: {
    marginBottom: rnSpacing.xs,
    borderRadius: rnRadiusFor.control,
    backgroundColor: 'transparent',
    borderWidth: STROKE_WIDTH.hairline,
    borderColor: tokens.line.container,
  },
  frameHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rnSpacing.xs,
    paddingHorizontal: rnSpacing.xs,
    paddingVertical: rnSpacing.xs,
  },
  seq: {
    width: rnSpacing['2xs'] * 23,
    fontSize: rnType.caption.size,
    lineHeight: rnType.caption.lineHeight,
    color: tokens.text.secondary,
  },
  time: {
    width: rnSpacing['5xl'],
    fontSize: rnType.caption.size,
    color: tokens.text.secondary,
  },
  kind: {
    width: rnSpacing['2xs'] * 39,
    fontSize: rnType.caption.size,
    fontWeight: FONT_WEIGHTS.medium,
    color: tokens.brandAccent.deep,
  },
  bytes: {
    width: rnSpacing['2xs'] * 21,
    fontSize: rnType.caption.size,
    lineHeight: rnType.caption.lineHeight,
    color: tokens.text.secondary,
  },
  rawPreview: {
    flex: 1,
    fontSize: rnType.caption.size,
    color: tokens.text.secondary,
  },
  rawFull: {
    marginHorizontal: rnSpacing.xs,
    marginBottom: rnSpacing.xs,
    padding: rnSpacing.xs,
    borderRadius: rnRadiusFor.control,
    backgroundColor: tokens.surface.card,
    fontSize: rnType.caption.size,
    lineHeight: rnType.caption.lineHeight,
    color: tokens.text.primary,
  },
  footerNote: {
    paddingVertical: rnSpacing.xs,
    textAlign: 'center',
    fontSize: rnType.caption.size,
    color: tokens.text.secondary,
  },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠