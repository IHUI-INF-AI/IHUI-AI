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
import { useEffect, useMemo, useState } from 'react'
import { FlatList, Modal, ScrollView, Share, StyleSheet, Text, View } from 'react-native'
import Clipboard from '@react-native-clipboard/clipboard'
import { FONT_WEIGHTS, rnRadiusFor, rnSpacing, rnType } from '@ihui/design-tokens'
import {
  clearStreamFrames,
  countStreamFrames,
  exportStreamFramesJsonl,
  getStreamFrames,
  isStreamFrameCaptureOn,
  setStreamFrameCapture,
  type RawStreamFrame,
} from '@ihui/api-client'
import { Copy, Download, Play, Square, Trash2, X } from 'lucide-react-native'
import { Tappable } from '@ihui/ui-native'
import type { TFunction } from '@ihui/types'
import { DIALOG_HEIGHT_RATIOS } from '../../lib/dialog-geometry'
import { useDialogHeightStyle } from '../../lib/use-dialog-height'
import { tokens } from '../../theme/active-tokens'

const RENDER_CAP = 300
const RAW_PREVIEW_CAP = 2000

export type StreamInspectorToast = (
  message: string,
  type?: 'info' | 'success' | 'warning' | 'error',
) => void

export interface StreamInspectorSheetProps {
  visible: boolean
  t: TFunction
  onClose: () => void
  onToast?: StreamInspectorToast
}

export function StreamInspectorSheet({ visible, t, onClose, onToast }: StreamInspectorSheetProps) {
  const [on, setOn] = useState(false)
  const [frames, setFrames] = useState<readonly RawStreamFrame[]>([])
  const [total, setTotal] = useState(0)
  const [kindFilter, setKindFilter] = useState('')
  const [expandedSeq, setExpandedSeq] = useState<number | null>(null)
  // 有滚动列表的弹层:固定高度 + 上限配对,给 FlatList/ScrollView 确定测量边界。
  const dialogHeightStyle = useDialogHeightStyle(DIALOG_HEIGHT_RATIOS.extraTall)

  useEffect(() => {
    if (!visible) return
    const initial = isStreamFrameCaptureOn()
    setOn(initial)
    setFrames(getStreamFrames())
    setTotal(countStreamFrames())
    return () => setStreamFrameCapture(false)
  }, [visible])

  useEffect(() => {
    if (!visible || !on) return
    const pull = () => {
      setFrames(getStreamFrames())
      setTotal(countStreamFrames())
    }
    pull()
    const timer = setInterval(pull, 500)
    return () => clearInterval(timer)
  }, [visible, on])

  const kinds = useMemo(() => {
    const set = new Set<string>()
    for (const frame of frames) set.add(frame.kind)
    return Array.from(set).sort()
  }, [frames])

  const visibleFrames = useMemo(() => {
    const filtered = kindFilter ? frames.filter((frame) => frame.kind === kindFilter) : frames
    return filtered.slice(-RENDER_CAP)
  }, [frames, kindFilter])

  const toggle = () => {
    const next = !isStreamFrameCaptureOn()
    setStreamFrameCapture(next)
    setOn(next)
    if (!next) {
      setFrames(getStreamFrames())
      setTotal(countStreamFrames())
    }
  }

  const handleClear = () => {
    clearStreamFrames()
    setFrames([])
    setTotal(0)
    setKindFilter('')
    setExpandedSeq(null)
  }

  const handleCopy = (frame: RawStreamFrame) => {
    try {
      Clipboard.setString(frame.raw)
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
    void Share.share({ message: text, title: 'ihui-sse-frames.jsonl' })
      .then(() => onToast?.(t('chat.streamInspectorExported'), 'success'))
      .catch(() => onToast?.(t('chat.streamInspectorExportFailed'), 'error'))
  }

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={[styles.sheet, dialogHeightStyle]}>
          <View style={styles.header}>
            <View style={styles.headerText}>
              <Text style={styles.title}>{t('chat.streamInspectorTitle')}</Text>
              <Text style={styles.subtitle}>{t('chat.streamInspectorSubtitle')}</Text>
            </View>
            <Tappable
              hitSlop={8}
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel={t('common.close')}
            >
              <X size={rnType.title.size} color={tokens.text.medium} />
            </Tappable>
          </View>

          <FlatList
            style={styles.list}
            data={visibleFrames}
            keyExtractor={(item) => String(item.seq)}
            contentContainerStyle={styles.listContent}
            ListHeaderComponent={
              <View style={styles.controls}>
                <View style={styles.actionRow}>
                  <Tappable
                    style={[styles.action, on && styles.actionStop]}
                    onPress={toggle}
                    accessibilityRole="button"
                  >
                    {on ? (
                      <Square size={14} color={tokens.danger.deepText} />
                    ) : (
                      <Play size={14} color={tokens.text.primary} />
                    )}
                    <Text style={[styles.actionText, on && styles.actionStopText]}>
                      {t(on ? 'chat.streamInspectorStop' : 'chat.streamInspectorStart')}
                    </Text>
                  </Tappable>
                  <Tappable style={styles.action} onPress={handleExport} accessibilityRole="button">
                    <Download size={14} color={tokens.text.primary} />
                    <Text style={styles.actionText}>{t('chat.streamInspectorExport')}</Text>
                  </Tappable>
                  <Tappable style={styles.action} onPress={handleClear} accessibilityRole="button">
                    <Trash2 size={14} color={tokens.text.primary} />
                    <Text style={styles.actionText}>{t('chat.streamInspectorClear')}</Text>
                  </Tappable>
                </View>

                <Text style={styles.count}>
                  {t('chat.streamInspectorCount', {
                    total,
                    shown: visibleFrames.length,
                  })}
                </Text>

                {/* // sheet-flex-ok: 横向筛选条,固定 chrome,不参与纵向高度分配 */}
                <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                  <View style={styles.chips}>
                    <FilterChip
                      label={t('chat.streamInspectorFilterAll')}
                      active={!kindFilter}
                      onPress={() => setKindFilter('')}
                    />
                    {kinds.map((kind) => (
                      <FilterChip
                        key={kind}
                        label={kind}
                        active={kindFilter === kind}
                        onPress={() => setKindFilter(kind)}
                      />
                    ))}
                  </View>
                </ScrollView>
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
              <Text style={styles.empty}>
                {on ? t('chat.streamInspectorWaiting') : t('chat.streamInspectorHint')}
              </Text>
            }
            ListFooterComponent={
              total > RENDER_CAP ? (
                <Text style={styles.footerNote}>
                  {t('chat.streamInspectorTruncated', { n: RENDER_CAP })}
                </Text>
              ) : null
            }
          />
        </View>
      </View>
    </Modal>
  )
}

function FilterChip({
  label,
  active,
  onPress,
}: {
  label: string
  active: boolean
  onPress: () => void
}) {
  return (
    <Tappable
      style={[styles.chip, active && styles.chipActive]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
    >
      <Text style={[styles.chipText, active && styles.chipTextActive]} numberOfLines={1}>
        {label}
      </Text>
    </Tappable>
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
        <Tappable
          hitSlop={6}
          onPress={(e) => {
            e.stopPropagation()
            onCopy()
          }}
          accessibilityRole="button"
          accessibilityLabel={t('chat.streamInspectorCopyOne')}
        >
          <Copy size={12} color={tokens.text.secondary} />
        </Tappable>
      </Tappable>
      {expanded ? (
        <Text style={styles.rawFull}>
          {frame.raw.length > RAW_PREVIEW_CAP
            ? `${frame.raw.slice(0, RAW_PREVIEW_CAP)}…`
            : frame.raw}
        </Text>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: tokens.overlay.modal,
  },
  sheet: {
    maxHeight: undefined,
    backgroundColor: tokens.surface.card,
    borderTopLeftRadius: rnRadiusFor.panel,
    borderTopRightRadius: rnRadiusFor.panel,
    paddingHorizontal: rnSpacing.md,
    paddingTop: rnSpacing.md,
    paddingBottom: rnSpacing.lg,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: rnSpacing.sm,
    marginBottom: rnSpacing.sm,
    flexShrink: 0,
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
    flexDirection: 'row',
    alignItems: 'center',
    gap: rnSpacing.xs,
    paddingHorizontal: rnSpacing.sm,
    paddingVertical: rnSpacing.xs,
    borderRadius: rnRadiusFor.control,
    backgroundColor: tokens.surface.muted,
  },
  actionStop: {
    backgroundColor: tokens.danger.light,
  },
  actionText: {
    fontSize: rnType.caption.size,
    color: tokens.text.primary,
  },
  actionStopText: {
    color: tokens.danger.deepText,
  },
  count: {
    fontSize: rnType.caption.size,
    color: tokens.text.secondary,
  },
  chips: {
    flexDirection: 'row',
    gap: rnSpacing.xs,
  },
  chip: {
    paddingHorizontal: rnSpacing.sm,
    paddingVertical: 4,
    borderRadius: rnRadiusFor.chip,
    backgroundColor: tokens.surface.muted,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: tokens.border.light,
  },
  chipActive: {
    backgroundColor: tokens.brandAccent.light,
    borderColor: tokens.brandAccent.deep,
  },
  chipText: {
    maxWidth: 140,
    fontSize: rnType.caption.size,
    color: tokens.text.secondary,
  },
  chipTextActive: {
    color: tokens.brandAccent.deep,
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
    backgroundColor: tokens.surface.muted,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: tokens.border.light,
  },
  frameHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rnSpacing.xs,
    paddingHorizontal: rnSpacing.xs,
    paddingVertical: rnSpacing.xs,
  },
  seq: {
    width: 46,
    fontSize: rnType.caption.size,
    color: tokens.text.secondary,
  },
  time: {
    width: 48,
    fontSize: rnType.caption.size,
    color: tokens.text.secondary,
  },
  kind: {
    width: 78,
    fontSize: rnType.caption.size,
    fontWeight: FONT_WEIGHTS.medium,
    color: tokens.brandAccent.deep,
  },
  bytes: {
    width: 42,
    fontSize: rnType.caption.size,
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
  empty: {
    paddingVertical: rnSpacing.xl,
    textAlign: 'center',
    fontSize: rnType.bodySm.size,
    color: tokens.text.secondary,
  },
  footerNote: {
    paddingVertical: rnSpacing.xs,
    textAlign: 'center',
    fontSize: rnType.caption.size,
    color: tokens.text.secondary,
  },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
