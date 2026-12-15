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
import { Platform, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native'
import { FONT_WEIGHTS, rnSpacing, rnSpacingFor, rnType, rnRadiusFor } from '@ihui/design-tokens'
import { avatarInitial } from '@ihui/shared'
import type { AgentRecentUsedProps } from '@ihui/types'

import { getTokens, type AppThemeMode } from '../../theme/tokens'

import { AppImage, Tappable } from '@ihui/ui-native'
export type { AgentHomeItem, AgentRecentUsedProps } from '@ihui/types'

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
  /**
   * 2026-12-15 真机 v157-apps:卡定宽 112 × 3 张 + 8×2 间隙 = 352dp,而屏宽 360 −
   * 左右页边 16×2 = 328dp ⇒ 第三张固定被右缘裁掉 24dp(「[音乐]万能音乐…」只露一半)。
   * 定宽只解决"三张参差",没解决"放不下"。改为按可用宽三等分:卡宽 = (屏宽 − 页边×2 − 间隙×2)/3,
   * 三张恰好铺满一屏、不需要横滑;2× 字号仍走 itemLarge 定宽 176 并保留横滑(字号放大后三等分装不下)。
   */
  const recentGap = rnSpacing['sm-loose']
  const recentCardWidth = Math.max(
    96,
    Math.floor((width - rnSpacingFor.pagePadX * 2 - recentGap * 2) / 3),
  )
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
          const rawName = item.agentName || item.name || ''
          const name = stripTypePrefix(rawName)
          const avatar = item.agentAvatar || item.avatar || defaultAvatar || undefined
          const key = item.agentId ?? item.id ?? `${index}-${name}`
          return (
            <Tappable
              key={key}
              style={[
                styles.item,
                horizontal ? null : { width: recentCardWidth },
                largeText && styles.itemLarge,
                horizontal && styles.itemHorizontal,
              ]}
              onPress={() => onItemClick(item, index)}
              accessibilityRole="button"
              accessibilityLabel={rawName}
            >
              {/*
                首字母**恒画在底层**:头像图能出来就整块盖住它,出不来也不会只剩一块空白色块。
                2026-12-15 真机:「最近使用」三张卡的头像位是纯白方块,首字母完全看不见 ——
                图既没渲染出来、也没触发 onError(不是加载失败,是画了但没像素),
                于是原来的「有图就不画字」分支把兜底也一起丢了。分层后两种情况都读得出是谁。
              */}
              <View style={[styles.avatar, styles.avatarFallback]}>
                <Text style={styles.avatarText}>{avatarInitial(rawName)}</Text>
                {avatar && !failedKeys[key] ? (
                  <AppImage
                    source={{ uri: avatar }}
                    style={styles.avatarImg}
                    onError={() => setFailedKeys((prev) => ({ ...prev, [key]: true }))}
                  />
                ) : null}
              </View>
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

// 任务标题会带「[视频]/[图]/[音乐]」这类类型前缀,而头像方块已经用首字表达类型;
// 标题里再重复一遍等于同一信息画两次,横滑卡只有一行宽,前缀会先吃掉可读字。
// 方块取原名(保住类型字),标题取剥后名,读屏标签仍给完整原名。
function stripTypePrefix(raw: string): string {
  const stripped = raw.replace(/^[[【][^\]】]{1,6}[\]】]\s*/, '').trim()
  return stripped || raw
}

function createStyles(colorScheme: AppThemeMode) {
  const tokens = getTokens(colorScheme)
  return StyleSheet.create({
    container: {
      // 与页头/主列表同一条横向边线
      paddingHorizontal: rnSpacingFor.pagePadX,
      // 2026-12-15 真机 v123-apps:上方卡片到「最近使用」标题只有 10dp,与其它区段 20-30dp
      // 的节奏不成比例。上留 16 / 下留 8,标题自身再压 12 到卡片,层级才立起来。
      paddingTop: rnSpacing.lg,
      paddingBottom: rnSpacing.sm,
    },
    title: {
      fontSize: rnType.heading.size,
      lineHeight: rnType.heading.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tokens.text.primary,
      marginBottom: rnSpacing.md,
    },
    scroll: {
      gap: rnSpacing['sm-loose'],
    },
    item: {
      alignItems: 'center',
      // 2026-12-15:固定 112 会三张 352dp 超出可用 328dp(第三张被裁),宽度改由组件按屏宽
      // 三等分内联注入(见 recentCardWidth 头注);此处只留最小宽兜底,防止极端窄屏压成 0。
      minWidth: 96,
      paddingVertical: rnSpacing['sm-loose'],
      paddingHorizontal: rnSpacing.xs,
      borderRadius: rnRadiusFor.panel,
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
      borderRadius: rnRadiusFor.card,
      backgroundColor: tokens.surface.card,
    },
    avatarFallback: {
      alignItems: 'center',
      justifyContent: 'center',
      overflow: 'hidden',
    },
    /** 盖在首字母上的头像图:铺满容器(不吃盒形,宽高/圆角交给底层容器) */
    avatarImg: {
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      borderRadius: rnRadiusFor.card,
    },
    avatarText: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tokens.text.primary,
    },
    name: {
      marginTop: rnSpacing['xs-loose'],
      // 2026-12-15:卡已定宽 112,文字却还按 160 的 maxWidth 排 —— 长名下第二行超出卡宽,
      // 被父容器裁成半个字(真机 v135-apps 第三张「智汇 AI」)。改成撑满卡内宽,交给省略号收口。
      width: '100%',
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
