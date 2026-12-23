// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * RankingDetailScreen 排行榜详情(mobile-rn 端 wrapper)
 *
 * 保留 RN 特定逻辑(导航/路由/Drawer),UI 委托给 @ihui/rn-app 共享组件。
 * 2026-08-21:对齐原版"列表页透传"模式(Uniapp onLoad options.data),
 * 详情数据由列表页 RankingScreen 传入完整 RankingItem(route.params.item),
 * 历史榜单 Drawer 会话改用真实 listConversations API(替代原 MOCK_HISTORY)。
 */
import { useCallback, useEffect, useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { appAlert } from '../components/BottomPops'
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { listConversations, deleteConversation, fetchApi, type ConversationDetail } from '@ihui/api-client'
import type { RootNav } from '../navigation/root-nav'
import { navigateDrawerTab } from '../navigation/tab-utils'
import { tokens } from '../theme/active-tokens'
import { useTheme } from '../context/ThemeContext'
import { RankingDetailScreen } from '@ihui/rn-app'
import { NavBar } from '../components/NavBar'
import Drawer, { type DrawerConversationItem, type DrawerTab } from '../components/Drawer'
import type { RootStackParamList } from '../navigation/RootNavigator'
import { goHomeFromRoot } from '../navigation/navigate-root'
import type { RankingItem } from '@ihui/types'
import { toRankingRows } from '@ihui/shared'
import { useI18n } from '../i18n'
import { FREE_RESOURCE_URL } from '../constants/links'
import { NavChrome } from '../components/NavChrome'
import { PanelLeftRounded } from '../components/PanelLeftRounded'
import { useRefreshOnFocus } from '../hooks'

import { copyText } from '../lib/clipboard-copy'
import { resolveContentCoverUrl } from '../lib/api-asset-url'
type NavigationProp = NativeStackNavigationProp<RootStackParamList>

type RankingDetailRouteProp = RouteProp<RootStackParamList, 'RankingDetail'>

export default function RankingDetailScreenWrapper() {
  const navigation = useNavigation<NavigationProp>()
  const rootNav = navigation.getParent<RootNav>()
  const route = useRoute<RankingDetailRouteProp>()
  const { item, id } = route.params
  const { t } = useI18n()
  const { resolvedTheme } = useTheme()
  const [drawerVisible, setDrawerVisible] = useState(false)
  const [history, setHistory] = useState<DrawerConversationItem[]>([])

  // 历史榜单会话:真实对话列表(对齐原版 loadHistoryChat → getModelChat)
  const loadHistory = useCallback(async () => {
    try {
      const res = await listConversations({ page: 1, pageSize: 20 })
      if (!res.success) {
        setHistory([])
        return
      }
      const list = (res.data?.conversations ?? []).map((c: ConversationDetail) => ({
        id: c.id,
        title: c.title || t('plaza.index.untitledConv'),
        createdAt: c.createdAt ? new Date(c.createdAt).getTime() : Date.now(),
        favorited: c.favorite === true,
      }))
      setHistory(list)
    } catch {
      setHistory([])
    }
  }, [t])

  useEffect(() => {
    void loadHistory()
  }, [loadHistory])

  // 回屏即重取(对齐小程序 useDidShow 的每次显示刷新;首次挂载由上面的 useEffect 负责)
  useRefreshOnFocus(loadHistory)

  const onNavigate = (tab: DrawerTab) => {
    navigateDrawerTab(rootNav, tab)
  }
  const onNavigateCompany = () => {
    setDrawerVisible(false)
    navigation.navigate('Settings')
  }
  const onClaimFree = () => {
    setDrawerVisible(false)
    try {
      copyText(FREE_RESOURCE_URL)
      appAlert(t('drawer.claimFree'), t('studyIndex.receiveFreeBody'))
    } catch {
      appAlert(t('drawer.claimFree'), t('profile.copyFailRetry'))
    }
  }
  const onCreateNewChat = () => {
    setDrawerVisible(false)
    rootNav?.navigate('Main', { screen: 'AiMain' })
  }
  // 历史榜单会话 → MessageChat(对齐 ChatScreen 会话跳转)
  const onSelectConversation = (convId: string) => {
    setDrawerVisible(false)
    const conv = history.find((c) => c.id === convId)
    navigation.navigate('MessageChat', {
      peerId: convId,
      name: conv?.title ?? t('ranking.histFallback'),
    })
  }
  const onDeleteConversation = async (convId: string) => {
    try {
      const res = await deleteConversation(convId)
      if (!res.success) {
        appAlert(t('common.failed'), res.error || t('common.failed'))
        return
      }
      setHistory((prev) => prev.filter((c) => c.id !== convId))
    } catch {
      appAlert(t('common.failed'), t('common.failed'))
    }
  }
  const onOpenSettings = () => navigation.navigate('Settings')
  const onOpenMessages = () => navigation.navigate('MessageCenter')

  /**
   * 壳自取数(2026-11-01,2026-12-16 修正数据源):route.params 经 rn-compat 只承载标量
   * (item 对象进不了 URL query),壳化端只有 id。后端没有 /api/ranking/:id 详情端点,
   * 复用列表页同一数据源 `/ranking/users`(用共享 toRankingRows 解信封)按 id 找回本条,
   * 昵称/头像/名次/积分/等级全部取真实值;取不到的字段留空,不拿 0 冒充。
   */
  const [fetched, setFetched] = useState<RankingItem | null>(null)
  useEffect(() => {
    if (item || !id) return
    let cancelled = false
    void (async () => {
      try {
        const res = await fetchApi<unknown>('/ranking/users', {
          params: { period: 'total', limit: 50, userId: String(id) },
        })
        if (!res.success || cancelled) return
        const row = toRankingRows(res.data).find((r) => r.id === String(id))
        if (!row) return
        setFetched({
          id: row.id,
          rank: row.rank,
          nickname: row.nickname,
          avatar: resolveContentCoverUrl(row.avatar) ?? null,
          points: row.points,
          level: row.level ?? undefined,
          isMe: false,
        })
      } catch {
        // 取不到就保持空态,不伪造
      }
    })()
    return () => {
      cancelled = true
    }
  }, [id, item])

  // 详情数据(RN:列表页透传 item;壳化端:上面按 id 自取;取不到回退零值,不展示伪造内容)
  const source = item ?? fetched
  const detail = source
    ? {
        avatar: resolveContentCoverUrl(source.avatar) ?? null,
        title: source.nickname,
        rank: source.rank,
        points: source.points,
        // 学习时长:后端积分榜没有这一列 ⇒ 不传,共享屏据此不渲染该指标(不拿 0h 冒充)
        studyHours: source.studyHours,
        level: source.level,
      }
    : {
        avatar: null,
        title: t('menu.ranking'),
        rank: 0,
        points: 0,
        studyHours: undefined,
        level: undefined,
      }

  return (
    <View style={styles.container}>
      <NavChrome>
        {/* 抽屉触发钮(历史榜单入口,开同一 Drawer):图标与其余各屏同款 PanelLeftRounded;
            「历史榜单」是功能标签(非「菜单」泛称),文字保留,墨迹走 NavBarActionButton 的 text.medium */}
        <NavBar
          title={detail.title}
          onBack={() => navigation.goBack()}
          rightActions={[
            {
              icon: PanelLeftRounded,
              a11yLabel: t('ranking.historyBoard'),
              onPress: () => setDrawerVisible(true),
            },
          ]}
        />
      </NavChrome>
      <RankingDetailScreen
        t={t}
        onBack={() => navigation.goBack()}
        detail={detail}
        history={history}
        drawerVisible={drawerVisible}
        onDrawerVisibleChange={setDrawerVisible}
        onNavigate={onNavigate as (tab: string) => void}
        onNavigateCompany={onNavigateCompany}
        onClaimFree={onClaimFree}
        onCreateNewChat={onCreateNewChat}
        onSelectConversation={onSelectConversation}
        onDeleteConversation={onDeleteConversation}
        onOpenSettings={onOpenSettings}
        onOpenMessages={onOpenMessages}
        onGoHome={() => goHomeFromRoot(navigation)}
        colorScheme={resolvedTheme}
      />
      <Drawer
        visible={drawerVisible}
        onClose={() => setDrawerVisible(false)}
        user={{ nickname: t('ranking.visitorName') }}
        conversations={history}
        onNavigate={onNavigate}
        onNavigateCompany={onNavigateCompany}
        onClaimFree={onClaimFree}
        onCreateNewChat={onCreateNewChat}
        onSelectConversation={onSelectConversation}
        onDeleteConversation={onDeleteConversation}
        onOpenSettings={onOpenSettings}
        onOpenMessages={onOpenMessages}
        onGoHome={() => goHomeFromRoot(navigation)}
      />
    </View>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: tokens.surface.bg },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
