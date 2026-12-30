// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 「AI 总管」过程动作卡（手机端，2026-12-30）。
 *
 * 总管答话前查资料、调工具的那几步，Web 端已经在消息气泡里用工具卡逐条展示；
 * 手机端此前只压成一行工具名、看不到明细。这里折成可点开的动作卡：
 * 默认一行摘要（和原来一样），点一下展开每一步（成功/失败 + 工具名 + 耗时），再点收起。
 * 不新增文案键：沿用既有的工具显示名与「调用 N 个工具」句子。
 */
import { useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { CheckCircle2, ChevronDown, ChevronUp, Wrench, XCircle } from 'lucide-react-native'
import { getMasterToolDisplayName } from '@ihui/shared'
import type { MasterToolCallView } from '@ihui/shared/master/chat'
import { Tappable } from '@ihui/ui-native'
import { ICON_SIZES, STROKE_WIDTH, rnRadiusFor, rnSpacing, rnType } from '@ihui/design-tokens'
import type { AppThemeTokens } from '../../theme/tokens'
import { useMasterT } from './master-i18n'

export function MasterProcessActions({
  toolCalls,
  tk,
}: {
  toolCalls: readonly MasterToolCallView[]
  tk: AppThemeTokens
}) {
  const t = useMasterT()
  const [expanded, setExpanded] = useState(false)
  if (toolCalls.length === 0) return null

  const names = Array.from(
    new Set(toolCalls.map((call) => getMasterToolDisplayName(call.toolName, t))),
  )
  const summary = names.join(' · ') || t('master.messageRow.toolCalls', { count: toolCalls.length })

  return (
    <View style={styles.wrap}>
      <Tappable
        testID="master-process-actions-toggle"
        onPress={() => setExpanded((value) => !value)}
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        style={[
          styles.header,
          {
            backgroundColor: tk.surface.muted,
            borderColor: tk.line.container,
            borderWidth: STROKE_WIDTH.base,
          },
        ]}
      >
        <Wrench size={ICON_SIZES.sm} color={tk.text.secondary} />
        <Text
          numberOfLines={expanded ? 3 : 2}
          style={[styles.headerText, { color: tk.text.secondary }]}
        >
          {summary}
        </Text>
        {expanded ? (
          <ChevronUp size={ICON_SIZES.sm} color={tk.text.tertiary} />
        ) : (
          <ChevronDown size={ICON_SIZES.sm} color={tk.text.tertiary} />
        )}
      </Tappable>
      {expanded ? (
        <View
          testID="master-process-actions-list"
          style={[
            styles.list,
            {
              backgroundColor: tk.surface.muted,
              borderColor: tk.line.container,
              borderWidth: STROKE_WIDTH.base,
            },
          ]}
        >
          {toolCalls.map((call, index) => (
            <View key={call.id} testID={`master-process-step-${index}`} style={styles.step}>
              {call.isError ? (
                <XCircle size={ICON_SIZES.xs} color={tk.danger.deepText} />
              ) : (
                <CheckCircle2 size={ICON_SIZES.xs} color={tk.success.deepText} />
              )}
              <Text numberOfLines={1} style={[styles.stepName, { color: tk.text.secondary }]}>
                {getMasterToolDisplayName(call.toolName, t)}
              </Text>
              {typeof call.durationMs === 'number' && call.durationMs > 0 ? (
                <Text style={[styles.stepMeta, { color: tk.text.tertiary }]}>
                  {`${(call.durationMs / 1000).toFixed(1)}s`}
                </Text>
              ) : null}
            </View>
          ))}
        </View>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  wrap: {
    maxWidth: '86%',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rnSpacing.xs,
    paddingHorizontal: rnSpacing.sm,
    paddingVertical: rnSpacing.xs,
    borderRadius: rnRadiusFor.chip,
  },
  headerText: {
    flexShrink: 1,
    fontSize: rnType.caption.size,
    lineHeight: rnType.caption.lineHeight,
  },
  list: {
    marginTop: rnSpacing.xs,
    paddingHorizontal: rnSpacing.sm,
    paddingVertical: rnSpacing.xs,
    borderRadius: rnRadiusFor.chip,
    gap: rnSpacing.xs,
  },
  step: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rnSpacing.xs,
  },
  stepName: {
    flexShrink: 1,
    fontSize: rnType.caption.size,
    lineHeight: rnType.caption.lineHeight,
  },
  stepMeta: {
    marginLeft: 'auto',
    fontSize: rnType.caption.size,
    lineHeight: rnType.caption.lineHeight,
  },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
