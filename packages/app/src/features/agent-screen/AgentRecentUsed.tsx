// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * AgentRecentUsed — 「最近使用」智能体横向滚动段(跨端共享)
 *
 * 单源化来源:小程序 pages/community 的 RecentAgents 与 mobile-rn components/RecentAgents。
 * 两端各写一遍的标题 + 头像卡 + 横向滚动在此收口;导航/登录/付费拦截仍由各端 onItemClick 负责。
 */

import { useMemo, useState } from 'react'
import {
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native'
import { FONT_WEIGHTS, rnRadius, rnSpacing, rnType } from '@ihui/design-tokens'
import type { AgentRecentUsedProps } from '@ihui/types'

import { getTokens, type AppThemeMode } from '../../theme/tokens'

import { AppImage, Tappable } from '@ihui/ui-native'
export type { AgentHomeItem, AgentRecentUsedProps } from '@ihui/types'

/**
 * 头像首字兜底(2026-12-12 立,与 AgentMyApps 同口径):跳过开头的「[」「【」「(」等符号,
 * 取第一个中文/字母/数字,避免以括号开头的智能体名渲染成"乱码占位"。
 */
function avatarInitial(name: string): string {
  const matched = name.trim().match(/[\u4e00-\u9fa5A-Za-z0-9]/)
  return matched ? matched[0].toUpperCase() : '?'
}

export function AgentRecentUsed({
  items,
  title,
  onItemClick,
  colorScheme,
  defaultAvatar,
}: AgentRecentUsedProps) {
  const { fontScale, width, height } = useWindowDimensions()
  /** 2× 字号:卡片若仍按 1× 的 60dp 最小宽,12 字标题会压成「[图]书...」;撑到 160dp 两行。 */
  const largeText = fontScale >= 1.5
  /**
   * 2026-12-10 横屏改版(真机实拍):App 强制横屏,屏高只有约 300dp —— 竖排卡(头像在上、
   * 名字在下,卡高约 100dp)下半截被底部 TabBar 压住,首屏读成「5 个灰空块」。
   * 真机 dump 证明名字与头像都在:文字被胶囊盖住而已。横屏改横排卡(头像在左、名字在右,
   * 卡高约 56dp),名字与头像同屏可见,不再压到胶囊。web 不参与(浏览器窗口宽高不代表设备朝向)。
   */
  const horizontal = Platform.OS !== 'web' && width > height
  const styles = useMemo(() => createStyles(colorScheme), [colorScheme])
  /** 头像加载失败的卡片键集合 —— 失败后落回首字母,不留纯色块 */
  const [failedKeys, setFailedKeys] = useState<Record<string, boolean>>({})
  if (!items || items.length === 0) return null

  return (
    <View style={styles.container}>
      <Text style={styles.title}>{title}</Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.scroll}
      >
        {items.map((item, index) => {
          const name = item.agentName || item.name || ''
          const avatar = item.agentAvatar || item.avatar || defaultAvatar || undefined
          const key = item.agentId ?? item.id ?? `${index}-${name}`
          return (
            <Tappable
              key={key}
              style={[
                styles.item,
                largeText && styles.itemLarge,
                horizontal && styles.itemHorizontal,
              ]}
              onPress={() => onItemClick(item, index)}
              accessibilityRole="button"
              accessibilityLabel={name}
            >
              {avatar && !failedKeys[key] ? (
                <AppImage
                  source={{ uri: avatar }}
                  style={styles.avatar}
                  // 头像加载失败要落到首字母,不能留一块纯色块 ——
                  // AppImage 的失败占位是 surface.muted,在暗档就是一块看不出来的黑方块
                  // (2026-12-11 真机实测:「最近使用」三张卡全是黑块,认不出是哪个智能体)。
                  onError={() => setFailedKeys((prev) => ({ ...prev, [key]: true }))}
                />
              ) : (
                <View style={[styles.avatar, styles.avatarFallback]}>
                  <Text style={styles.avatarText}>{avatarInitial(name)}</Text>
                </View>
              )}
              <Text
                style={[
                  styles.name,
                  largeText && styles.nameLarge,
                  horizontal && styles.nameHorizontal,
                ]}
                numberOfLines={horizontal ? 1 : 2}
              >
                {name}
              </Text>
            </Tappable>
          )
        })}
      </ScrollView>
    </View>
  )
}

function createStyles(colorScheme: AppThemeMode) {
  const tokens = getTokens(colorScheme)
  return StyleSheet.create({
    container: {
      paddingHorizontal: rnSpacing.md,
      paddingVertical: rnSpacing.sm,
    },
    title: {
      fontSize: rnType.heading.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tokens.text.primary,
      marginBottom: rnSpacing.sm,
    },
    scroll: {
      gap: rnSpacing['sm-loose'],
    },
    item: {
      alignItems: 'center',
      minWidth: 60,
      paddingVertical: rnSpacing['sm-loose'],
      paddingHorizontal: rnSpacing.xs,
      borderRadius: rnRadius.xl,
      backgroundColor: tokens.surface.muted,
    },
    /** 横屏横排卡:头像在左、名字在右,卡高压到一行可读(见组件内 horizontal 头注) */
    itemHorizontal: {
      flexDirection: 'row',
      alignItems: 'center',
      minWidth: 150,
      paddingVertical: rnSpacing['xs-loose'],
      paddingHorizontal: rnSpacing['sm-loose'],
    },
    itemLarge: {
      width: 176,
    },
    avatar: {
      width: 40,
      height: 40,
      borderRadius: rnRadius.lg,
      backgroundColor: tokens.surface.card,
    },
    avatarFallback: {
      alignItems: 'center',
      justifyContent: 'center',
    },
    avatarText: {
      fontSize: rnType.body.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tokens.text.primary,
    },
    name: {
      marginTop: rnSpacing['xs-loose'],
      maxWidth: 160,
      fontSize: rnType.label.size,
      color: tokens.text.secondary,
      textAlign: 'center',
    },
    /** 横排卡的名字:左侧起排、与头像同一行 */
    nameHorizontal: {
      marginTop: 0,
      marginLeft: rnSpacing.sm,
      maxWidth: 120,
      textAlign: 'left',
    },
    nameLarge: {
      width: 160,
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
