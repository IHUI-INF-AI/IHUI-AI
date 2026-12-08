// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
// 个人中枢入口(2026-11-30 立,个人智能体批次 1a)。
//
// 只做一件事:把"人对中枢说的一句话"组装成引擎认得的触发(trigger),不做意图分类、
// 不猜档位、不掺策略。判据仍归 super-agent:addressed=true + actorId=本人 ⇒ 引擎按
// explicit 档接单建票;同一 clientTurnId 重复提交 ⇒ 同 id ⇒ 引擎回 duplicate,不建第二张票。
//
// 三条硬规矩:
//  1. **来源恒为 `hub:<端>`**,不借用 chat:/github: 之类的旧来源,收件箱才能把入口
//     和"这条是从哪个端说进来的"对上(投影器按 `hub:` 第二段认端)。
//  2. **归属只从令牌主体来**。ownerUserId 由路由从已鉴权的请求里取出,本层不接受
//     任何来自 body 的归属字段;actorId 必须等于 ownerUserId,否则引擎的
//     sessionIsAllowlist 会直接按 actor_mismatch 过滤掉。
//  3. **线程缺省按轮次独立** `hub-turn:<ownerUserId>:<轮次>`。中枢收件箱是"一件事一行":
//     同一句话重发靠 clientTurnId 幂等,不同的话必须各建一张票;要让后续话挂到同一条线,
//     由端上显式传 threadId。批次 1 还没有多线程 UI,但不能让"改轮播间距"和"修登录白屏"
//     悄悄并进同一张票 —— 那会让收件箱只看见第一句,其余四句变成看不见的分流输入。
//
// 本文件是纯函数层:随机数发生器可注入,不碰 db、不碰引擎实例,能离线单测。

import { randomUUID } from 'node:crypto'
import type { IncomingTrigger } from '@ihui/shared/super-agent'

/** 入口端。与 work_items.channel 的前三档一致(im/cron/github/api 另有来源,不在入口档)。 */
export const HUB_TURN_CHANNELS = ['web', 'mobile', 'desktop'] as const
export type HubTurnChannel = (typeof HUB_TURN_CHANNELS)[number]

/** 单句长度上限。与 /super-agent/triggers 的校验同一口径,避免"入口能进、引擎拒收"。 */
export const HUB_TURN_TEXT_MAX = 8000

/** 客户端轮次号上限。过长会撑爆 trigger_id 与工单输入表。 */
export const HUB_TURN_CLIENT_ID_MAX = 120

/** 每条入口轮次自己的线程名。同一 clientTurnId 重发时轮次相同,线程也相同。 */
export function hubTurnThread(ownerUserId: string, turnKey: string): string {
  return `hub-turn:${ownerUserId}:${turnKey}`
}

export interface HubTurnInput {
  /** 人说的话。首尾空白会去掉,中间原样保留 —— 范围唯一来源,不做改写。 */
  text: string
  /** 从哪个端说进来的。缺省按 web。 */
  channel?: HubTurnChannel
  /** 客户端生成的轮次号。带上它,重发同一句不会建第二张票。 */
  clientTurnId?: string
  /** 线程号。缺省落每人一条主线。 */
  threadId?: string
}

export interface HubTurnContext {
  /** 已鉴权请求里的主体。 */
  ownerUserId: string
  /** 随机源,单测可注入;缺省用 crypto.randomUUID。 */
  nonce?: () => string
}

/** 入口组装失败的原因。路由据此回 400,不把内部异常文案透给端上。 */
export class InvalidHubTurn extends Error {
  constructor(readonly reason: 'empty_text' | 'text_too_long' | 'client_id_too_long') {
    super(`invalid hub turn: ${reason}`)
    this.name = 'InvalidHubTurn'
  }
}

/**
 * 把一句人话组装成引擎触发。
 *
 * 返回的 triggerId 是幂等锚点:
 *  - 带 clientTurnId ⇒ `hub:<主体>:<clientTurnId>`,同一轮重发只会拿到 duplicate;
 *  - 不带 ⇒ `hub:<主体>:<随机>`,每次都算新的一轮(端上没给锚点,服务端不替它编)。
 */
export function buildHubTrigger(input: HubTurnInput, ctx: HubTurnContext): IncomingTrigger {
  const text = (input.text ?? '').trim()
  if (text.length === 0) throw new InvalidHubTurn('empty_text')
  if (text.length > HUB_TURN_TEXT_MAX) throw new InvalidHubTurn('text_too_long')

  const clientTurnId = (input.clientTurnId ?? '').trim()
  if (clientTurnId.length > HUB_TURN_CLIENT_ID_MAX) throw new InvalidHubTurn('client_id_too_long')

  const channel: HubTurnChannel = input.channel ?? 'web'
  const suffix = clientTurnId.length > 0 ? clientTurnId : (ctx.nonce ?? randomUUID)()
  const threadId = (input.threadId ?? '').trim() || hubTurnThread(ctx.ownerUserId, suffix)
  const triggerId = `hub:${ctx.ownerUserId}:${suffix}`

  return {
    id: triggerId,
    sourceId: `hub:${channel}`,
    threadId,
    // 归属与说话人恒为令牌主体:引擎的 sessionIsAllowlist 只放 actorId === ownerUserId。
    actorId: ctx.ownerUserId,
    // 点名说给中枢听的,按 explicit 档接单;fromBot=false 才会被当作人的请求。
    addressed: true,
    fromBot: false,
    text,
  }
}
