// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * AI 总管 RN 附件条（对齐 Web `WebMasterComposer` 的附件 chip 区，2026-12-23）。
 * 只做展示与回传点击，不持有队列状态（状态唯一源 = useMasterAttachments）。
 */
import { Image as ImageIcon, FileText, RefreshCw, X } from 'lucide-react-native'
import { StyleSheet, Text, View } from 'react-native'
import { Button } from '@ihui/ui-native'
import {
  ICON_SIZES,
  STROKE_WIDTH,
  rnRadiusFor,
  rnSpacing,
  rnSpacingFor,
  rnType,
} from '@ihui/design-tokens'
import { tokens } from '../../theme/active-tokens'
import { useI18n } from '../../i18n'
import { masterAttachmentText as mat } from './master-attachment-text'
import type { MasterAttachmentItem } from '../../hooks/use-master-attachments'

export interface MasterAttachmentBarProps {
  items: readonly MasterAttachmentItem[]
  onRetry: (id: string) => void
  onRemove: (id: string) => void
}

export function MasterAttachmentBar({ items, onRetry, onRemove }: MasterAttachmentBarProps) {
  const { locale } = useI18n()
  if (items.length === 0) return null

  return (
    <View style={styles.row} testID="master-attachment-bar">
      {items.map((item) => {
        const isImage = (item.mimeType ?? '').toLowerCase().startsWith('image/')
        const stateText =
          item.uploadState === 'uploading'
            ? mat(locale, 'uploading')
            : item.uploadState === 'error'
              ? item.error
                ? `${mat(locale, 'failed')}：${item.error}`
                : mat(locale, 'failed')
              : ''
        return (
          <View
            key={item.id}
            style={[
              styles.chip,
              {
                backgroundColor: tokens.surface.muted,
                borderColor: tokens.line.container,
                borderWidth: STROKE_WIDTH.base,
              },
            ]}
          >
            {isImage ? (
              <ImageIcon size={ICON_SIZES.md} color={tokens.text.secondary} />
            ) : (
              <FileText size={ICON_SIZES.md} color={tokens.text.secondary} />
            )}
            <View style={styles.textCol}>
              <Text numberOfLines={1} style={[styles.name, { color: tokens.text.primary }]}>
                {item.name}
              </Text>
              {stateText ? (
                <Text
                  numberOfLines={1}
                  style={[
                    styles.state,
                    {
                      color:
                        item.uploadState === 'error' ? tokens.danger.DEFAULT : tokens.text.tertiary,
                    },
                  ]}
                >
                  {stateText}
                </Text>
              ) : null}
            </View>
            {item.uploadState === 'error' ? (
              <Button
                variant="icon-muted"
                size="icon-xs"
                onPress={() => onRetry(item.id)}
                accessibilityLabel={mat(locale, 'retry')}
                hitSlop={8}
                style={styles.iconBtn}
              >
                <RefreshCw size={ICON_SIZES.md} color={tokens.text.secondary} />
              </Button>
            ) : null}
            <Button
              variant="icon-muted"
              size="icon-xs"
              onPress={() => onRemove(item.id)}
              accessibilityLabel={mat(locale, 'remove')}
              hitSlop={8}
              style={styles.iconBtn}
            >
              <X size={ICON_SIZES.md} color={tokens.text.secondary} />
            </Button>
          </View>
        )
      })}
    </View>
  )
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: rnSpacing.xs,
    paddingHorizontal: rnSpacingFor.pagePadX,
    paddingTop: rnSpacing.xs,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rnSpacing.xs,
    maxWidth: '100%',
    paddingHorizontal: rnSpacing.sm,
    paddingVertical: rnSpacing.xs,
    borderRadius: rnRadiusFor.chip,
  },
  textCol: {
    flexShrink: 1,
    minWidth: rnSpacing.none,
  },
  name: {
    fontSize: rnType.bodySm.size,
    lineHeight: rnType.bodySm.lineHeight,
  },
  state: {
    fontSize: rnType.caption.size,
    lineHeight: rnType.caption.lineHeight,
  },
  iconBtn: {
    padding: 0,
  },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
