// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * LiveScreen 直播列表页(mobile-rn 端 wrapper)
 *
 * 对齐历史项目 pagesA/live-streaming/index.vue 直播列表:
 * - 直播列表由共享组件 SharedLiveScreen 承载
 * - 入口:首页 onNavigateLives → Main LiveMain
 * - 直播非原项目 5 主 Tab:底部 TabBar 常驻无高亮,可切换主 Tab(对齐原内容页底部导航)
 */
import { useCallback, useRef, useState } from 'react'
import { useTheme } from '../context/ThemeContext'
import { StyleSheet, View, type ViewStyle } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useNavigation } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { getLiveList, type Live } from '@ihui/api-client'
import { apiFailureToText } from '@ihui/shared/utils'
import { usePaginatedList } from '@ihui/shared/hooks/use-paginated-list'
import {
  BarHaloBlurTarget,
  LiveScreen as SharedLiveScreen,
  type LiveScreenItem,
} from '@ihui/rn-app'
import TabBar, { type TabBarKey } from '../components/TabBar'
import { navigateTabBar } from '../navigation/tab-utils'
import { tabBarScrollReserve } from '../components/TabBar.styles'
import { useI18n } from '../i18n'
import type { RootStackParamList } from '../navigation/RootNavigator'

type RootNav = NativeStackNavigationProp<RootStackParamList, 'Live'>

const PAGE_SIZE = 20

export function LiveScreen() {
  const { resolvedTheme } = useTheme()
  const { t } = useI18n()
  const navigation = useNavigation<RootNav>()
  const rootNav = navigation
  // 悬浮 TabBar 让位(2026-10-16):内容滚到底部时仍完整露在胶囊之上,可继续滚到玻璃底下
  const insets = useSafeAreaInsets()

  // 底栏透明区真背景模糊(2026-12-19 李总「底部透内容要有模糊啊」):正文整块作取样目标,
  // 底栏 TabBar 采这一块;代次只 bump 前两次,够 BlurView 绑上宿主。
  const blurRef = useRef<View | null>(null)
  const [blurVersion, setBlurVersion] = useState(0)
  const onBlurReady = useCallback(() => setBlurVersion((v) => (v < 2 ? v + 1 : v)), [])

  /**
   * 原实现两处漏:上拉连点的互斥靠 `loadingMore` state(同 tick 连点看不出变化 ⇒
   * 会并发取同一页)、触底失败 catch 里一个字都不写(用户滑到底毫无反应)。
   * 迁到 hook 后由 loadingMoreLockRef 与统一 error 兜住。
   */
  const fetchLives = useCallback(
    async ({ page, pageSize }: { page: number; pageSize: number }) => {
      const res = await getLiveList({ page, pageSize })
      if (!res.success) {
        return { success: false as const, error: apiFailureToText(res, t('live.loadFailed')) }
      }
      return { success: true as const, data: { list: res.data.list, total: res.data.total } }
    },
    [t],
  )

  const list = usePaginatedList<Live>(fetchLives, PAGE_SIZE, { dedupeBy: (item) => item.id })

  const items: LiveScreenItem[] = list.items.map((live) => ({
    id: live.id,
    title: live.title,
    lecturerName: live.lecturerName ?? undefined,
    isLive: live.isLive,
    startTime: live.startTime,
    viewCount: live.viewCount,
  }))

  /** 底部 Tab 切换(直播非主 Tab,TabBar 常驻供切换) */
  const handleTabChange = (key: TabBarKey): void => {
    navigateTabBar(navigation, key)
  }

  return (
    <View style={styles.shell}>
      <View style={{ flex: 1 }}>
        {/* 正文取样容器:底栏透明区真背景模糊采这一块(自身不含任何 halo,不会自糊) */}
        <BarHaloBlurTarget targetRef={blurRef} onReady={onBlurReady} style={styles.body}>
          <SharedLiveScreen
            t={t}
            items={items}
            loading={list.loading}
            refreshing={list.refreshing}
            error={list.error}
            onRefresh={list.refresh}
            onLoadMore={list.loadMore}
            hasMore={list.hasMore}
            loadingMore={list.loadingMore}
            onPressItem={(id) => rootNav?.navigate('LiveDetail', { id })}
            onBack={() => navigation.goBack()}
            contentBottomPadding={tabBarScrollReserve(insets.bottom)}
            colorScheme={resolvedTheme}
          />
        </BarHaloBlurTarget>
      </View>
      {/* 底部导航(直播非主 Tab,TabBar 常驻无高亮) */}
      <TabBar
        onChange={handleTabChange}
        docked
        blurTarget={blurRef}
        blurVersion={blurVersion}
      />
    </View>
  )
}

const styles = StyleSheet.create({
  shell: {
    flex: 1,
  } as ViewStyle,
  body: {
    flex: 1,
  } as ViewStyle,
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
