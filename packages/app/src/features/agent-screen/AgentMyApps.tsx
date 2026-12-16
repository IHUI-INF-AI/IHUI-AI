// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * AgentMyApps — 「我的AI APP」横向滚动段 + 我的AI员工入口(跨端共享)
 *
 * 单源化来源:小程序 pages/community 的 MyAgents 与 mobile-rn components/MyAgents。
 * 两端各写一遍的标题 + 入口 + 头像卡 + 空态在此收口;导航/登录/付费拦截仍由各端 onItemClick 负责。
 */

import { useMemo, useState } from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { FONT_WEIGHTS, rnSpacing, rnType, rnRadiusFor } from '@ihui/design-tokens'

/** bare 档裸图标尺寸:与完整档 EMPTY_ICON_PX(32)同档,不另造数字。 */
const EMPTY_BARE_ICON_PX = 32
import { avatarInitial, stripTypePrefix } from '@ihui/shared'
import type { AgentMyAppsProps } from '@ihui/types'

import { getTokens, type AppThemeMode } from '../../theme/tokens'
import { SectionHeader } from '../../components/SectionHeader'
import { EmptyState } from '../../components/ScreenStates'

import { Bot } from 'lucide-react-native'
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
  /** 头像加载失败的卡片键集合 —— 失败后落回首字母,不留空白块 */
  const [failedKeys, setFailedKeys] = useState<Record<string, boolean>>({})
  // 图标以「元素」形式传入(而非组件类型):EmptyState 的 icon 两条渲染路径里,组件类型依赖
  // resolveEmptyIcon 的 typeof 判定,release(hermes)下判定失手就会把 forwardRef 对象当
  // React child 渲染,直接白屏崩溃(Build 30000152 实机复现)。传元素走 isValidElement 分支,零歧义。
  const emptyIcon = useMemo(
    () => (
      <Bot
        size={EMPTY_BARE_ICON_PX}
        color={getTokens(colorScheme).text.medium}
        strokeWidth={1.75}
      />
    ),
    [colorScheme],
  )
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
            const rawName = item.agentName || item.name || ''
            const name = stripTypePrefix(rawName)
            const avatar = item.agentAvatar || item.avatar || defaultAvatar || undefined
            const key = item.agentId || item.name || `${index}-${name}`
            return (
              <Tappable
                key={key}
                style={styles.item}
                onPress={() => onItemClick(item, index)}
                accessibilityRole="button"
                accessibilityLabel={rawName}
              >
                {/*
                  首字母恒画在底层、头像图铺在上面(与「最近使用」同构,2026-12-16 收口):
                  图能出来就整块盖住;出不来时 RN 既不画像素、也不一定触发 onError,
                  这种「画了但没像素」的情况自然露出首字母,不会再只剩一块空白色块。
                  加载失败(AppImage 会换成 surface.muted 占位块,颜色恰好等于卡片底色,
                  会把首字完全盖住,2026-12-16 真机实拍)时用 failedKeys 卸载图片层,落回首字母。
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
                <Text style={styles.name} numberOfLines={2}>
                  {name}
                </Text>
              </Tappable>
            )
          })
        ) : (
          // 2026-12-15:空态收编到共享 EmptyState 极简档(行内紧凑文案唯一出口)——
          // 此前是本文件自绘的 emptyItem/emptyText,字号与色调各自一套,和全站空态不同源。
          // 2026-12-15 二次调整(真机实拍):原 bare 无图标、上下零留白,首屏只剩一行左对齐灰字,
          // 「我的 AI APP」段看上去像漏渲染。改为 bare + Bot 图标(竖排)+ sm 留白,
          // 空态由 scrollEmpty 的水平居中承接,不再靠 paddingTop/paddingBottom 硬撑。
          <EmptyState
            bare
            bareSize="body"
            barePadding="sm"
            icon={emptyIcon}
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
      // 2026-12-15:横向 ScrollView 里 flexGrow:1 撑的是「宽度」不是高度,不会重演那次 200px;
      // 这里正是靠它把「图标 + 一行文案」的小空态水平居中,取代原先贴左的秃文字。
      flexGrow: 1,
      justifyContent: 'center',
      // 空态留白只由 barePadding(sm) 一处给,叠加 scroll 的 paddingTop/Bottom 会变双层。
      paddingTop: rnSpacing.none,
      paddingBottom: rnSpacing.none,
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
      fontSize: rnType.label.size,
      color: tokens.text.secondary,
      textAlign: 'center',
      maxWidth: 160,
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
