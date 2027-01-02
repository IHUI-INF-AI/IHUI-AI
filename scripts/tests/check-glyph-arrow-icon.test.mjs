// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 守门「文本箭头当图标 / 箭头字号倒挂」的 §22c 镜像测试。
 *
 * 与 `--self-test` 的分工:self-test 验**判据**;本文件验**接线与判据不得被改松** ——
 * 判据存在而永不调用 = 没有(守门 70/76/81 的同型教训),而一条按规矩写就红的门被放宽一档,
 * 结局同样是没人再守门。
 *
 * 注册前置:本门尚未进 `scripts/guardian-runner.mjs`(编号/挂点由编排方掌握)。
 * 因此本文件写成"未注册时绿、注册后必须 blocking + skipEnv + 编号唯一"的方向性断言 ——
 * 摘线或错接线都会被这里抓回,而不是靠人记得。
 */
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import test from 'node:test'

import { __test__ as gate } from '../check-glyph-arrow-icon.mjs'

const HERE = dirname(fileURLToPath(import.meta.url))
const ROOT = resolve(HERE, '../..')
const RUNNER = readFileSync(join(ROOT, 'scripts/guardian-runner.mjs'), 'utf8')
const SCRIPT = 'check-glyph-arrow-icon.mjs'

test('§22c phase B:源脚本必须 export __test__ 且含核心判据(缺一项即测试在验空气)', () => {
  for (const k of [
    'scan',
    'scanRepo',
    'auditFile',
    'splitFresh',
    'findGlyphIconChildren',
    'parseTagAt',
    'collectFontSizes',
    'findOpticalMismatch',
    'wordsOf',
    'stemOf',
    'isLabelName',
    'BARE_GLYPH_RE',
    'BRACED_GLYPH_RE',
    'BACK_LABEL_EXPR_RE',
    'BACK_TEXT_LITERAL_RE',
    'classifyBackLabel',
    'findBackLabelChildren',
    'walkAffordanceChildren',
    'findRnDoubleHeaders',
    'headerBackFiles',
    'importsOf',
    'barrelExportMap',
    'RN_SCREEN_PREFIXES',
    'RN_APP_BARREL',
    'HANDLER_ATTR_RE',
    'PREFILTER',
    'SCAN_DIRS',
    'MECHANISMS',
    'SELF_EXEMPT_RE',
    'SELF_SKIP',
  ]) {
    assert.ok(k in gate, `__test__ 缺 ${k}`)
  }
})

test('§22c phase C:本测试必须从源脚本 import __test__(不得复制判据成第二份真相)', () => {
  const self = readFileSync(join(HERE, 'check-glyph-arrow-icon.test.mjs'), 'utf8')
  assert.match(
    self,
    /import\s*\{\s*__test__\s+as\s+\w+\s*\}\s*from\s*['"]\.\.\/check-glyph-arrow-icon\.mjs['"]/,
    '缺 __test__ import,又写成镜像常量',
  )
})

test('扫描面必须覆盖每一个会渲染界面的端 + 单一入口路径不得写死盘符', () => {
  // 2026-09-26 扩面:这里曾**逐字钉死"任务书点名的四端"**,于是 apps/extension / desktop / cli /
  // mobile-cap / ui-react / ui-native / shared 共 376 个源文件在门外,而门外当时就有一处真违规
  // (AgentPage 的 i18n「返回」摆箭头位)。锁把面写死成"立项那几端",本身就是洞的一部分 ——
  // 判据的覆盖面应当由"哪些端会渲染界面"决定,而不是由某张任务书决定。
  assert.deepEqual(gate.SCAN_DIRS, [
    'apps/mobile-rn',
    'packages/app',
    'apps/miniapp-taro',
    'apps/web/app',
    'apps/web/src',
    'apps/extension',
    'apps/desktop',
    'apps/cli/src',
    'apps/mobile-cap',
    'packages/ui-react/src',
    'packages/ui-native/src',
    'packages/shared/src',
  ])
  for (const d of gate.SCAN_DIRS) assert.ok(existsSync(join(ROOT, d)), `扫描面目录不存在:${d}`)
  const src = readFileSync(join(ROOT, 'scripts', SCRIPT), 'utf8')
  assert.doesNotMatch(src, /\b[DdGg]:[\\/]/, '取材路径不得写死盘符(§15)')
})

test('预筛必须是判据字面量的超集 —— 加了字形忘了加进预筛 = 门对该形态全盲', () => {
  // 右向四个是立项那批;左向 ‹/← 与 GA4 的「返回」是 2026-09-25 小程序返回键收口补的。
  // 本断言的存在理由正是"上一轮加判据时,预筛与判据分别由两次改动写,漏者无声"。
  const glyphs = new Set(['›', '»', '→', '》', '‹', '←', '>'])
  for (const g of glyphs) {
    // 整格判据里的每个字符都必须出现在预筛模式串里(或该字符本就由更宽的词根覆盖)
    assert.ok(
      gate.BARE_GLYPH_RE.test(g) && gate.BRACED_GLYPH_RE.test(`{'${g}'}`),
      `判据认 ${g} 的前提不成立`,
    )
    if (g !== '>') assert.ok(gate.PREFILTER.includes(g), `预筛漏了 ${g}:该字形将永远扫不到`)
  }
  for (const w of ['fontSize', 'font-size', '返回'])
    assert.ok(gate.PREFILTER.includes(w), `预筛漏了 ${w}:GA2/GA4 将永远扫不到`)
  // GA7 的标识符与 GA6 同理是**跨文件判据**的识别字面量:漏 headerShown ⇒ H3 整型隐身;
  // 漏 onBack ⇒ H2 的候选 wrapper 被预筛整批丢掉(2026-09-26 立项同批补,防"两次改动各写一半"复现)。
  for (const w of ['BackChevron', 'NavBar', 'navigationStyle', 'headerShown', 'onBack'])
    assert.ok(gate.PREFILTER.includes(w), `预筛漏了 ${w}:GA6/GA7 将永远扫不到`)
  // GA4 的键名判据必须认 back 与 back<数字> 两种,且**不得**认带宾语的标签
  for (const k of ['common.back', 'forgot.back', 'adaptersSelectertaro.back4'])
    assert.ok(
      gate.BACK_LABEL_EXPR_RE.test(`{tt('${k}', '返回')}`),
      `GA4 漏认键名 ${k}(该形态将永远扫不到)`,
    )
  for (const k of ['pay.backHome', 'forgot.backLogin', 'live.calendar.prevMonth'])
    assert.ok(
      !gate.BACK_LABEL_EXPR_RE.test(`{t('${k}')}`),
      `GA4 误纳带宾语/翻页的标签 ${k}(换成裸箭头反而不表意)`,
    )
})

test('豁免原因不得由注释闭合符冒充(裸标记生效等于整行免检)', () => {
  // 端到端走 auditFile,而不是只喂 collectExemptLines —— 证明的是"提交链里这一行真会被判"。
  const GA1_LINE = 'export const P = ({ go }) => <Text onClick={go}>›</Text> {'
  const GA4_LINE = 'export const P = ({ go }) => <Text onClick={go}>返回</Text> {'
  const close = '/* MARKER: */}\n' // JSX 注释容器:标记之后只剩 星号/斜杠/花括号
  const reasonClose = '/* MARKER: 与封面同源的指示符 */}\n'
  const nOf = (src, rule) =>
    gate.auditFile('apps/miniapp-taro/src/t.tsx', src).findings.filter((f) => f.rule === rule).length
  const glyphBare = (GA1_LINE + close.replace('MARKER', 'glyph-arrow-exempt')).replace(/\s+$/, '')
  const glyphReason = (GA1_LINE + reasonClose.replace('MARKER', 'glyph-arrow-exempt')).replace(
    /\s+$/,
    '',
  )
  assert.equal(nOf(GA1_LINE + '\n', 'GA1'), 1, 'glyph-arrow-exempt:阳性对照失效')
  assert.equal(nOf(glyphBare, 'GA1'), 1, 'glyph-arrow-exempt:裸标记被当成带了原因')
  assert.equal(nOf(glyphReason, 'GA1'), 0, 'glyph-arrow-exempt:真原因必须放过')
  const backBare = (GA4_LINE + close.replace('MARKER', 'back-label-exempt')).replace(/\s+$/, '')
  const backReason = (GA4_LINE + reasonClose.replace('MARKER', 'back-label-exempt')).replace(
    /\s+$/,
    '',
  )
  assert.equal(nOf(backBare, 'GA4'), 1, 'back-label-exempt 已取消,裸标记不得放过')
  assert.equal(nOf(backReason, 'GA4'), 1, 'back-label-exempt 已取消,带原因也不得放过')
})

test('装车前置:未注册时本门必须不在 runner 里;一旦注册则必须 blocking + 声明 skipEnv', () => {
  const ids = [...RUNNER.matchAll(/^\s*id: '([^']+)',/gm)].map((m) => m[1])
  const dupes = [...new Set(ids.filter((v, i) => ids.indexOf(v) !== i))]
  assert.deepEqual(
    dupes,
    [],
    `runner 存在重复编号:${dupes.join(',')}(同日多会话在同一位置各加一道门必然撞号)`,
  )
  const at = RUNNER.indexOf(`script: '${SCRIPT}'`)
  if (at < 0) {
    // 尚未注册(编排方负责挂点)。这里只钉"别的世界结论":应急通道不得被别人占用
    assert.ok(!RUNNER.includes(gate.SELF_SKIP), `${gate.SELF_SKIP} 不得已被别的门声明`)
    return
  }
  const start = RUNNER.lastIndexOf('id:', at)
  const block = RUNNER.slice(start, at + 600)
  assert.match(block, /mode:\s*'blocking'/, '本门拦的是用户实拍缺陷形态,注册成 warn 等于没有')
  assert.match(block, new RegExp(`skipEnv:\\s*'${gate.SELF_SKIP}'`), '缺应急通道声明')
  assert.equal(
    ids.filter((v) => v === /id: '([^']+)'/.exec(block)[1]).length,
    1,
    '本门编号在 runner 中必须恰好出现一次',
  )
})

test('应急跳过 env 必须真被脚本读取(本仓有数道门的"跳过方法"是空头承诺)', () => {
  const src = readFileSync(join(ROOT, 'scripts', SCRIPT), 'utf8')
  assert.match(
    src,
    /process\.env\[SELF_SKIP\]\s*===\s*'1'/,
    'SELF_SKIP 从未被读 → 文档里的跳过方法是假的',
  )
  assert.equal(gate.SELF_SKIP, 'HUSKY_SKIP_GLYPH_ARROW_ICON')
  assert.ok(
    !/HUSKY_SKIP_NO_EMOJI\b/.test(src),
    '本门不得复用 11h 的跳过通道 —— 那会让一次跳过关掉两道门',
  )
})

test('§22d isDirectRun:被 import 时绝不跑 CLI,且必须经 pathToFileURL 归一(Windows 反斜杠坑)', () => {
  const src = readFileSync(join(ROOT, 'scripts', SCRIPT), 'utf8')
  assert.match(src, /import\.meta\.url === pathToFileURL\(process\.argv\[1\]\)\.href/)
  assert.match(src, /if \(isDirectRun\) \{/)
  assert.ok(
    src.indexOf('if (isDirectRun)') < src.indexOf('export const __test__'),
    '__test__ 必须导在 isDirectRun 之后',
  )
  // 本文件能执行到这里,本身就是"import 未触发 main()"的证明(触发了就会 process.exit 掉测试进程)
})

test('GA1 必须保留"可证 affordance"这一限制(去掉它 = 把面包屑/表格数据全判红)', () => {
  const src = readFileSync(join(ROOT, 'scripts', SCRIPT), 'utf8')
  // 2026-09-25 起 GA1/GA4 共用一遍遍历 walkAffordanceChildren,证据函数由 affordanceReason
  // 改名为 affordanceEvidence(要额外带出 anchor 元素给 GA4 的块级豁免用)。
  // 本锁因此改为钉"证据被算出 ⇒ 且 push 以它为条件"这一**配对**,而不是某个变量名;
  // 真正的牙在下面那对端到端正反例(摘掉条件 ⇒ 反向例立即变红),配对只是把意图留在原地。
  assert.match(
    src,
    /const ev = affordanceEvidence\([\s\S]{0,200}?if\s*\(ev\)\s*out\.push/,
    'affordance 判定被摘 ⇒ 本门从"拦字形图标"变成"拦一切标点"',
  )
  // 端到端正反成对:同一段整格 ›,有可点祖先必红、无可点证据必绿
  assert.equal(
    gate.findGlyphIconChildren(
      ...textOf('export const A = ({ go }) => <View onClick={go}><Text>›</Text></View>'),
    ).length,
    1,
    '阳性对照失效:已知目标看不见',
  )
  assert.equal(
    gate.findGlyphIconChildren(...textOf('export const A = () => <View><Text>›</Text></View>'))
      .length,
    0,
    '反向对照失效:无可点证据也被判红',
  )
})

/** 把源码片段变成 [code, strMask] —— 镜像测试与自检共用同一条取材路径,不另造一套语义 */
function textOf(src) {
  const { code, strMask } = gate.stripCommentsKeepStrings(src)
  return [code, strMask]
}

test('GA2 的词元切分与词干规则不得回退成子串匹配(remove 曾被当成 more)', () => {
  assert.ok(!gate.isLabelName('removeText'), '子串匹配会把 remove 认成 more ⇒ 满天假红')
  assert.ok(gate.isLabelName('showMoreText') && gate.isArrowName('showMoreArrow'))
  assert.equal(gate.stemOf('show-more-arrow'), gate.stemOf('show-more-text'))
  const pairs = gate.findOpticalMismatch(
    gate.collectFontSizes(
      gate.stripCommentsAndStrings(
        '.show-more-text{font-size:26rpx}\n.show-more-arrow{font-size:28rpx}\n',
      ),
    ),
  )
  assert.equal(pairs.violations.length, 1, '任务书原文形态的 CSS 字号倒挂必须被看见')
  const ok = gate.findOpticalMismatch(
    gate.collectFontSizes(
      gate.stripCommentsAndStrings(
        '.show-more-text{font-size:26rpx}\n.show-more-arrow{font-size:26rpx}\n',
      ),
    ),
  )
  assert.equal(ok.violations.length, 0, '同档即合规:判据只拦"箭头比标签大"')
})

test('自豁免必须按路径前缀生效,且不得扩成"注释里写一句就整文件免检"', () => {
  assert.ok(gate.SELF_EXEMPT_RE.test('scripts/check-glyph-arrow-icon.mjs'))
  assert.ok(gate.SELF_EXEMPT_RE.test('scripts/tests/check-glyph-arrow-icon.test.mjs'))
  assert.ok(
    !gate.SELF_EXEMPT_RE.test('apps/web/src/components/x.tsx'),
    '前缀过宽会把业务代码一起放掉',
  )
  assert.equal(
    gate.collectExemptLines('a // glyph-arrow-exempt:').size,
    0,
    '裸标记不得生效(必须带原因)',
  )
  assert.equal(gate.collectExemptLines('a // glyph-arrow-exempt: 与封面同高').size, 1)
})

test('HEAD 口径:全量必须判 HEAD blob,不得回退成"按磁盘读"(共享工作树滞后会闪红)', () => {
  const src = readFileSync(join(ROOT, 'scripts', SCRIPT), 'utf8')
  assert.match(
    src,
    /'ls-tree',\s*'-r',\s*'--name-only',\s*'-z',\s*'HEAD'/,
    '全量清单不再按 HEAD 树取',
  )
  // 2026-09-25 同位重锚(不是放宽):blob 批读的实现已收口到 scripts/lib/face-reader.mjs,
  // 本门源码里因此**不再出现** `cat-file','--batch` 字面量。原判据若继续钉该字面量,就会在
  // 合规代码上恒红(按规矩写就红的门 = 逼人 --no-verify)。判据换成同一方向的三件事:
  //   ① 批读必须真的来自共用层(而不是本门自带一份、更不是退回 readFileSync 读工作树);
  //   ② 本门不得再自己拼 git 派生 —— 搬回去就红,红的是"又长出第二份取材实现"这件事;
  //   ③ 本门用"空 stderr 哨兵"区分 `git grep` 零命中与派生失败(共用层缺"带退出码的只读派生
  //      出口"这一原语),该耦合必须由测试看守:上游改文案 ⇒ 这里红,而不是预筛静默退化成全量。
  assert.match(
    src,
    /import\s*\{[^}]*\bcatBatch\b[^}]*\}\s*from\s*'\.\/lib\/face-reader\.mjs'/,
    '内容必须走共用层的 blob 批读(catBatch),不是 readFileSync(工作树)',
  )
  assert.doesNotMatch(
    src,
    /execFileSync\s*\(|execSync\s*\(/,
    '取材派生必须收口到 scripts/lib/face-reader.mjs —— 本门自带一份就是那五处易错点的入口',
  )
  assert.doesNotMatch(
    src,
    /safe\.directory=\*/,
    'safe.directory 由共用层统一给,端内不得再拼(拼了就是又一处只有一个人会写对的陷阱)',
  )
  assert.match(
    readFileSync(join(ROOT, 'scripts', 'lib', 'face-reader.mjs'), 'utf8'),
    /\(git 无输出\)/,
    '共用层的"空输出哨兵"改名了 → 本门 gitGrep 的零命中判定会静默升成异常,须同步改 NO_MATCH_SENTINEL',
  )
  // 棘轮锚点=该文件 HEAD 自身,而不是静态清单也不是 0
  assert.equal(gate.splitFresh(new Map([['a.tsx', 70]]), new Map([['a.tsx', 70]])).fresh.length, 0)
  assert.equal(gate.splitFresh(new Map([['a.tsx', 71]]), new Map([['a.tsx', 70]])).fresh.length, 1)
  assert.ok(
    !existsSync(join(ROOT, 'scripts', 'glyph-arrow-icon-baseline.json')),
    '存量已按 HEAD 自计,不得再留静态基线清单(清单过期=门瞎)',
  )
})

test('S0 机制清单必须就是 AGENTS.md 点名的那些唯一实现,且每个条目自带锚点与矢量判据', () => {
  // 按**路径集合**对账而不是按条数:条数断言只会说"不对",路径集合会说"多了谁/少了谁"。
  // 第 4/5 条(2026-09-25)= 页头返回键的**两份同名实现**(小程序端内 + RN/共享屏层)。
  // 为什么两份都要登记:只看着端内那一份时,共享层 `packages/app` 那份被摘线(改回文本字形、
  // 或没人 import)本门全绿 —— 而 RN 与桌面端同时失去唯一实现。同名不同实现最容易只记一份。
  // 第 6 条(2026-09-30)= 输入框聚焦描边的唯一实现:AGENTS §4 那天新立"聚焦态描边取墨档"
  // 这一例外位,而例外位是有载体的 —— 载体被改成别的档(或没人 import)时,§4 那句话就变成
  // 一句没人执行的散文。本断言按路径集合对账,所以加一条必须同时在 AGENTS 点名它。
  assert.deepEqual(
    [...gate.MECHANISMS.map((m) => m.file)].sort(),
    [
      'apps/miniapp-taro/src/components/BackChevron.tsx',
      'apps/miniapp-taro/src/components/LineIcon/icons.ts',
      'apps/web/src/components/common/view-more-link.tsx',
      'packages/app/src/components/BackChevron.tsx',
      'packages/app/src/components/MoreLink.tsx',
      'packages/app/src/components/TextField.tsx',
    ].sort(),
    'S0 机制清单与 AGENTS.md 点名的唯一实现集合形成了偏差',
  )
  for (const m of gate.MECHANISMS) {
    assert.ok(
      m.symbol && m.icon && m.file && m.note,
      `${m.file || '?'} 缺 symbol/icon/file/note 之一`,
    )
    assert.ok(existsSync(join(ROOT, m.file)), `共享实现已不存在:${m.file}`)
    assert.ok(!/\.test\.|__tests__/.test(m.file), '机制清单不得收录测试夹具')
  }
  // 文档点名的路径必须就是清单这几条(按端内相对路径比对,文档写的是 `components/LineIcon/icons.ts` 这种尾段)
  const agents = readFileSync(join(ROOT, 'AGENTS.md'), 'utf8')
  for (const m of gate.MECHANISMS) {
    const tail = m.file.split('/').slice(-2).join('/')
    assert.ok(agents.includes(tail), `AGENTS.md 未点名 ${tail} —— 本门在替一份不在文档里的实现背书`)
  }
})

test('守门面必须覆盖**每一个会渲染界面的端**(2026-09-26 扩面:5 个 UI 端曾在门外)', () => {
  // 门只扫 5 条目录时,apps/extension / desktop / cli / mobile-cap / ui-react / ui-native / shared
  // 共 376 个源文件在门外 —— 而门外当时就有一处真违规(AgentPage 的 i18n「返回」摆箭头位),
  // 它不是"漏改",是结构上看不见:pre-commit 永远不会为它喊红。
  const dirs = gate.SCAN_DIRS.join('\n')
  for (const need of [
    'apps/miniapp-taro',
    'apps/web',
    'apps/mobile-rn',
    'packages/app',
    'apps/extension',
    'apps/desktop',
    'apps/cli',
    'apps/mobile-cap',
    'packages/ui-react',
    'packages/ui-native',
    'packages/shared',
  ]) {
    assert.ok(dirs.includes(need), `扫描面缺 ${need} —— 该端上的返回 affordance 无人看守`)
  }
  // 每一条扫描目录都必须真实存在(目录被改名而表没跟上 = 门对着空气扫,守门 103 的 T1 同型)
  for (const d of gate.SCAN_DIRS) {
    assert.ok(existsSync(join(ROOT, d)), `SCAN_DIRS 里的 ${d} 不存在 ⇒ 该条静默零覆盖`)
  }
})

test('真仓 HEAD 上 S0 必须为 0,且遍历盲区必须为 0(机制此刻就在位;失明即红,不得把"没看见"读成"通过")', () => {
  const { result } = gate.scanRepo(ROOT, 'head', null, {
    wiring: new Map(gate.MECHANISMS.map((m) => [m.file, [`${m.symbol} 消费方`]])),
  })
  assert.deepEqual(
    result.violations.s0.map((x) => x.msg),
    [],
    `S0 现状即结论:${result.violations.s0.map((x) => `${x.file}:${x.msg}`).join(' | ')}`,
  )
  // backBlind 那一行是"判据自己失明"的出口(不是仓库违规)。它一旦被点名,说明有渲染位
  // 「返回」被宽松正则看到、而栈遍历一个都没咨询过 —— 那种"GA4=0"是假绿灯。
  // 2026-09-26 的跨行自闭合盲区(CourseScreen:113)就是靠这条被量出来的;把它钉成回归,
  // 下次再长出同类形态时先红在测试里,而不是安静地少守一片。
  assert.deepEqual(
    result.notes.backBlind,
    [],
    `GA4/GA5 遍历盲区:${result.notes.backBlind.map((b) => `${b.file}:${b.line}`).join(' | ')} —— 这些格子没有判据覆盖,不是"通过"`,
  )
})

test('跨行自闭合标签的属性区必须真被咨询(HEAD 真文件双向证明,不是夹具复刻实现的形状)', () => {
  // §22c 的教训:判据的对象是真实文件的形态时,至少一条用例的输入必须逐字取自那个真文件。
  //
  // 受害者换过一次,原因是**正当收编**而不是判据坏了:原受害者是同一文件里翻页按钮的
  // `{t('common.back')}` 文字返回 + 就近的 `back-label-exempt` 标记(旧遍历把跨行自闭合
  // `/>` 之前那整段 prop 体当成一个 token 跳过了)。枚 `140c783c3`("P1 返回键同一型跨端清账")
  // 把文字返回收编成矢量 `ChevronLeft` + `accessibilityLabel` 并删掉豁免标记 ⇒
  // "剥掉豁免必判到"那一臂的夹具前提消失了。本条测试自己当时的出口就写着"需要换受害者,不得删",
  // 所以这里**换形状、不换判据目标**:仍然要证明「跨行自闭合标签的属性区被祖先栈咨询过」。
  //
  // 现在的双向臂(输入仍是 HEAD 真字节,只做一处可控变换):
  //  A 原样     ⇒ 不判红(无障碍名称不是渲染文字)且**盲区探针必须点名 0 处**(证明那一格被咨询过,
  //              而不是"整段被跳过所以没红");
  //  E 单点变换 ⇒ 把那一处**跨行自闭合**图标(`size/color/style` 各占一行、`/>` 落在另一行)换回
  //              文字返回 ⇒ 必须恰好判到一处。若下探断了,E 就与 A 同形(0 条)——
  //              这一臂就是"判据有牙"的证明,不是恒真断言。
  const COURSE = 'packages/app/src/features/course-screen/CourseScreen.tsx'
  const head = execFileSync('git', ['show', `HEAD:${COURSE}`], {
    cwd: ROOT,
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
    timeout: 120000,
    windowsHide: true,
    // 2026-10-04:不吃的子进程必须给 stdio,否则本机报 spawnSync EBUSY
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  const CROSS_LINE_SELF_CLOSING =
    /<ChevronLeft\n\s+size=\{16\}\n\s+color=\{tk\.text\.primary\}\n\s+style=\{page <= 1 && styles\.pageBtnDisabled\}\n\s*\/>/
  // 前提锁:HEAD 上那个"多行开标签 + 跨行自闭合图标"的形状必须还在。
  // 它一旦再次消失(又一轮正当收编),本条要**换受害者**而不是删断言 —— 与旧版同一句出口。
  assert.equal(
    head.split(CROSS_LINE_SELF_CLOSING).length - 1,
    1,
    '夹具前提变了(HEAD 上那处跨行自闭合形状不见了)⇒ 本条需要换受害者,不得删',
  )

  const asIs = gate.auditFile(COURSE, head)
  assert.equal(asIs.findings.length, 0, 'HEAD 现状(矢量 + accessibilityLabel)不该判红')
  assert.equal(
    asIs.notes.backBlind.length,
    0,
    `格子仍被盲区探针点名 = 属性区下探断了,GA4 在这一型上是瞎的:${asIs.notes.backBlind
      .map((b) => `${b.file}:${b.line}`)
      .join(' | ')}`,
  )

  const swapped = head.replace(CROSS_LINE_SELF_CLOSING, "{t('common.back')}")
  assert.notEqual(swapped, head, '变换没命中任何字节 ⇒ 本条退化成恒真,拒绝')
  const judged = gate.auditFile(COURSE, swapped)
  const hit = judged.findings.filter((f) => f.rule === 'GA4' || f.rule === 'GA5')
  assert.equal(
    hit.length,
    1,
    `把那一格换回文字返回必须恰好判到一处(判到=判据有牙;判不到=门只是被形状骗过):${judged.findings
      .map((f) => `${f.rule}@${f.line}`)
      .join(' | ')}`,
  )
  assert.equal(judged.notes.backBlind.length, 0, '同一格既判红又点名盲区 = 两套结论互相打脸')
})

test('属性区下探的三条结构锁:入口走 walkJsxRange、下探的祖先栈从空开始、盲区读数恒打印', () => {
  // 摘掉下探 = 盲区回来;把外层 prop 宿主算作祖先 = 另一个 prop 里的 onPress 给整棵 prop 子树
  // 伪造可点证据(假阳回流);盲区行退回"有才打印" = 0 与"没量"重新同形。
  // 三条都是行为分支,所以钉源码形态而不只靠断言 —— 文本按**去空白**比对
  // (prettier 一折行就会造出与正确性无关的假红,见项目记忆)。
  const flat = readFileSync(join(ROOT, 'scripts', SCRIPT), 'utf8').replace(/\s+/g, '')
  assert.ok(
    flat.includes('walkAffordanceChildren(text,strMask){') &&
      flat.includes('walkJsxRange(text,strMask,0,text.length,[],out)'),
    'walkAffordanceChildren 不再走 walkJsxRange ⇒ 下探被摘线',
  )
  assert.ok(
    flat.includes('walkJsxRange(text,strMask,regionStart,regionEnd,[],out)'),
    '属性区下探的祖先栈不再是空数组 ⇒ prop 宿主开始给 prop 体伪造可点证据(假阳)',
  )
  assert.ok(
    flat.includes("t.attrs.includes('<')"),
    '下探触发条件被改 ⇒ 要么整类形态重新隐身,要么每个标签都递归(白烧提交链)',
  )
  // 盲区读数那行必须**恒打印**(0 也打印):有才打印的话,读报告的人分不清"量到 0"与"这一层没量"
  assert.ok(
    flat.includes('lines.push(notes.backBlind.length?') &&
      !flat.includes('if(notes.backBlind.length)lines.push('),
    'GA4/GA5 遍历盲区退回"有才打印" ⇒ 0 与"没量"再次同形(判据失效的表现永远是安静)',
  )
})

test('GA5 / GA6 必须真的挂在 scan() 上(判据写在文件里而没人调用 = 没有这道门)', () => {
  // 守门 70/76/81 的同一型事故:函数存在、自检也过,但 scan() 从没调它 ⇒ 提交链上一路绿灯。
  // 这里不读源码注释,直接喂内存 reader 走 scan,拿**出口桶**证明接线。
  const read = (p) => FIXTURES[p] ?? null
  const { violations, notes } = gate.scan(read, Object.keys(FIXTURES), { checkWiring: true })
  assert.equal(violations.ga5.length, 1, 'GA5 整格混写未经 scan() 产出(接线断了或判据被摘)')
  // 该红的两个(裸键型 + NavBar 型),该绿的一个(custom 页)—— 只有红没有绿就是恒红门,
  // 而恒红门的实际结局是逼人 --no-verify、连带废掉全部守门。"取不到 config"的正反例由 --self-test 管。
  assert.deepEqual(
    violations.ga6.map((x) => x.file).sort(),
    ['apps/miniapp-taro/src/pages/dupe/index.tsx', 'apps/miniapp-taro/src/pages/navbar/index.tsx'],
    `GA6 跨文件判据未经 scan() 产出,或继承链判序坏:${violations.ga6.map((x) => x.file).join(' | ')}`,
  )
  assert.equal(notes.chromeUndetermined.length, 0, '本夹具两处 config 齐备 ⇒ 不该出现未判定')
  // GA6 与屏文件同面:config 必须由**同一个 readFile** 取,不得自己 import 磁盘
  assert.ok(
    !/readFileSync\([^)]*\.config\.ts/.test(
      readFileSync(join(ROOT, 'scripts', 'check-glyph-arrow-icon.mjs'), 'utf8'),
    ),
    'GA6 直接按磁盘读页面 config 会造出"索引里没改而磁盘上改了"的假红/假绿',
  )
})

test('GA7 必须真挂在 scan() 上,且正反两例的输入逐字取自 HEAD 真文件(§22c:镜像只复读实现就是复读机)', () => {
  // 立门的那一型是**跨文件组合**(wrapper 的 NavBar × 子屏的 BackChevron),所以判"接线"不能靠夹具
  // 名字 —— 夹具复刻的是实现的形状;这里喂 git show 现读的真文件三元组。
  // 2026-09-27 起 SettingsScreen 的双层页头已收敛(共享侧不再画 BackChevron),所以阳性对照改成
  // "真文件 + 内存注入一枚内置页头":真实形态(barrel 命名再导出、wrapper 的 onBack 接线)
  // 复刻不了,而注入只活在内存 —— 刻意**不**要求"HEAD 必须还留着 ≥1 处违规",那等于把
  // "世界是脏的"钉成判据,清完账的门反而红。
  const gitShow = (p) =>
    execFileSync('git', ['show', `HEAD:${p}`], {
      cwd: ROOT,
      encoding: 'utf8',
      maxBuffer: 64 * 1024 * 1024,
      timeout: 120000,
      windowsHide: true,
      // 2026-10-04:不吃的子进程必须给 stdio,否则本机报 spawnSync EBUSY
      stdio: ['ignore', 'pipe', 'pipe'],
    })
  const WRAP = 'apps/mobile-rn/src/screens/SettingsScreen.tsx'
  const CHILD = 'packages/app/src/features/settings/SettingsScreen.tsx'
  const BARREL = 'packages/app/src/index.ts'
  const scanWith = (childText) => {
    const src = Object.fromEntries([
      [WRAP, gitShow(WRAP)],
      [CHILD, childText],
      [BARREL, gitShow(BARREL)],
    ])
    return gate.scan((p) => src[p] ?? null, [WRAP, CHILD, BARREL], { checkWiring: false })
  }
  // 反向锁:真 HEAD 三元组 ⇒ 0 处(本票链上 Settings 已收敛;有人回退则这条当场翻红)
  const clean = scanWith(gitShow(CHILD))
  assert.equal(
    clean.violations.ga7.length,
    0,
    `真 HEAD 的 Settings 组合被读成双层 ⇒ 内置页头被加回去了:${JSON.stringify(clean.violations.ga7).slice(0, 240)}`,
  )
  const MARK = '<View style={styles.container}>'
  const childSrc = gitShow(CHILD)
  assert.ok(
    childSrc.includes(MARK),
    `注入锚点 ${MARK} 不在子屏里了 ⇒ 夹具前提漂了,换锚点,别删这条对照`,
  )
  const { violations, notes } = scanWith(
    childSrc.replace(MARK, `${MARK}\n      <BackChevron onPress={onBack} label="返回" />`),
  )
  assert.ok(
    violations.ga7.length >= 1,
    'GA7 组合层双返回未经 scan() 产出(判据被摘线,或 barrel 一跳解析坏了)—— 真文件+注入都量不到就是失明',
  )
  assert.ok(
    violations.ga7.some((x) => x.file === WRAP),
    `GA7 应点名 wrapper(mobile-rn 侧组合层)而不是子屏:${violations.ga7.map((x) => x.file).join(' | ')}`,
  )
  assert.equal(
    notes.rnDoubleUndetermined.length,
    0,
    '真文件 barrel 是命名再导出、三份齐备 ⇒ 不该有未判定;闪出未判定说明解析层对着真实形态失效了',
  )
  // 反向对照也用真文件:ActivityDetailScreen 的 3 套页头分属**互斥 return 分支**(returns@26,40,57),
  // 那是正当形态 —— 首版按整文件计数把 12 处读数里的 9 处判成了假阳,这条锁禁止口径退回去。
  const ADR = 'packages/app/src/features/activity-detail/ActivityDetailScreen.tsx'
  const adr = gitShow(ADR)
  assert.ok(
    (adr.match(/\breturn\b/g) || []).length >= 3 &&
      (adr.match(/<BackChevron\b/g) || []).length >= 3,
    '夹具前提变了(该文件不再是"多分支各一套页头"的形态)⇒ 这条反向锁需要换受害者,不得删',
  )
  const r2 = gate.scan((p) => (p === ADR ? adr : null), [ADR], { checkWiring: false })
  assert.equal(r2.violations.ga7.length, 0, '互斥分支各画一套被误判 = 假阳回流,分支口径已退化')
  // 静态锁:scan() 真调 findRnDoubleHeaders;scanRepo 真把 headerBackFiles 补进批次(GA7 的依赖
  // 与屏文件必须同面同轮 —— 漏补时 --staged 只含 wrapper,子屏永远"取不到",整条判据在提交链失明)
  const SRC = readFileSync(join(ROOT, 'scripts', 'check-glyph-arrow-icon.mjs'), 'utf8')
  assert.ok(
    /findRnDoubleHeaders\(readFile, files\)/.test(SRC),
    'scan() 不再调用 findRnDoubleHeaders = 摘线',
  )
  assert.ok(
    /\.\.\.headerBackFiles\(root, face\)/.test(SRC),
    'scanRepo 的取材批次丢了 headerBackFiles = GA7 依赖读不到,会把"没读"洗成"没命中"',
  )
  const body = SRC.slice(SRC.indexOf('export function findRnDoubleHeaders'))
  const ga7Body = body.slice(0, body.indexOf('// ── 扫描'))
  assert.ok(
    ga7Body.length > 100 && !ga7Body.includes('readFileSync('),
    'GA7 直接按磁盘读 barrel/子屏 = 与 GA6 的 config 磁盘读同一型假红/假绿来源',
  )
})

test('存量豁免族必须在守门 108 的存活期表里登记(否则它只报数不判红,等于无限期豁免)', () => {
  const expiry = readFileSync(join(ROOT, 'scripts', 'check-exemption-expiry.mjs'), 'utf8')
  for (const fam of ['nav-chrome-exempt']) {
    assert.ok(
      new RegExp(`'${fam}':\\s*\\d+`).test(expiry),
      `${fam} 是本门的人工出口,却没在 108 的 FAMILY_LIFETIME_DAYS 登记 —— 未登记族只报数,豁免就永不过期`,
    )
  }
})

// 上面那条 scan 接线断言的夹具:三种出口各一个(ga5 命中 / ga6 命中 / ga6 未判定)
const FIXTURES = {
  'apps/miniapp-taro/src/mix.tsx':
    'export const P = ({ go }) => <Text onClick={go}>← 返回</Text>\n',
  'apps/miniapp-taro/src/pages/dupe/index.tsx':
    "import BackChevron from '@/components/BackChevron'\nexport default function V() {\n  return <BackChevron />\n}\n",
  'apps/miniapp-taro/src/pages/dupe/index.config.ts':
    "export default definePageConfig({ navigationBarTitleText: '标题' })\n",
  'apps/miniapp-taro/src/pages/navbar/index.tsx':
    "import NavBar from '@/components/NavBar'\nexport default function W() {\n  return <NavBar />\n}\n",
  'apps/miniapp-taro/src/pages/alright/index.tsx':
    "import NavBar from '@/components/NavBar'\nexport default function Z() {\n  return <NavBar />\n}\n",
  'apps/miniapp-taro/src/pages/alright/index.config.ts':
    "export default definePageConfig({ navigationStyle: 'custom' })\n",
  'apps/miniapp-taro/src/app.config.ts':
    "export default defineAppConfig({ window: { navigationBarTitleText: 'I' } })\n",
  'apps/miniapp-taro/src/components/MoreLink.tsx': 'x',
}

// ── GA8(2026-10-05,G-1058604):字形 + 带宾语「返回」文案装在导航锚点里 ──────────────
// 两条都是**行为断言**,不读源码正则 —— 源码窗口式的"装车锁"会随措辞漂成恒红或恒绿,
// 而这一型在本门已经咬过一次(GA5/GA6 的"函数在而没人调"锁就是文本式的,改判据即失效)。
const GA8_SITE = [
  'export default function P() {',
  '  return (',
  '    <nav>',
  '      <a',
  '        href="/docs/manual"',
  '        className="px-4"',
  '      >',
  '        ← 返回文档中心',
  '      </a>',
  '    </nav>',
  '  )',
  '}',
  '',
].join('\n')

test('GA8 必须真挂在 auditFile 上(判据写了却没人调 = 提交链上一路绿灯)', () => {
  const hits = (gate.auditFile('apps/web/app/(main)/docs/manual/page.tsx', GA8_SITE).findings ?? []).filter(
    (f) => f.rule === 'GA8',
  )
  assert.equal(hits.length, 1, '跨行开标签 + 裸文本「字形+带宾语返回文案」必须产出恰好一条 GA8')
  // 反向对照:同一位置换成矢量 + span 的正当写法,GA8/GA4/GA5 一条都不该有
  const OK = GA8_SITE.replace(
    '        ← 返回文档中心',
    '        <ChevronLeft className="h-3.5 w-3.5" aria-hidden />\n        <span>返回文档中心</span>',
  )
  const after = (gate.auditFile('apps/web/app/(main)/docs/manual/page.tsx', OK).findings ?? []).filter(
    (f) => f.rule === 'GA8' || f.rule === 'GA4' || f.rule === 'GA5',
  )
  assert.equal(after.length, 0, '修法本身被自己的判据认可,否则门就是在逼人跳门')
})

test('GA8 不得复用 back-label 的三位置宽档(它借的是 GA1 那条逐行通道)', () => {
  const withBackExempt = GA8_SITE.replace(
    '      <a',
    '      {/* back-label-exempt: 页头返回键 */}\n      <a',
  )
  const stillRed = (
    gate.auditFile('apps/web/app/q/page.tsx', withBackExempt).findings ?? []
  ).filter((f) => f.rule === 'GA8').length
  assert.equal(stillRed, 1, 'back-label-exempt 写在标签上不得救 GA8 —— 否则一条标记救整棵子树')
  const withGlyphExempt = GA8_SITE.replace(
    '        ← 返回文档中心',
    '        ← 返回文档中心 {/* glyph-arrow-exempt: 装饰性示意 */}',
  )
  const nowOut = (
    gate.auditFile('apps/web/app/r/page.tsx', withGlyphExempt).findings ?? []
  ).filter((f) => f.rule === 'GA8').length
  assert.equal(nowOut, 0, 'GA8 的合法出口必须是 glyph-arrow-exempt(带原因、逐行)')
})

// ── GA7 属性扫描窗 + renderHeader 抑制语义(票「GA7 对 render-prop 宿主组合失明」的成对验收臂)──
// 取材面 = git 提交面(blob 逐字),不读工作树:这条臂锁的是"真文件喂真判据"的行为,工作树副本被别的
// 会话占着时它仍按当次 HEAD/指定提交现读,不会闪红也不会假绿。取不到 ⇒ 断言失败并点名,不记通过。
const GA7_RN = 'apps/mobile-rn/src/screens/'
const GA7_PKG = 'packages/app/src/features/'
const ga7Show = (ref, p) => {
  try {
    return execFileSync('git', ['show', `${ref}:${p}`], {
      cwd: ROOT,
      encoding: 'utf8',
      windowsHide: true,
      stdio: ['ignore', 'pipe', 'pipe'],
      maxBuffer: 32 * 1024 * 1024,
    })
  } catch {
    return null
  }
}
function ga7Run(ref, host, child) {
  const wanted = [host, child, 'packages/app/src/index.ts']
  const map = new Map()
  for (const p of wanted) {
    const t = ga7Show(ref, p)
    if (t !== null) map.set(p, t)
  }
  const readFile = (p) => {
    if (!map.has(p)) throw Object.assign(new Error(`ENOENT: ${ref}:${p} 取不到`), { code: 'ENOENT' })
    return map.get(p)
  }
  return gate.findRnDoubleHeaders(readFile, wanted.filter((p) => map.has(p)))
}

test('GA7 真 blob 反向锁:ShareScreen 现 HEAD 面喂进 GA7 必须读 0(放开属性扫描窗后不得产出假阳)', () => {
  const r = ga7Run('HEAD', GA7_RN + 'ShareScreen.tsx', GA7_PKG + 'share/ShareScreen.tsx')
  assert.equal(r.findings.length, 0, `宿主 render-prop 组合被误判 ⇒ ${JSON.stringify(r.findings.map((f) => f.line))}`)
  assert.equal(r.undetermined.length, 0, '真 blob 齐面可得 ⇒ 这里出现"未判定"就是取材面坏了,不许当通过')
})

test('GA7 真 blob 阳性对照:8ef8b657^ 那三个真 blob 喂进 GA7 必须仍读 1(phone-set2 那一型不得被"放开上限"顺手放过)', () => {
  const REF = '8ef8b65710672e0e1e34acf2b5f209bdc83bef6c^'
  const r = ga7Run(REF, GA7_RN + 'SettingsScreen.tsx', GA7_PKG + 'settings/SettingsScreen.tsx')
  assert.equal(r.findings.length, 1, `${REF} 三 blob 应判 1 处双层页头,实得 ${r.findings.length}`)
  assert.match(r.findings[0].msg, /SharedSettingsScreen|BackChevron|NavBar/)
})

test('GA7 失明侧确实被打开:属性区 ~4200 字符的宿主组合标签必须解析得出(旧 4000 上限拦腰截断 = 静默失明)', () => {
  const host = ga7Show('HEAD', GA7_RN + 'ShareScreen.tsx')
  assert.ok(host !== null, 'HEAD 面取不到 ShareScreen.tsx ⇒ 未判定,不得记通过')
  const i = host.indexOf('<SharedShareScreen')
  assert.ok(i >= 0, '宿主组合标签 <SharedShareScreen 已不在位 ⇒ 本臂失去对象,须随票重定位而不是删臂')
  const t = gate.parseTagAt(host, i, [])
  assert.ok(t !== null, 'parseTagAt 仍把这个标签读成 null ⇒ GA7 对 render-prop 宿主组合重新失明(旧 4000 上限那一型)')
  assert.ok(t.attrs.length > 4000, `本臂的强度全靠属性区长度 > 旧上限 4000(实得 ${t.attrs.length});文件变短了要换夹具,不是降上限`)
  assert.match(t.attrs, /renderHeader\s*=\s*\{/, '解析出的属性表必须含 renderHeader(抑制语义的判据输入)')
})

test('GA7 载体档真 blob 对照:ChatRoomScreen 现 HEAD 面的私有 Header 必须被登记为载体,且该屏现读 findings 0(票面"当前活存量 0"这一格由真件自证)', () => {
  const CHAT = 'packages/app/src/features/chat-room/ChatRoomScreen.tsx'
  const src = ga7Show('HEAD', CHAT)
  assert.ok(src !== null, 'HEAD 面取不到 ChatRoomScreen.tsx ⇒ 未判定,不得记通过')
  assert.ok(
    gate.privateHeaderNames(src).has('Header'),
    '载体档没认出 `function Header({ title, onBack, styles })` + 体内裸 <ChevronLeft> ⇒ 这一档仍是失明',
  )
  const r = ga7Run('HEAD', CHAT, GA7_PKG + 'chat/ChatRoomScreen.tsx')
  assert.equal(r.findings.length, 0, `票面写"当前活存量 0(该屏无 RN 路由宿主)",现读却判红 ⇒ 载体档越界了:${JSON.stringify(r.findings.map((f) => f.line))}`)
})

// ─── BUG-0030(2026-11-07 立):web 10 处文本字形/文字「返回」改写 ───
// 绿臂:6 个 × 站点在 HEAD 面 GA1 归零;PageClient 的两处「返回」靠具名豁免归零。
// 红臂:把图标改回旧字形 ⇒ 同一判据必须重新判红(证明是代码真改,不是把判据调哑)。
const GA1_WEB_FILES = [
  'apps/web/app/(main)/admin/topup-config/page.tsx',
  'apps/web/app/(main)/design/TemplateDialog.tsx',
  'apps/web/src/components/ai/dispatch-subagent-dialog.tsx',
  'apps/web/src/components/ai/markdown-stream.tsx',
  'apps/web/src/components/ai/spec-panel/components.tsx',
  'apps/web/src/components/chat/message-list/FallbackBanner.tsx',
  'apps/web/src/components/ide/terminal-panel/TerminalStatusIndicators.tsx',
]
const BACK_WEB_FILE = 'apps/web/app/(main)/learn/[id]/PageClient.tsx'
const showHead = (p) =>
  execFileSync('git', ['show', `HEAD:${p}`], {
    cwd: ROOT,
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
    timeout: 120000,
    windowsHide: true,
    stdio: ['ignore', 'pipe', 'pipe'],
  })
const scanText = (p, text) => gate.scan(() => text, [p], { checkWiring: false })

test('BUG-0030 绿臂:7 个 × 站点 GA1 归零 + 返回文案有矢量箭头时不再误判', () => {
  for (const p of GA1_WEB_FILES) {
    const src = showHead(p)
    const r = scanText(p, src)
    assert.equal(r.violations.ga1.length, 0, `${p} 仍以文本字形/字符当图标:${JSON.stringify(r.violations.ga1).slice(0, 200)}`)
  }
  const learn = showHead(BACK_WEB_FILE)
  assert.equal(scanText(BACK_WEB_FILE, learn).violations.ga4.length, 0, '「返回」仍被判为返回箭头位')
})

test('BUG-0030 红臂:图标回注旧字形/删掉矢量返回箭头 ⇒ 判据重新判红(不是哑了)', () => {
  for (const p of GA1_WEB_FILES) {
    const src = showHead(p)
    const back = src.replace(/<X (?:className|size)=[^>]*aria-hidden="true" \/>/, '×')
    assert.notEqual(back, src, `${p} 已找不到 <X …aria-hidden> 图标锚点 ⇒ 红臂换锚点,别删`)
    assert.ok(
      scanText(p, back).violations.ga1.length >= 1,
      `${p} 回注 × 后仍不判红 ⇒ GA1 判据失明`,
    )
  }
  // 删除同一按钮/链接里的矢量返回箭头,只剩文字「返回」⇒ 必须重新判红
  const learn = showHead(BACK_WEB_FILE).replace(/<ArrowLeft className="h-4 w-4" \/>/g, '')
  assert.notEqual(learn, showHead(BACK_WEB_FILE), '已找不到 ArrowLeft 图标锚点 ⇒ 红臂换锚点,别删')
  const r = scanText(BACK_WEB_FILE, learn).violations.ga4
  assert.ok(r.length >= 2, `删掉矢量箭头后「返回」未重新判红(实得 ${r.length}) ⇒ GA4 结构判据失明`)
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
