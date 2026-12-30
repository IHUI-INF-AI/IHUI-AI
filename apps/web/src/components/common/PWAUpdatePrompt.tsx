// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { UpdateNoticeCard } from './UpdateNoticeCard'
import { isTauri } from '@/lib/tauri-bridge'

/** Service Worker 侧"新版本已就绪"事件名(PwaUpdateWatcher 派发,此处消费)。 */
export const PWA_UPDATE_AVAILABLE_EVENT = 'pwa-update-available'

/** 同一浏览器标签页内只提示一次:连续部署时 sw.js 每次都变,不压住就会反复弹。 */
const PWA_UPDATE_SUPPRESS_KEY = 'ihui:pwa-update-suppressed'
/** 用户没点也自动收起,避免顶部横幅长期遮挡导航和页面按钮。 */
const PWA_UPDATE_AUTO_DISMISS_MS = 10_000
/** 退场动画兜底时长：后台页/减弱动效下 animationend 可能永不触发，不能卡在顶部遮挡页面。 */
const PWA_UPDATE_LEAVE_FALLBACK_MS = 320

function suppressPwaUpdateForSession(): void {
  try {
    window.sessionStorage.setItem(PWA_UPDATE_SUPPRESS_KEY, '1')
  } catch {
    // 隐私模式/禁用存储时忽略:最多再弹一次,不能因此阻断页面。
  }
}

interface PWAUpdatePromptProps {
  onUpdate?: () => void
  className?: string
}

/**
 * PWA 更新提示(2026-09 立,2026-10-27 补齐链路)。
 *
 * 链路:新 SW 装上且页面仍由旧 SW 控制 ⇒ PwaUpdateWatcher 派发 PWA_UPDATE_AVAILABLE_EVENT
 * ⇒ 本组件弹卡片 ⇒ 点「更新」执行 onUpdate(默认整页 reload,新 SW 已 skipWaiting 接管)。
 *
 * 2026-10-27 修的两处:
 *   ① 此前**全仓无人派发**该事件 ⇒ 卡片结构上永远不出现(挂载着却不可达);
 *   ② 文案此前硬编码中文 ⇒ 5 语言站上只有中文提示。现走 packages/i18n 的 appUpdate 命名空间,
 *      与 RN 端 components/UpdatePrompt.tsx 共用同一份文案与同一套键名。
 *
 * 2026-11-13 收口(多端统一):定位从「桌面右下角 / 移动顶栏下方」统一为**顶部居中挂住横幅**,
 * 并补滑入/滑出动画(animate-update-banner-in/out,语义与 RN 端 Animated translateY -320→0 对称),
 * 使 web 与 RN 两端更新提示外观语言一致:同一处顶部、下滑入场、上滑退场。视觉版式仍复用
 * UpdateNoticeCard(两端同构),文案仍走 packages/i18n 的 appUpdate 单一真相源。
 */
export function PWAUpdatePrompt({ onUpdate, className }: PWAUpdatePromptProps) {
  const t = useTranslations('appUpdate')
  const [visible, setVisible] = React.useState(false)
  // 退场锁:关闭后先播上滑动画(onAnimationEnd 收尾卸载),否则卡片瞬间消失,看不到"滑回去"。
  // 与 RN 端 components/UpdatePrompt.tsx 的 render 挂载保持对称 —— 两端都是顶部横幅 + 滑入/滑出。
  const [leaving, setLeaving] = React.useState(false)

  React.useEffect(() => {
    const handler = () => {
      try {
        if (window.sessionStorage.getItem(PWA_UPDATE_SUPPRESS_KEY) === '1') return
      } catch {
        // 读不到存储就按首次处理
      }
      setVisible(true)
    }
    window.addEventListener(PWA_UPDATE_AVAILABLE_EVENT, handler)
    return () => window.removeEventListener(PWA_UPDATE_AVAILABLE_EVENT, handler)
  }, [])

  React.useEffect(() => {
    if (!leaving) return
    // 兜底卸载：实测右侧工作区页面可见但合成器暂停 CSS 动画时，class 已切到退场、
    // onAnimationEnd 却永不触发，横幅一直盖住顶部工具条；320ms 后必须强制收尾。
    const timer = window.setTimeout(() => {
      setVisible(false)
      setLeaving(false)
    }, PWA_UPDATE_LEAVE_FALLBACK_MS)
    return () => window.clearTimeout(timer)
  }, [leaving])

  React.useEffect(() => {
    if (!visible || leaving) return
    const timer = window.setTimeout(() => {
      suppressPwaUpdateForSession()
      setLeaving(true)
    }, PWA_UPDATE_AUTO_DISMISS_MS)
    return () => window.clearTimeout(timer)
  }, [visible, leaving])

  // 点更新直接交给调用方(web 侧通常是整页 reload 应用新 SW),无需先播退场动画
  const handleUpdate = () => {
    suppressPwaUpdateForSession()
    onUpdate?.()
  }
  const handleClose = () => {
    suppressPwaUpdateForSession()
    setLeaving(true)
  }
  const handleAnimationEnd = () => {
    if (leaving) {
      setVisible(false)
      setLeaving(false)
    }
  }

  // 2026-11-30:桌面壳(Tauri)里不再弹这张「应用更新 / 立即更新」PWA 卡片。
  // 桌面壳是薄壳:web bundle 由 auto_refresh 指纹自动换页,客户端本体走 update_v2
  // (后台自动下载 + 细进度条 + 重启生效胶囊)。SW 换版本这件事在壳里没有手动点按的意义,
  // 用户看到的就是"每次都要我点立即更新" —— 与 2026-11-29 关掉版本门卡片同一条根因。
  if (!visible || isTauri()) return null

  return (
    <div
      className={leaving ? 'animate-update-banner-out' : 'animate-update-banner-in'}
      onAnimationEnd={handleAnimationEnd}
    >
      <UpdateNoticeCard
        title={t('title')}
        body={t('body')}
        actionLabel={t('action')}
        closeLabel={t('close')}
        onAction={handleUpdate}
        onClose={handleClose}
        className={className}
      />
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
