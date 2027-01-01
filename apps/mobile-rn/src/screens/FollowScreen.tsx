// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
// i18n-content-exempt-file: 多语言常量数据定义(label/title/description等选项值,内容体系定为中文单语,产品决策2026-11-15) until 2027-05-31

import { useCallback, useState } from 'react'
import { appAlert } from '../components/BottomPops'
import { useNavigation } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { getFans, getFollowing } from '@ihui/api-client'
import { FollowScreen as SharedFollowScreen } from '@ihui/rn-app'
import type { FollowTab, FollowUserItem } from '@ihui/types'
import { resolveContentCoverUrl } from '../lib/api-asset-url'
import { unfollowUser } from '../api/social'
import { usePaginatedList, useRefreshOnFocus } from '../hooks'
import { useI18n } from '../i18n'
import { useTheme } from '../context/ThemeContext'
import type { RootStackParamList } from '../navigation/RootNavigator'
import { useHostPorts } from '../host/use-host-ports'

type NavigationProp = NativeStackNavigationProp<RootStackParamList>

const PAGE_SIZE = 20

export function FollowScreen() {
  // tab 语义(nav-B):
  // - 路由级 Follow 是 stack 屏(RN_UI_ROUTES 中 Follow.tab=false),进入走 navigate,不用 tab 端口;
  // - 屏内「关注/粉丝」是本地 tab 状态,切换走 onSelectTab,不产生 navigate;
  // - 返回属于栈行为,由 navigation.goBack() 承担。
  const { t } = useI18n()
  const { resolvedTheme } = useTheme()
  const navigation = useNavigation<NavigationProp>()
  const { onNavigate, onToast } = useHostPorts()
  const [tab, setTab] = useState<FollowTab>('following')

  const fetcher = useCallback(
    async (query: { page: number; pageSize: number }) => {
      const apiFn = tab === 'following' ? getFollowing : getFans
      const res = await apiFn(query)
      if (res.success) {
        const data = res.data
        if (!data) return { success: true as const, data: res.data }
        return {
          success: true as const,
          data: {
            ...data,
            list: (data.list ?? []).map((item) => ({
              ...item,
              avatar: item.avatar
                ? (resolveContentCoverUrl(item.avatar) ?? item.avatar)
                : item.avatar,
            })),
          },
        }
      }
      return { success: false as const, error: res.error || t('follow.loadFailed') }
    },
    [tab, t],
  )

  const { items, loading, refreshing, loadingMore, error, refresh, loadMore, removeItem } =
    usePaginatedList<FollowUserItem>(fetcher, PAGE_SIZE)
  // 回屏即重取(对齐小程序 useDidShow 的每次显示刷新):走分页 hook 的 refresh,重置分页并重载
  useRefreshOnFocus(refresh)

  const onSelectTab = (next: FollowTab) => {
    if (next === tab) return
    setTab(next)
    // fetcher 已随 tab 变化触发 usePaginatedList 的自动重取;这里再 refresh 一次
    // 调的是**上一次渲染**的闭包(绑旧 tab)⇒ 两个请求竞速,旧结果后到会覆盖新 tab 的列表。
  }

  // 取关确认弹窗:uni.showModal → RN Alert(取消/取消关注·destructive)
  const onUnfollow = (item: FollowUserItem) => {
    appAlert(t('follow.unfollowTitle'), `${item.nickname || item.username}?`, [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('follow.unfollow'),
        style: 'destructive',
        onPress: async () => {
          const res = await unfollowUser(item.id)
          if (res.success) {
            removeItem((i) => i.id === item.id)
            // 成功回执走宿主端口(与小程序 following/index.tsx 的 common.success 同口径):
            // 端内不再自建 toast 态,时长/通道都由宿主单源决定。
            onToast(t('common.success'), { kind: 'success' })
          } else {
            appAlert(t('common.failed'), res.error || t('follow.unfollowFailed'))
          }
        },
      },
    ])
  }

  return (
    <SharedFollowScreen
      t={t}
      items={items}
      activeTab={tab}
      onSelectTab={onSelectTab}
      loading={loading}
      refreshing={refreshing}
      loadingMore={loadingMore}
      error={error}
      onRefresh={refresh}
      onLoadMore={loadMore}
      onUnfollow={onUnfollow}
      onBack={() => navigation.goBack()}
      onRetry={() => {
        void refresh()
      }}
      colorScheme={resolvedTheme}
      onNavigate={onNavigate}
      onToast={onToast}
    />
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
