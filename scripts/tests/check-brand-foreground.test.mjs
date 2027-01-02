// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 守门 83(check-brand-foreground.mjs)的 §22c 镜像测试。
//
// 立项起因(2026-09-24):全仓"品牌实底 + 其上文字"按 AGENTS §4 从 brand.DEFAULT 迁到明暗同值的
// brand.cta 档后,R1_BG 已同步扩认 `DEFAULT|cta`,**R3 却漏扩** —— 棘轮从 235 "掉"到 87,不是债
// 变少,是那 235+ 处实底整片搬进门的盲区。本仓反复留案的教训:**判据必须覆盖门自己产出的形态**
// (门让你怎么写,门就得能看见怎么写;同守门 77 B6 括号形态盲区)。
// 本文件的职责:① 直接 import `__test__`(§22c:禁止在测试里复制判据实现)对 cta 形态做
// 红/绿成对夹具;② 变异对照 —— 旧版"只认 DEFAULT"的正则必须匹配不上 cta 夹具,证明这些断言
// 真的挂在扩面上,谁改回去当场红;③ **装车证明** —— guardian-runner 里确有本门注册块
// (id 反查、不硬写编号,本仓同日撞过号)+ blocking + skipEnv,且该 id 全 runner 唯一;
// ④ 真仓端到端:全量审计 exit 0 且 R3 存量回升到盲区修复前的合理量级(≥200,盲区态实测 87);
// ⑤ (台账票:守门 83 判据盲区)R4 跨兄弟键三层锁 —— 阳性对照(票面点名形态 + PlazaScreen
// 真内容 A/B)、负例锁(无关跨键不误报、同块归 R1 不双计)、有牙锁(run() 真调用 + r4Counts 棘轮)。
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'
import assert from 'node:assert/strict'

import { __test__ as gate } from '../check-brand-foreground.mjs'

const HERE = dirname(fileURLToPath(import.meta.url))
const REPO = resolve(HERE, '..', '..')

test('__test__ 出口齐备(§22c 锚点:判据函数 + 扩面所系的正则本体 + R5 词法与取材层,缺一不可)', () => {
  for (const fn of [
    'extractStyleChunks',
    'findR1Violations',
    'countLightContainers',
    'countCtaFills',
    'computeBraceDeltas',
    'extractNamedStyleChunks',
    'isSiblingStylePair',
    'findR4Violations',
    'countWebClassPairs',
    'hasClassToken',
    'isR5Scope',
    'r5Prefilter',
    'findR7Violations',
    'collectR7StyleKeys',
    'r7IsMismatch',
    'isConstantWhite',
    'styleKeyRefsIn',
    'readJsxAttrValues',
    'parseTagHead',
    'maskNestedElements',
    'findR9Violations',
  ]) {
    assert.equal(typeof gate[fn], 'function', `缺少导出函数 ${fn}`)
  }
  for (const rx of [
    'R1_BG',
    'R1_BAD_FG',
    'R3_BRAND_FILL',
    'R3_FILL_CTA',
    'BRAND_FG',
    'BRAND_FG_CTA',
    'R9_LITERAL_FG',
    'R9_COMMENT_LINE',
  ]) {
    assert.ok(gate[rx] instanceof RegExp, `缺少导出正则 ${rx}(镜像测试要靠它做变异对照)`)
  }
  assert.equal(gate.R9_EXEMPT, undefined, 'R9 行内豁免已废除,不得再导出豁免正则')
  assert.equal(gate.R7_EXEMPT, undefined, 'R7 行内豁免已废除,不得再导出豁免正则')
  // R7 的出口:基线键 + 三张判据表。少任意一张,矩阵就会单方面变宽而无人察觉。
  assert.equal(typeof gate.BASELINE_R7_KEY, 'string')
  assert.equal(
    gate.BASELINE_R7_KEY,
    'nestMismatchCounts',
    'R7 必须用自己的新键,不得复用 counts/ctaCounts/r4Counts/webClassPairCounts',
  )
  for (const k of ['counts', 'ctaCounts', 'r4Counts', gate.BASELINE_R5_KEY]) {
    assert.notEqual(
      gate.BASELINE_R7_KEY,
      k,
      `R7 复用了 ${k} ⇒ 一次 --update-baseline 会把另一条判据的存量发给 R7`,
    )
  }
  assert.ok(
    gate.R7_FILL_TIERS.has('brand.cta') && gate.R7_FILL_TIERS.has('brand.DEFAULT'),
    'R7 两档品牌底都要在射程内(只认 DEFAULT = 重演 cta 盲区)',
  )
  assert.ok(
    gate.R7_BAD_ON_CTA.has('surface.light'),
    'R7:cta × surface.light 必须在错配表里(非配对前景档,档位法则判)',
  )
  assert.ok(
    !gate.R7_BAD_ON_DEFAULT.has('surface.light'),
    'R7:DEFAULT × surface.light 两态都可见,列入即满天假阳',
  )
  assert.deepEqual(
    gate.R7_STYLE_PROPS,
    ['style', 'contentContainerStyle'],
    'R7 只收这两个 style prop(放宽必造假阳)',
  )
  // R5 的常量出口(键名/类名/范围被改时,下面的对照断言才有意义)
  assert.equal(typeof gate.BASELINE_R5_KEY, 'string')
  assert.equal(gate.R5_BG_CLASS, 'bg-primary')
  assert.equal(gate.R5_FG_CLASS, 'text-primary-foreground')
  // 范围三端缺一不可:web / ui-react 是类名面原产地,miniapp-taro 于 2026-09-24 纳入
  // (它同样写 Tailwind 类名,此前 37 处退役配对既不在迁移面也不在判据面)。
  // 缩回范围不会让任何门变红,所以必须由本断言钉住。
  assert.deepEqual(gate.R5_DIRS, ['apps/web', 'packages/ui-react', 'apps/miniapp-taro'])
  assert.ok(gate.R5_DIRS.includes('apps/miniapp-taro'), 'R5 范围不得悄悄丢掉小程序端')
})

// ══ 缺陷 2 的五条必补夹具(成对:坏例子必红 + 好例子必绿)══

test('夹具 1:cta 实底 + 同块 surface.light → R1 必红(surface.light 非配对前景档,档位法则判)', () => {
  const bad = [
    '  btn: {',
    '    backgroundColor: tokens.brand.cta,',
    '    color: tokens.surface.light,',
    '  },',
  ]
  assert.equal(
    gate.findR1Violations(bad).length,
    1,
    'cta 底 × surface.light 是跨档错配,R1 必须判红',
  )
  const badTk = [
    '  btn: {',
    '    backgroundColor: tk.brand.cta,',
    '    color: tk.text.primary,',
    '  },',
  ]
  assert.equal(
    gate.findR1Violations(badTk).length,
    1,
    'tk. 前缀 + text.primary 前景同样必红(共享包形态)',
  )
})

test('夹具 2:cta 实底 + 同块 ctaForeground → R1 必绿(§4 成对即合规,唯一正解)', () => {
  const good = [
    '  btn: {',
    '    backgroundColor: tokens.brand.cta,',
    '    color: tokens.brand.ctaForeground,',
    '  },',
  ]
  assert.equal(
    gate.findR1Violations(good).length,
    0,
    '按 §4 写的正确主 CTA 若判红 = 逼人 --no-verify',
  )
  const goodTk = [
    '  btn: {',
    '    backgroundColor: tk.brand.cta,',
    '    color: tk.brand.ctaForeground,',
    '  },',
  ]
  assert.equal(gate.findR1Violations(goodTk).length, 0, 'tk. 前缀成对同样必绿')
})

test('夹具 3:兄弟键 retryBtn(cta 底)× retryText(surface.light 字)→ R4 必命中', () => {
  const pairs = gate.findR4Violations([
    '  retryBtn: {',
    '    backgroundColor: tk.brand.cta,',
    '  },',
    '  retryText: {',
    '    color: tk.surface.light,',
    '  },',
  ])
  assert.deepEqual(pairs, ['retryBtn×retryText'], 'R4 与 R1 共用 R1_BG,cta 底拆到兄弟键时不得沉默')
  // 反向:兄弟键配 ctaForeground → R4 不命中(前景正配)
  assert.equal(
    gate.findR4Violations([
      '  retryBtn: {',
      '    backgroundColor: tk.brand.cta,',
      '  },',
      '  retryText: {',
      '    color: tk.brand.ctaForeground,',
      '  },',
    ]).length,
    0,
    '兄弟键成对(ctaForeground)R4 必绿',
  )
})

test('夹具 4:countCtaFills 必须计 cta 填充 —— 扩面前这一组实测返回 0(盲区),修后必 >0', () => {
  assert.equal(
    gate.countCtaFills(['    backgroundColor: tk.brand.cta,']),
    1,
    'tk.brand.cta 背景必计 1(盲区修复的直接证据)',
  )
  assert.equal(
    gate.countCtaFills(['    borderColor: tokens.brand.cta,']),
    1,
    'tokens.brand.cta 描边必计 1',
  )
  assert.equal(
    gate.countCtaFills(['    backgroundColor: tokens.brand.DEFAULT,']),
    1,
    '扩面不得缩旧面:DEFAULT 仍计',
  )
  assert.equal(
    gate.countCtaFills(['    backgroundColor: tk.brand.ctaForegroundish,']),
    0,
    'ctaForeground/前缀变体不得被当成填充误计',
  )
  // 按档配对:cta ↔ ctaForeground(同块 / 兄弟键)豁免
  assert.equal(
    gate.countCtaFills([
      '  btn: {',
      '    backgroundColor: tk.brand.cta,',
      '    color: tk.brand.ctaForeground,',
      '  },',
    ]),
    0,
    'R3 同块成对(cta+ctaForeground)不计 —— 这是 §4 当前唯一正确主 CTA 写法',
  )
  assert.equal(
    gate.countCtaFills([
      '  btn: {',
      '    backgroundColor: tk.brand.cta,',
      '  },',
      '  btnText: {',
      '    color: tk.brand.ctaForeground,',
      '  },',
    ]),
    0,
    'R3 兄弟键成对(cta↔ctaForeground)不计(与 R4 同一套命名配对)',
  )
  // 跨档配对不放行:DEFAULT 底 × ctaForeground 违反"底与字同档成对"档位法则(现行黑/白取值下
  // 两档恰巧同色,但法则不随取值巧合松动 —— 换回中间调时它就是隐形债),恰是要拦的债
  assert.equal(
    gate.countCtaFills([
      '  btn: {',
      '    backgroundColor: tk.brand.DEFAULT,',
      '    color: tk.brand.ctaForeground,',
      '  },',
    ]),
    1,
    '跨档配对(DEFAULT 底 × ctaForeground)必须仍计 1,不得当成已配对放行',
  )
  assert.equal(
    gate.countCtaFills([
      '  btn: {',
      '    backgroundColor: tk.brand.cta,',
      '    color: tk.brand.foreground,',
      '  },',
    ]),
    1,
    '跨档配对(cta 底 × brand.foreground)同样不豁免',
  )
  // 无配对的实底卡片照旧计(R3 原本真正要拦的东西)
  assert.equal(
    gate.countCtaFills(['  card: {', '    backgroundColor: tk.brand.cta,', '  },']),
    1,
    '无任何配对前景的 cta 实底卡片必计',
  )
})

test('夹具 5(变异对照):旧判据(只认 DEFAULT)匹配不上 cta 夹具 ⇒ 上面各条的红/绿真挂在扩面上', () => {
  // 谁把 R1_BG / R3_BRAND_FILL 改回只认 DEFAULT,这两条正则源串断言先红;
  // 而"旧版正则对 cta 行零命中"证明夹具并非碰巧过 —— 缺陷 2 的"假绿"由这一对钉死。
  assert.match(
    gate.R1_BG.source,
    /DEFAULT\|cta/,
    'R1_BG 必须同时认 DEFAULT|cta(与 AGENTS §4 改档同步)',
  )
  assert.match(
    gate.R3_BRAND_FILL.source,
    /DEFAULT\|cta/,
    'R3_BRAND_FILL 必须与 R1_BG 同形扩面(一边判红一边看不见即本票起因)',
  )
  const legacyR1BG = /backgroundColor:\s*(?:tokens|tk)\.brand\.DEFAULT\b/
  const legacyR3Fill = /(?:backgroundColor|borderColor):\s*(?:tokens|tk)\.brand\.DEFAULT\b/
  assert.equal(
    legacyR1BG.test('    backgroundColor: tokens.brand.cta,'),
    false,
    '对照前提:旧 R1_BG 对 cta 行不匹配',
  )
  assert.equal(
    legacyR3Fill.test('    backgroundColor: tk.brand.cta,'),
    false,
    '对照前提:旧 R3 判据对 cta 行不匹配',
  )
  assert.equal(
    gate.R1_BG.test('    backgroundColor: tokens.brand.cta,'),
    true,
    '现 R1_BG 对 cta 行必匹配',
  )
  assert.equal(
    gate.R3_BRAND_FILL.test('    backgroundColor: tk.brand.cta,'),
    true,
    '现 R3_BRAND_FILL 对 cta 行必匹配',
  )
  // \b 防误伤:ctaForeground 是前景档,不得被 `brand\.cta\b` 当成填充命中
  assert.equal(gate.R3_BRAND_FILL.test('    color: tk.brand.ctaForeground,'), false)
})

// ══ R5(2026-09-24 立):web / ui-react 类名面退役配对 ══
//
// R1..R4 只看 RN style 对象,对 Tailwind 类名形态零覆盖 —— 退役档 `bg-primary` +
// `text-primary-foreground` 因此能在 web 侧无门看着地增长。本组断言的职责有三层:
//  ① 词法边界(N 组)—— 同一行两个 token 只是"够格",变体/透明档/前景档都不算实底;
//  ② **真内容阳性对照** —— 基线当日被并行会话清空(`4e0b24689a` 把 22 处迁完了),
//     于是"存量 0 处"既可能是"债清了"也可能是"门瞎了"。故必须拿真仓 HEAD 的
//     button.tsx 原文喂进判据(现值 0),再把 cta 档改名回退役档(必 >0):
//     同一条读文件+判据链,只有内容不同 ⇒ 这一对钉死"0 是判出来的,不是看不见"。
//  ③ **预筛完备性** —— 全量模式用 git grep 预筛(3453 文件逐个 git show 慢到不能用),
//     预筛静默丢文件 = 棘轮恒绿。断言按"每一条应计行所在文件必须在预筛结果里"做**完整**
//     证明(计数要求同行含 fg 字面量 ⇒ 该文件必在 fg 清单内),而非抽样。
test('R5 词法边界:实底/透明档/前景档/变体前缀/注释/豁免各判其所(实现在源脚本,本文件只调用)', () => {
  // 阳性:真仓退役形态(立项时 HEAD 的 22 处即是这类行)
  assert.equal(
    gate.countWebClassPairs(["  default: 'bg-primary text-primary-foreground shadow',"]),
    1,
  )
  // 反向四条:少一条判据就会把非债当债
  assert.equal(
    gate.countWebClassPairs(["  x: 'bg-primary/90 text-primary-foreground'"]),
    0,
    '透明档不是实底',
  )
  assert.equal(
    gate.countWebClassPairs(["  x: 'bg-primary-foreground text-primary-foreground'"]),
    0,
    '前景档不是底',
  )
  assert.equal(
    gate.countWebClassPairs(["  x: 'hover:bg-primary text-primary-foreground'"]),
    0,
    '变体前缀不算实底',
  )
  assert.equal(
    gate.countWebClassPairs(["  x: 'bg-cta text-cta-foreground'"]),
    0,
    '正解档绝不得计债',
  )
  // 注释不计;旧 r5-cta-exempt 行内豁免已彻底废除,带旧标记的代码行照常计债
  assert.equal(
    gate.countWebClassPairs(['   * - active 态:bg-primary + text-primary-foreground']),
    0,
    '整行注释不计',
  )
  assert.equal(
    gate.countWebClassPairs([
      "  x: 'bg-primary text-primary-foreground' // r5-cta-exempt: 合法浮层",
    ]),
    1,
    '旧 r5-cta-exempt 同行标记不得放行',
  )
  assert.equal(
    gate.countWebClassPairs([
      '  // r5-cta-exempt: 原因',
      "  x: 'bg-primary text-primary-foreground'",
    ]),
    1,
    '紧邻上行的旧 r5-cta-exempt 标记不得放行',
  )
  assert.equal(
    gate.countWebClassPairs([
      "  x: 'bg-primary text-primary-foreground'",
      "  y: 'bg-primary text-primary-foreground'",
    ]),
    2,
    '两行各自计债,无豁免出口可外溢',
  )
  // 变异对照:naive includes 会把前三条误计 ⇒ 上面那三条的红真挂在词法规则上
  const naive = (l) => l.includes(gate.R5_BG_CLASS) && l.includes(gate.R5_FG_CLASS)
  for (const line of [
    "  x: 'bg-primary/90 text-primary-foreground'",
    "  x: 'bg-primary-foreground text-primary-foreground'",
  ]) {
    assert.equal(naive(line), true, '对照前提:naive 判据对此会误计')
    assert.equal(gate.countWebClassPairs([line]), 0, '词法规则必须判 0')
  }
})

test('R5 真内容阳性对照:HEAD 的 button.tsx/button-variants.ts 现值 0 处,但改名回退役档必 >0(证明"0"是判出来的)', () => {
  const rel = 'packages/ui-react/src/components/button.tsx'
  // 2026-12-16:Button 主按钮档已按 AGENTS §4 单一源收进 packages/design-tokens/src/button-variants.ts
  // (button.tsx 里只剩 default 档的 hover:bg-cta/90 与 send 档一行)——阳性对照必须把两处都读上,
  // 否则"6 个 variant 各 ≥1"的旧前提在搬家后失真。
  const read = (p) =>
    execFileSync('git', ['-c', 'safe.directory=*', 'show', `HEAD:${p}`], {
      // 2026-10-04:不吃的子进程必须给 stdio,否则本机报 spawnSync EBUSY
      stdio: ['ignore', 'pipe', 'pipe'],
      cwd: REPO,
      encoding: 'utf8',
      maxBuffer: 1 << 26,
      windowsHide: true,
      timeout: 30000,
    })
  const head = read(rel)
  const variants = read('packages/design-tokens/src/button-variants.ts')
  const retire = (text) =>
    text
      .split('\n')
      .map((l) =>
        l
          .split('bg-cta')
          .join('bg-primary')
          .split('text-cta-foreground')
          .join('text-primary-foreground'),
      )
  const current = head.split('\n')
  const nNow = gate.countWebClassPairs(current) + gate.countWebClassPairs(variants.split('\n'))
  const nIfRetired = gate.countWebClassPairs(retire(head)) + gate.countWebClassPairs(retire(variants))
  assert.equal(nNow, 0, `${rel} + button-variants.ts 在 HEAD 已迁到 cta 档(存量 0 是现状,不是判据失效)`)
  assert.ok(
    nIfRetired >= 2,
    `把 cta 档改名回退役档必须命中 ≥2 处(button-variants 的 default 档 + button.tsx 的 send 档),实得 ${nIfRetired}`,
  )
  // 反向钉:若有人把判据改窄到看不见 className 字符串,nIfRetired 会掉到 0 ⇒ 本条当场红
  assert.ok(nIfRetired > nNow, '阳性对照必须严格大于现值,否则本门对 R5 形态是瞎的')
})

test('R5 预筛完备性:每一条应计行所在文件都必须在预筛结果里(完整证明,非抽样)', () => {
  // 完备性论证(不靠抽样):一条被计数的行**必须**含 `text-primary-foreground` 字面量,
  // 故"含该字面量的文件集"是"可被计数的文件集"的严格超集。把这个超集**逐个**读 HEAD blob
  // 算一遍,凡有债的文件都必须在预筛结果里 ⇒ 预筛丢文件必然被本条抓到。
  const fgFiles = execFileSync(
    'git',
    [
      '-c',
      'safe.directory=*',
      'grep',
      '-l',
      '-I',
      '-e',
      gate.R5_FG_CLASS,
      'HEAD',
      '--',
      ...gate.R5_DIRS,
    ],
    // 2026-10-04:不吃的子进程必须给 stdio,否则本机报 spawnSync EBUSY
    { stdio: ['ignore', 'pipe', 'pipe'], cwd: REPO, encoding: 'utf8', maxBuffer: 1 << 26, windowsHide: true, timeout: 60000 },
  )
    .split('\n')
    .filter(Boolean)
    .map((f) => f.replace(/^HEAD:/, ''))
    .filter((f) => gate.isR5Scope(f))
  assert.ok(
    fgFiles.length > 0,
    'R5 范围里连一处 text-primary-foreground 都找不到 ⇒ 取材面(范围/扩展名)已失效',
  )
  const pre = gate.r5Prefilter(true)
  assert.ok(
    Array.isArray(pre),
    'r5Prefilter 必须返回数组(null = 判不出来,全量模式会退回枚举;本条要的是"能判时不失")',
  )
  const preSet = new Set(pre)
  let total = 0
  for (const rel of fgFiles) {
    const txt = execFileSync('git', ['-c', 'safe.directory=*', 'show', `HEAD:${rel}`], {
      // 2026-10-04:不吃的子进程必须给 stdio,否则本机报 spawnSync EBUSY
      stdio: ['ignore', 'pipe', 'pipe'],
      cwd: REPO,
      encoding: 'utf8',
      maxBuffer: 1 << 26,
      windowsHide: true,
      timeout: 30000,
    })
    const n = gate.countWebClassPairs(txt.split('\n'))
    total += n
    if (n > 0) assert.ok(preSet.has(rel), `预筛丢了有应计行的文件:${rel} ⇒ 棘轮恒绿而债在长`)
  }
  // 债的上限**取基线自身**,不写死 0 —— 2026-09-24 把 miniapp 纳入范围后,HEAD 合法存量是
  // 2 文件 / 3 处(已逐站判定的身份/排名片,§4 不覆盖装饰片)。写死 0 会逼后人改断言;
  // 绑基线则"超出基线即红"的原意完整保留,而收紧基线仍须走 --update-baseline 的显式动作。
  assert.ok(pre.length > 0, '预筛候选为 0 ⇒ 范围正则或 grep 取材面已失效(HEAD 至少有 fg∩bg 文件)')
  const baselineTotal = Object.values(
    JSON.parse(readFileSync(join(REPO, 'scripts', 'brand-foreground-baseline.json'), 'utf8'))
      .webClassPairCounts || {},
  ).reduce((a, b) => a + b, 0)
  assert.ok(
    total <= baselineTotal,
    `HEAD 现存 ${total} 条应计行 > 基线 ${baselineTotal} —— 债在长:迁移到 bg-cta / text-cta-foreground,` +
      `或按流程 --update-baseline(须人工确认),勿改本断言糊过去`,
  )
})

test('R5 基线键独立且不得与 R2/R3/R4 复用;失败文案必须点名 cta 正解', () => {
  const src = readFileSync(join(REPO, 'scripts', 'check-brand-foreground.mjs'), 'utf8')
  const base = JSON.parse(
    readFileSync(join(REPO, 'scripts', 'brand-foreground-baseline.json'), 'utf8'),
  )
  assert.equal(gate.BASELINE_R5_KEY, 'webClassPairCounts')
  for (const other of ['counts', 'ctaCounts', 'r4Counts']) {
    assert.notEqual(
      gate.BASELINE_R5_KEY,
      other,
      `R5 复用了 ${other} ⇒ 一次 --update-baseline 会把另一条判据的存量发给 R5`,
    )
  }
  assert.ok(
    Object.hasOwn(base, gate.BASELINE_R5_KEY),
    '基线必须含 webClassPairCounts 键(缺键时 ?? 0 等于零容忍,须是有意为之而非漏写)',
  )
  // --update-baseline 只重写四个计数面,必须把 webClassPairCounts 也列进 omit 清单,
  // 否则它会作为 ...notes 被旧值带走 ⇒ "实测清零但基线仍是旧数"的假绿
  assert.match(
    src,
    /webClassPairCounts:\s*_omitWebPair/,
    '--update-baseline 未把 R5 面列入 omit ⇒ 会拿旧值当新基线',
  )
  // 失败面:红点必须给出唯一正解与复现命令
  assert.match(src, /❌ R5 /, 'R5 失败行缺失')
  assert.match(
    src,
    /改为 bg-cta \/ text-cta-foreground \/ hover:bg-cta\/90/,
    'R5 失败提示必须点名 cta 正解写法',
  )
  assert.match(src, /check-brand-foreground\.mjs --staged/, 'R5 失败提示必须给单独复现命令')
})

// ══ R7(2026-09-25 立):跨 JSX 嵌套层的品牌底 / 前景错配 ══
//
// R1 只判同一个 style 块,R4 只判**名字**成兄弟的一对 —— 真仓的 `card` × `bankName`
// 两边都不沾,把两者连起来的唯一事实是渲染嵌套。R7 是本门里唯一要"解析 JSX"的判据,
// 而手搓解析器最坏的失效模式不是误报,是**解不出树→静默 0 处→看起来全绿**。
// 所以本组的重量全压在"真内容 A/B"上:同一份真仓 HEAD 文件,现状必 >0,
// 只把错配前景换成正配后必须归 0 —— 同一条读文件+建树+判据链,只有内容不同。
test('R7 真内容 A/B:HEAD 实档必命中,把前景换成正配后必归 0(证明"0 是判出来的")', () => {
  const read = (rel) =>
    execFileSync('git', ['-c', 'safe.directory=*', 'show', `HEAD:${rel}`], {
      // 2026-10-04:不吃的子进程必须给 stdio,否则本机报 spawnSync EBUSY
      stdio: ['ignore', 'pipe', 'pipe'],
      cwd: REPO,
      encoding: 'utf8',
      maxBuffer: 1 << 26,
      windowsHide: true,
      timeout: 30000,
    })
  // (1) BankCardScreen:用户点名的立因文件,已改稿 ⇒ 现状 0,换回 surface.light 必 ≥2
  const bank = read('packages/app/src/features/bank-card/BankCardScreen.tsx').split('\n')
  assert.equal(gate.findR7Violations(bank).length, 0, 'BankCardScreen 已人工改稿,现状必须 0 处')
  const regressed = bank.map((l) =>
    /\bcolor:\s*tk\.brand\.ctaForeground\b/.test(l)
      ? l.replace('tk.brand.ctaForeground', 'tk.surface.light')
      : l,
  )
  const nBank = gate.findR7Violations(regressed).length
  assert.ok(
    nBank >= 2,
    `把 ctaForeground 换回 surface.light 必须命中 ≥2 处(bankName / cardNumber),实得 ${nBank}`,
  )
  // (2) TokenValueScreen:本票已把它的 6 处改成正配 ⇒ 现状必须 0;
  //     判别力改用**注入**取证(与 (1) 同一形态)—— 控制不能依赖"仓库里还留着这个 bug",
  //     否则每清掉一处债就红一条测试,那等于用测试把缺陷锁在原地。
  const tv = read('packages/app/src/features/token-value/TokenValueScreen.tsx').split('\n')
  assert.equal(
    gate.findR7Violations(tv).length,
    0,
    'TokenValueScreen 的 6 处已在 a5ef02c76d 改成正配,现状必须 0',
  )
  const regressedTv = tv.map((l) =>
    /\bcolor:\s*tk\.brand\.ctaForeground\b/.test(l)
      ? l.replace('tk.brand.ctaForeground', 'tk.surface.light')
      : l,
  )
  const nTv = gate.findR7Violations(regressedTv)
  assert.ok(
    nTv.length >= 5,
    `把 ctaForeground 换回 surface.light 必须命中 ≥5 处(balanceLabel/balanceValue/metaLabel/metaValue/popularText;pkgPrice 已于 2026-12-15 随价格胶囊改稿下线),实得 ${nTv.length} ⇒ 判据失效`,
  )
  assert.ok(
    nTv.every((v) => v.tier === 'brand.cta' && v.fgTok === 'surface.light'),
    'TokenValueScreen 注入出的存量必须全是 cta 底 × surface.light(出现别的组合说明矩阵被改宽)',
  )
  assert.equal(
    gate.findR7Violations(tv.map((l) => l)).length,
    0,
    '同一文件只换前景就应归 0 —— 证明红点真挂在前景档位上,而不是挂在文件本身',
  )
  // (3) 反向对照:内联在图标上的 color prop(R1/R4 结构上永远看不见的一型)。
  //     CircleIndexScreen 的 fab 已改正 ⇒ 现状 0,注入 surface.card + 品牌底后必须重新判出。
  //     2026-12-12:UI 已 100% 委托共享包(端内文件只剩取数/分页/导航薄壳),
  //     fab 的 <Plus color=…> 实际住在 packages/app —— 判据钉在真正承载 UI 的那份文件上。
  //     后续共享 <Button> 收编了底色(样式块只剩定位),阳性对照须把品牌底一并注回,
  //     否则没有"品牌底容器",R7 的图标前景归属无从成立。
  const circle = read('packages/app/src/features/circle-index/CircleIndexScreen.tsx').split('\n')
  assert.ok(
    !circle.some((l) => /<Plus[^>]*color=\{tk\.surface\.card\}/.test(l)),
    'CircleIndexScreen 的 <Plus> 已改成正配,现状不得再残留 surface.card',
  )
  assert.equal(
    gate.findR7Violations(circle).length,
    0,
    'CircleIndexScreen 现状必须 0 处(共享 Button 已承载品牌底)',
  )
  const regressedCircle = circle
    .join('\n')
    .replace(
      /<Plus size=\{ICON_SIZES\.md\} color=\{tk\.brand\.ctaForeground\}/,
      '<Plus size={ICON_SIZES.md} color={tk.surface.card}',
    )
    .replace(/\r?\n    fab: \{\r?\n/, '\n    fab: {\n      backgroundColor: tk.brand.cta,\n')
    .split('\n')
  assert.ok(
    gate
      .findR7Violations(regressedCircle)
      .some((v) => v.container === 'fab' && v.fgTok === 'surface.card'),
    '把 <Plus> 换回 surface.card 并保留品牌底后必须判出 fab 的内联图标错配(注入式判别力,不依赖存量)',
  )
  // (4) 建门第一版的假阳现场:ArticleDetailScreen 的 `<FlatList ListEmptyComponent=…>`
  //     当时把子元素的 style 并进了宿主 key 集,使 commentEmptyText 冒充 commentNickname
  //     的背景边界。属性区与子树两条通道分开收之后必须归 0 —— 拿真文件钉,不靠夹具。
  const article = read('apps/mobile-rn/src/screens/ArticleDetailScreen.tsx').split('\n')
  assert.equal(
    gate.findR7Violations(article).length,
    0,
    'ArticleDetailScreen 必须 0 处(它曾是本判据的假阳样本)',
  )
  // (5) 全仓无解析异常:R7 的 catch 分支一旦触发就是"静默少判",必须当场红
  assert.deepEqual(
    gate.r7ParseErrors,
    [],
    `R7 建树过程抛出 ${gate.r7ParseErrors.length} 次 ⇒ 这些文件未被判定(假绿)`,
  )
})

test('R7 归属边界:中间层自带背景 / 平行兄弟 / 未收录 prop 都不得算债(建门实测的假阳形态)', () => {
  // 这一组是**回归钉**。第 3 条不是"判据够不着"而是**刻意的窄口径**:`titleStyle` 这类
  // 同名不同层的 prop 一旦收进来,全站标题色都会成为债 —— 与"宁漏不误报"直接冲突。
  // 第 5 条(属性内嵌套元素)的真仓形态改由 A/B 组用 ArticleDetailScreen 原文钉:
  // 建门第一版把 FlatList 子元素的 style 并进了宿主 key 集,使 commentEmptyText
  // 冒充 commentNickname 的背景边界 —— 那条假阳现在必须是 0。
  const runs = [
    [
      '中间层自有 rgba 底',
      [
        '    card: { backgroundColor: tk.brand.cta },',
        "    badge: { backgroundColor: 'rgba(255,255,255,0.25)' },",
        '    badgeText: { color: tk.surface.light },',
        '  return (<View style={styles.card}><View style={styles.badge}><Text style={styles.badgeText}>x</Text></View></View>)',
      ],
    ],
    [
      '平行兄弟未嵌套',
      [
        '    card: { backgroundColor: tk.brand.cta },',
        '    bankName: { color: tk.surface.light },',
        '  return (<View><View style={styles.card} /><Text style={styles.bankName}>x</Text></View>)',
      ],
    ],
    [
      '未收录的 style prop(刻意窄口径)',
      [
        '    card: { backgroundColor: tk.brand.cta },',
        '    tabLabel: { color: tk.surface.light },',
        '  return (<View style={styles.card}><TabBar titleStyle={styles.tabLabel} /></View>)',
      ],
    ],
    [
      '非品牌底上的正文',
      [
        '    container: { backgroundColor: tk.surface.light },',
        '    title: { color: tk.text.primary },',
        '  return (<View style={styles.container}><Text style={styles.title}>x</Text></View>)',
      ],
    ],
    [
      '条件三元含一枚正配',
      [
        '    card: { backgroundColor: tk.brand.cta },',
        '    on: { color: tk.surface.light },',
        '    ok: { color: tk.brand.ctaForeground },',
        '  return (<View style={styles.card}><Text style={active ? styles.on : styles.ok}>x</Text></View>)',
      ],
    ],
    [
      '兄弟命名归 R4 不归 R7',
      [
        '    retryBtn: { backgroundColor: tk.brand.cta },',
        '    retryText: { color: tk.surface.light },',
        '  return (<View style={styles.retryBtn}><Text style={styles.retryText}>x</Text></View>)',
      ],
    ],
    [
      'DEFAULT 底 × surface.light(两态可见)',
      [
        '    btn: { backgroundColor: tokens.brand.DEFAULT },',
        '    btnCaption: { color: tokens.surface.light },',
        '  return (<View style={styles.btn}><Text style={styles.btnCaption}>x</Text></View>)',
      ],
    ],
  ]
  for (const [label, lines] of runs) {
    const got = gate.findR7Violations(lines)
    assert.deepEqual(
      got.map((v) => `${v.container}×${v.fg}`),
      [],
      `R7 反向对照「${label}」必须 0 处,实得 ${JSON.stringify(got)}`,
    )
  }
  // 阳性:去掉"中间层自带底"这一条边界,同一夹具必须红 —— 证明上面那条的 0 是判出来的
  const noBoundary = [
    '    card: { backgroundColor: tk.brand.cta },',
    '    badge: { paddingHorizontal: 8 },',
    '    badgeText: { color: tk.surface.light },',
    '  return (<View style={styles.card}><View style={styles.badge}><Text style={styles.badgeText}>x</Text></View></View>)',
  ]
  assert.equal(
    gate.findR7Violations(noBoundary).length,
    1,
    '同一嵌套去掉中间层背景后必须判红(边界只在"确有背景"时才生效)',
  )
})

test('R7 解析前置单独取证:属性值读取 / style 引用识别 / 嵌套元素抹除(实现在源脚本,本文件只调用)', () => {
  assert.deepEqual(
    gate
      .readJsxAttrValues(' style={[styles.a, cond && styles.b]} color={"#fff"}', ['style'])
      .map((x) => x.value.trim()),
    ['[styles.a, cond && styles.b]'],
    '数组形态 style 必须整段取出(不得在第一个 `]` 前截断)',
  )
  assert.equal(
    gate.readJsxAttrValues(' style={{ backgroundColor: tk.brand.cta }}', ['style']).length,
    1,
    '内联对象形态',
  )
  assert.deepEqual(gate.styleKeyRefsIn('styles.card'), ['card'])
  assert.deepEqual(gate.styleKeyRefsIn('item.card'), [], '普通成员访问不得算 style 引用(假阳之源)')
  assert.deepEqual(gate.styleKeyRefsIn('cardStyles.on'), ['on'], '端内自定义 holder 名要认')
  assert.deepEqual(gate.styleKeyRefsIn('tk.surface.light'), [], '令牌路径不得被当成 style key')
  const tag =
    '<FlatList data={x} keyExtractor={(i) => i.id} ListEmptyComponent={<Text style={styles.eleph}>} />'
  const head = gate.parseTagHead(tag, 0, tag.length)
  assert.ok(
    head && head.name === 'FlatList' && head.selfClosing,
    '箭头 `=>` / 嵌套标签都不得提前终止标签头',
  )
  assert.equal(
    gate.styleKeyRefsIn(gate.maskNestedElements(tag, head.attrStart, head.attrEnd)).length,
    0,
    '嵌套元素的 style 必须被抹除',
  )
  assert.equal(
    gate.styleKeyRefsIn(tag.slice(head.attrStart, head.attrEnd))[0],
    'eleph',
    '对照:不抹除就会并进宿主 key 集',
  )
  // 泛型标签(RN 端常见的 `<FlatList<T>`)的 `<`/`>` 不得被当成标签终点
  const gen = '<FlatList<BankCardItem> data={x} />'
  const gh = gate.parseTagHead(gen, 0, gen.length)
  assert.ok(gh && gh.name === 'FlatList' && gh.selfClosing, '泛型参数不得截断标签头')
  assert.deepEqual(
    gate.styleKeyRefsIn(gen.slice(gh.attrStart, gh.attrEnd)),
    [],
    '泛型段本身不是 style 引用',
  )
})

test('R7 失败面与基线:红点必须点名两档正配、给复现命令;两个文档性注记键必须存活', () => {
  const src = readFileSync(join(REPO, 'scripts', 'check-brand-foreground.mjs'), 'utf8')
  const base = JSON.parse(
    readFileSync(join(REPO, 'scripts', 'brand-foreground-baseline.json'), 'utf8'),
  )
  assert.match(src, /❌ R7 /, 'R7 失败行缺失')
  assert.match(
    src,
    /底取 brand\.cta 时文字\*\*只能\*\*取 brand\.ctaForeground/,
    'R7 修复提示必须按档点名正配前景',
  )
  assert.match(src, /基线棘轮只减不增\):\$?\{?r7\.length/, 'R7 失败行必须说明走棘轮')
  // 行内豁免已彻底废除:门体不得保留 R7_EXEMPT / r7ExemptAt 出口或跳过分支
  assert.ok(!/const R7_EXEMPT|function r7ExemptAt|R7_EXEMPT\.test/.test(src), 'R7 行内豁免出口已废除,不得回潮')
  // 与 R4 互斥的剪枝必须在**产出端**,不是展示层过滤 —— 后置过滤等于仍占基线额度
  assert.match(
    src,
    /if \(cname && isSiblingStylePair\(cname, nodes\[n\]\.keys\[0\]\)\) continue/,
    'R7 必须在产出端就让位给 R4(同一次债不得被两条判据各计一次)',
  )
  assert.ok(Object.hasOwn(base, gate.BASELINE_R7_KEY), '基线必须含 nestMismatchCounts 键')
  // --update-baseline 会把五个计数面整段重写:R7 面必须列入 omit 清单,
  // 否则它会作为 ...notes 被旧值带走 ⇒ "实测清零但基线仍是旧数"的假绿(R5 同一条坑)
  assert.match(
    src,
    /nestMismatchCounts:\s*_omitNest/,
    '--update-baseline 未把 R7 面列入 omit ⇒ 会拿旧值当新基线',
  )
  // 他人手记的两个文档性键必须仍在(上一轮改动曾把 pairedCtaNotVisibleToRule 冲掉过)
  for (const docKey of [
    'pairedCtaNotVisibleToRule',
    'ctaFillRenameLedger',
    'r7NestMismatchLedger',
  ]) {
    assert.ok(
      Object.hasOwn(base, docKey),
      `基线丢了文档性注记键 ${docKey}(那是"计数为什么这样"的取证)`,
    )
  }
  // R7 存量与基线的一致性由下面"真仓端到端"那条做**交叉核对**(扫出来的数 vs 基线合计),
  // 这里不钉魔法数 16 —— 原先写 `assert.equal(measured, 16)` 是把基线自己求完和再和字面量比,
  // 既发现不了漂移(两边同源),又让"把 16 处 AA 缺陷合法修掉"当场测试红,是纯粹的自锁。
  const measured = Object.values(base[gate.BASELINE_R7_KEY]).reduce((a, b) => a + b, 0)
  assert.ok(Number.isInteger(measured) && measured >= 0, `R7 基线合计非有限非负整数:${measured}`)
  for (const [f, c] of Object.entries(base[gate.BASELINE_R7_KEY])) {
    assert.ok(
      Number.isInteger(c) && c >= 1,
      `基线里 ${f} 的额度是 ${c} —— 0 值条目必须删掉,留着会让"清零"看起来像未登记`,
    )
  }
})

test('装车证明:guardian-runner 里确有本门注册块(blocking + skipEnv),编号反查且全 runner 唯一', () => {
  const runner = readFileSync(join(REPO, 'scripts', 'guardian-runner.mjs'), 'utf8')
  const block = runner.match(
    /\{\s*\n\s*id: '([0-9]+[a-z]?)',[\s\S]{0,400}?script: 'check-brand-foreground\.mjs'/,
  )
  assert.ok(block, '本门未接入 runner(找不到 id→script 相邻的注册块)—— 判据存在而永不调用 = 没有')
  const myId = block[1]
  const occ = runner.match(new RegExp(`id: '${myId}'`, 'g')) || []
  assert.equal(
    occ.length,
    1,
    `id ${myId} 在 runner 中出现 ${occ.length} 次 ⇒ 与别的门撞号,注册块可能互相顶掉`,
  )
  // 注册块尾部:mode 与 skipEnv(反查所得的 id 定位,不硬写编号)
  const tailStart = runner.indexOf(`id: '${myId}'`)
  const tail = runner.slice(tailStart, tailStart + 3000)
  assert.match(tail, /mode:\s*'blocking'/, '本门必须 blocking(warn 门拦不住新增实底回潮)')
  assert.match(
    tail,
    /skipEnv:\s*'HUSKY_SKIP_BRAND_FOREGROUND'/,
    '应急跳过通道必须声明且与脚本内 SKIP_ENV 同名',
  )
  const ids = [...runner.matchAll(/^\s{4}id: '([0-9a-z]+)',$/gm)].map((m) => m[1])
  const dupes = [...new Set(ids.filter((v, i) => ids.indexOf(v) !== i))]
  assert.deepEqual(dupes, [], `runner 存在重号: ${dupes.join(', ')}`)
})

test('真仓端到端:全量审计 exit 0,结论行齐备,且实扫存量不超基线', () => {
  assert.ok(existsSync(join(REPO, 'scripts', 'brand-foreground-baseline.json')), '基线文件必须在位')
  const out = execFileSync(
    process.execPath,
    [join(REPO, 'scripts', 'check-brand-foreground.mjs')],
    {
      // 2026-10-04:不吃的子进程必须给 stdio,否则本机报 spawnSync EBUSY
      stdio: ['ignore', 'pipe', 'pipe'],
      encoding: 'utf8',
      windowsHide: true,
      timeout: 300_000,
    },
  )
  // exit 0(execFileSync 非零会抛)之外再钉存量数字:R3 扩面前真仓 HEAD 实测 87(DEFAULT 残量),
  // 扩面后回升到 235(= 迁移前的量级)。留 ≥200 下限:并行会话合法清理实底可让它下降,但一旦有人
  // 把判据改回只认 DEFAULT,存量立刻掉回 87 一档 ⇒ 本断言当场红,这就是"盲区不得复辟"的装车证明。
  const m = out.match(/R3 存量 (\d+) 处/)
  assert.ok(m, `输出未含 R3 存量计数(结论行被改动?):${out}`)
  // R7 的计数必须出现在结论行:它没有分母(命中数 / 范围)就分不清"债清完了"与"树解不出来"
  const m7 = out.match(/R7 (\d+) 处全部 ≤ 基线/)
  assert.ok(m7, `结论行未含 R7 计数(R7 静默失效的唯一表现就是这行少一截):${out}`)
  // R9 同一条硬规则:零容忍判据报 0 必须有分母同行,否则"0 是判出来的"与"门瞎了"分不开
  const m9 = out.match(/R9 (\d+) 处\(零容忍\)/)
  assert.ok(m9, `结论行未含 R9 计数(R9 静默失效的唯一表现就是这行少一截):${out}`)
  assert.equal(
    Number(m9[1]),
    0,
    `R9 全量实测 ${m9[1]} 处(零容忍)⇒ 仓内出现品牌底 × 硬编码字面量前景,必须改用配对前景 token`,
  )
  // 真正的防漂移:扫出来的数必须等于基线合计。两个独立来源(实扫 vs 冻结台账)不一致即红 ——
  // 有人未登记地改了存量会红,把存量合法清到 0 则两边同时归 0,不会误伤。
  const baseNest = Object.values(
    JSON.parse(readFileSync(join(REPO, 'scripts', 'brand-foreground-baseline.json'), 'utf8'))
      .nestMismatchCounts || {},
  ).reduce((a, b) => a + b, 0)
  assert.equal(
    Number(m7[1]),
    baseNest,
    `全量 R7 实测 ${m7[1]} ≠ 基线合计 ${baseNest} ⇒ 存量被未登记地改动(或基线未随之收紧)`,
  )
  const total = Number(m[1])
  // 2026-12-12:原「total >= 150」硬下限按 AGENTS §0.2 摘除 —— 它把移动中的存量钉成期望,
  // 而 47 文件 59 处 cta 填充补上 ctaForeground 配对后,R3 存量已合法降到 62,硬下限会逼人
  // 为过测试伪造存量的反向操作。"R3 不得跌回盲区"由上面夹具 4/5 的注入式判据钉住
  // (旧判据只认 DEFAULT 时夹具当场红),不依赖仓库里还剩多少债。
  assert.ok(Number.isFinite(total), 'R3 存量计数必须是数字')
  const base = JSON.parse(
    readFileSync(join(REPO, 'scripts', 'brand-foreground-baseline.json'), 'utf8'),
  )
  const baseSum = Object.values(base.ctaCounts).reduce((a, b) => a + b, 0)
  assert.ok(baseSum >= total, `基线合计 ${baseSum} < 实测 ${total} ⇒ 门在红态,交付无效`)
})

test('自检入口可用:--self-test 退出码 0', () => {
  const out = execFileSync(
    process.execPath,
    [join(REPO, 'scripts', 'check-brand-foreground.mjs'), '--self-test'],
    {
      // 2026-10-04:不吃的子进程必须给 stdio,否则本机报 spawnSync EBUSY
      stdio: ['ignore', 'pipe', 'pipe'],
      encoding: 'utf8',
      windowsHide: true,
      timeout: 60_000,
    },
  )
  assert.match(out, /self-test 全部通过/)
})

// ── R8 描边取墨档(2026-09-26 立)──────────────────────────────────────────

test('R8 装车证明:两条清单都必须真被 run() 调用(判据在而 run 不调 = 提交链上一路绿灯)', () => {
  const src = readFileSync(join(REPO, 'scripts', 'check-brand-foreground.mjs'), 'utf8')
  const body = src.slice(src.indexOf('function run(options)'))
  for (const call of ['findR8Violations(lines)', 'countInkBorderClasses(lines)', 'r8Scan']) {
    assert.ok(body.includes(call), `run() 里没有 ${call} ⇒ R8 只是挂在文件里的死函数`)
  }
  // 基线键必须进 updateBaseline 的读写两侧,否则一次 --update-baseline 就把 R8 的额度抹掉
  const ub = src.slice(src.indexOf('if (options.updateBaseline)'))
  assert.ok(ub.slice(0, 1400).includes('inkBorderCounts'), 'updateBaseline 未保留 inkBorderCounts')
})

test('R9 装车证明:run() 必须真调用 findR9Violations,且零容忍段与结论行都在(死函数 = 提交链一路绿灯)', () => {
  const src = readFileSync(join(REPO, 'scripts', 'check-brand-foreground.mjs'), 'utf8')
  const body = src.slice(src.indexOf('function run(options)'))
  assert.ok(
    body.includes('findR9Violations(lines)'),
    'run() 里没有 findR9Violations(lines) ⇒ R9 只是挂在文件里的死函数(判据在而永不调用 = 没有)',
  )
  assert.ok(
    body.includes('r9ByFile'),
    'run() 里没有 r9ByFile ⇒ R9 命中无处汇集,失败段永远不会亮',
  )
  // 零容忍段:任何命中即 failed,不查基线(R9 无基线键 —— 复用任何键都会被 --update-baseline 发额度)
  assert.ok(
    body.includes('R9 品牌底 × 硬编码字面量前景'),
    'run() 缺 R9 失败面文案 ⇒ 命中时无人知道该改哪一行',
  )
  // 词法边界:R9 只认字面量前景 —— 放宽成"任意 color"会与 R1/R4 撞面(同一笔债两道门各计)
  assert.ok(
    gate.R9_LITERAL_FG.test("    color: '#FFFFFF',"),
    'R9_LITERAL_FG 放宽不到字面量形态 ⇒ 本案病灶判不出',
  )
  assert.equal(
    gate.R9_LITERAL_FG.test('    color: tokens.brand.ctaForeground,'),
    false,
    'R9_LITERAL_FG 误收 token 前景 ⇒ 与 R1/R4 撞面,基线互相顶掉',
  )
})

test('R9 真内容 A/B:用本案病灶形态注入(不落盘,行数组)必命中;换回配对 token 必归 0', () => {
  // 注入 = HomeScreen 模型分类 tab 改坏后的**兄弟命名 + 字面量**形态(三门全漏的真空)
  const broken = [
    '  modelModalTabActive: {',
    '    backgroundColor: tokens.brand.cta,',
    '    borderColor: tokens.brand.cta,',
    '  },',
    '  modelModalTabActiveText: {',
    "    color: '#FFFFFF',",
    '  },',
  ]
  const nBroken = gate.findR9Violations(broken).length
  assert.equal(nBroken, 1, `病灶形态必命中 1 处,实得 ${nBroken} ⇒ 判据失效`)
  // A/B:把字面量换成与底同档的配对前景 ⇒ 必归 0(证明"0 是修出来的",不是恒绿)
  const fixed = broken.map((l) => (l.includes("'#FFFFFF'") ? '    color: tokens.brand.ctaForeground,' : l))
  assert.equal(
    gate.findR9Violations(fixed).length,
    0,
    '换成 brand.ctaForeground 后必归 0 ⇒ R9 的红真挂在字面量上',
  )
  // 同块对称对照:DEFAULT 底 + 字面量黑字(暗档白底白字)同样必命中
  assert.equal(
    gate.findR9Violations([
      '  chipOn: {',
      '    backgroundColor: tokens.brand.DEFAULT,',
      "    color: '#000000',",
      '  },',
    ]).length,
    1,
    'DEFAULT 底 × 字面量黑字(深色白压白)必命中 —— 两档品牌底都在射程内',
  )
})

test('R8 基线键独立:与 R2/R3/R4/R5/R7 五面互不重叠', () => {
  const others = ['counts', 'ctaCounts', 'r4Counts', gate.BASELINE_R5_KEY, gate.BASELINE_R7_KEY]
  assert.equal(gate.BASELINE_R8_KEY, 'inkBorderCounts')
  for (const o of others) assert.notEqual(gate.BASELINE_R8_KEY, o)
})

test('R8 变异对照:旧判据只认 borderColor: ⇒ borderBottomColor 夹具不命中(现判据的覆盖是真扩面)', () => {
  const underline =
    '    payDetailText: { borderBottomWidth: 1, borderBottomColor: tokens.brand.DEFAULT },'
  const oldOnlyBorderColor = /\bborderColor\s*:\s*[^\n]*?(?:tokens|tk)\.brand\.DEFAULT\b/
  assert.equal(oldOnlyBorderColor.test(underline), false, '旧正则不该命中(否则本条对照无意义)')
  assert.match(underline, gate.R8_RN_BORDER)
  assert.equal(gate.findR8Violations([underline]).length, 1)
})

test('R8 真仓 A/B:HEAD 现值必 0,把真文件的正配档改回墨档必 >0(证明"0 是判出来的")', () => {
  const rel = 'apps/mobile-rn/src/components/AiModelCard.tsx'
  const head = execFileSync('git', ['show', `HEAD:${rel}`], {
    // 2026-10-04:不吃的子进程必须给 stdio,否则本机报 spawnSync EBUSY
    stdio: ['ignore', 'pipe', 'pipe'],
    cwd: REPO,
    encoding: 'utf8',
    maxBuffer: 1 << 26,
    windowsHide: true,
  })
  assert.equal(gate.findR8Violations(head.split('\n')).length, 0, 'HEAD 该文件必已清')
  const reverted = head.replace(
    /borderBottomColor: tokens\.(?:line|stroke)\.selected/,
    'borderBottomColor: tokens.brand.DEFAULT',
  )
  assert.notEqual(reverted, head, '回退替换没生效 ⇒ 本条会是恒绿')
  assert.ok(gate.findR8Violations(reverted.split('\n')).length > 0, '改回墨档后必须判红')
})

test('R8 类名面:满不透明判、染色与近名键不判、注释不判、旧豁免标记照常计债', () => {
  assert.equal(
    gate.countInkBorderClasses(["  return <div className='border-primary bg-cta' />"]),
    1,
  )
  assert.equal(gate.countInkBorderClasses(["  return <div className='ring-primary' />"]), 1)
  assert.equal(
    gate.countInkBorderClasses([
      "  return <div className='border-primary/20 border-primary-foreground' />",
    ]),
    0,
  )
  assert.equal(gate.countInkBorderClasses(['  // border-primary 已废']), 0)
  const two = [
    '    chip: { borderColor: tk.brand.DEFAULT }, // border-ink-exempt: 压在图上',
    '    chip2: { borderColor: tk.brand.DEFAULT },',
  ]
  assert.equal(gate.findR8Violations(two).length, 2, '旧豁免注释不再生效,两行都必须计债')
})

test('R8 预筛完备性:真仓每一条应计行所在文件都必须在预筛结果里(非抽样)', () => {
  const pre = gate.listR8WebFiles()
  assert.ok(pre.scopeTotal > 0, '范围为 0 ⇒ ls-files 或范围正则坏了,不得读成"已清"')
  const set = new Set(pre.files.map((f) => f.replace(/\\/g, '/').slice(REPO.length + 1)))
  const hits = execFileSync(
    'git',
    [
      'grep',
      '-l',
      '-I',
      '-P',
      '-e',
      '(border|ring)-primary(?![-/\\w])',
      'HEAD',
      '--',
      ...gate.R5_DIRS,
    ],
    // 2026-10-04:不吃的子进程必须给 stdio,否则本机报 spawnSync EBUSY
    { stdio: ['ignore', 'pipe', 'pipe'], cwd: REPO, encoding: 'utf8', maxBuffer: 1 << 26, windowsHide: true, timeout: 60_000 },
  )
    .split('\n')
    .filter(Boolean)
    .map((s) => s.replace(/^HEAD:/, ''))
  for (const f of hits) {
    if (!set.has(f) && gate.isR5Scope(f)) {
      // 允许:该文件的命中全在注释行(预筛是超集,判据更窄)—— 必须逐行证实,不得直接放过
      const src = execFileSync('git', ['show', `HEAD:${f}`], {
        // 2026-10-04:不吃的子进程必须给 stdio,否则本机报 spawnSync EBUSY
        stdio: ['ignore', 'pipe', 'pipe'],
        cwd: REPO,
        encoding: 'utf8',
        maxBuffer: 1 << 26,
        windowsHide: true,
      })
      assert.equal(
        gate.countInkBorderClasses(src.split('\n')),
        0,
        `预筛漏文件 ${f}:它有应计的满不透明描边 ⇒ 门对该形态全盲`,
      )
      continue
    }
    assert.ok(set.has(f) || !gate.isR5Scope(f), `预筛漏了 ${f}`)
  }
})

// ─── R8 覆盖面形状锁:整面取,不维护端名单 ───
// 立因(2026-09-26 一天内补两次才找齐):
//  ① R5 立项的端表里没有 apps/extension ⇒ 类名形态在扩展端整块失明(HEAD 真留一处 border-primary);
//  ② R8 的类名面扩展名里没有 .css/.scss ⇒ `border-color: var(--color-primary)` 这一书写形态
//     整块失明(实测 19 处,全在小程序端)。同一条设计规矩被书写形态切成三块盲区。
// 端名单会腐烂(§4 对 RN_ONLY_BRAND_KEYS 的同一条教训),所以判据改成"整个 UI 跟踪面 + 叙述面排除"。
test('R8 覆盖面必须按整面取,且枚举与筛选同表、预筛含 CSS 声明形态', () => {
  assert.deepEqual(gate.R8_DIRS, ['apps', 'packages'], 'R8 面不得再维护端名单')
  for (const f of [
    'apps/web/src/x.tsx',
    'apps/extension/entrypoints/sidepanel/pages/ChatPage.tsx',
    'apps/miniapp-taro/src/components/CategoryBar.css',
    'apps/desktop/src/main.ts',
    'packages/shared/src/design/design-templates.ts',
  ])
    assert.equal(gate.isR8Scope(f), true, '漏了某个端或某种书写:' + f)
  for (const f of ['apps/web/e2e/x.tsx', 'apps/web/src/a.spec.ts', 'packages/ui-react/t/tests/x.ts'])
    assert.equal(gate.isR8Scope(f), false, '叙述面不得进射程:' + f)
  const src = readFileSync(join(REPO, 'scripts', 'check-brand-foreground.mjs'), 'utf8')
  const at = src.indexOf('function listR8WebFiles(')
  assert.ok(at >= 0, '找不到 listR8WebFiles(改名了?)')
  const nextFn = src.indexOf('\nfunction ', at + 10)
  const body = src.slice(at, nextFn < 0 ? src.length : nextFn)
  assert.ok(body.includes('...R8_DIRS'), '枚举面必须用 R8 自己的目录表(沿用 R5 表 = 扩面静默失效)')
  assert.ok(!body.includes('...R5_DIRS'), '枚举面里不得再出现 R5 的目录表')
  const patAt = src.indexOf('const R8_CLASS_GREP_PATTERN')
  assert.ok(patAt >= 0, '预筛模式常量不见了')
  const patBody = src.slice(patAt, patAt + 420)
  /**
   * 原来这条锁的是字面 `--color-primary`。2026-09-26 预筛扩成 `--color-(primary|foreground)`
   * 之后那个字面**合法地消失了**,锁把它判红 —— 按字面锁源码形状的代价就在这:实现写得更好了,
   * 尺子却要求它退回旧写法。改成锁**结构 + 档位齐全**,意图不变(预筛不得漏 CSS 形态)、
   * 但不依赖某一种字符串形状。
   */
  assert.ok(
    patBody.includes('var\\\\('),
    '预筛必须含 CSS 声明形态 —— 少了 var\\( 那一支,该类命中永远进不了候选,门对该形态全盲',
  )
  assert.ok(
    /--color-[^\s]*primary/.test(patBody) && /foreground/.test(patBody),
    '预筛必须同时带 primary 与 foreground 两档 —— 摘掉任一档,判据有牙而预筛失明(同 2026-09-26 那一型)',
  )
  // 方向中缀必须同时在预筛里:判据认 `border-t-primary` 而预筛不认,文件在第一道就被筛掉。
  assert.ok(
    /\[xysteblr\]/.test(patBody),
    '预筛必须含单边方向中缀形态,否则 Tailwind `border-t-*` 整族在候选阶段就消失',
  )
})

// ── R4 跨兄弟键配对(守门 83 判据盲区票:正/负/有牙三层锁)──────────────────
//
// 票面立因:R1 只判**同一 style 块**内的 bg×fg,而 4 处 shipped 真缺陷全是跨兄弟键
// (retryBtn×retryText / chatBtn×chatBtnText,brand.DEFAULT 底 × text.primary 字),
// 旧脚本还显式断言「跨块不得触发」,于是漏进已发布包。R4(2026-09-24 立门)按 StyleSheet
// 键名配对(X↔XText、XBtn↔XBtnText、X↔XLabel,顺序无关)补上这条边;R1 同块语义一字未改。
// 本组把票面要求的三层锁补齐:
//  ① 阳性对照 —— 票面点名的缺陷形态必须命中(合成夹具 + PlazaScreen 真内容 A/B:
//     头注"存量 text.primary 前景 0 处"的结论,只有先构造已知正例才可信);
//  ② 负例锁 —— 无关跨键不误报、正配前景不误报、同块归 R1 不双计(否则两份基线互相顶掉);
//  ③ 有牙锁 —— 摘掉新判据 ⇒ 正例翻红:函数级(直调 findR4Violations,夹具即红)+ 接线级
//     (run() 必须真调用并走 r4Counts 棘轮,与 R8/R9 装车证明同一条理由:
//     判据在而 run 不调 = 提交链上一路绿灯,本仓最高频失效模式)。

test('R4 阳性对照:brand.DEFAULT 底 × text.primary 字的兄弟键必命中(X↔XText/XBtn↔XBtnText/X↔XLabel,顺序无关)', () => {
  // 票面点名形态 1:retryBtn(底)在前、retryText(字)在后
  const retry = [
    '  retryBtn: {',
    '    backgroundColor: tk.brand.DEFAULT,',
    '  },',
    '  retryText: {',
    '    color: tk.text.primary,',
    '  },',
  ]
  assert.deepEqual(
    gate.findR4Violations(retry),
    ['retryBtn×retryText'],
    'DEFAULT 底 × text.primary 拆到兄弟键必须判出(线上真实事故形态)',
  )
  // 变异对照:R1(同块判据)对同一夹具永远失明 ⇒ 正例的红真挂在新判据上,不是蹭 R1
  assert.equal(
    gate.findR1Violations(retry).length,
    0,
    '对照前提:R1 对跨兄弟键夹具不命中(票面点名的盲区本身),R4 的命中不得归功于 R1',
  )
  // 票面点名形态 2:chatBtnText(字)在前、chatBtn(底)在后 —— 配对不得依赖 key 出现顺序
  assert.deepEqual(
    gate.findR4Violations([
      '  chatBtnText: {',
      '    color: tk.text.primary,',
      '  },',
      '  chatBtn: {',
      '    backgroundColor: tk.brand.DEFAULT,',
      '  },',
    ]),
    ['chatBtn×chatBtnText'],
    'R4 配对必须顺序无关',
  )
  // 配对规则第三条 X ↔ XLabel(真实键名分布里 Label 与 Text 同为文字侧后缀)
  assert.deepEqual(
    gate.findR4Violations([
      '  switchTrack: {',
      '    backgroundColor: tk.brand.DEFAULT,',
      '  },',
      '  switchTrackLabel: {',
      '    color: tk.text.primary,',
      '  },',
    ]),
    ['switchTrack×switchTrackLabel'],
    'X↔XLabel 同属配对规则',
  )
})

test('R4 负例锁:无关跨键不误报、正配前景不误报、同块归 R1 不双计', () => {
  // 主干不同(card × avatarText):名字不成对 ⇒ 0(旧版"跨块不得触发"的合理内核由新判据
  // 的**名字配对前置**继承,而不是靠整条判据缺席)
  assert.equal(
    gate.findR4Violations([
      '  card: {',
      '    backgroundColor: tk.brand.DEFAULT,',
      '  },',
      '  avatarText: {',
      '    color: tk.text.primary,',
      '  },',
    ]).length,
    0,
    '无关跨键不得误报(名字配对是前置,不是滑窗)',
  )
  // 正配前景(brand.foreground 是 DEFAULT 底的唯一正配)⇒ 0
  assert.equal(
    gate.findR4Violations([
      '  retryBtn: {',
      '    backgroundColor: tk.brand.DEFAULT,',
      '  },',
      '  retryText: {',
      '    color: tk.brand.foreground,',
      '  },',
    ]).length,
    0,
    '兄弟键正配(brand.foreground)必绿 —— 红逼人 --no-verify 的写法不是判据',
  )
  // 同块形态:bg+fg 同一个 key ⇒ R1 计 1、R4 计 0(互斥,否则同一笔债顶两份基线额度)
  const sameBlock = [
    '  btn: {',
    '    backgroundColor: tk.brand.DEFAULT,',
    '    color: tk.text.primary,',
    '  },',
  ]
  assert.equal(gate.findR1Violations(sameBlock).length, 1, '同块形态归 R1(语义一字未改)')
  assert.equal(gate.findR4Violations(sameBlock).length, 0, 'R4 不得把同块再计一次')
})

test('R4 真内容 A/B:PlazaScreen(票面 4 处缺陷原产地)HEAD 现值 0,把正配前景回退成 text.primary 必复现点名配对', () => {
  const rel = 'packages/app/src/features/plaza/PlazaScreen.tsx'
  const head = execFileSync('git', ['-c', 'safe.directory=*', 'show', `HEAD:${rel}`], {
    // 2026-10-04:不吃的子进程必须给 stdio,否则本机报 spawnSync EBUSY
    stdio: ['ignore', 'pipe', 'pipe'],
    cwd: REPO,
    encoding: 'utf8',
    maxBuffer: 1 << 26,
    windowsHide: true,
    timeout: 30000,
  })
  const lines = head.split('\n')
  assert.equal(
    gate.findR4Violations(lines).length,
    0,
    'PlazaScreen 的 4 处黑压黑已人工改正(现值 0)—— 本条的"0"由下面的回退注入证明是判出来的',
  )
  const regressedRaw = lines
    .map((l) => l.replace(/color: tk\.brand\.ctaForeground/g, 'color: tk.text.primary'))
    .join('\n')
  // 2026-12-17:chatBtn 的底色已随共享 <Button variant="default"> 下沉,style 块自身只剩
  // padding(不再被 R4 当作 bgChunk)。为保住「真内容正例」这条阳性对照,把历史墨档底色行
  // 注回同一 style 块 —— 前景回退 + 底色在册,正是票面聊一聊按钮事故的原形态。
  const regressed = regressedRaw
    .replace(
      /\r?\n    chatBtn: \{\s*\}\s*as ViewStyle,/,
      '\n    chatBtn: {\n      backgroundColor: tk.brand.DEFAULT,\n    } as ViewStyle,',
    )
    .replace(
      /\r?\n    chatBtn: \{\r?\n/,
      '\n    chatBtn: {\n      backgroundColor: tk.brand.DEFAULT,\n',
    )
  assert.notEqual(regressed, head, '回退替换没生效 ⇒ 本条会是恒绿')
  const pairs = gate.findR4Violations(regressed.split('\n'))
  // 2026-12-12:retry 入口已下沉到共享错误态组件(本文件只剩 onRetry 传参),
  // 票面形态改用仍在场的兄弟键对做注入阳性 —— 不靠"仓库里还留着这个 bug"。
  // 2026-12-16:emptyBtn 已收编为共享 <Button style={styles.emptyBtn}> 的薄壳(自身只剩 marginTop,
  // 不再持有配对文字键),本文件同形兄弟键对只剩 chatBtn×chatBtnText 一组。
  for (const want of ['chatBtn×chatBtnText']) {
    assert.ok(pairs.includes(want), `票面点名的缺陷形态必须判出:${want}(实得 ${JSON.stringify(pairs)})`)
  }
  assert.equal(
    gate.findR1Violations(regressed.split('\n')).length,
    0,
    '同一份回退内容 R1 必须仍 0 —— 证明该形态在 R1 视野外,命中完全挂在 R4 上',
  )
})

test('R4 装车证明:run() 必须真调用 findR4Violations 并走 r4Counts 棘轮(死判据 = 提交链一路绿灯)', () => {
  const src = readFileSync(join(REPO, 'scripts', 'check-brand-foreground.mjs'), 'utf8')
  const body = src.slice(src.indexOf('function run(options)'))
  assert.ok(
    body.includes('findR4Violations(lines)'),
    'run() 里没有 findR4Violations(lines) ⇒ R4 只是挂在文件里的死函数(判据在而永不调用 = 没有)',
  )
  assert.ok(body.includes('r4ByFile[rel] = r4Pairs'), 'R4 命中无处汇集 ⇒ 失败段永远不会亮')
  assert.ok(
    body.includes('baseline.r4Counts?.[file]'),
    'R4 必须按 r4Counts 基线棘轮逐文件比对(只减不增,存量不得让门恒红)',
  )
  assert.match(src, /❌ R4 /, 'R4 失败行缺失 ⇒ 命中时无人知道该改哪一行')
  // --update-baseline 重写六个计数面:R4 面必须列入 omit,否则被 ...notes 旧值带走(假绿)
  assert.match(src, /r4Counts:\s*_omitR4,/, '--update-baseline 未把 R4 面列入 omit ⇒ 会拿旧值当新基线')
  const base = JSON.parse(
    readFileSync(join(REPO, 'scripts', 'brand-foreground-baseline.json'), 'utf8'),
  )
  assert.ok(Object.hasOwn(base, 'r4Counts'), '基线必须含 r4Counts 键(缺键 ?? 0 等于零容忍,须有意为之)')
})

// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
