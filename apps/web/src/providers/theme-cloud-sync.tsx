// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 主题跨端云同步(2026-12-05 立)。
 *
 * 问题:浅色/深色/跟随系统这条偏好此前只存各端自己的本地存储 —— Web 存
 * `localStorage.theme`(next-themes)、小程序存 `Taro.storage.theme`、RN 存
 * AsyncStorage,三端各记各的。用户在一台设备上切成深色,换一台打开还是浅色,
 * 而界面上明明写着"跟随账号"。这是四端"同步"承诺里最后一处没落地的账号级显示偏好。
 *
 * 通道:`GET/PUT /api/settings/preferences`(group='preferences', key='theme')。
 * 与侧边栏档位 `navTiers` 同一张表、同一对 `@ihui/api-client` 函数 —— 零迁移、
 * 零新路由、零新表。`UserSettings.preferences.theme` 这个字段在类型定义里早就留着,
 * 只是前端一直没接线。
 *
 * 冲突规则与 navTiers 一致:**远端为准**。主题是单值枚举,没有"合并"这回事;
 * 远端为准才能让"我在手机上切成深色"真的传到桌面端。本地值只作首帧渲染与离线降级。
 *
 * 两条防错:
 * - 防回环:应用远端值时置 applying 标记,不让这次 setTheme 又回推一遍(否则两台
 *   设备会互相覆盖成乒乓)。
 * - 防首帧误推:第一次 effect 只记录当前值、不上推。否则刚打开页面就把本机默认值
 *   (往往是 system)顶掉用户上次在别的设备选好的深色。唯一例外是远端确实从未设置过
 *   —— 这时以本地为准上行一次,否则新账号永远没有云端值。
 *
 * 失败静默:网络不通时主题照常按本地渲染,不弹错、不阻塞页面、不写半截状态。
 */

import * as React from 'react'
import { useTheme } from 'next-themes'

import { getPreferences, updatePreferences } from '@ihui/api-client'

import { useAuthStore } from '@/stores/auth'

/** 与侧边栏 navTiers 同表同组;变更它等于换一张表,别处还有消费方。 */
const THEME_PREF_KEY = 'theme'

/** 合法值集合 —— next-themes 只认这三个,写别的等于把主题设成未定义态。 */
const VALID_THEMES: ReadonlySet<string> = new Set(['light', 'dark', 'system'])

/**
 * 无渲染组件:挂在 `ThemeProvider` 内部,负责把 next-themes 的当前主题与账号级
 * 偏好双向对齐。放在 `<ThemeProvider>` 之外会因为 `useTheme()` 拿不到 context 报错。
 */
export function ThemeCloudSync(): null {
  const { theme, setTheme } = useTheme()
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated)

  /** 每个登录会话只拉一次;退出登录时复位,下次登录重新拉。 */
  const pulledRef = React.useRef(false)
  /** 正在应用远端值 —— 期间不把这次变化回推。 */
  const applyingRef = React.useRef(false)
  /** 上一次见过的值;null 表示"还没建立基线",用来区分首帧与真实切换。 */
  const lastSeenRef = React.useRef<string | null>(null)

  React.useEffect(() => {
    if (!isAuthenticated) {
      pulledRef.current = false
      lastSeenRef.current = null
      return
    }
    if (pulledRef.current) return
    pulledRef.current = true

    let cancelled = false
    void (async () => {
      let settings: Record<string, string | null>
      try {
        const res = await getPreferences()
        if (!res.success) return
        settings = res.data.settings
      } catch {
        // 网络失败:保持本地主题,下次登录/刷新再试
        return
      }
      if (cancelled) return

      const remote = settings[THEME_PREF_KEY]
      if (typeof remote !== 'string' || !VALID_THEMES.has(remote)) {
        // 远端从未设置过:以本地为准上行一次,给新账号建立云端值
        const local = lastSeenRef.current
        if (local && VALID_THEMES.has(local)) void updatePreferences({ theme: local })
        return
      }

      applyingRef.current = true
      setTheme(remote)
      // 放到下一个宏任务再解锁:setTheme 触发的重渲染与 effect 在微任务内就跑完了,
      // 同步解锁会让推送 effect 在解锁前执行,反而漏掉这一次。
      setTimeout(() => {
        applyingRef.current = false
      }, 0)
    })()

    return () => {
      cancelled = true
    }
    // setTheme 来自 next-themes,引用稳定;不放进依赖避免每次渲染重拉
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthenticated])

  React.useEffect(() => {
    if (!isAuthenticated) return
    if (!theme || !VALID_THEMES.has(theme)) return

    const prev = lastSeenRef.current
    lastSeenRef.current = theme

    // 首帧只建基线:此时 theme 是 SSR/localStorage 带来的值,不是用户刚动手选的
    if (prev === null || prev === theme) return
    if (applyingRef.current) return

    void updatePreferences({ theme })
  }, [theme, isAuthenticated])

  return null
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
