// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 「在用的」视图没有自建智能体时的那一整块（2026-12-14）。
 *
 * 为什么要有：`/master` 默认落在「在用的」，而这个账号一只自建智能体都没有 ——
 * 于是整个驾驶舱主区是一块大空屏，只写「还没有你自己的智能体」。
 * 用户第一眼看到的是「什么都没有」，而不是「我已经有十只手能干活」。
 * 真实情况是系统自带的十来只全都能直接派活，只是躺在另一个页签里。
 *
 * 版式取舍：不用居中大留白的空态模板 —— 那块留白正是「空屏」的来源。
 * 这里左对齐、标题只占一行，剩下的高度全给能点的清单；窄窗口滚一屏也就看全了。
 *
 * 取材取舍：
 *  - 只列注册表（`source === 'registry'`）：市场模板大多没接调度，列出来点不动，等于骗点击。
 *  - 排除总管本人：它就是你正在说话的那只，列进「派给谁」没有意义。
 *  - 排序按「跑过多少次」——刚上手的人看不出名字背后的区别，跑过的活是唯一可信的强弱信号。
 *  - 默认只铺前 4 只：空态是入口不是清单，剩下几只给一个「展开」就地铺开（不跳页签）。
 */
import { useEffect, useRef, useState } from 'react'
import { ArrowRight, Sparkles } from 'lucide-react'

import { TapTarget } from '@ihui/ui-react'
import { agentAvatarStatus } from '@ihui/shared'
import { useAiPanelStore } from '@/stores/ai-panel'
import { setPendingAiPrompt } from '@/lib/ai-handoff-pending'
import type { CreatedAgentsCtx } from './created-agents-data'
import { AgentAvatar } from './agent-avatar'
import { HIDDEN_STATUS, isMasterAgent, unifiedRowLabel } from './created-agents-unified-label'
import { prefillMasterDispatch } from './prefill-master-dispatch'

const SHOW_LIMIT = 4
/**
 * 三句「开口就能跑」的话。
 *
 * 为什么要有：空屏卡住人的常常不是「不会点」，是「不知道怎么开口」。
 * 这三句都写成一件具体、当轮就能交结果的活，点了只预填，你还能改。
 */
const SUGGESTIONS = [
  '帮我建一个每天盯竞品更新的智能体',
  '让代码助手把这周失败的任务归一下类，说说共同的卡点',
  '每周一早上帮我出一份上周的运行复盘',
]

export function CreatedAgentsEmptyStart({
  ctx,
  listError,
}: {
  ctx: CreatedAgentsCtx
  /** 自己那份清单读失败的原因（限流/断网）。只在空态里给一行淡提示，不再顶一条大红条。 */
  listError?: string
}) {
  const unified = ctx.unified
  const loading = ctx.unifiedLoading
  const loadUnified = ctx.loadUnified
  /**
   * 展开＝把剩下的几只就地铺开，而不是把人送去「全部（三套）」。
   *
   * 2026-12-14 改：原来写「还有 6 只，看全部」并跳到「全部」页签 —— 那一页有 137 条，
   * 为了找这 6 只还得再从 137 条里翻。空态的目的是「立刻能干起来」，
   * 换个页签等于让用户重新找一遍；就地展开一步都不用跳。
   */
  const [expanded, setExpanded] = useState(false)
  /**
   * 空态本该轻，只在第一次进来静默补一拍，且最多补两拍。
   *
   * 为什么要第二拍（2026-12-14 实测）：面板首次挂载常常早于登录态就绪，
   * 那一拍 `/unified` 回来是空的；只认第一拍的话，用户登录好了这屏也一直空着 ——
   * 明明有十只手能干活，却只写「还没有」。所以「拉回来还是 0 只」时 3 秒后再补一次。
   */
  const tried = useRef(0)
  useEffect(() => {
    if (loading) return
    const empty = !unified || (unified.counts?.registry ?? 0) === 0
    if (!empty || tried.current >= 2) return
    tried.current += 1
    const delay = tried.current === 1 ? 0 : 3000
    const timer = window.setTimeout(() => void loadUnified(true), delay)
    return () => window.clearTimeout(timer)
  }, [loadUnified, loading, unified])

  const starters = (unified?.items ?? [])
    .filter((item) => item.source === 'registry')
    .filter((item) => !isMasterAgent(item))
    .filter((item) => !HIDDEN_STATUS.has(String(item.status ?? '').toLowerCase()))
    .slice()
    .sort((a, b) => (b.stats?.runsTotal ?? 0) - (a.stats?.runsTotal ?? 0))

  const rest = starters.length - SHOW_LIMIT
  const visible = expanded ? starters : starters.slice(0, SHOW_LIMIT)

  /**
   * 派活＝打开总管对话、把「@名字 」填进输入框，等你补完要干什么再自己发。
   *
   * 2026-12-14 实测改口径：原先走 followup 队列（`enqueue`），那条路是**直接发送**——
   * 点一下就把「@代码助手 帮我做：」真发出去，白烧一轮模型还换来一句「你要做什么」。
   * 预填用全站同一条交接槽（AiAssistButton 也走它），不新增通道、不发消息。
   */
  const dispatchTo = (name: string) => {
    prefillMasterDispatch(name)
  }

  return (
    <div className="flex flex-col gap-2 pt-4">
      <div className="flex items-start gap-2.5">
        <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-master-soft-2">
          <Sparkles className="h-4 w-4 text-master-gold" />
        </span>
        <div className="min-w-0">
          <h3 className="text-size-strong font-semibold text-master-ink">还没有你自己的智能体</h3>
          {/* 原来这里是三句说同一件事（怎么建 / 拿现成的 / 有十只），收成一句：先说最省事的，再给数量。 */}
          <p className="mt-0.5 text-size-caption leading-5 text-master-ink-faint">
            {starters.length > 0
              ? `说一句“帮我建一个…”就能建；不建也能直接派活 —— 现在有 ${starters.length} 只现成的：`
              : '说一句“帮我建一个…”，总管会照你说的建好，并挂到这一屏。'}
          </p>
        </div>
      </div>

      {listError ? (
        <p className="text-size-caption leading-5 text-master-ink-faint">
          {/* 括号里只会是「原因」（后端中文 / 断网 / 稍后重试），主语留在这一句：
              「你自己那份清单」和下面「现成的清单」是两批数据，不点明会分不清哪批没读到。 */}
          你自己那份清单这次没读到（{listError}）。
          <TapTarget
            type="button"
            onClick={() => void ctx.load(false)}
            className="ml-1 rounded-md px-1 py-0.5 underline underline-offset-2 transition hover:text-master-ink"
          >
            重试
          </TapTarget>
        </p>
      ) : null}

      {!unified && loading ? (
        <p className="text-size-caption text-master-ink-faint">正在看现在有哪些手能干活…</p>
      ) : !unified && ctx.unifiedError ? (
        // 限流/断网时别装作「没有」，给一句人话＋一个能重试的落点。
        <p className="flex flex-wrap items-center gap-1 text-size-caption text-master-ink-faint">
          现成的清单这次没取到。
          <TapTarget
            type="button"
            onClick={() => void loadUnified(false)}
            className="rounded-md px-1 py-0.5 underline underline-offset-2 transition hover:text-master-ink"
          >
            重试
          </TapTarget>
        </p>
      ) : starters.length === 0 ? null : (
        <div className="w-full max-w-[560px]">
          <ul className="space-y-1">
            {visible.map((item) => {
              const { title, description } = unifiedRowLabel(item)
              return (
                <li
                  key={item.id}
                  className="group flex items-center gap-2 rounded-md border border-master-line bg-master-surface/70 px-3 py-2.5 transition hover:border-master-line-2 hover:bg-master-surface"
                >
                  {/* 名字与简介分成两级字号：同档字号并排时，「DevOps 工程师 Docker/…」会读成一句没有分隔的话。
                      整组用一个 min-w-0 flex-1 容器承住，窄窗口下名字先截断，不再把按钮挤出去。
                      2026-12-15：补上统一首字头像，空态清单与「全部（三套）」认人方式一致；
                      头像状态取运行态，正在跑/上次崩了在这里也一眼看得见。 */}
                  <div className="flex min-w-0 flex-1 items-center gap-2">
                    <AgentAvatar
                      name={title}
                      status={agentAvatarStatus({
                        status: item.status,
                        lastRunStatus: item.stats?.lastRunStatus,
                      })}
                      size="sm"
                    />
                    <div className="flex min-w-0 flex-1 items-baseline gap-1.5">
                      <span className="shrink-0 truncate text-size-label font-medium text-master-ink">
                        {title}
                      </span>
                      <span className="min-w-0 flex-1 truncate text-size-caption text-master-ink-faint">
                        {description}
                      </span>
                    </div>
                  </div>
                  {/* 纯文字可点层(TapTarget),不是按钮:同行的「展开剩下 N 只」也是这个形态。
                      2026-12-15 前这里是 px-1.5 py-0.5 + rounded + group-hover:bg-master-soft,
                      被判成「TapTarget 实为按钮形态」(门 343 第三组)—— 有底色有圆角就该走
                      MasterButton,而这里要的是列表行里一条不抢戏的动作,故收成带下划线的文字链。 */}
                  <TapTarget
                    type="button"
                    onClick={() => dispatchTo(title)}
                    aria-label={`派一件活给${title}`}
                    className="inline-flex shrink-0 items-center gap-0.5 text-size-caption text-master-gold underline underline-offset-2 transition hover:text-master-ink"
                  >
                    派一件活
                    <ArrowRight className="h-3 w-3" aria-hidden />
                  </TapTarget>
                </li>
              )
            })}
          </ul>
          {rest > 0 ? (
            <TapTarget
              type="button"
              onClick={() => setExpanded((v) => !v)}
              aria-expanded={expanded}
              className="mt-1 rounded-md px-1 py-0.5 text-size-caption text-master-ink-subtle underline underline-offset-2 transition hover:text-master-ink"
            >
              {expanded ? '收起来' : `展开剩下 ${rest} 只`}
            </TapTarget>
          ) : null}
        </div>
      )}

      {/*
        底部只留「怎么开口」这一层（2026-12-15 收敛）。
        原来这里还并排着「新建智能体」主按钮和「看看系统内置的智能体」链接 ——
        前者与页头常驻的那枚主按钮同一视野、同一个动作；后者与上面「展开剩下 N 只」
        说的是同一件事（都是"看更多"）。两个主 CTA 抢注意力，反而没人看示例。
        建法已经写在标题那句「说一句"帮我建一个…"就能建」里，这里不再重复。
      */}
      <div className="mt-1 flex flex-col gap-1.5">
        <span className="text-size-caption text-master-ink-faint">
          不知道派给谁？直接跟总管说目标，它会自己挑人。也可以照这三句说（点一下填进对话，不直接发）：
        </span>
        {SUGGESTIONS.map((text) => (
          <TapTarget
            key={text}
            type="button"
            onClick={() => {
              setPendingAiPrompt(text)
              useAiPanelStore.getState().openMaster()
            }}
            className="max-w-[560px] rounded-md border border-dashed border-master-line bg-master-surface/50 px-3 py-1.5 text-left text-size-caption text-master-ink-muted transition hover:border-master-gold/50 hover:bg-master-surface hover:text-master-ink"
          >
            {text}
          </TapTarget>
        ))}
      </div>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
