// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { useAuthStore } from '@/stores/auth'
import { useAuthBootstrap } from '@/hooks/use-auth-bootstrap'
import { isSessionLoggedOut } from '@/lib/session-marker'
import { AdminWorkspaceTabs } from '@/components/layout/admin-workspace-tabs'

/**
 * Admin 布局:客户端鉴权守卫(迁移自 D 盘 edu/admin/admin/src/router/guard.js L260-307 addDynamicRoute)。
 *
 * 分层鉴权:
 * 1. middleware.ts(Edge Runtime)— 未登录访问 /admin/* → 307 重定向到 /sso/login(cookie 级空值检查)
 * 2. 本 layout(Client Runtime)— 已登录但 roleId < 1(非管理员)→ 重定向到 /forbidden
 * 3. 后端 requireAdmin preHandler — API 级硬校验(roleId >= 1)
 *
 * roleId 阈值:>= 1 视为管理员(与 AGENTS.md §5 "admin 路由用 preHandler 统一校验(roleId >= 1)" 对齐)。
 *
 * 性能修复(2026-07-25):原 useAuth() 返回 user 对象全订阅,导致任何 setUser 调用
 * (登录 / profile 刷新 / auth bootstrap / persist hydration)都触发整个 /admin/* 子树重渲染
 * + useEffect 依赖 user 引用变化重新执行权限校验 + 视觉闪烁。改为单字段 selector。
 *
 * hydration 修复(2026-07-29):zustand persist 在 SSR 时用 noopStorage(isAuthenticated=false),
 * 客户端 hydration 后才从 localStorage 读取。原逻辑在 hydration 完成前就触发重定向,导致
 * 已登录用户访问 /admin/* 被错误重定向到 /sso/login。改为等 hasHydrated()=true 后再判断。
 */
const ADMIN_ROLE_THRESHOLD = 1
/** 等资料落定的宽限:/auth/me 走隧道实测 1–2s,取 10s 留足余量;到点仍无 roleId 才按无权限处理。 */
const ROLE_SETTLE_GRACE_MS = 10_000

/**
 * 「未登录」但会话可恢复时的宽限(2026-10-26)。
 *
 * `isAuthenticated` 只是持久化的 UI 标志位:上一次被动失效(expireSession)会把它落成 false,
 * 而 30 天 httpOnly refresh cookie 可能仍然有效。立即 307 会把这类用户直接送回登录页
 * (实测「隔天打开后台就要重新登录」)。这里先等 bootstrap / 401 拦截器把登录态接回来,
 * 到点仍为 false 才踢 —— 失效方向是"多等一次",不是"多弹一次"。
 */
const RECOVER_GRACE_MS = 3_000

/** 全出血页面:自己要「填满工作区 + 内部滚动」,不能再被 max-w-7xl + 四边 padding 包住。 */
const FULL_BLEED_PREFIXES = ['/admin/monitor/panels'] as const

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const t = useTranslations('admin.layout') as unknown as (
    key: string,
    values?: Record<string, string | number>,
  ) => string
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated)
  const userRoleId = useAuthStore((s) => s.user?.roleId)
  // 守卫等的是「bootstrap 判完了」,不是「挂载了」:两把宽限计时器都从本 effect 起算,
  // 而冷启动那次静默刷新实测 2–4s(生产日志里有单条 12.5s 的 refresh_token 查询,API 重启
  // 窗口只会更久)。刷新还在飞的时候先超时,就会把「凭据完好、再等两秒就接回来」的会话
  // 弹到登录页,留下一轮无谓重登。失效方向恒为「多等一轮 ready」,绝不是「多弹一次」。
  const { ready: authReady } = useAuthBootstrap()
  const router = useRouter()
  const pathname = usePathname()
  const [checked, setChecked] = React.useState(false)
  const [hydrated, setHydrated] = React.useState(false)
  const fullBleed =
    pathname !== null && FULL_BLEED_PREFIXES.some((prefix) => pathname.startsWith(prefix))

  // 等 zustand persist hydration 完成(SSR 时 isAuthenticated=false,需等客户端 hydration)
  React.useEffect(() => {
    if (useAuthStore.persist.hasHydrated()) {
      setHydrated(true)
      return
    }
    const unsub = useAuthStore.persist.onFinishHydration(() => setHydrated(true))
    return unsub
  }, [])

  /**
   * 2026-12-07 标签标题收敛:本布局是客户端组件,不能导出 metadata,353 个后台页原先
   * 全部继承 (main) 默认标题「工作区 — AI 对话 / Agent / RAG / 内容创作」—— 后台不是对话
   * 工作区,多标签页并开时也分不清。这里按路由落一个准确的后台标题(后台不进 sitemap、
   * 不被索引,故不走 generateMetadata,避免为拆 server/client 动鉴权时序)。
   */
  React.useEffect(() => {
    if (pathname === null) return
    // 页面自带 metadata 时 Next 已写好标题,这里不能覆盖(全后台仅 /admin/ai-skills 一页属此列)。
    const isDefaultTitle = ['工作区', '工作區', 'Workspace', 'ワークスペース', '워크스페이스'].some((prefix) =>
      document.title.startsWith(prefix),
    )
    if (!isDefaultTitle) return
    const seg = pathname.replace(/^\/admin\/?/, '').split('/')[0] ?? ''
    const MODULE_KEYS: Record<string, string> = {
      agents: 'moduleAgents',
      users: 'moduleUsers',
      models: 'moduleModels',
      finance: 'moduleFinance',
      'fin-accounting': 'moduleFinAccounting',
      edu: 'moduleEdu',
      hr: 'moduleHr',
      relay: 'moduleRelay',
      gen: 'moduleGen',
      'gen-apps': 'moduleGenApps',
      'gen-ui': 'moduleGenUi',
      monitor: 'moduleMonitor',
      logs: 'moduleLogs',
      settings: 'moduleSettings',
      theme: 'moduleTheme',
      workflows: 'moduleWorkflows',
      'sensitive-word': 'moduleSensitiveWord',
      'sensitive-words': 'moduleSensitiveWord',
      tags: 'moduleTags',
      skills: 'moduleSkills',
      skill: 'moduleSkills',
    }
    const labelKey = MODULE_KEYS[seg]
    document.title = labelKey ? t('titleWithModule', { label: t(labelKey) }) : t('baseTitle')
  }, [pathname, t])

  React.useEffect(() => {
    if (!hydrated) return // 等 hydration 完成后再判断,避免 SSR 初始值导致的误重定向
    if (!authReady) return // 等 bootstrap 落定(见上方 authReady 那条),否则宽限计时会被慢刷新顶穿
    // 延迟一帧再导航(2026-08-29):hydration 完成瞬间同步 replace 会命中
    // Next.js Router 初始化窗口("Router action dispatched before initialization"),
    // 且 dev 下与 middleware/proxy 的 307 形成双重守卫竞态。下一帧 Router 必已就绪;
    // 依赖变化导致 effect 重跑时 cleanup 取消未执行导航,避免重复跳转。
    // 未登录:middleware 应已拦截,这里作为客户端兜底。
    // 但"曾登录过且未主动登出"时先给一次恢复宽限 —— 详见 RECOVER_GRACE_MS 头注。
    if (!isAuthenticated) {
      // 最后一道:内存判未登录,但盘上快照仍是已登录(双实例下内存可能停在初始值)。
      // middleware 已经放行到这里(说明 auth_token / refresh_token cookie 是在场的),
      // 此时把盘上的会话写回内存,不跳登录。
      // 失效方向:只在"盘上确实有已登录快照"时恢复,匿名访问照旧跳登录。
      try {
        const raw = window.localStorage.getItem('ihui-auth')
        if (raw) {
          const snap = JSON.parse(raw) as {
            state?: { isAuthenticated?: boolean; user?: { id?: string } | null }
          }
          const snapUser = snap?.state?.user
          if (snap?.state?.isAuthenticated && snapUser?.id) {
            // 整份 user 原样写回(含 roleId —— admin 守卫判权限靠它)
            useAuthStore.setState({ isAuthenticated: true, user: snapUser as never })
            return
          }
        }
      } catch {
        // 盘上值不可解析:按未登录处理
      }
      const toLogin = () => {
        router.replace('/sso/login?redirect=' + encodeURIComponent(window.location.pathname))
      }
      // 服务端守卫(middleware)只有在 refresh cookie 也在场时才会放行到这里,所以
      // "未登录"只可能是本地 isAuthenticated 落成 false(persist 值 / 一次被动失效)。
      // 2026-10-26:判据不再依赖 hasSessionEstablished —— 它会被 expireSession() 清掉,
      // 而那次 expireSession 可能正是一次误判;只要用户没显式登出,就给恢复宽限。
      const recoverable = !isSessionLoggedOut()
      if (!recoverable) {
        const raf = requestAnimationFrame(toLogin)
        return () => cancelAnimationFrame(raf)
      }
      const timer = setTimeout(() => {
        if (useAuthStore.getState().isAuthenticated) return
        requestAnimationFrame(toLogin)
      }, RECOVER_GRACE_MS)
      return () => clearTimeout(timer)
    }
    // 已登录但非管理员:跳转到 /forbidden
    //
    // **「角色还不知道」不得当成「角色不够」判(2026-10-21 实测)**:bootstrap 的顺序是
    // 先 `setToken(...)`(⇒ isAuthenticated=true)再拉 `/auth/me` 才 `setUser(...)`(roleId 随资料一起到),
    // 中间这一格 `user?.roleId` 是 undefined。原先 `(userRoleId ?? 0) < 1` 把它折成 0 ⇒ 真管理员
    // 被弹到 /forbidden,而且 replaceState 之后不会自己回来。现读复现:同一份登录态下
    // 6 次冷加载有 3 次落在 /forbidden(时间差,与明暗主题无关 —— 主题只是让某一侧稳定地更快)。
    if (userRoleId === undefined || userRoleId === null) {
      // 有终态的等待:宽限期内资料到了就照常放行(依赖变化会重跑本 effect 并 clearTimeout);
      // 到点仍取不到才按「无权限」处理 —— 失效方向是"多等一次",绝不是"多弹一次"。
      const timer = setTimeout(() => {
        const settled = useAuthStore.getState().user?.roleId
        if (settled === undefined || settled === null) {
          requestAnimationFrame(() => router.replace('/forbidden'))
        }
      }, ROLE_SETTLE_GRACE_MS)
      return () => clearTimeout(timer)
    }
    if ((userRoleId ?? 0) < ADMIN_ROLE_THRESHOLD) {
      const raf = requestAnimationFrame(() => {
        router.replace('/forbidden')
      })
      return () => cancelAnimationFrame(raf)
    }
    setChecked(true)
  }, [hydrated, authReady, isAuthenticated, userRoleId, router])

  if (!checked) {
    return (
      <div className="mx-auto w-full max-w-7xl p-sm">
        <div className="flex h-64 items-center justify-center text-body text-muted-foreground">
          {t('verifying')}
        </div>
      </div>
    )
  }

  return (
    <div className={fullBleed ? 'flex min-h-0 flex-1 flex-col' : 'mx-auto w-full max-w-7xl'}>
      <AdminWorkspaceTabs />
      {fullBleed ? (
        children
      ) : (
        <div className="p-sm has-[[data-page-shell]]:p-0 [&_[data-page-shell]]:mx-0 [&_[data-page-shell]]:max-w-full [&_[data-page-shell]]:gap-0 [&_[data-page-shell]]:p-sm [&_[data-page-shell]]:space-y-sm">
          {children}
        </div>
      )}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠