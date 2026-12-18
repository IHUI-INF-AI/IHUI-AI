// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// scripts/lib/post-merge-invariant-gate.mjs —— 「合并后强制校验」唯一出口(2026-12-17 立)。
//
// 立因(实测,不是推演):
//   2026-12-15 b86afeb6d「refactor(packages): 收敛共享层遗留改动」把 23cb669d2 刚补的
//   生态聚合页三入口五语词条整段回退(packages/i18n/messages/shared/*.json 回到修复前祖先 blob);
//   2026-12-16/17 又两次出现「源改了、派生件没重生」:Switch.tsx 改后小程序 ui-routes 自述钉 stale、
//   zh-TW 改字后离线语言包 stale。三次的共同点是**合并/收敛完成后没有任何东西强制复核一遍**,
//   残红只能靠下一位会话顺手捡到 —— 捡不到就长期躺着,直到某次门禁把它拦在推送口。
//
// 做法:旁路合并(git-sync-converge 用 merge-tree + commit-tree + update-ref,不跑任何 git 钩子)
// 在推进 HEAD **之前**,拿仓内已有的「关键修复在位清单」(scripts/data/critical-invariants.json)
// 去核**合并结果树**(check-critical-invariants.mjs --ref=<mergeSha>,判据单源,本层不另抄一份):
//   · 全部锚点在位 ⇒ ok(并量出文件数/锚点数,防"静默通过=根本没跑")
//   · 缺任一锚点   ⇒ missing(拒绝推进;缺失修复不许被合并咽下)
//   · 取不到结论   ⇒ undetermined(fail-closed 按拦处理,不折成绿)
//
// 应急出口(与 git-sync-converge 其余复量同款):IHUI_SKIP_CONVERGE_INVARIANT_VERIFY=1 **必须同时带**
// IHUI_SKIP_CONVERGE_INVARIANT_VERIFY_REASON=<原因>(去空白 ≥8 字符);裸跳门不放行。
//
// 派生纪律:一律 process.execPath + 脚本路径(绝对),禁裸 `node`(PATH 在钩子/守护上下文不可靠);
// stdio 显式接管(§12g);子进程失败只归"未判定",绝不吞。
import { spawnSync } from 'node:child_process'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
export const REPO_ROOT = resolve(HERE, '..', '..')
export const CHECKER_REL = 'scripts/security/check-critical-invariants.mjs'
export const SKIP_ENV = 'IHUI_SKIP_CONVERGE_INVARIANT_VERIFY'
export const SKIP_REASON_ENV = 'IHUI_SKIP_CONVERGE_INVARIANT_VERIFY_REASON'
/** 跳门理由最短长度(与 ancestor-downgrade.mjs 的 intentional-revert 依据同一口径:去空白 ≥8 字符)。 */
export const MIN_SKIP_REASON_LEN = 8

/**
 * 在合并结果(提交 sha)上复量关键修复在位清单。
 * @param {{ mergeSha?: string, root?: string, env?: NodeJS.ProcessEnv, timeoutMs?: number }} [opts]
 * @returns {{ status: 'ok'|'missing'|'undetermined', files: number, anchors: number, missing: Array<{path:string,anchor:string,why?:string}>, why?: string }}
 */
export function verifyMergeInvariants({
  mergeSha,
  root = REPO_ROOT,
  env = process.env,
  timeoutMs = 120_000,
} = {}) {
  const sha = String(mergeSha ?? '').trim()
  if (!/^[0-9a-f]{7,40}$/i.test(sha)) {
    return {
      status: 'undetermined',
      files: 0,
      anchors: 0,
      missing: [],
      why: `合并提交 sha 形态不合法:${JSON.stringify(mergeSha)}`,
    }
  }
  const base = root ? resolve(root) : REPO_ROOT
  const script = join(base, CHECKER_REL)
  const r = spawnSync(process.execPath, [script, `--ref=${sha}`, '--json'], {
    cwd: base,
    encoding: 'utf8',
    windowsHide: true,
    timeout: timeoutMs,
    stdio: ['ignore', 'pipe', 'pipe'],
    env,
  })
  if (r.error) {
    return {
      status: 'undetermined',
      files: 0,
      anchors: 0,
      missing: [],
      why: String(r.error.message ?? r.error),
    }
  }
  let out = null
  try {
    out = JSON.parse(String(r.stdout ?? '').trim())
  } catch {
    out = null
  }
  if (r.status === 0 && out && out.ok === true) {
    return {
      status: 'ok',
      files: Number(out.files) || 0,
      anchors: Number(out.anchors) || 0,
      missing: [],
    }
  }
  if (r.status === 1 && out && Array.isArray(out.missing)) {
    return {
      status: 'missing',
      files: Number(out.files) || 0,
      anchors: Number(out.anchors) || 0,
      missing: out.missing,
    }
  }
  const detail = String((r.stderr || r.stdout || '') ?? '')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
    .slice(-2)
    .join(' | ')
    .slice(0, 300)
  return {
    status: 'undetermined',
    files: 0,
    anchors: 0,
    missing: [],
    why: detail || `check-critical-invariants 退出码 ${r.status}(无可用输出)`,
  }
}

/**
 * 合并后强制校验的裁决(纯函数,镜像测试可直接喂构造面)。
 * 口径:ok 才放行;skip 带理由才放行(留痕 skipUsed);裸 skip 不放行;其余(missing/undetermined)一律拦。
 * @param {{ status?: string, skip?: boolean|string, reason?: string }} [opts]
 * @returns {{ block: boolean, skipUsed: boolean, bareSkip: boolean, kind: 'ok'|'missing'|'undetermined' }}
 */
export function invariantGateVerdict({ status, skip = false, reason = '' } = {}) {
  const kind = status === 'ok' ? 'ok' : status === 'missing' ? 'missing' : 'undetermined'
  if (kind === 'ok') return { block: false, skipUsed: false, bareSkip: false, kind }
  const skipAsked = skip === true || skip === '1'
  const reasonText = String(reason ?? '').trim()
  if (skipAsked) {
    if (reasonText.length < MIN_SKIP_REASON_LEN) {
      return { block: true, skipUsed: false, bareSkip: true, kind }
    }
    return { block: false, skipUsed: true, bareSkip: false, kind }
  }
  return { block: true, skipUsed: false, bareSkip: false, kind }
}

export const __test__ = { verifyMergeInvariants, invariantGateVerdict, SKIP_ENV, SKIP_REASON_ENV }
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
