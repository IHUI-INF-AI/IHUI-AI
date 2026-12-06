// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type { ComponentProps } from 'react'
import { StyleSheet } from 'react-native'
import { Pressable, Text, View, useColorScheme } from './rn'
import { getRnTokens, rnRadius } from '@ihui/design-tokens'
import {
  TABS_LIST_HEIGHT_PX,
  TABS_LIST_PADDING_PX,
  TABS_LIST_RADIUS_TIER,
  TABS_TRIGGER_FONT_SIZE_PX,
  TABS_TRIGGER_PADDING_Y_PX,
  TABS_TRIGGER_RADIUS_TIER,
} from '@ihui/shared/ui/tabs-spec'

export interface TabItem {
  value: string
  label: string
}

export interface TabsProps extends Omit<ComponentProps<typeof View>, 'children'> {
  tabs: TabItem[]
  value?: string
  onChange?: (value: string) => void
}

export function Tabs({ tabs, value, onChange, className, style, ...props }: TabsProps) {
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light'
  const tk = getRnTokens(scheme)
  return (
    <View
      className={className}
      style={[
        styles.list,
        {
          height: TABS_LIST_HEIGHT_PX,
          padding: TABS_LIST_PADDING_PX,
          borderRadius: rnRadius[TABS_LIST_RADIUS_TIER],
          backgroundColor: tk.surface.muted,
        },
        style,
      ]}
      accessibilityRole="tablist"
      {...props}
    >
      {tabs.map((tab) => {
        const active = tab.value === value
        return (
          <Pressable
            key={tab.value}
            onPress={() => onChange?.(tab.value)}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            className="flex-1"
            style={styles.trigger}
          >
            {/* 选中面层单独用原生 View 承载：className 与 inline style 混在 Pressable 上时，
                cssInterop 会把数组里的背景色丢掉，真机上两个 tab 看起来一模一样。 */}
            <View
              style={[
                styles.triggerFace,
                {
                  borderRadius: rnRadius[TABS_TRIGGER_RADIUS_TIER],
                  paddingVertical: TABS_TRIGGER_PADDING_Y_PX,
                },
                active && {
                  backgroundColor: scheme === 'dark' ? tk.surface.dark : tk.surface.card,
                },
              ]}
            >
              <Text
                style={[
                  styles.label,
                  {
                    fontSize: TABS_TRIGGER_FONT_SIZE_PX,
                    color: active ? tk.text.primary : tk.text.secondary,
                  },
                ]}
              >
                {tab.label}
              </Text>
            </View>
          </Pressable>
        )
      })}
    </View>
  )
}

const styles = StyleSheet.create({
  list: {
    flexDirection: 'row',
  },
  trigger: {
    flex: 1,
  },
  triggerFace: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    fontWeight: '500',
  },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
