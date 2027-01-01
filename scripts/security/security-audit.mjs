#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/* eslint-disable no-console -- 聚合器需要 stdout 汇总 */
/**
 * 安全面总审计(2026-11-24 立)。
 *
 * 为什么需要聚合器:安全能力散在 6 个门里时,没有任何一个命令能回答
 * 「现在整体安全态势是多少分、哪一面在退化」。人不会每天手动跑六条命令,
 * 于是退化只在事故里被发现。
 *
 * 评分口径(刻意简单,避免"加权黑箱"):
 *   已通过门数 / 可判定门数 × 100。未判定(exit 2)不进分母 ——
 *   「没判」既不算过也不算红,但会在报告里单独点名。
 *
 * 退出码: 0 全绿 | 1 有门判红 | 2 有门未判定且无红
 * 运行产物: .ihui-agent/state/security-audit.json / .md
 *
 * 用法:
 *   node scripts/security/security-audit.mjs
 *   node scripts/security/security-audit.mjs --json
 *   node scripts/security/security-audit.mjs --update-baseline   # 六门全部重建基线
 */
import { spawnSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
const ROOT = join(HERE, '..', '..')
const STATE_DIR = join(ROOT, '.ihui-agent', 'state')

const GATES = Object.freeze([
  { id: 'entry-exposure', script: 'check-entry-exposure.mjs', label: '入口暴露面（8801/防火墙/edge guard/限流）' },
  { id: 'dependency-vuln', script: 'check-dependency-vuln.mjs', label: '依赖漏洞（Next/React 修复线）' },
  { id: 'dangerous-sinks', script: 'check-dangerous-sinks.mjs', label: '危险 sink（eval/命令/SQL/SSRF/JWT）' },
  { id: 'container-hardening', script: 'check-container-hardening.mjs', label: '容器构建面（root/密钥/远程执行）' },
  { id: 'ci-supply-chain', script: 'check-ci-supply-chain.mjs', label: 'CI 供应链（action pin/pwn request/脚本注入）' },
  { id: 'client-hardening', script: 'check-client-hardening.mjs', label: '客户端安全面（Tauri/Electron/ATS/明文）' },
  // ── 既有安全门纳入同一张表(2026-11-24 第二批)──────────────────────────
  // 这些判据本仓早已单独立门,但它们各自只在提交链或人工巡检里跑,
  // 没有一处能回答"密钥/越权/CSRF/Cookie/认证注册五面此刻是否全绿"。
  // 聚合它们 **不复制任何判据**(§0.6),只读退出码;`supportsBaseline: false`
  // 是因为它们不接受 --update-baseline(各自有差值棘轮或面口径)。
  { id: 'secret-leak', script: 'check-api-key-leak.mjs', dir: 'scripts', supportsBaseline: false, label: '密钥泄露（真实 key 不入码）' },
  { id: 'credential-in-message', script: 'check-credential-leak-in-message.mjs', dir: 'scripts', supportsBaseline: false, timeoutMs: 1_200_000, label: '凭据进消息面（错误信息不带密钥）' },
  { id: 'authz-column-isolation', script: 'check-authorization-column-isolation.mjs', dir: 'scripts', supportsBaseline: false, label: '授权列隔离（越权读写）' },
  // csrf-exemption 默认 300s 在机器重载时不够(2027-01-01 实测跑过一次 code=2 空尾=超时,单跑 74s);
  // 同日 15:18 重载下再用 600s 仍超时(code=2 未判定)。这一类「全仓扫+git 面」门给 1500s 余量,避免把超时当未判定。
  { id: 'csrf-exemption', script: 'check-csrf-exemption-shape.mjs', dir: 'scripts', supportsBaseline: false, timeoutMs: 1_500_000, label: 'CSRF 豁免形态' },
  { id: 'cookie-domain', script: 'check-auth-cookie-domain-scope.mjs', dir: 'scripts', supportsBaseline: false, label: '会话 Cookie 域作用域' },
  { id: 'auth-handler-parity', script: 'check-auth-handler-registration-parity.mjs', dir: 'scripts', supportsBaseline: false, label: '认证 handler 注册齐备' },
  // ── 对抗能力四面纳入同一张表(2026-11-24 第三批)──────────────────────
  // 前十二面回答「配置/代码有没有洞」;这四面回答「打起来时防线是什么水平」。
  // 全部只读既有产物或跑纯函数,不复制任何判据(§0.6)。
  { id: 'host-triage', script: 'check-host-triage.mjs', supportsBaseline: false, label: '主机失陷（webshell/外连/持久化）' },
  { id: 'redteam-selftest', script: 'check-redteam-selftest.mjs', supportsBaseline: false, label: '红队回归（11 必拦 + 5 不误伤）' },
  { id: 'evidence-chain', script: 'check-evidence-chain.mjs', supportsBaseline: false, label: '证据链完整性（防篡改）' },
  // 2026-12-10 第五批(一条真事故换来的):关键修复的内容断言。
  // d4d5b71285 修过的证据链并发锁被 3c7b402a45 整段删除、一周无人察觉 ⇒
  // 不是"缺哪道判据",是**修完没人记得它必须还在**。清单在 scripts/data/critical-invariants.json。
  { id: 'critical-invariants', script: 'check-critical-invariants.mjs', supportsBaseline: false, label: '关键修复在位（不被合并静默回退）' },
  { id: 'defense-posture', script: 'check-defense-posture.mjs', supportsBaseline: false, label: '攻防态势（越界数/覆盖率/MTTD）' },
  // ── 取证地基两面纳入同一张表(2026-11-26 第四批)──────────────────────
  // 凌晨账号锁定事故暴露的真缺口,不是「还缺哪个探测器」,而是「探测器读的那张纸会不会被抽走」:
  //   ① 审计策略现读 60 条子类里 40 条 No Auditing、5 条只有 Success ⇒ 凭据验证/特权使用/
  //      服务安装/防火墙规则四面全盲;
  //   ② Security 日志只保留 4.6 小时(512MB + 滚动覆盖) ⇒ 历史一滚,任何取证永久消失。
  // 这两面是**其它所有面判绿的前置**:策略一关、日志一滚,下游读到的都是空窗(§0.3 假绿)。
  { id: 'audit-policy', script: 'check-audit-policy.mjs', supportsBaseline: false, label: '审计策略（关键子类双开）' },
  { id: 'security-events', script: 'security-event-intake.mjs', supportsBaseline: false, label: '取证落盘（增量抽取/高危事件/日志窗口）' },
])

function runGate(gate, root = ROOT, extraArgs = []) {
  const dir = gate.dir ? join(root, gate.dir) : HERE
  const r = spawnSync(process.execPath, [join(dir, gate.script), ...extraArgs], {
    cwd: root,
    encoding: 'utf8',
    timeout: gate.timeoutMs ?? 300_000,
    windowsHide: true,
    stdio: ['ignore', 'pipe', 'pipe'],
    maxBuffer: 1 << 26,
  })
  const code = r.error && r.error.code === 'ETIMEDOUT' ? 2 : (r.status ?? 2)
  const tail = String(r.stdout || '')
    .trim()
    .split(/\r?\n/)
    .filter(Boolean)
    .slice(-6)
    .join('\n')
  return { gate: gate.id, label: gate.label, code, unjudged: code === 2, tail }
}

function score(rows) {
  const judged = rows.filter((r) => !r.unjudged)
  const passed = judged.filter((r) => r.code === 0)
  return { judged: judged.length, passed: passed.length, failed: judged.length - passed.length, unjudged: rows.length - judged.length, score: judged.length ? Math.round((passed.length / judged.length) * 100) : 0 }
}

function main() {
  const argv = process.argv.slice(2)
  const json = argv.includes('--json')
  const updateBaseline = argv.includes('--update-baseline')

  const rows = GATES.map((g) => runGate(g, ROOT, updateBaseline && g.supportsBaseline !== false ? ['--update-baseline'] : []))
  const s = score(rows)
  mkdirSync(STATE_DIR, { recursive: true })
  const report = { generatedAt: new Date().toISOString(), score: s, gates: rows }

  writeFileSync(join(STATE_DIR, 'security-audit.json'), `${JSON.stringify(report, null, 2)}\n`, 'utf8')
  const md = [
    '# 安全面总审计',
    '',
    `- 时间：${report.generatedAt}`,
    `- 评分：**${s.score}/100**（通过 ${s.passed} / 可判定 ${s.judged}，判红 ${s.failed}，未判定 ${s.unjudged}）`,
    '',
    '| 门 | 状态 |',
    '| --- | --- |',
    ...rows.map((r) => `| ${r.label} | ${r.unjudged ? '未判定' : r.code === 0 ? '通过' : '判红'} |`),
    '',
    '## 各门末尾输出',
    ...rows.map((r) => `### ${r.gate}\n\n\`\`\`\n${r.tail || '（无输出）'}\n\`\`\``),
    '',
  ].join('\n')
  writeFileSync(join(STATE_DIR, 'security-audit.md'), md, 'utf8')

  if (json) {
    console.log(JSON.stringify(report, null, 2))
  } else {
    for (const r of rows) {
      const mark = r.unjudged ? '?' : r.code === 0 ? '✓' : '✗'
      console.log(`${mark} ${r.gate.padEnd(20)} ${r.label}`)
    }
    console.log(`评分 ${s.score}/100（通过 ${s.passed}/${s.judged}，判红 ${s.failed}，未判定 ${s.unjudged}）`)
    console.log(`报告：${join(STATE_DIR, 'security-audit.md')}`)
  }

  if (s.failed > 0) return 1
  if (s.unjudged > 0) return 2
  return 0
}

const IS_MAIN = process.argv[1] && process.argv[1].endsWith('security-audit.mjs')
if (IS_MAIN) process.exit(main())

// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
