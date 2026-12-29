// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * intentional-file-deletion.mjs —— **整文件有意删除**的通知书通道(单一真相源)。
 *
 * ## 存在理由(2026-11-04 实测事故)
 *
 * `scripts/heal-worktree-tracked.mjs` 的 `findOrphanedDeletions()` 把「工作树缺 ∧ 索引 blob
 * == HEAD blob ∧ HEAD 有该路径」三条同时成立的文件判为"被外部删除",然后
 * `git restore --source=HEAD --worktree` 无条件复活它。那三条判据在下面两种成因上**同形**:
 *
 *   ① 会话有意 `rm` 掉一个 tracked 文件(尚未 `git rm`,索引仍记着它);
 *   ② 宿主清理层批量误删。
 *
 * 2026-11-04 的实测后果:一次 24 件的「零运行时 import 孤儿副本」清理,删除动作每轮被
 * 复活;只能靠对象空间提交(`commit-tree` 直推)绕过工作树才落地。同类事故 2026-09-24
 * 已发生过一次(`heal-worktree-tracked.mjs:430` 注释:"差点咬掉并发会话正在收口的 4 个
 * 分类栏文件"),当时的解法是给**漂移**层加 mtime 窗口 —— 而"文件已被删"这一型结构上
 * 够不到窗口判据(stat 抛 ENOENT,没有 mtime 可读)。
 *
 * ## 本通道的语义:证据,不是登记表
 *
 * 通知书带 `reason`(≥10 字,逼人写清为什么删)与 `until`(ISO 日期,到期自动失效)。
 * 它不是"登记一次永久免检":到期即失效,失效后 healer 恢复照旧 —— 忘删的通知书不会
 * 永久保护一只真被宿主干掉的目录。
 *
 * ## 三态纪律(与 `lib/deletion-intent.mjs` / `lib/intentional-deletions.mjs` 同源)
 *
 *   - `absent`   —— 面取不到该文件 ⇒ 按零条目判,并按"缺席"报出(不静默当空表);
 *   - `broken`   —— 文本存在但行解不开/形状不对 ⇒ 交调用方落 exit 2,**绝不放行恢复**;
 *   - `entries`  —— 已过形状的条目;`defective` 是被拒的条目(逐条点名,不当通知书用)。
 *
 * 失效方向恒为"多要一次定向说明",不是"多放一次恢复"(AGENTS §0.10)。
 */
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { localDayKey } from './today.mjs'

/** 通知书台账(入版本库:换机/换克隆后同一路径的删除仍有证据)。 */
export const INTENTIONAL_FILE_DELETION_FILE = 'scripts/data/intentional-file-deletions.jsonl'
/** 理由最小字数(不读成句就不算理由;与 deletion-intent 的 REASON_MIN 同量级但独立常数)。 */
export const NOTICE_REASON_MIN = 10

/** 路径归一:反斜杠转正斜杠、去前导 `./`、折叠重复斜杠。 */
export function normalizeNoticePath(p) {
  return String(p || '')
    .replace(/\\/g, '/')
    .replace(/^\.\//, '')
    .replace(/\/{2,}/g, '/')
    .trim()
}

/**
 * 台账文本 → 条目。三态见文件头注。
 * 条目形状:`{ line, path, reason, until }`;`defective` 里每条带 `why`。
 */
export function parseFileDeletionNotices(text) {
  const out = { absent: false, broken: null, entries: [], defective: [] }
  if (text === null || text === undefined) return { ...out, absent: true }
  const lines = String(text).split(/\r?\n/)
  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i]
    if (!raw.trim() || raw.trimStart().startsWith('//')) continue
    let j
    try {
      j = JSON.parse(raw)
    } catch (e) {
      return { ...out, broken: `通知书第 ${i + 1} 行 JSON 解不开:${e.message}` }
    }
    if (!j || typeof j !== 'object' || Array.isArray(j))
      return { ...out, broken: `通知书第 ${i + 1} 行不是对象(形状漂了,不静默当空表用)` }
    // 路径两种承载:明写 `path`,或 `pathB64`(UTF-8 路径的 base64)。
    // 后者用于历史旧名路径 —— 台账要保留可核对的完整路径,又不把旧名重新写回仓库文本。
    let rawPath = typeof j.path === 'string' ? j.path : ''
    if (!rawPath && typeof j.pathB64 === 'string') {
      try {
        rawPath = Buffer.from(j.pathB64, 'base64').toString('utf8')
      } catch {
        rawPath = ''
      }
    }
    const entry = {
      line: i + 1,
      path: normalizeNoticePath(rawPath),
      reason: typeof j.reason === 'string' ? j.reason.trim() : null,
      until: typeof j.until === 'string' ? j.until.trim() : null,
    }
    const why = !entry.path
      ? 'path 缺失'
      : !entry.reason || entry.reason.length < NOTICE_REASON_MIN
        ? `reason 缺失或未成句(<${NOTICE_REASON_MIN} 字)`
        : entry.until && !/^\d{4}-\d{2}-\d{2}$/.test(entry.until)
          ? `until 不是 ISO 日期:${entry.until}`
          : null
    if (why) out.defective.push({ ...entry, why })
    else out.entries.push(entry)
  }
  return out
}

/** 读仓根下的通知书台账;文件不存在返回 `absent`(不猜内容)。 */
export function readFileDeletionNotices(repoRoot) {
  try {
    const abs = join(repoRoot, INTENTIONAL_FILE_DELETION_FILE)
    if (!existsSync(abs)) return parseFileDeletionNotices(null)
    return parseFileDeletionNotices(readFileSync(abs, 'utf8'))
  } catch {
    return parseFileDeletionNotices(null)
  }
}

/**
 * 批量删除落地时把「有意删除」通知书追加进台账文本(单一格式输出口)。
 *
 * 去重口径:台账里已有该路径(含过期条目)就不再追加,保证台账同一路径只有一行
 * (T14 自洽契约)。reason 不足 NOTICE_REASON_MIN 字或台账坏档 ⇒ `{ ok:false }`,
 * 调用方不得静默写坏台账。返回新文本与本次新增路径,不改磁盘(由调用方写/入库)。
 */
export function appendDeletionNoticeRows(text, paths, { reason, until = null, today = todayIso() } = {}) {
  const notices = parseFileDeletionNotices(text ?? '')
  if (notices.broken) return { ok: false, why: `台账坏档:${notices.broken}`, text: text ?? '', added: [] }
  const reasonText = typeof reason === 'string' ? reason.trim() : ''
  if (reasonText.length < NOTICE_REASON_MIN)
    return { ok: false, why: `reason 不足 ${NOTICE_REASON_MIN} 字`, text: text ?? '', added: [] }
  const untilText = typeof until === 'string' ? until.trim() : ''
  if (untilText && !/^\d{4}-\d{2}-\d{2}$/.test(untilText))
    return { ok: false, why: `until 不是 ISO 日期:${untilText}`, text: text ?? '', added: [] }
  if (untilText && untilText < today)
    return { ok: false, why: `until 早于今天(${today}):${untilText}`, text: text ?? '', added: [] }
  const existing = new Set(notices.entries.map((e) => e.path))
  const added = []
  for (const raw of paths ?? []) {
    const p = normalizeNoticePath(raw)
    if (!p || existing.has(p)) continue
    existing.add(p)
    added.push(p)
  }
  if (!added.length) return { ok: true, text: text ?? '', added }
  const base = text ?? ''
  const sep = base === '' || base.endsWith('\n') ? '' : '\n'
  const rows = added.map((p) => JSON.stringify({ path: p, reason: reasonText, ...(untilText ? { until: untilText } : {}) }))
  return { ok: true, text: `${base}${sep}${rows.join('\n')}\n`, added }
}

/** 今天的 ISO 日期(`YYYY-MM-DD`),时区取本地 —— 与台账 `until` 同口径。 */
export function todayIso(now = new Date()) {
  return localDayKey(now)
}

/**
 * 建索引:归一化路径 → 最近一条有效通知书;**已过期的单独成集**。
 * 同一路径多条时取 `until` 最晚的那条(续期语义),无 `until` 视为长期有效。
 * 已过期的不进 `active`,但进 `expired` 供调用方点名 —— 过期不是"没登记过",是"登记失效了"。
 */
export function buildNoticeIndex(notices, today = todayIso()) {
  const active = new Map()
  const expired = new Map()
  for (const e of notices?.entries ?? []) {
    const p = normalizeNoticePath(e.path)
    if (!p) continue
    if (e.until && e.until < today) {
      expired.set(p, e)
      continue
    }
    const prev = active.get(p)
    if (!prev) active.set(p, e)
    else if (!prev.until) continue
    else if (!e.until || e.until > prev.until) active.set(p, e)
  }
  return { active, expired }
}

/**
 * 便捷判据:`path` 是否持有一张有效通知书。
 * 取不到/坏档 ⇒ `{ declared: false, verdict: 'undetermined', why }` ——
 * **调用方不得把 `undetermined` 读成"没声明"**(§0.3),healer 应据此**只报数不恢复**。
 */
export function isDeletionDeclared(notices, path, today = todayIso()) {
  if (notices?.broken) return { declared: false, verdict: 'undetermined', why: notices.broken }
  if (notices?.absent)
    return { declared: false, verdict: 'absent-ledger', why: '通知书台账不存在' }
  const p = normalizeNoticePath(path)
  const { active, expired } = buildNoticeIndex(notices, today)
  if (active.has(p)) return { declared: true, verdict: 'declared', entry: active.get(p) }
  if (expired.has(p))
    return { declared: false, verdict: 'expired', entry: expired.get(p), why: '通知书已过期' }
  return { declared: false, verdict: 'not-declared' }
}

/**
 * **提交侧复活判据**(2026-11-04 立,P0「第二条复活路径」)。
 *
 * ## 为什么 healer 侧那道闸不够
 *
 * healer 的通知书闸拦的是「恢复」:它让 `git restore` 不再把有意删除的文件放回工作树。
 * 但复活的**第二条路径**在提交器上:并发 agent 的工作树若已被更早一轮 healer 放回了那枚
 * 文件,它的 `git add -A` 会把该文件收编成"新增",提交面看起来完全正常 —— healer 够不到
 * 这一步。实证:`8331e5460a`(父提交正是修好 healer 的 `54feeb4011`)把 `105a55a40c`
 * 删掉的 3 件当新增提交了回来。
 *
 * ## 判据只拦「新增」,不拦「修改」
 *
 * 一件文件被有意删掉之后又要用回来是**允许**的 —— 但必须显式撤回通知书
 * (`--revoke-deletion`)。所以只有「相对 HEAD 为 A」的路径参与判据:一个仍被别处 import、
 * 因此需要编辑的文件不会因为台账里有同名记录而把提交卡死。
 *
 * ## 三态(与 isDeletionDeclared 同源)
 *
 *   - `clean`         —— 没有命中;或台账缺席/为空(无判据,不是"有问题");
 *   - `resurrected`   —— 命中(逐条带 `entry`,调用方据此点名理由与有效期);
 *   - `undetermined`  —— 台账坏档 ⇒ **判不出**,调用方只报不拦(§0.3:判不出不是定罪的许可证,
 *                        也不是恢复的许可证)。
 *
 * @param {{notices: object, addedPaths: Iterable<string>, today?: string}} arg
 *   `addedPaths` = 本枚提交里相对 HEAD 为 `A` 的路径集(调用方按索引面算,本函数不碰 git)。
 */
export function judgeResurrection({ notices, addedPaths, today = todayIso() } = {}) {
  if (notices?.broken)
    return { verdict: 'undetermined', hits: [], why: `台账解不开:${notices.broken}` }
  if (notices?.absent) return { verdict: 'clean', hits: [], why: '台账不存在,无判据' }
  const { active } = buildNoticeIndex(notices, today)
  if (active.size === 0) return { verdict: 'clean', hits: [], why: '台账无有效通知书' }
  const hits = []
  const seen = new Set()
  for (const raw of addedPaths ?? []) {
    const p = normalizeNoticePath(raw)
    if (!p || seen.has(p)) continue
    const entry = active.get(p)
    if (!entry) continue
    seen.add(p)
    hits.push({ path: p, entry })
  }
  return hits.length > 0
    ? { verdict: 'resurrected', hits }
    : { verdict: 'clean', hits: [], why: '新增面与台账无交集' }
}

// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
