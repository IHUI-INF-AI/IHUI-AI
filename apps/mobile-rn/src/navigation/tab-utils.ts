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
  /** 智汇AI社区 —— 第三 tab（TabBar `home`） */
  HomeMain: undefined
  /** 广场 —— 第二 tab（TabBar `plaza`），独立 tab 保状态，不再压 RootStack */
  PlazaMain: undefined
  /** AI 应用商店/助手 —— 第一 tab（TabBar `aiShop`） */
  AiMain: undefined
  /** 动态 feed —— 第四 tab（TabBar `news`），独立 tab 保状态，不再压 RootStack */
  NewsMain: undefined
  /** 我的 —— 第五 tab（TabBar `mine`） */
  ProfileMain: undefined
  // 2026-11-29:MainTabs 实际已注册 PlazaMain(PlazaScreen)/NewsMain(NewsScreen),
  // 但类型表漏登记 → navigate('Main',{screen:'PlazaMain'}) TS2322、广场/动态 Tab 无法跳转。
  PlazaMain: undefined
  NewsMain: undefined
}

export type MainTabKey = keyof MainStackParamList

/**
 * Drawer 5 主菜单 → RN Tab 路由映射(单一来源,2026-08-15 立)。
 *
 * 背景:此前映射表在 5 个 screen 内各自复制(AgentScreen/PlazaScreen/ProfileScreen/
 * ShareScreen/NewsScreen),另有 4 个 screen(HomeScreen/ChatScreen/AiAssistantN8nScreen/
 * StudyIndexScreen)直接 `tab as MainTabKey` 把 DrawerTab('mine'/'home'/'ai')当 Tab 路由名
 * 传入 navigate('Main', { screen: 'mine' }),导致 TabRouter 返回 null,跳转被静默忽略
 * (LogBox: "couldn't be applied to the navigator")。统一收敛到此模块杜绝同类 bug。
 */
// type-only import,编译期擦除,不会引入运行时 require cycle
import type { DrawerTab } from '../components/Drawer'

export const DRAWER_TAB_TO_RN_TAB: Record<DrawerTab, MainTabKey> = {
  home: 'HomeMain',
  ai: 'AiMain',
  square: 'PlazaMain',
  share: 'NewsMain',
  /*
  square: 'PlazaMain', // 2026-11-29:广场=MainTabs.PlazaMain(RootStack 无 Plaza)
  share: 'NewsMain', // 2026-11-29:动态=MainTabs.NewsMain(RootStack 无 Share)
  */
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
  // 2026-11-29:RootStack 早已没有 Plaza/Share 路由(旧注释口径过期),原写法静默失效;
  // 广场/动态实际是 MainTabs 的 PlazaMain/NewsMain,统一改走嵌套 tab。
  if (tab === 'square') {
    nav.navigate('Main', { screen: 'PlazaMain' })
    return
  }
  if (tab === 'share') {
    nav.navigate('Main', { screen: 'NewsMain' })
    return
  }
  nav.navigate('Main', { screen: DRAWER_TAB_TO_RN_TAB[tab] })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
