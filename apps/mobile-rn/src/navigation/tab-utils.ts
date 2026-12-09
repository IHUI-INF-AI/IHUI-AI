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
  /** 资讯 —— 第四 tab（TabBar `news`） */
  NewsMain: undefined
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
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
