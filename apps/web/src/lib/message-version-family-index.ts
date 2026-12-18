// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 版本族位置索引(2026-12-17 对标 Chrome 性能):
 *
 * 旧实现 MessageList 在 useMemo 里对每条消息调用一次 versionFamilyPosition(messages, m.id),
 * 而 versionFamilyPosition 每次都要 messages.find(...) 定位目标 —— 流式每来一个 token,
 * 整份 messages 引用都会变, useMemo 重算一次 O(N²) 扫描(500 条消息 ≈ 12.5 万次比较/帧,
 * 长会话叠加流式立刻掉帧)。
 *
 * 本函数一次线性扫描建族、单次排序,产出与逐条调用 versionFamilyPosition 完全一致的
 * 位置信息(Map 只包含有族坐标且族内成员 ≥2 的消息)。
 */
import {
  hasVersionFamilyCoords,
  versionFamilyRootId,
  type VersionFamilyMessage,
} from '@/lib/message-version-family'

export interface MessageVersionInfo {
  rootId: string
  index: number
  total: number
  entries: { id: string; ordinal: number; summary: string }[]
}

type VersionInfoEntry = MessageVersionInfo['entries'][number]

function sameVersionEntries(
  a: ReadonlyArray<VersionInfoEntry>,
  b: ReadonlyArray<VersionInfoEntry>,
): boolean {
  if (a.length !== b.length) return false
  for (let i = 0; i < a.length; i++) {
    const x = a[i]!
    const y = b[i]!
    if (x.id !== y.id || x.ordinal !== y.ordinal || x.summary !== y.summary) return false
  }
  return true
}

export function buildVersionInfoByMessageId<M extends VersionFamilyMessage & { content?: unknown }>(
  messages: readonly M[],
  previous?: ReadonlyMap<string, MessageVersionInfo>,
): Map<string, MessageVersionInfo> {
  const infoByMessageId = new Map<string, MessageVersionInfo>()
  const familyOf = new Map<string, { member: M; index: number }[]>()

  for (let i = 0; i < messages.length; i++) {
    const m = messages[i]!
    if (!hasVersionFamilyCoords(m)) continue
    const rootId = versionFamilyRootId(m)
    const bucket = familyOf.get(rootId)
    if (bucket) bucket.push({ member: m, index: i })
    else familyOf.set(rootId, [{ member: m, index: i }])
  }

  for (const [rootId, bucket] of familyOf) {
    if (bucket.length < 2) continue
    // 与 versionFamilyMembers 同一排序口径:按 siblingIndex 升序,平局取输入序
    bucket.sort((a, b) => {
      const delta = (a.member.siblingIndex ?? 0) - (b.member.siblingIndex ?? 0)
      return delta !== 0 ? delta : a.index - b.index
    })
    const nextEntries = bucket.map((item, i) => ({
      id: item.member.id,
      ordinal: i + 1,
      summary:
        typeof item.member.content === 'string' ? item.member.content.slice(0, 60) : '',
    }))
    // 性能(2026-12-17 对标 Chrome):流式每帧 messages 引用都变,但未改动的版本族
    // 若每次都生成新 entries/新 info 对象,React.memo(MessageItem) 会因 versionInfo
    // 引用变化而击穿,整列带多版本的消息每帧重渲染。内容完全等价时复用上一版引用。
    const prevEntries = previous?.get(bucket[0]!.member.id)?.entries
    const entries =
      prevEntries && sameVersionEntries(prevEntries, nextEntries) ? prevEntries : nextEntries
    for (let i = 0; i < bucket.length; i++) {
      const member = bucket[i]!.member
      const prev = previous?.get(member.id)
      infoByMessageId.set(
        member.id,
        prev &&
          prev.rootId === rootId &&
          prev.index === i &&
          prev.total === bucket.length &&
          prev.entries === entries
          ? prev
          : {
              rootId,
              index: i,
              total: bucket.length,
              entries,
            },
      )
    }
  }

  return infoByMessageId
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
