// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * danger-gate「唯一出口」接线对账 —— 钉的是"只有一个出口"这件事本身。
 *
 * 判据不是清单而是**棘轮**:对 apps/cli/src/** 每个文件统计"在调用方就地决定危险放行"
 * 的形态数,锚点 = 该文件在 **HEAD 里自身的违规数**,只拦"把旁路加回来/新增一处",
 * 不拦已登记的存量(commands/agent.ts 的 1 处存量已由 2026-09-25 L7905 收口票迁到
 * 唯一出口,见 W2/W5;commands/config-cmd.ts 的 1 处是 settings getter 形态,
 * 与危险放行无关但两侧对称计数,不误红也不洗账)。
 *
 * 两种形态都必须覆盖(本仓老课:"门让你怎么写、门就看不见怎么写"):
 *  - 形态① if (…allowDangerous…) … return true —— flag 短路(agent.ts / 旧 acp / 旧 repl)
 *  - 形态② 不带 if 的表达式直返 —— `async () => x.allowDangerous === true`
 *    (旧 agent-core 与旧 subagent 就是这个形态;只写①的尺子对它们全盲)
 *
 * HEAD 内容一律经 `git show HEAD:<path>` 取,不按磁盘读(共享工作区滞后 HEAD);
 * 取不到时区分"路径不在 HEAD(新文件)"与"git 瞬态失败",后者大声判死,绝不静默当 0。
 */
import { describe, it, expect } from 'vitest'
import { readFileSync, readdirSync } from 'node:fs'
import * as path from 'node:path'
import { fileURLToPath } from 'node:url'
import { execFileSync } from 'node:child_process'

const here = path.dirname(fileURLToPath(import.meta.url))
const cliRoot = path.resolve(here, '..')
const repoRoot = path.resolve(cliRoot, '..', '..')
const srcRoot = path.join(cliRoot, 'src')

/** 唯一策略出口自身必然出现策略形态,不参与"调用方就地旁路"计数 */
const GATE_REL = 'tools/danger-gate.ts'

/** 形态①:调用方 if 短路直返 true */
const FORM_IF = /\bif\s*\([^()]*\ballowDangerous\b[^()]*\)[\s\S]{0,200}?\breturn\s+true\b/g
/** 形态②:=> / return 之后同一语句片段内引用 allowDangerous(不带 === true 的裸直返也算) */
const FORM_EXPR = /(?:=>|\breturn\b(?![\w$]))[^\n;{]{0,80}?\ballowDangerous\b/g

/** 就地旁路计数(纯函数,正/反对照直接喂合成字符串测它) */
function countInlineDecisions(text: string): number {
  let n = 0
  for (const re of [FORM_IF, FORM_EXPR]) n += Array.from(text.matchAll(re)).length
  return n
}

// ==================== W7:消费侧(问人那一侧)的同一件事 ====================
//
// W1 数的是「会话级 flag 的放行结论被调用方自己算」;本组数的是它的对偶:
// 「审批渠道有没有 / 人答没答真」被调用方自己读 `*.confirmDangerous` 判。
// 判据本体早就写在 `tools/index.ts` 的 `resolveDangerousConfirmation` 头注里
// ("调用方不得自行读 ctx.confirmDangerous 判'有没有渠道'"),此前**无器物**——
// 文档写了规则而没人钉,正是本仓反复记过的"判据在、工具在、没人调度"那一型。

/** 消费侧形态①:`!<ref>.confirmDangerous` —— 自行判"有没有审批渠道" */
const CONSUMER_NO_CHANNEL = /!\s*[\w$.]+\.confirmDangerous\b/g
/** 消费侧形态②:`<ref>.confirmDangerous &&` / `? ` —— 自行把渠道存在性并进放行条件 */
const CONSUMER_GATE = /[\w$.]+\.confirmDangerous\s*(?:\?|&&)/g
/** 消费侧形态③:`<ref>.confirmDangerous(` —— 绕过契约出口直呼回调 */
const CONSUMER_DIRECT_CALL = /[\w$.]+\.confirmDangerous\s*\(/g

/**
 * 剥掉「整行注释」(// 行、块注释的 * 续行)后的代码面 —— 出路文案/文档里引用
 * `ctx.confirmDangerous` 不算读点(实测:`utils/tool-denial.ts` 的英文指引串、
 * `headless-permission.ts` 的头注都含该词,不剥就会把文档读成站点)。
 */
function codeOnly(text: string): string {
  return text
    .split('\n')
    .filter((line) => !/^\s*(\/\/|\*|\/\*)/.test(line))
    .join('\n')
}

/** 消费侧就地判审批的读点数(纯函数,有牙/不咬自己两半都喂合成字符串测) */
function countConsumerReads(text: string): number {
  const code = codeOnly(text)
  let n = 0
  for (const re of [CONSUMER_NO_CHANNEL, CONSUMER_GATE, CONSUMER_DIRECT_CALL]) n += Array.from(code.matchAll(re)).length
  return n
}

/** 契约判定唯一出口所在文件(它自己必然读回调,不参与消费侧计数) */
const CONTRACT_EXIT_REL = 'tools/index.ts'

const git = (args: string[]): string =>
  execFileSync('git', ['-c', 'safe.directory=*', ...args], {
    cwd: repoRoot,
    encoding: 'utf-8',
    windowsHide: true,
    timeout: 30_000,
    maxBuffer: 64 * 1024 * 1024,
    stdio: ['ignore', 'pipe', 'pipe'],
  })

/** HEAD 面内容;'' = 该路径确不在 HEAD(新文件),git 真失败则抛(不静默当 0) */
function headOf(relPosix: string): string {
  try {
    return git(['show', `HEAD:${relPosix}`])
  } catch (showErr) {
    const ever = git(['log', '-1', '--format=%H', '--', relPosix]).trim()
    if (!ever) return ''
    throw new Error(`HEAD 取材失败(非"新文件"): ${relPosix}: ${String(showErr)}`)
  }
}

/** 要喂 stdin / 按字节切内容时用这个(utf8 解码会把 size(字节) 与字符数搞错) */
function gitBuf(args: string[], input: Buffer): Buffer {
  return execFileSync('git', ['-c', 'safe.directory=*', ...args], {
    cwd: repoRoot,
    windowsHide: true,
    timeout: 120_000,
    maxBuffer: 256 * 1024 * 1024,
    stdio: ['pipe', 'pipe', 'pipe'],
    input,
  })
}

/**
 * 一次 `cat-file --batch` 取完整个传动面(2026-11-22 提速):
 * 此前对 src 下每个 .ts 派一次 `git show`(单跑实测 35s,并行下更慢,靠抬到 180s 预算顶账)。
 * 批量版把 N 次进程变 1 次;missing = 该路径不在 HEAD(新文件) => 存量 0,与原 headOf 的 '' 分支同义;
 * 进程级失败仍抛(execFileSync),绝不静默当 0。
 */
function readHeadBlobs(rels: string[]): Map<string, string> {
  const out = gitBuf(
    ['cat-file', '--batch'],
    Buffer.from(rels.map((rel) => `HEAD:${rel}\n`).join(''), 'utf8'),
  )
  const texts = new Map<string, string>()
  let at = 0
  for (const rel of rels) {
    const lineEnd = out.indexOf(0x0a, at)
    if (lineEnd < 0) break
    const header = out.subarray(at, lineEnd).toString('utf8')
    at = lineEnd + 1
    const hit = /^[0-9a-f]{40} blob (\d+)$/.exec(header)
    if (!hit) continue
    const size = Number(hit[1])
    texts.set(rel, out.subarray(at, at + size).toString('utf8'))
    at += size + 1
  }
  return texts
}

function walkTs(dir: string, out: string[] = []): string[] {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const abs = path.join(dir, e.name)
    if (e.isDirectory()) {
      if (/^(tests?|__tests__)$/.test(e.name)) continue
      walkTs(abs, out)
    } else if (e.isFile() && e.name.endsWith('.ts')) {
      out.push(abs)
    }
  }
  return out
}

const MIGRATED = [
  'acp/server.ts',
  'server/agent-core.ts',
  'commands/repl.ts',
  'tools/subagent.ts',
  'commands/agent.ts',
] as const

const allFiles = walkTs(srcRoot).map((abs) => ({
  abs,
  rel: path.relative(repoRoot, abs).split(path.sep).join('/'),
  relCli: path.relative(srcRoot, abs).split(path.sep).join('/'),
}))

describe('W1 棘轮:任何 src 文件的就地旁路数不得多于该文件自身在 HEAD 的存量', () => {
  it('逐文件 worktree ≤ HEAD(锚点是 HEAD blob,不是磁盘清单;不拦存量、只拦加回来)', () => {
    const offenders: string[] = []
    const remaining: string[] = []
    const probe = allFiles.filter((f) => f.relCli !== GATE_REL)
    // 取材面一次取齐(判据仍是 HEAD blob;只把 N 次 spawn 合成 1 次)
    const heads = readHeadBlobs(probe.map((f) => f.rel))
    for (const f of probe) {
      const work = countInlineDecisions(readFileSync(f.abs, 'utf-8'))
      const head = countInlineDecisions(heads.get(f.rel) ?? '')
      if (work > 0) remaining.push(`${f.relCli}=${work}`)
      if (work > head) {
        offenders.push(`${f.relCli}: HEAD=${head} 工作树=${work}(危险放行策略只能经 createDangerGate 唯一出口,不得在调用方就地决定)`)
      }
    }
    // 现值如实喊出来(供交付报告核对):L7905 收口后应只剩 config-cmd.ts 的 settings getter 1 处
    console.info(`[danger-gate-wiring] 就地旁路现值: ${remaining.join(', ') || '(全零)'}`)
    expect(offenders).toEqual([])
  }, 180_000) // 逐文件起一次 git show(src 全量数百次进程 spawn),单跑实测 35s,并行下更慢;
  // 棘轮断言本身一字未动,抬的只是进程型测试的时间预算
})

describe('W2 装车证明:四个已迁移调用方真的走唯一出口', () => {
  it('danger-gate.ts 在位且导出 createDangerGate', () => {
    const src = readFileSync(path.join(srcRoot, 'tools', 'danger-gate.ts'), 'utf-8')
    expect(src).toMatch(/export function createDangerGate\s*\(/)
  })

  // 86H 起,站点的唯一构造方式换成"带审计的包装器 createAuditedDangerGate"
  // (commands/agent.ts 再包一层 buildAgentDangerGate,是为了让"silent 只关提示不关落链"
  // 这条能被行为断言钉,而不是被文本顺序钉)。这**不是放宽**:策略出口仍是 createDangerGate,
  // 且包装器必须真调它 —— 由下面那条独立断言钉住;站点直连策略出口则当场红。
  for (const rel of MIGRATED) {
    it(`${rel}: 经带审计的包装器构造(不得直连策略出口)+ 就地旁路归零`, () => {
      const src = readFileSync(path.join(srcRoot, rel), 'utf-8')
      expect(src).toMatch(
        /import\s*\{[^}]*createAuditedDangerGate[^}]*\}\s*from\s*'[^']*danger-gate-audit\.js'/,
      )
      if (rel === 'commands/agent.ts') {
        expect(src).toMatch(/confirmDangerous:\s*buildAgentDangerGate\(\s*\{/)
        expect(src).toMatch(/createAuditedDangerGate\s*\(\s*\{/)
      } else {
        expect(src).toMatch(/confirmDangerous:\s*createAuditedDangerGate\(\s*\{/)
      }
      // 站点绕开包装器 = 决策静默不落链(86H 要终结的那一型),反向钉住
      expect(src).not.toMatch(/createDangerGate\s*\(/)
      expect(countInlineDecisions(src)).toBe(0)
    })
  }

  it('包装器必须把策略原样委托给 createDangerGate 并落链(出口可以被包,不能被换掉)', () => {
    const src = readFileSync(path.join(srcRoot, 'tools', 'danger-gate-audit.ts'), 'utf-8')
    expect(src).toMatch(/export function createAuditedDangerGate\s*\(/)
    expect(src).toMatch(/createDangerGate\s*\(\s*\{/)
    expect(src).toMatch(/reportToolApprovalDecisionToAudit\(/)
  })
})

describe('W3 阳性对照:两种旁路形态必须都被同一把尺子抓到', () => {
  const formA = 'async (tool, args) => {\n  if (this.opts.allowDangerous) return true;\n  return false;\n}'
  const formB = 'const isAllowed = async () => parentOpts.allowDangerous === true'
  const formBare = 'register({ confirmDangerous: async () => opts.allowDangerous })'

  it('形态①(if 短路)被计数', () => {
    expect(countInlineDecisions(formA)).toBeGreaterThanOrEqual(1)
  })

  it('形态②(表达式直返)被计数 —— 只写形态①的尺子在这里失明', () => {
    expect(countInlineDecisions(formB)).toBeGreaterThanOrEqual(1)
    expect(countInlineDecisions(formBare)).toBeGreaterThanOrEqual(1)
    // 且证明两臂确实互补:formB 不含任何 if(…,故形态①单独对它必然判 0
    const IF_ONLY = new RegExp(FORM_IF.source)
    expect(IF_ONLY.test(formB)).toBe(false)
  })
})

describe('W4 反向对照:唯一出口的正当写法不得被误报', () => {
  it('createDangerGate 注入 prompt / 传播 allowDangerous 都不计数', () => {
    const sanctioned = [
      "const gate = createDangerGate({",
      '  allowDangerous: state.opts.allowDangerous,',
      '  silent: true,',
      '  prompt: async (tool, args) => {',
      '    return await askEditor(tool, args)',
      '  },',
      "  onDecision: ({ route, tool }) => {",
      "    if (route === 'flag') console.info('auto-allowed: ' + tool.name)",
      '  },',
      '})',
      'subagentParent: { modelId, allowDangerous: parentOpts.allowDangerous }',
    ].join('\n')
    expect(countInlineDecisions(sanctioned)).toBe(0)
  })
})

describe('W5 L7905 收口:会话级 flag 随 ctx 下发,工具层披露可追溯', () => {
  it('commands/agent.ts: setupAgentTools 的 ctx 携带 allowDangerous,且就地旁路归零', () => {
    const src = readFileSync(path.join(srcRoot, 'commands', 'agent.ts'), 'utf-8')
    // ctx 字段随 code-mode / task-workspace / 热使用上报扩过几轮,位置会后移;
    // 锁的是"同一对象里带 allowDangerous",不是字面相邻的 300 字符。
    expect(src).toMatch(/const ctx: ToolContext = \{[\s\S]{0,1200}?allowDangerous: opts\.allowDangerous,/)
    // 86H:构造方式换成带审计的包装器(判据本体"必须经唯一出口"一字未松,见 W2 的同名改造)
    expect(src).toMatch(/createAuditedDangerGate\s*\(\s*\{/)
    expect(countInlineDecisions(src)).toBe(0)
  })

  it('server/agent-core.ts: setupAgentTools 调用携带 allowDangerous(与 gate 同源)', () => {
    const src = readFileSync(path.join(srcRoot, 'server', 'agent-core.ts'), 'utf-8')
    expect(src).toMatch(
      /setupAgentTools\(\{[\s\S]{0,400}?allowDangerous: this\.opts\.allowDangerous,[\s\S]{0,400}?confirmDangerous: createAuditedDangerGate\(/,
    )
  })

  it('tools/subagent.ts: 子代理 ctx 同样携带(与 gate 的 flag 继承同源)', () => {
    const src = readFileSync(path.join(srcRoot, 'tools', 'subagent.ts'), 'utf-8')
    expect(src).toMatch(/allowDangerous: parentOpts\.allowDangerous,/)
  })
})

/**
 * W6(G-896415)「双层 ask」的结构不变量。
 *
 * 危险工具今天有两道独立的批准层:call-site(`commands/agent.ts` 的 ask 分支)与执行侧
 * (`tools/index.ts` 的 `requiresUserConfirmation`)。第二层对 `dangerLevel === 'dangerous'`
 * 恒为 true(由 `mcp-approval-two-axes.test.ts:224-233` 钉住),第一层则**刻意不接** dangerous
 * —— 两层各问一次才是"双层"。本 describe 锁的是第一层那条排除条件:它一旦被放宽成
 * `decision === 'ask'` 单支、或 dangerous 被并进同一支,双层当场塌成单层,而
 * typecheck / lint / 其余守门一声不响(票面点名的正是这一型)。
 *
 * 取材面 = HEAD(`git show HEAD:<path>`),不读磁盘:共享工作区那份常年是他人的在飞现场,
 * 按磁盘判会把别人的半成品算成本仓的红(守门 77/83/118 同取向)。
 */
describe('W6 双层 ask:call-site 分支与 dangerous 档必须各问一次(G-896415)', () => {
  const AGENT_REL = 'apps/cli/src/commands/agent.ts'
  const TWO_AXES_REL = 'apps/cli/tests/mcp-approval-two-axes.test.ts'

  it('agent.ts 里每一处 `decision === \'ask\'` 都带 dangerLevel 排除(不得出现裸 ask 支)', () => {
    const src = headOf(AGENT_REL)
    expect(src).not.toBe('')
    const asks = Array.from(src.matchAll(/decision === ['"]ask['"]/g))
    // 现值点名:将来有人加一支裸 ask,这条不会只说"数量不对",会说加在哪一类形态上
    console.info(`[danger-gate-wiring] agent.ts HEAD 面 decision==='ask' 出现 ${asks.length} 处`)
    expect(asks.length).toBeGreaterThan(0)
    for (const m of asks) {
      const tail = src.slice(m.index ?? 0, (m.index ?? 0) + 80)
      expect(tail).toMatch(/decision === ['"]ask['"]\s*&&\s*dangerLevel\s*!==\s*['"]dangerous['"]/)
    }
  })

  it('反向对照:把排除条件摘成裸 ask 的形态必须被上一条判红(判据有牙证明)', () => {
    const src = headOf(AGENT_REL)
    expect(src).not.toBe('')
    const mutated = src.replace(
      /decision === 'ask' && dangerLevel !== 'dangerous'/,
      "decision === 'ask'",
    )
    expect(mutated).not.toBe(src) // 变异确实发生了,否则这条对照是在给空转的判据发合格证
    const asks = Array.from(mutated.matchAll(/decision === ['"]ask['"]/g))
    const leaked = asks.filter((m) => {
      const tail = mutated.slice(m.index ?? 0, (m.index ?? 0) + 80)
      return !/decision === ['"]ask['"]\s*&&\s*dangerLevel\s*!==\s*['"]dangerous['"]/.test(tail)
    })
    expect(leaked.length).toBe(1)
  })

  it('第二层地基判据仍在被点名测试钉住(dangerous ⇒ requiresUserConfirmation true)', () => {
    const src = headOf(TWO_AXES_REL)
    expect(src).not.toBe('')
    expect(src).toMatch(/requiresUserConfirmation\(\s*\{\s*\.\.\.base,\s*dangerLevel:\s*'dangerous'\s*\}\s*\)\)\s*\.toBe\(true\)/)
  })
})

describe('W7 消费侧棘轮:除契约判定出口,任何 src 文件不得自行读 *.confirmDangerous 判放行', () => {
  it('逐文件 worktree ≤ HEAD(锚点 = 该文件 HEAD 自身读数;只拦"把就地问人抄回来")', () => {
    const offenders: string[] = []
    const remaining: string[] = []
    const probe = allFiles.filter((f) => f.relCli !== GATE_REL && f.relCli !== CONTRACT_EXIT_REL)
    // 与 W1 同一提速:一次 cat-file --batch 取齐 HEAD 面,不再逐文件 spawn `git show`
    // (Windows 上数百次进程 spawn 会顶穿 180s,CI 单跑实测 20 分钟)。
    const heads = readHeadBlobs(probe.map((f) => f.rel))
    for (const f of probe) {
      const work = countConsumerReads(readFileSync(f.abs, 'utf-8'))
      const head = countConsumerReads(heads.get(f.rel) ?? '')
      if (work > 0) remaining.push(`${f.relCli}=${work}`)
      if (work > head) {
        offenders.push(
          `${f.relCli}: HEAD=${head} 工作树=${work}(「有没有审批渠道 / 人答没答真」只住 resolveDangerousConfirmation)`,
        )
      }
    }
    // 现值如实喊出来(供交付报告核对):接线完成后应只剩契约出口一处不计、其余全零
    console.info(`[danger-gate-wiring] 消费侧就地判审批现值: ${remaining.join(', ') || '(全零)'}`)
    expect(offenders).toEqual([])
  }, 180_000)

  it('有牙(第一半):四种消费侧形态都被同一把尺子抓到,且逐条读数点名', () => {
    const shapes = [
      "if (run_command.dangerLevel === 'dangerous' && !ctx.confirmDangerous) return deny",
      'if (ctx.confirmDangerous && !(await ctx.confirmDangerous(run_command, args))) return deny',
      'if (!ctx.confirmDangerous) { return deny }',
      'const allowed = opts.ctx.confirmDangerous ? await opts.ctx.confirmDangerous(tool, args) : false',
    ]
    const counts = shapes.map((s) => countConsumerReads(s))
    // 逐条点名:整批 ≥1 会掩盖"某一条其实没抓到"(本仓老课:门让你怎么写、门就看不见怎么写)
    expect(counts).toEqual([1, 2, 1, 2])
  })

  it('不咬自己(第二半):经出口传上下文 / 类型声明 / 构造 ctx / 出路文案与注释都不计数', () => {
    const sanctioned = [
      'const confirmation = await resolveDangerousConfirmation(ctx, run_command, args);',
      "if (confirmation.kind !== 'approved') return deny;",
      'confirmDangerous?: DangerousConfirmationCallback;',
      'confirmDangerous: createAuditedDangerGate({ allowDangerous: opts.allowDangerous, silent: true }),',
      "const guidance = 'host wire ctx.confirmDangerous to a real approval channel (operator-side ...)'",
      '// 例如宿主是否接了 `ctx.confirmDangerous` / plan 审批器',
      '/* 无回调时 `allowed = ctx.confirmDangerous ? ... : false` 也已是 deny 方向 */',
    ].join('\n')
    expect(countConsumerReads(sanctioned)).toBe(0)
  })

  it('装车证明:三个消费点(builtins / terminal / runToolLoop 的 ask 档)读点归零且经唯一出口', () => {
    const sites: Array<[string, RegExp]> = [
      ['tools/builtins.ts', /const confirmation = await resolveDangerousConfirmation\(ctx, (?:run_command|kill_command), args\)/g],
      ['tools/terminal.ts', /const confirmation = await resolveDangerousConfirmation\(ctx, terminal_open, args\)/g],
      ['commands/agent.ts', /const confirmation = await resolveDangerousConfirmation\(opts\.ctx, tool!, call\.arguments\)/g],
    ]
    for (const [rel, exitShape] of sites) {
      const src = readFileSync(path.join(srcRoot, rel), 'utf-8')
      const needed = rel === 'commands/agent.ts' ? 1 : rel === 'tools/terminal.ts' ? 1 : 2
      expect(Array.from(src.matchAll(exitShape)).length, `${rel} 经出口的次数`).toBe(needed)
      expect(countConsumerReads(src), `${rel} 就地读审批渠道的残留`).toBe(0)
    }
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
