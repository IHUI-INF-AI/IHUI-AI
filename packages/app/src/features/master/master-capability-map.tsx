// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 「AI 总管」能力地图说明卡（手机端 / 小程序共享屏，2026-12-30）。
 *
 * 空态只给几句短示例时，用户不知道总管还能干什么。这里挂一个默认收起的说明卡：
 * 展开后按 6 大能力主题（交付产物 / 派活组团 / 运营盘账 / 定时任务 / 记忆偏好 /
 * 追溯记录）各给一句说明 + 一条示例，点示例把整句作为消息发出。
 * 主题键与顺序复用 @ihui/shared/master/capability-map，与 Web 说明卡同一份。
 */
import { useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { ChevronDown, ChevronUp, Compass } from 'lucide-react-native'
import { MASTER_CAPABILITY_KEYS } from '@ihui/shared/master/capability-map'
import { Tappable } from '@ihui/ui-native/tappable'
import { ICON_SIZES, STROKE_WIDTH, rnRadiusFor, rnSpacing, rnType } from '@ihui/design-tokens'
import type { AppThemeTokens } from '../../theme/tokens'
import { useMasterT } from './master-i18n'

export function MasterCapabilityMap({
  tk,
  onPickPrompt,
}: {
  tk: AppThemeTokens
  onPickPrompt?: (text: string) => void
}) {
  const t = useMasterT()
  const [expanded, setExpanded] = useState(false)

  return (
    <View
      testID="master-capability-map"
      style={[
        styles.root,
        { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: tk.line.container },
      ]}
    >
      <Tappable
        testID="master-capability-map-toggle"
        onPress={() => setExpanded((value) => !value)}
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        accessibilityLabel={
          expanded ? t('masterCapability.collapse') : t('masterCapability.expand')
        }
        style={styles.toggle}
      >
        <Compass size={ICON_SIZES.xs} strokeWidth={STROKE_WIDTH.base} color={tk.text.secondary} />
        <Text style={[styles.toggleText, { color: tk.text.secondary }]}>
          {expanded ? t('masterCapability.collapse') : t('masterCapability.expand')}
        </Text>
        {expanded ? (
          <ChevronUp
            size={ICON_SIZES.xs}
            strokeWidth={STROKE_WIDTH.base}
            color={tk.text.tertiary}
          />
        ) : (
          <ChevronDown
            size={ICON_SIZES.xs}
            strokeWidth={STROKE_WIDTH.base}
            color={tk.text.tertiary}
          />
        )}
      </Tappable>

      {expanded ? (
        <View testID="master-capability-map-list" style={styles.list}>
          <Text style={[styles.hint, { color: tk.text.tertiary }]}>
            {t('masterCapability.hint')}
          </Text>
          {MASTER_CAPABILITY_KEYS.map((key) => {
            const name = t(`masterCapability.${key}.name`)
            const desc = t(`masterCapability.${key}.desc`)
            const example = t(`masterCapability.${key}.example`)
            return (
              <View
                key={key}
                style={[
                  styles.item,
                  {
                    backgroundColor: tk.surface.muted,
                    borderColor: tk.line.container,
                    borderWidth: StyleSheet.hairlineWidth,
                  },
                ]}
              >
                <Text style={[styles.name, { color: tk.text.primary }]}>{name}</Text>
                <Text style={[styles.desc, { color: tk.text.secondary }]}>{desc}</Text>
                <Tappable
                  testID={`master-capability-example-${key}`}
                  onPress={() => onPickPrompt?.(example)}
                  accessibilityRole="button"
                  accessibilityLabel={example}
                  style={styles.example}
                >
                  <Text style={[styles.exampleText, { color: tk.text.secondary }]}>
                    {`→ ${example}`}
                  </Text>
                </Tappable>
              </View>
            )
          })}
        </View>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  root: {
    marginTop: rnSpacing.xs,
    paddingTop: rnSpacing.xs,
  },
  toggle: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: rnSpacing['2xs'],
    paddingVertical: rnSpacing['2xs'],
  },
  toggleText: {
    fontSize: rnType.caption.size,
    lineHeight: rnType.caption.lineHeight,
    fontWeight: '600',
  },
  list: {
    marginTop: rnSpacing['2xs'],
    gap: rnSpacing['2xs'],
  },
  hint: {
    fontSize: rnType.badge.size,
    lineHeight: rnType.badge.lineHeight,
  },
  item: {
    borderRadius: rnRadiusFor.chip,
    paddingHorizontal: rnSpacing.sm,
    paddingVertical: rnSpacing.xs,
    gap: rnSpacing['2xs'],
  },
  name: {
    fontSize: rnType.caption.size,
    lineHeight: rnType.caption.lineHeight,
    fontWeight: '600',
  },
  desc: {
    fontSize: rnType.badge.size,
    lineHeight: rnType.badge.lineHeight,
  },
  example: {
    paddingTop: rnSpacing['2xs'],
  },
  exampleText: {
    fontSize: rnType.badge.size,
    lineHeight: rnType.badge.lineHeight,
    textDecorationLine: 'underline',
  },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
