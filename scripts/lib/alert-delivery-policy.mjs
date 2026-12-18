// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 告警投递降噪策略(规则化配置的唯一读取口,§0.6 单一真相源)。
 *
 * 只决定「同一族告警多久最多寄一封」,**不改判据语义**:breach / unjudged / 断流档
 * 仍由各尺子原样产出,收信人看到的正文、出路、读数一字不少。策略表 =
 * `scripts/data/alert-delivery-policy.json`,每条必须带 reason / owner / reviewBy;
 * 到期即不再压(失效方向回到"多喊一次",绝不静默)。
 */
import { readFileSync } from 'node:fs'

export const ALERT_DELIVERY_POLICY_FILE = 'scripts/data/alert-delivery-policy.json'

/** 存量结构态默认提醒窗口:30 天。到期只提醒一次,不按日重报。 */
export const STANDING_REMINDER_DEFAULT_MS = 30 * 24 * 60 * 60 * 1000

function normEntry(raw) {
  if (!raw || typeof raw !== 'object') return null
  const id = String(raw.id || '').trim()
  const prefix = String(raw.prefix || '').trim()
  const cooldownMs = Number(raw.cooldownMs)
  const reason = String(raw.reason || '').trim()
  const owner = String(raw.owner || '').trim()
  const reviewBy = String(raw.reviewBy || '').trim()
  if (!id || !prefix || !Number.isFinite(cooldownMs) || cooldownMs <= 0) return null
  if (!reason || !owner || !/^\d{4}-\d{2}-\d{2}$/.test(reviewBy)) return null
  // 存量结构态(2026-12-09 立):收信人当场无法整改、状态在若干天内不变的告警族。
  // 这类族按「状态不变就不复报」处理,只在 remindMs(默认 30 天)到期时补一封提醒;
  // 状态变化(故障升级/新增条目)仍走各尺子自己的内容变化重报,不受本开关影响。
  const standing = raw.standing === true
  const remindRaw = Number(raw.standingReminderMs)
  const standingReminderMs =
    standing && Number.isFinite(remindRaw) && remindRaw > 0 ? remindRaw : STANDING_REMINDER_DEFAULT_MS
  return { id, prefix, cooldownMs, standing, standingReminderMs, reason, owner, reviewBy }
}

/** 解析策略表;坏 JSON / 坏条目一律跳过(通知层不许因配置写坏而抛)。 */
export function parseAlertDeliveryPolicy(text) {
  let arr
  try {
    arr = JSON.parse(String(text ?? ''))
  } catch {
    return { entries: [], error: '配置不是合法 JSON' }
  }
  if (!Array.isArray(arr)) return { entries: [], error: '配置顶层必须是数组' }
  const entries = []
  const invalid = []
  for (const raw of arr) {
    const e = normEntry(raw)
    if (e) entries.push(e)
    else invalid.push(String(raw && raw.id ? raw.id : raw))
  }
  return { entries, invalid }
}

/** 读文件版本(读不到 ⇒ 空表 + 原因,调用方按默认窗口继续)。 */
export function loadAlertDeliveryPolicy(file) {
  try {
    return parseAlertDeliveryPolicy(readFileSync(file, 'utf8'))
  } catch (e) {
    return { entries: [], error: `读不到策略表(${String((e && e.code) || e).slice(0, 60)})` }
  }
}

/**
 * 按告警名匹配策略(前缀命中,长前缀优先,避免宽规则压掉窄规则)。
 * 已过期 ⇒ 返回 `{ expired: true, entry }`,调用方必须报名且**不压**。
 */
export function matchAlertDeliveryPolicy(name, entries, { today = new Date().toISOString().slice(0, 10) } = {}) {
  const n = String(name ?? '')
  const hit = (Array.isArray(entries) ? entries : [])
    .filter((e) => e && e.prefix && n.startsWith(e.prefix))
    .sort((a, b) => b.prefix.length - a.prefix.length)[0]
  if (!hit) return null
  if (hit.reviewBy < today) return { expired: true, entry: hit }
  return { expired: false, entry: hit }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
