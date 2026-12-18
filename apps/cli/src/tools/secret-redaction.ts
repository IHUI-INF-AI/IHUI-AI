// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 工具结果里的凭据打码（第五十六轮）。
 *
 * 工具结果经常**顺手带回凭据**：`cat .env`、`git log -p`、`docker inspect`、
 * 报错栈里的 `Authorization: Bearer ...`、CI 日志里的 `AKIA...`。这些内容一旦
 * 进了上下文，就会跟着后续每一次请求一起发出去（还落进产物文件里长期留着）。
 *
 * 系统原先对这件事没有任何一层：结果原样进上下文、原样落盘。
 *
 * 三条纪律，都是为了"打码不制造新故障"：
 *
 *   ① **只打高置信形态**。六类前缀明确的凭据 + PEM 私钥头。不做"看起来像随机串"的
 *      启发式 —— 那会把哈希、UUID、base64 附件全部打成星号，然后没人再信任这个功能。
 *   ② **保留可辨识的头尾**。`.env` 里 `sk-proj-abc...xyz` 打码后仍要看得出"这是哪个 key"，
 *      否则排查时连"哪一行有问题"都说不清。规则是：长度 ≥ 16 留前 6 后 4，短的整段打掉。
 *   ③ **不改语义、不删行**。只替换凭据片段本身，行数、缩进、周围文字全部保留 ——
 *      模型仍然知道"这里有一个 key"，只是拿不到它。
 */

export type SecretKind =
  | 'openai-key'
  | 'anthropic-key'
  | 'github-token'
  | 'aws-access-key'
  | 'slack-token'
  | 'bearer-token'
  | 'private-key'

export interface SecretHit {
  kind: SecretKind
  /** 打码后的样子（便于报错与计数，不含原文） */
  masked: string
}

export interface RedactionResult {
  text: string
  hits: SecretHit[]
}

interface Rule {
  kind: SecretKind
  pattern: RegExp
}

/**
 * 规则表。每条都要求"前缀 + 足够长的随机体"，宁可漏掉边缘形态，也不误伤普通文本。
 */
const RULES: readonly Rule[] = [
  { kind: 'anthropic-key', pattern: /\bsk-ant-[A-Za-z0-9_-]{20,}/g },
  { kind: 'openai-key', pattern: /\bsk-(?:proj-)?[A-Za-z0-9_-]{20,}/g },
  { kind: 'github-token', pattern: /\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{30,}\b/g },
  { kind: 'github-token', pattern: /\bgithub_pat_[A-Za-z0-9_]{40,}\b/g },
  { kind: 'aws-access-key', pattern: /\bAKIA[0-9A-Z]{16}\b/g },
  { kind: 'slack-token', pattern: /\bxox[abp]-[A-Za-z0-9-]{20,}\b/g },
  { kind: 'bearer-token', pattern: /\bBearer\s+([A-Za-z0-9._~+/-]{20,}=*)/g },
  { kind: 'private-key', pattern: /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/g },
]

/** 打码：留前 6 后 4，短的整段打掉 */
export function maskSecret(value: string): string {
  if (value.length < 16) return '***'
  return `${value.slice(0, 6)}…${value.slice(-4)}`
}

/** 单次扫描 + 替换。幂等：已经打码的片段不会被二次命中（长度不够或含 `…`）。 */
export function redactSecrets(input: string): RedactionResult {
  if (typeof input !== 'string' || input === '') return { text: typeof input === 'string' ? input : '', hits: [] }
  const hits: SecretHit[] = []
  let text = input

  for (const rule of RULES) {
    text = text.replace(rule.pattern, (match, captured?: string) => {
      // Bearer 规则带一个捕获组：只打码 token 本身，`Bearer ` 前缀保留（它是语义）
      if (rule.kind === 'bearer-token' && typeof captured === 'string' && captured.length > 0) {
        const masked = maskSecret(captured)
        hits.push({ kind: rule.kind, masked })
        return match.replace(captured, masked)
      }
      const masked = maskSecret(match)
      hits.push({ kind: rule.kind, masked })
      return masked
    })
  }

  return { text, hits }
}

/** 一行摘要（进 metaParts 或诊断日志） */
export function formatRedactionNotice(hits: readonly SecretHit[]): string {
  if (hits.length === 0) return ''
  const byKind = new Map<SecretKind, number>()
  for (const hit of hits) byKind.set(hit.kind, (byKind.get(hit.kind) ?? 0) + 1)
  const parts = [...byKind.entries()].map(([kind, count]) => `${kind} ×${count}`)
  return `[凭据打码] 本次结果里有 ${hits.length} 处疑似凭据已打码（${parts.join('、')}）；原文没有进入上下文，也未写入产物。`
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
