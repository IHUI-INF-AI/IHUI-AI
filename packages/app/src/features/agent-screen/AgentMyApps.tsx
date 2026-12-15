// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * AgentMyApps — 「我的AI APP」横向滚动段 + 我的AI员工入口(跨端共享)
 *
 * 单源化来源:小程序 pages/community 的 MyAgents 与 mobile-rn components/MyAgents。
 * 两端各写一遍的标题 + 入口 + 头像卡 + 空态在此收口;导航/登录/付费拦截仍由各端 onItemClick 负责。
 */

import { useMemo } from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { FONT_WEIGHTS, rnSpacing, rnType, rnRadiusFor } from '@ihui/design-tokens'
import { avatarInitial } from '@ihui/shared'
import type { AgentMyAppsProps } from '@ihui/types'

import { getTokens, type AppThemeMode } from '../../theme/tokens'
import { SectionHeader } from '../../components/SectionHeader'
import { EmptyState } from '../../components/ScreenStates'

import { AppImage, Tappable } from '@ihui/ui-native'
export type { AgentHomeItem, AgentMyAppsProps } from '@ihui/types'

export function AgentMyApps({
  items,
  title,
  moreText,
  onItemClick,
  onMore,
  showMore,
  colorScheme,
  defaultAvatar,
  emptyText,
}: AgentMyAppsProps) {
  const styles = useMemo(() => createStyles(colorScheme), [colorScheme])
  const list = items && items.length > 0 ? items : null
  if (!list && emptyText === null) return null

  return (
    <View style={styles.container}>
      <SectionHeader
        title={title}
        moreText={moreText}
        onMore={onMore}
        showMore={showMore}
        colorScheme={colorScheme}
        style={styles.header}
      />
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={[styles.scroll, list ? null : styles.scrollEmpty]}
      >
        {list ? (
          list.map((item, index) => {
            const name = item.agentName || item.name || ''
            const avatar = item.agentAvatar || item.avatar || defaultAvatar || undefined
            const key = item.agentId || item.name || `${index}-${name}`
            return (
              <Tappable
                key={key}
                style={styles.item}
                onPress={() => onItemClick(item, index)}
                accessibilityRole="button"
                accessibilityLabel={name}
              >
                {avatar ? (
                  <AppImage source={{ uri: avatar }} style={styles.avatar} />
                ) : (
                  <View style={[styles.avatar, styles.avatarFallback]}>
                    <Text style={styles.avatarText}>{avatarInitial(name)}</Text>
                  </View>
                )}
                <Text style={styles.name} numberOfLines={2}>
                  {name}
                </Text>
              </Tappable>
            )
          })
        ) : (
          // 2026-12-15:空态收编到共享 EmptyState 极简档(行内紧凑文案唯一出口)——
          // 此前是本文件自绘的 emptyItem/emptyText,字号与色调各自一套,和全站空态不同源。
          // barePadding="none":上下留白由 scroll 的 paddingTop/paddingBottom 承担,避免双层叠加。
          <EmptyState
            bare
            bareSize="body"
            barePadding="none"
            colorScheme={colorScheme}
            title={emptyText ?? ''}
          />
        )}
      </ScrollView>
    </View>
  )
}

function createStyles(colorScheme: AppThemeMode) {
  const tokens = getTokens(colorScheme)
  return StyleSheet.create({
    container: {
      paddingHorizontal: rnSpacing.none,
      marginBottom: rnSpacing.none,
    },
    header: {
      // 水平留白由宿主 sectionWrap 统一承担,避免 16+16 叠成 32
      paddingHorizontal: 0,
    },
    scroll: {
      flexDirection: 'row',
      // 同上:首项边线由宿主给,这里只留项间距(见 item.marginRight)
      paddingHorizontal: 0,
      paddingTop: rnSpacing['xs-loose'],
      paddingBottom: rnSpacing['2xs'],
    },
    scrollEmpty: {
      // 2026-11-26:此前 flexGrow:1 + emptyItem 的 paddingVertical 5xl 叠加,空态被撑成
      // 约 200px 的空白区(实拍「我的 AI APP」段:只有一行「暂无智能体」,上下全空,
      // 把「智能体/模型选择」那排 tab 顶到下一屏)。空态只需一行,不参与纵向伸展。
      justifyContent: 'center',
    },
    item: {
      alignItems: 'center',
      minWidth: 60,
      // 左侧由 scroll 的页面留白承担,这里只留项间距
      marginRight: rnSpacing.xs,
      paddingVertical: rnSpacing['sm-loose'],
      paddingHorizontal: rnSpacing.xs,
      borderRadius: rnRadiusFor.panel,
      backgroundColor: tokens.surface.muted,
    },
    avatar: {
      width: 40,
      height: 40,
      borderRadius: rnRadiusFor.card,
      marginBottom: rnSpacing['xs-loose'],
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
      fontSize: rnType.label.size,
      color: tokens.text.secondary,
      textAlign: 'center',
      maxWidth: 160,
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
