// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 排行榜响应归一化(单一真相源,Web / RN 共用)
 *
 * 立因(2026-12-16 真机实测):`/api/ranking` 返回的是信封 `{ list, total }` 而不是数组,
 * 客户端两处(RN `RankingScreen`、Web `ranking/PageClient`)都把它当数组直接 `.map`,
 * RN 侧在 async 里抛 `TypeError` ⇒ `loading` 永远停在 true,排行榜页永久骨架屏;
 * Web 侧渲染成空列表。这属于本仓已知病族「把信封当数组 ⇒ 界面静默空列表」
 * (`packages/api-client/src/client.ts` 注释里的 15 族)。
 *
 * 这里做三件事,页面侧不再各写一份:
 *   1. `readListEnvelope` 兼容 `T[]` / `{ list }` / `{ items }` / `{ rows }` / `{ data }` 五种形态;
 *   2. `toRankingRows` 把各版后端字段(`id|userId`、`points|score|experience`)统一成一种行;
 *   3. 缺昵称时兜底「用户 + id 末四位」,缺排名时按数组顺序补,保证界面永远有可读内容。
 */

export interface RankingRow {
  /** 用户标识(后端可能叫 id 或 userId) */
  id: string
  /** 名次,1 起 */
  rank: number
  /** 展示昵称,永不为空 */
  nickname: string
  /** 头像地址,可为空 */
  avatar: string | null
  /** 榜值(积分/经验),非负整数 */
  points: number
  /** 等级;后端未给该列时为 null(页面据此不渲染等级,不拿 0 级冒充) */
  level: number | null
}

type Dict = Record<string, unknown>

const isDict = (v: unknown): v is Dict => typeof v === 'object' && v !== null && !Array.isArray(v)

const readString = (v: unknown): string => (typeof v === 'string' ? v.trim() : '')

const readNumber = (v: unknown, fallback: number): number => {
  if (typeof v === 'number' && Number.isFinite(v)) return v
  if (typeof v === 'string' && v.trim() !== '' && Number.isFinite(Number(v))) return Number(v)
  return fallback
}

/** 从任意形态的响应信封里取出数组;取不到一律返回空数组(绝不抛错) */
export function readListEnvelope(payload: unknown, depth = 0): Dict[] {
  if (Array.isArray(payload)) return payload.filter(isDict)
  if (!isDict(payload)) return []
  for (const key of ['list', 'items', 'rows', 'data'] as const) {
    const value = payload[key]
    if (Array.isArray(value)) return value.filter(isDict)
    // 双层信封(`{ data: { list } }`)允许再拆一层,深度上限防止自引用死循环
    if (key === 'data' && depth < 2 && isDict(value)) {
      const nested = readListEnvelope(value, depth + 1)
      if (nested.length > 0) return nested
    }
  }
  return []
}

/** 榜单行兜底昵称:后端旧版本只回 userId 时,至少让人看得出是谁 */
const fallbackNickname = (id: string, index: number): string => {
  const tail = id.replace(/[^0-9a-zA-Z]/g, '').slice(-4)
  return tail ? `用户${tail}` : `用户${index + 1}`
}

/**
 * 归一化榜单行。
 * @param payload 接口原始响应(data 层,已剥掉 code/message 外壳)
 */
export function toRankingRows(payload: unknown): RankingRow[] {
  return readListEnvelope(payload).map((row, index) => {
    const id = readString(row.id) || readString(row.userId) || readString(row.user_id) || `row-${index + 1}`
    const rawNickname = readString(row.nickname) || readString(row.nickName) || readString(row.name)
    const rank = readNumber(row.rank, index + 1)
    return {
      id,
      rank: rank > 0 ? Math.trunc(rank) : index + 1,
      nickname: rawNickname || fallbackNickname(id, index),
      avatar: readString(row.avatar) || null,
      points: Math.max(0, Math.trunc(readNumber(row.points ?? row.score ?? row.experience, 0))),
      level: row.level === undefined || row.level === null
        ? null
        : Math.max(0, Math.trunc(readNumber(row.level, 0))),
    }
  })
}

/**
 * 名次徽章文案(单一真相源,Web / RN / 小程序镜像只消费)
 *
 * 立因(2026-12-16 李总真机验收):列表行与前三甲徽章原来各自写死 `` `#${rank}` ``,
 * 界面出现「#4」这种舶来井号。名次本身就是序数词,中文界面给纯数字即可,
 * 完整语义(第 4 名)由详情页承接。格式只在这里定义,页面不许再拼 "#"。
 */
export function rankBadgeText(rank: number): string {
  return Number.isFinite(rank) && rank > 0 ? String(Math.trunc(rank)) : ''
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
