// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 我的额度卡册（2026-11-30 立）。
 *
 * 一块「领了会亮」的收集册，落在 /free-ai 页，不新开页。
 * 等级由后端按连续领取次数算（daily 7/15/30、weekly 2/4/8、monthly 1/2/3、
 * 一次性按金额 10/50/100 元），前端只负责把亮度讲清楚：
 * 纸卡是还没领，点亮算入门，蓝金闪逐级加光，活动结束盖绝版章。
 *
 * 为什么不用彩虹闪卡那套：全站主色是紫色，动效统一走紫光环绕，
 * 这里只把「闪」做成紫金双环，不引入第二个视觉体系。
 */

import { useCallback, useEffect, useMemo, useState } from 'react'
import { useTranslations } from 'next-intl'
import { Layers, Loader2, Sparkles, Stamp } from 'lucide-react'

import { listFreeTokenCards, type FreeTokenCard, type FreeTokenCardLevel } from '@ihui/api-client'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { cn } from '@/lib/utils'

/** 等级 → 卡面样式（纸卡最素，闪卡紫金双环）。 */
const LEVEL_CARD: Record<FreeTokenCardLevel, string> = {
  paper: 'border-stroke-default bg-background',
  // 豁免类别: 彩色卡面效果光(等级皮肤,非层级投影)
  lit: 'border-stroke-brand-ai-soft bg-violet-500/5 shadow-[0_0_18px_-10px_rgba(139,92,246,0.7)]',
  // 豁免类别: 彩色卡面效果光(等级皮肤,非层级投影)
  blue: 'border-stroke-info-soft bg-sky-500/5 shadow-[0_0_20px_-10px_rgba(56,189,248,0.8)]',
  // 豁免类别: 彩色卡面效果光(等级皮肤,非层级投影)
  gold: 'border-stroke-warning-soft bg-amber-500/5 shadow-[0_0_22px_-10px_rgba(245,158,11,0.85)]',
  // 豁免类别: 彩虹卡面效果光(等级皮肤,非层级投影)
  rainbow:
    'border-stroke-brand-ai-soft bg-gradient-to-br from-violet-500/10 via-fuchsia-500/5 to-amber-400/10 shadow-[0_0_0_1px_rgba(217,70,239,0.35),0_0_28px_-8px_rgba(217,70,239,0.75)]',
}

/** 等级 → 徽标文字色。 */
const LEVEL_TEXT: Record<FreeTokenCardLevel, string> = {
  paper: 'text-muted-foreground',
  lit: 'text-violet-300',
  blue: 'text-sky-300',
  gold: 'text-amber-300',
  rainbow: 'text-fuchsia-300',
}

function fmtYuan(cents: number): string {
  const yuan = cents / 100
  if (Number.isInteger(yuan)) return String(yuan)
  return yuan.toFixed(2).replace(/0+$/, '').replace(/\.$/, '')
}

function levelKey(level: FreeTokenCardLevel): string {
  return level === 'paper'
    ? 'levelPaper'
    : level === 'lit'
      ? 'levelLit'
      : level === 'blue'
        ? 'levelBlue'
        : level === 'gold'
          ? 'levelGold'
          : 'levelRainbow'
}

export function FreeTokenCards() {
  const t = useTranslations('freeAi')
  const { ready, allow } = useAuthGate()

  const [cards, setCards] = useState<FreeTokenCard[] | null>(null)
  const [loading, setLoading] = useState(true)
  const [hidden, setHidden] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    const res = await listFreeTokenCards()
    const payload = res.success ? res.data : null
    if (!payload) {
      // 未登录就没必要在这块反复提示，整块收起，页面仍可看额度列表
      setHidden(true)
      setLoading(false)
      return
    }
    setCards(payload.cards)
    setLoading(false)
  }, [])

  useEffect(() => {
    // 登录态门（2026-12-01）：卡册是登录专属数据，匿名访客一进页面就请求，
    // 拿回的 401 会被全局 401 钩子读成「会话过期」并弹登录框——把公开页的第一步
    // 变成了拦注册。这里先等登录态判完，未登录就整块收起，一个字节都不发。
    if (!ready) return
    if (!allow) {
      setHidden(true)
      setLoading(false)
      return
    }
    void load()
  }, [ready, allow, load])

  const stats = useMemo(() => {
    const list = cards ?? []
    return {
      total: list.length,
      rainbow: list.filter((c) => c.level === 'rainbow').length,
      gold: list.filter((c) => c.level === 'gold').length,
      blue: list.filter((c) => c.level === 'blue').length,
      ended: list.filter((c) => c.ended).length,
    }
  }, [cards])

  // 登录态还没判完就别先挂一坨骨架：匿名访客会看到「加载中」闪一下又整块消失。
  if (!ready || hidden) return null

  return (
    <section className="mt-8" data-testid="free-token-cards">
      <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
        <div>
          <div className="mb-1 inline-flex items-center gap-1.5 rounded-md bg-violet-500/10 px-2.5 py-1 text-size-badge font-medium text-violet-300">
            <Layers className="h-3.5 w-3.5" />
            {t('cardsTitle')}
          </div>
          <p className="max-w-2xl text-label leading-relaxed text-muted-foreground">
            {t('cardsSub')}
          </p>
        </div>
        {cards && cards.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 text-size-badge text-muted-foreground">
            <span>{t('cardsStatTotal', { n: stats.total })}</span>
            {stats.rainbow > 0 && (
              <span className="text-fuchsia-300">
                {t('cardsStatRainbow', { n: stats.rainbow })}
              </span>
            )}
            {stats.gold > 0 && (
              <span className="text-amber-300">{t('cardsStatGold', { n: stats.gold })}</span>
            )}
            {stats.blue > 0 && (
              <span className="text-sky-300">{t('cardsStatBlue', { n: stats.blue })}</span>
            )}
            {stats.ended > 0 && <span>{t('cardsStatEnded', { n: stats.ended })}</span>}
          </div>
        )}
      </div>

      {loading && !cards && (
        <div className="flex items-center justify-center gap-2 py-6 text-label text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" />
          {t('cardsTitle')}
        </div>
      )}

      {cards && cards.length === 0 && (
        <div className="rounded-lg border border-stroke-default border-dashed p-5 text-center">
          <Sparkles className="mx-auto mb-2 h-5 w-5 text-muted-foreground" />
          <p className="text-label text-muted-foreground">{t('cardsEmpty')}</p>
        </div>
      )}

      {cards && cards.length > 0 && (
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4">
          {cards.map((card) => (
            <div
              key={card.id}
              className={cn(
                'group ui-lift relative overflow-hidden rounded-lg border border-stroke-default p-3',
                LEVEL_CARD[card.level],
                card.ended && 'opacity-70 grayscale-[0.6]',
              )}
            >
              <div className="truncate text-size-badge text-muted-foreground">{card.provider}</div>
              <div
                className="mt-0.5 line-clamp-2 min-h-[2.4em] text-label font-semibold"
                title={card.title}
              >
                {card.title}
              </div>
              <div className="mt-2 flex items-end justify-between">
                <span className="text-size-badge text-muted-foreground">
                  {card.amountCents > 0 ? `¥${fmtYuan(card.amountCents)}` : card.amountText || '—'}
                </span>
                <span className={cn('text-size-badge font-medium', LEVEL_TEXT[card.level])}>
                  {t(levelKey(card.level))}
                </span>
              </div>
              {card.streakCount > 1 && (
                <div className="mt-1 text-size-badge text-muted-foreground">
                  {t('cardsStreak', { n: card.streakCount })}
                </div>
              )}
              {card.ended && (
                <div className="pointer-events-none absolute -right-6 top-2 rotate-12 border border-stroke-danger-soft bg-rose-500/10 px-2 py-0.5 text-size-badge text-rose-300">
                  <Stamp className="mr-0.5 inline h-2.5 w-2.5" />
                  {t('cardsEndedStamp')}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  )
}

export default FreeTokenCards
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
