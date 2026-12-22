// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 导航 Tab 类型 + 工具函数(独立模块)。
 *
 * 提取原因:screen 需 import MainTabKey / mainScreenForTab,若从 RootNavigator import
 * 会形成 RootNavigator → screen → RootNavigator 的 require cycle(Metro 警告 + 运行时
 * 未初始化值风险,曾导致 "property is not configurable" 崩溃)。独立模块无回环依赖。
 */

export type MainStackParamList = {
  /** AI应用 —— 第一 tab（TabBar `aiShop`） */
  AiMain: undefined
  /** 社区 —— 第二 tab（TabBar `home`）；广场降为社区内二级页 */
  HomeMain: undefined
  /** 公司 —— 第三 tab（TabBar `company`）；真实 Web /company 承载 */
  CompanyMain: undefined
  /** 资讯 —— 第四 tab（TabBar `news`）；desk 让深链/通知直达情报台指定视图（如 daily），q 直达搜索/情报直答态，channel 直达频道（与 Web /news?channel= 同口径） */
  NewsMain: { desk?: NewsDeskView; q?: string; channel?: string; kind?: NewsReportKind; period?: string } | undefined
  /** 我的 —— 第五 tab（TabBar `mine`） */
  ProfileMain: undefined
}

export type MainTabKey = keyof MainStackParamList

/**
 * Drawer 5 主菜单 → RN Tab 路由映射(单一来源,2026-08-15 立)。
 *
 * 背景:此前映射表在 5 个 screen 内各自复制(AgentScreen/PlazaScreen/ProfileScreen/
 * ShareScreen/NewsScreen),另有 4 个 screen(HomeScreen/ChatScreen/AI 助手聊天页/
 * StudyIndexScreen)直接 `tab as MainTabKey` 把 DrawerTab('mine'/'home'/'ai')当 Tab 路由名
 * 传入 navigate('Main', { screen: 'mine' }),导致 TabRouter 返回 null,跳转被静默忽略
 * (LogBox: "couldn't be applied to the navigator")。统一收敛到此模块杜绝同类 bug。
 */
// type-only import,编译期擦除,不会引入运行时 require cycle
import type { DrawerTab } from '../components/Drawer'
import type { TabBarKey } from '../components/TabBar'
import type { NewsDeskView } from '@ihui/rn-app'
import type { NewsReportKind } from '@ihui/shared/news'

export const DRAWER_TAB_TO_RN_TAB: Record<DrawerTab, MainTabKey> = {
  home: 'HomeMain',
  ai: 'AiMain',
  company: 'CompanyMain',
  // 广场已不是一级 tab；旧调用统一由 navigateDrawerTab 转到 RootStack `Plaza`。
  square: 'HomeMain',
  share: 'NewsMain',
  mine: 'ProfileMain',
}

/** 恒等映射:tab key → tab key(历史兼容,保留函数签名避免调用方改动) */
export function mainScreenForTab(tab: MainTabKey): MainTabKey {
  return tab
}

/**
 * Drawer 菜单点击 → 统一跳转入口(2026-09-05 立,对齐历史 Uniapp DrawerComponentall.vue)。
 *
 * 2026-11-27 P-02/P-03/P-04 收口:广场与动态已是真正的 MainTabs 子屏(PlazaMain/NewsMain),
 * Drawer 与自定义 TabBar 都走 `Main/{tab}`,不再压 RootStack、不再另开栈外副本。
 * 2026-11-29 修正:广场/动态不是 RootStack 独立页,而是 MainTabs 的 PlazaMain/NewsMain。
 */
type NavigateLike =
  { navigate: (name: string, params?: Record<string, unknown>) => void } | null | undefined

export function navigateDrawerTab(nav: NavigateLike, tab: DrawerTab): void {
  if (!nav) return
  // 2026-12-09:广场降为社区内二级页签，页面与 URL 全保留；旧 Drawer 的 square 入口
  // 改走 RootStack `Plaza`，不再占 MainTabs 的槽位。
  if (tab === 'square') {
    nav.navigate('Plaza')
    return
  }
  if (tab === 'share') {
    nav.navigate('Main', { screen: 'NewsMain' })
    return
  }
  nav.navigate('Main', { screen: DRAWER_TAB_TO_RN_TAB[tab] })
}

/**
 * TabBar 五格键 → MainTabs 路由名(单一来源,2026-12-11 立)。
 *
 * 背景:此前 AgentScreen / CommunityMainScreen / CompanyMainScreen / CourseScreen /
 * HomeScreen / LiveScreen / NewsScreen / PlazaScreen / ProfileScreen 九屏各写一份
 * `switch (key) { case 'aiShop': navigate('Main', { screen: 'AiMain' }) … }`,
 * 改一处漏八处的风险与 DRAWER_TAB_TO_RN_TAB 当年一模一样(那次的代价是跳转被静默忽略)。
 * 九份映射收成这一张表 + 一个入口,屏内只留 `navigateTabBar(nav, key, '当前tab')`。
 *
 * TabBar 键名(`aiShop/home/company/news/mine`)是 RN 端底栏的历史命名,与三端一级源
 * `packages/shared/src/navigation/primary-nav.ts`(`ai/community/company/news/me`)
 * 语义一一对应;这里只做语义翻译,不改任一端对外契约。
 */
const TAB_BAR_TO_RN_SCREEN: Record<TabBarKey, MainTabKey> = {
  aiShop: 'AiMain',
  home: 'HomeMain',
  company: 'CompanyMain',
  news: 'NewsMain',
  mine: 'ProfileMain',
}

/**
 * 底栏点击 → 切到对应主 Tab。
 *
 * @param nav        导航对象(`useNavigation()` 或屏内 rootNav),为空则静默不动
 * @param key        被点击的底栏键
 * @param currentTab 本屏所属的底栏键;点自己直接返回,避免重复 navigate 重挂当前页
 */
export function navigateTabBar(
  nav: NavigateLike | null | undefined,
  key: TabBarKey,
  currentTab?: TabBarKey,
): void {
  if (!nav || key === currentTab) return
  nav.navigate('Main', { screen: TAB_BAR_TO_RN_SCREEN[key] })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠