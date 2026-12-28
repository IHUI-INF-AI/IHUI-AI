// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { type ReactNode, useEffect, useRef } from 'react'
import { QueryClientProvider } from '@tanstack/react-query'
import { getQueryClient } from '@/lib/query-client'
import { useAuthStore } from '@/stores/auth'

export function QueryProvider({ children }: { children: ReactNode }) {
  const queryClient = getQueryClient()
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated)

  // 2026-08-06 修复:登录/静默登录成功后失效全部查询。
  // 原因:access token 过期时对话列表等请求 401 进入 error 态(界面"加载失败");
  // 重新登录拿到新 token 后,react-query 缓存仍是失败状态(query key 未变、
  // staleTime 未过期且无 invalidate) → 界面一直显示"加载失败"直到手动刷新。
  // 监听登录态 false→true,全量 invalidate 让所有数据用新 token 重新拉取。
  //
  // 2026-09-18 优化:invalidate 延迟 250ms 执行,错开登录弹窗遮罩淡出窗口
  // (用户反馈"登录成功后从灰到亮渐渐显示页面内容且特别卡顿"根治)。
  // 根因:全量 invalidate → 几十个 useQuery 并发重取 → 响应陆续到达触发多波
  // 全页重渲染,恰与弹窗关闭的 150ms 遮罩淡出同窗口,主线程被占满 → 淡出逐帧掉队。
  // 延迟到淡出结束后再失效重取:淡出期间主线程空闲动画满帧,重取的 loading
  // 发生在遮罩撤走后(正常加载体验)。正确性:token 已即时写入 auth store,
  // 窗口期若有查询自行 refetch 用的已是新 token,2026-08-06 的 401 修复语义不变。
  const prevAuth = useRef(isAuthenticated)
  useEffect(() => {
    if (isAuthenticated && !prevAuth.current) {
      // 只失效「登录前已经拿到的旧数据」与失败态，不再无差别 invalidateQueries()：
      // 冷启动从 localStorage/静默续期恢复登录态时，各业务查询是在拿到凭据之后才发出的
      // （dataUpdatedAt 晚于这里的切换时刻），无差别全量失效会把刚并发返回的首页/签到/
      // 公告/最近会话/模型配置再原样重打一遍，制造第二波请求与整页重渲染。
      const loginStartedAt = Date.now()
      // timer 清理挂在本 effect 的 cleanup:组件卸载自动取消 pending invalidate;
      // window.setTimeout 明确 DOM 语义(返回 number),避免 Node/DOM 混合类型歧义。
      const timer = window.setTimeout(() => {
        void queryClient.invalidateQueries({
          predicate: (query) =>
            query.state.status === 'error' || query.state.dataUpdatedAt < loginStartedAt,
        })
      }, 250)
      return () => window.clearTimeout(timer)
    }
    prevAuth.current = isAuthenticated
  }, [isAuthenticated, queryClient])

  // 2026-09-29(G-371 消费端):主体**由有到无**时清空全站查询缓存。
  // 为什么在这一层做而不是给每个查询加 `enabled`:连接器/用户模型配置/会员卡统计这类
  // 查询都是"按调用方取数"的(后端已按属主收窄),而缓存是模块级单例、登出不清 ⇒
  // 同一浏览器换账号会在 refetch 完成前把上一个账号的条目渲染给新账号。逐键加闸有两个
  // 毛病:① 漏一个键就漏一个洞(全仓 queryKey 含主体的 presently 为 0 处,逐键改是长跑);
  // ② 加 `enabled` 会把"还没有主体"的渲染永久停在 pending,而多个页面的 pending 分支与
  // "零条目"渲染同一个空容器 ⇒ 整段空白(实测加载态切换时整段白屏),不能给查询加 enabled 闸;
  // 在登出点清一次,覆盖的是**这一族**而不是一个键。
  // 只在"有→无"这一条边上动手:首帧 store 尚未水合时 prev 与 current 都是 null ⇒ 不清,
  // 免得把"冷启动"变成每次都全量重取(那才是真的把体验改坏)。
  const principalId = useAuthStore((s) => s.user?.id ?? null)
  const prevPrincipal = useRef(principalId)
  useEffect(() => {
    if (prevPrincipal.current !== null && principalId === null) {
      queryClient.clear()
    }
    prevPrincipal.current = principalId
  }, [principalId, queryClient])

  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
}

// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
