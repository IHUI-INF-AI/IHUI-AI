// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 弹层高度单一真相源 + 全量弹层接线回归。
 *
 * 四条腿:① 纯函数行为(六档比例 / 两种产物);② 每个弹层消费点都带上统一 style;
 * ③ 消费清单与源码面一致(新增弹层若没登记进清单必须红);④ 百分比高度判据的
 * 接线完整性 —— 判据只在 scripts/lib/rn-percent-height-policy.mjs 一份,由门 217
 * 的 R3 在提交链上执行,本测试只钉「门确实 import 并调用了它」(§22c 禁止复制判据)。
 *
 * 第一版只锁 ChatScreen 单文件 ⇒ 抽出的 4 个弹层与另起一屏全漏带;第二版补到 6 个
 * 消费者,但把 14 处不同比例 / 不同形态面板代裁结案;这一版按「全源码扫描 + 清单」双证
 * 把整个 RN src 的百分比限高面收干净。
 *
 * 接线扫描刻意不用复杂正则:逐个切出 style={...} 块再按字面量比对,避免转义写法漂移。
 */
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  DIALOG_HEIGHT_RATIOS,
  DIALOG_MAX_HEIGHT_RATIO,
  dialogContentHeight,
  dialogContentHeightStyle,
  dialogMaxHeightStyle,
  isValidWindowHeight,
} from '../src/lib/dialog-geometry'

// 不用 import.meta.url:jsdom 环境下它可能不是 file: 方案(fileURLToPath 直接抛);
// vitest 的 cwd 恒为包根(pnpm --filter 与直接 vitest run 都是),用 cwd 更稳。
const SRC_DIR = join(process.cwd(), 'src')
const HOOK_RE =
  /dialogContentHeightStyle|useDialogHeightStyle|useDialogMaxHeightStyle|dialogMaxHeightStyle/

/**
 * 既有 5 个消费者(第二轮的 0.7 弹层族,形态保持不变)。
 * 2026-12-12 居中列表对话框收编:除 ChatScreen 外的四件(AgentSelector /
 * SlashCommandPalette / NotesPanel / VoicePanel)已把整套容器委托给
 * `components/common/ListDialog.tsx`,件内不再自持限高 hook ⇒ 从本清单移出,
 * 改由下方 DELEGATED 用例钉「委托而非各抄一份」的终态。
 */
const CONSUMERS = [
  {
    // 2026-12-12:四处居中列表对话框(素材详情/网页链接/文件上传/模型列表)已委托 ListDialog,
    // 本屏只剩「素材库」这一处自持高度:它是 MaterialList 自带完整头部的滑动弹层
    // (88% 宽但 lg 圆角 + surface.bg),与底座契约不同档,故保留原样。
    rel: 'screens/ChatScreen.tsx',
    keys: ['styles.materialPopup'],
    min: 1,
  },
] as const

/**
 * 居中列表对话框唯一底座(第五轮,2026-12-12)。它现在是这一族里唯一自持
 * `useDialogHeightStyle` 的件;默认档 standard(.7)与收编前四件的无参调用同值。
 */
const LIST_DIALOG_SHELL = 'components/common/ListDialog.tsx'

/** 委托件:容器、遮罩、标题、关闭钮全部交给 ListDialog,件内不得再出现 hook 或副本样式 */
const LIST_DIALOG_DELEGATES = [
  'components/chat/AgentSelector.tsx',
  'components/chat/NotesPanel.tsx',
  'components/chat/SlashCommandPalette.tsx',
  'components/chat/VoicePanel.tsx',
  // 2026-12-12:验证码弹窗并入本族 —— 它是「居中卡 + 标题 + 底部确认按钮」的
  // 短表单形态,收编后靠 heightMode="auto" 只封顶不钉高。
  'components/VerifyCodeModal.tsx',
  // 2026-12-12:聊天模板预览。原是 fade + 可点遮罩 + 居中卡(tall 固定高),
  // 收编后「复制 / 去对话」两个动作移进 footer 常驻卡底。
  'screens/ChatTemplatesScreen.tsx',
] as const

/**
 * 委托给 BottomPops 的贴底件(2026-12-12 新增第二批):原先各自画遮罩/顶部圆角/标题行/关闭钮,
 * 现在只留内容段。两件都按 businessForm 档封顶,且必须带具名档(不得写裸比例)。
 */
const BOTTOM_POPS_DELEGATES = [
  'components/ai/BusinessFormSheet.tsx',
  'components/chat/ChatSearchModal.tsx',
  'components/chat/GoalCard.tsx',
  'components/chat/TurnTraceSheet.tsx',
  // 屏幕级的贴底弹层同样是本族消费者:分类详情从前自绘遮罩 + 标题行 + 关闭钮,
  // 2026-12-12 整块交底座(import 路径多一层 components/,断言用相对路径正则)。
  'screens/AgentCategoriesScreen.tsx',
  // 2026-12-25:文章/帖子详情的评论弹层已抽成共用 CommentPanel(单一实现),
  // 由该件委托 BottomPops;详情屏本身不再自持贴底容器。
  'components/CommentPanel.tsx',
  // 2026-12-12:发布账号面板与发布日历详情。两屏同型(遮罩 + 顶部圆角 + 标题行 + X),
  // 收编后扫码内容/改期表单都进底座自带 ScrollView。
  'screens/PublishAccountsScreen.tsx',
  'screens/PublishCalendarScreen.tsx',
] as const

/**
 * 第三轮纳入的限高面板:12 文件 / 15 处百分比高度。
 * kind=fixed 用 {height,maxHeight} 配对(内部有滚动列表),kind=max 只用数值 maxHeight
 * (短内容 sheet / 页内限高区,内容少时仍自适应)。vars 列出该屏允许叠加的运行时变量。
 */
const PANELS = [
  {
    rel: 'components/AgentList.tsx',
    keys: ['styles.container', 'styles.content'],
    vars: ['dialogHeightStyle'],
    min: 2,
    hook: 'useDialogHeightStyle()',
  },
  // 2026-12-12:BusinessFormSheet 收编 BottomPops(贴底表单 + 常驻按钮行)后不再
  // 自持 useDialogHeightStyle(businessForm),从本清单移出,委托形态见 BOTTOM_POPS_DELEGATES。
  {
    // XUI-074 审批卡片:整卡滚动 + extraTall 数值上限(短内容不强行拉高),
    // 长参数/多工具时不被挤出屏幕。局部变量名 cardMaxHeightStyle 与其它屏不同,
    // vars 按实现登记,判据(键位 + 上限档)不变。
    rel: 'components/ai/ToolApprovalSheet.tsx',
    keys: ['styles.card'],
    vars: ['cardMaxHeightStyle'],
    min: 1,
    hook: 'useDialogMaxHeightStyle(DIALOG_HEIGHT_RATIOS.extraTall)',
  },
  // 2026-12-12:VoiceNote 收编 BottomPops 后不再自持 useDialogHeightStyle()(standard 档),
  // 从本清单移出,委托形态由下方独立用例断言。
  // 2026-12-12:AgentCategoriesScreen 的分类详情弹层同批收编 BottomPops(extraTall 档),
  // 原自绘遮罩/标题行/关闭钮一并退场,从本清单移出。
  // 2026-12-12:ArticleDetailScreen 的评论弹层同样收编 BottomPops(articleComment 档),
  // 字符 × 关闭钮与手写顶部圆角一起退场,从本清单移出。
  // 2026-12-12:聊天模板预览收编 ListDialog(tall 档,双动作进 footer)后不再自持
  // useDialogHeightStyle(tall),从本清单移出,委托形态见 LIST_DIALOG_DELEGATES。
  {
    rel: 'screens/EduAttendanceScreen.tsx',
    keys: ['styles.statsArea'],
    vars: ['dialogMaxHeightStyle'],
    min: 1,
    hook: 'useDialogMaxHeightStyle(DIALOG_HEIGHT_RATIOS.stats)',
  },
  {
    rel: 'screens/HomeScreen.tsx',
    // 2026-12-25:模型选择弹窗已收编共用 ModelPickerDialog/ListDialog,本屏只剩素材库
    // 滑动弹层一处自持限高;高度档仍取自单一真相源。
    keys: ['shellStyles.materialSheet'],
    vars: ['materialHeightStyle'],
    min: 1,
    hook: 'useDialogHeightStyle(DIALOG_HEIGHT_RATIOS.tall)',
  },
  // 2026-12-12:等级介绍弹层收编 BottomPops(tall 档)后不再自持 hook,
  // 从本清单移出;该屏其余五处弹层形态各异(表单/确认/预览/视频),委托形态见下方独立用例。
  // 2026-12-12:发布账号面板与发布日历详情同批收编 BottomPops(extraTall 档),
  // 两屏原各自画遮罩/顶部圆角/标题行,现只剩内容段,同样从本清单移出。
] as const

/**
 * 第四轮纳入:通用承载件与旁路高度口径。
 * 前三轮收干净了 12 屏限高面板,却漏了「承载所有弹层的那一个」BottomPops 与
 * 另写一份 0.8 的 PrivacyPolicyModal。
 */
const CARRIERS = [
  {
    rel: 'components/BottomPops.tsx',
    // 2026-12-12:底座新增 heightRatio 可选档(默认 tall),供有既定视觉比例的弹层按档覆盖;
    // 判据相应从"直传 tall"改为"参数兜底 tall",仍是唯一真相源取值、不得写裸小数。
    hook: 'useDialogMaxHeightStyle(heightRatio ?? DIALOG_HEIGHT_RATIOS.tall)',
    // 2026-12-23 BottomPops 收编为 ui-native Sheet(layout='pops')薄适配层:
    // 限高算出后传给 Sheet 的 contentMaxHeight,Modal/键盘避让/动画归 Sheet,适配层不重造。
    required: [
      'useWindowDimensions()',
      'sheetMaxHeight',
      'useDialogMaxHeightStyle',
      '<Sheet',
      'layout="pops"',
    ],
    forbidden: [
      'Dimensions.get',
      'SHEET_HIDDEN_OFFSET',
      'type DimensionValue',
      '<AppModal',
      '<KeyboardAware',
    ],
  },
  {
    rel: 'components/PrivacyPolicyModal.tsx',
    hook: 'useDialogHeightStyle(DIALOG_HEIGHT_RATIOS.tall)',
    required: ['cardHeightStyle', 'useDialogHeightStyle'],
    forbidden: ['Math.round(windowHeight', 'CARD_HEIGHT', 'useWindowDimensions'],
  },
  // 2026-12-06:搜索窗 / 目标卡 / 轮次追踪三个弹层从手写 maxHeight 收编到统一真相源
  // (sheet-flex-contract 清零同笔),新增消费者必须在这里登记,否则全量扫描红。
  // 2026-12-12:三件先后收编 BottomPops(贴底弹层)后都不再自持 hook,整组移出,
  // 委托形态见 BOTTOM_POPS_DELEGATES(ChatSearchModal 随第二批、GoalCard 与
  // TurnTraceSheet 随第三批)。
  // 2026-12-11 R12:流检视器原写 0.88 字面量,收编到 nearFull 档
  // 2026-12-12:再收一层——件内不再自持限高 hook,改为把 nearFull 档委托给 BottomPops 底座
  // (scroll=false 承载 FlatList 虚拟列表)。它已不属于"自持 hook 的消费者"清单,
  // 委托形态由下方独立用例断言(仍必须按具名档传,不许写裸比例)。
] as const

const readSrc = (rel: string) => readFileSync(join(SRC_DIR, rel), 'utf8')
/** 跨包读(共享层):cwd = apps/mobile-rn,回退两级到仓根 */
const readShared = (rel: string) =>
  readFileSync(join(process.cwd(), '..', '..', 'packages', rel), 'utf8')

function walk(dir: string, base = ''): string[] {
  const out: string[] = []
  for (const name of readdirSync(dir)) {
    const full = join(dir, name)
    const rel = base ? base + '/' + name : name
    if (statSync(full).isDirectory()) out.push(...walk(full, rel))
    else if (/\.tsx?$/.test(name)) out.push(rel)
  }
  return out
}

/** 切出所有 style={...} 块(目标块内部不含嵌套花括号,按首个右括号收尾即可) */
function styleBlocks(src: string): string[] {
  const out: string[] = []
  let rest = src
  let start = rest.indexOf('style={')
  while (start !== -1) {
    const end = rest.indexOf('}', start)
    if (end === -1) break
    out.push(rest.slice(start, end + 1))
    rest = rest.slice(end + 1)
    start = rest.indexOf('style={')
  }
  return out
}

function countOf(src: string, needle: string): number {
  return src.split(needle).length - 1
}

const ALL_CONSUMERS = [
  ...CONSUMERS.map((c) => c.rel),
  ...PANELS.map((p) => p.rel),
  ...CARRIERS.map((c) => c.rel),
  LIST_DIALOG_SHELL,
].sort()
describe('第四轮:承载件 / 旁路高度 / 视频比例收口', () => {
  for (const c of CARRIERS) {
    describe(c.rel, () => {
      const src = readSrc(c.rel)
      it('接入统一高度真相源,不再写第七份比例 / 模块级屏高', () => {
        expect(src).toContain(c.hook)
        expect(HOOK_RE.test(src)).toBe(true)
        for (const t of c.required) expect(src).toContain(t)
        for (const f of c.forbidden) expect(src).not.toContain(f)
      })
    })
  }

  it('流检视器按 nearFull 档委托底座限高(件内不再自持 hook,也不得写裸比例)', () => {
    const src = readSrc('components/chat/StreamInspectorSheet.tsx')
    expect(src).toContain('heightRatio={DIALOG_HEIGHT_RATIOS.nearFull}')
    expect(src).not.toContain('useDialogMaxHeightStyle')
    expect(src).not.toContain('0.88')
  })

  it('语音笔记按 standard 档委托底座限高(件内不再自持 hook,也不得写裸比例)', () => {
    const src = readSrc('components/chat/VoiceNote.tsx')
    expect(src).toContain('heightRatio={DIALOG_HEIGHT_RATIOS.standard}')
    expect(src).not.toContain('useDialogHeightStyle')
    expect(src).not.toContain('maxHeight: undefined')
  })

  it('视频封面与播放器共用同一个 16:9 函数', () => {
    const src = readSrc('screens/ProfileScreen.tsx')
    expect(src).toContain('function videoHeightFor(')
    expect(countOf(src, 'videoHeightFor(')).toBeGreaterThanOrEqual(3)
    expect(src).not.toContain('const posterHeight = 200')
    expect(src).not.toContain('Math.round((videoWidth * 9) / 16)')
  })
})

describe('dialogContentHeight(纯函数)', () => {
  it('七档比例是唯一真相源且互不相同', () => {
    const vals = Object.values(DIALOG_HEIGHT_RATIOS)
    expect(vals).toEqual([0.45, 0.7, 0.72, 0.78, 0.8, 0.85, 0.88])
    expect(new Set(vals).size).toBe(vals.length)
  })
  it('默认档向后兼容既有 6 个无参消费者', () => {
    expect(DIALOG_MAX_HEIGHT_RATIO).toBe(0.7)
    expect(DIALOG_MAX_HEIGHT_RATIO).toBe(DIALOG_HEIGHT_RATIOS.standard)
    expect(dialogContentHeight(800)).toBe(560)
    expect(dialogContentHeight(733)).toBe(513)
  })
  it('各档按屏高四舍五入到整像素', () => {
    expect(dialogContentHeight(800, DIALOG_HEIGHT_RATIOS.stats)).toBe(360)
    expect(dialogContentHeight(800, DIALOG_HEIGHT_RATIOS.articleComment)).toBe(576)
    expect(dialogContentHeight(800, DIALOG_HEIGHT_RATIOS.businessForm)).toBe(624)
    expect(dialogContentHeight(800, DIALOG_HEIGHT_RATIOS.tall)).toBe(640)
    expect(dialogContentHeight(800, DIALOG_HEIGHT_RATIOS.extraTall)).toBe(680)
  })
  it('height 与 maxHeight 恒等且同源', () => {
    const style = dialogContentHeightStyle(800)
    expect(style).not.toBeNull()
    expect(style?.height).toBe(style?.maxHeight)
    expect(style?.height).toBe(dialogContentHeight(800))
    expect(dialogContentHeightStyle(800, DIALOG_HEIGHT_RATIOS.extraTall)).toEqual({
      height: 680,
      maxHeight: 680,
    })
  })
  it('仅上限产物不带 height(短内容 sheet 不强行拉高)', () => {
    expect(dialogMaxHeightStyle(800)).toEqual({ maxHeight: 560 })
    expect(dialogMaxHeightStyle(800, DIALOG_HEIGHT_RATIOS.tall)).toEqual({ maxHeight: 640 })
    expect(dialogMaxHeightStyle(800, DIALOG_HEIGHT_RATIOS.stats)).toEqual({ maxHeight: 360 })
  })
  it('屏高异常不产出确定尺寸(避免弹层塌成 0 高)', () => {
    for (const bad of [0, -1, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(isValidWindowHeight(bad)).toBe(false)
      expect(dialogContentHeightStyle(bad)).toBeNull()
      expect(dialogMaxHeightStyle(bad)).toBeNull()
    }
    expect(isValidWindowHeight(800)).toBe(true)
  })
})

describe('百分比高度判据接线完整性(§22c 判据只许一份)', () => {
  // 与文件头 SRC_DIR 同口径:vitest 的 cwd 恒为包根,不用 import.meta.url
  // (jsdom 下它可能不是 file: 方案,fileURLToPath 会直接抛)。
  const REPO_SCRIPTS = join(process.cwd(), '../../scripts')
  const POLICY = join(REPO_SCRIPTS, 'lib/rn-percent-height-policy.mjs')
  const GATE = join(REPO_SCRIPTS, 'check-sheet-flex-contract.mjs')
  const SELF = join(process.cwd(), 'tests/dialog-geometry.test.ts')

  it('门 217 的 R3 必须 import 并调用同一份判据', () => {
    const policy = readFileSync(POLICY, 'utf8')
    const gate = readFileSync(GATE, 'utf8')
    expect(policy).toContain('export function findPercentHeightViolations')
    expect(policy).toContain("'packages/app/src'")
    expect(gate).toContain("from './lib/rn-percent-height-policy.mjs'")
    expect(gate).toContain('findPercentHeightViolations(')
    expect(gate).toContain('exemptionRotCheck(')
  })

  it('本测试不再自带第二份百分比正则', () => {
    const self = readFileSync(SELF, 'utf8')
    expect(self).not.toContain('match' + 'All(')
  })
})

describe('居中列表对话框唯一底座 + 四件委托(2026-12-12 收编终态)', () => {
  it('底座是这一族唯一自持高度接线的件,默认 standard 档与收编前同值', () => {
    const src = readSrc(LIST_DIALOG_SHELL)
    expect(src).toContain('const ratio = heightRatio ?? DIALOG_HEIGHT_RATIOS.standard')
    // 2026-12-12 增档:短表单用 auto(只封顶),列表用默认 fixed(钉高);两档同源。
    expect(src).toContain("heightMode = 'fixed'")
    expect(src).toContain('useDialogHeightStyle(ratio)')
    expect(src).toContain('useDialogMaxHeightStyle(ratio)')
    expect(src).toContain("justifyContent: 'center'")
    expect(src).toContain('widthPercent = 88')
    // 2026-12-14:底座圆角取角色档 rnRadiusFor.panel(与 rnRadius.xl 同值 12px),两种取用形态都认。
    expect(src).toMatch(/rnRadius(?:For)?\.(?:xl|panel)/)
    expect(src).toContain('accessibilityLabel={closeLabel}')
    expect(src).not.toContain("'70%'")
    expect(src).not.toContain("'0.7'")
  })

  it('六件只委托、不再各抄一份容器(件内零 hook、零遮罩/标题/关闭钮副本样式)', () => {
    for (const rel of LIST_DIALOG_DELEGATES) {
      const src = readSrc(rel)
      expect(HOOK_RE.test(src), rel).toBe(false)
      expect(src, rel).toContain('common/ListDialog')
      expect(src, rel).toContain('closeLabel=')
      expect(src, rel).not.toContain('modalMask')
      expect(src, rel).not.toContain('listDialogContent')
      expect(src, rel).not.toContain('listDialogHeader')
      expect(src, rel).not.toContain('listDialogTitle')
      expect(src, rel).not.toContain('listDialogClose')
    }
  })
  it('聊天主屏三处使用点全部委托底座(语音面板已抽成 VoicePanel,素材库滑动弹层不在此族)', () => {
    const src = readSrc('screens/ChatScreen.tsx')
    expect(countOf(src, '<ListDialog')).toBe(3)
    expect(src).not.toContain('listDialogContent')
    expect(src).not.toContain('listDialogHeader')
    expect(src).not.toContain('listDialogTitle')
    expect(src).not.toContain('listDialogClose')
    // 素材库仍是自持高度的滑动弹层,必须继续接统一真相源
    expect(src).toContain('styles.materialPopup, dialogHeightStyle')
  })

  it('底座自带键盘避让(本族承载搜索框/URL/笔记输入,Modal 外挂避让不生效)', () => {
    const src = readSrc(LIST_DIALOG_SHELL)
    expect(src).toContain('KeyboardAware')
    expect(src).toContain('styles.root')
  })

  it('验证码弹窗:短表单走 auto 档只封顶,确认按钮落 footer 不随内容滚', () => {
    const src = readSrc('components/VerifyCodeModal.tsx')
    expect(src).toContain('heightMode="auto"')
    expect(src).toContain('footer={')
    expect(src).toContain("title={t('verify.getCode')}")
    expect(src).not.toMatch(/>\s*×\s*</)
    expect(src).not.toContain('closeIcon')
    expect(src).not.toContain('maxWidth')
  })

  it('首页素材详情:居中对话框委托底座(宽度沿用本屏 84%),二维码弹窗保持固定宽', () => {
    const src = readSrc('screens/HomeScreen.tsx')
    expect(src).toContain('<ListDialog')
    expect(src).toContain('widthPercent={84}')
    expect(src).not.toContain('detailDialogMask')
    expect(src).not.toContain('detailDialogHeader')
    expect(src).not.toContain('detailDialogClose')
    // 二维码弹窗是固定 320 宽的小卡,不属本族,遮罩样式仍在用
    expect(src).toContain('shellStyles.modalMask')
  })

  it('个人中心等级介绍:贴底弹层委托底座(tall 档),遮罩不再取字面色', () => {
    const src = readSrc('screens/ProfileScreen.tsx')
    expect(src).toContain('<BottomPops')
    expect(src).toContain("title={t('profile.levelIntro')}")
    expect(src).toContain('heightRatio={DIALOG_HEIGHT_RATIOS.tall}')
    expect(src).toContain('scroll={false}')
    expect(src).not.toContain('levelIntroOverlay')
    expect(src).not.toContain('levelIntroCard')
    expect(src).not.toContain('levelIntroTitle')
  })

  it('个人中心退订确认:居中卡委托 ListDialog(auto 档 + footer 双按钮)', () => {
    const src = readSrc('screens/ProfileScreen.tsx')
    expect(src).toContain('<ListDialog')
    expect(src).toContain("title={t('profile.unsubTitle')}")
    expect(src).toContain('heightMode="auto"')
    // 决策按钮行在 footer,不随内容滚
    expect(src).toContain('footer={')
    expect(src).toContain('styles.unsubscribeBtnRow')
    expect(src).not.toContain('unsubscribeOverlay')
    expect(src).not.toContain('unsubscribeCard')
    expect(src).not.toContain('unsubscribeTitle')
  })

  it('个人中心图片分享:居中卡委托 ListDialog,字符 × 关闭钮退场', () => {
    const src = readSrc('screens/ProfileScreen.tsx')
    expect(src).toContain("title={t('profile.shareEarnTitle')}")
    expect(src).toContain("closeLabel={t('profile.closeShare')}")
    expect(src).not.toContain('sharePopupOverlay')
    expect(src).not.toContain('sharePopupCard')
    expect(src).not.toContain('sharePopupClose')
    expect(src).not.toContain('sharePopupTitle')
    // 注释里的 1×1 会撞 not.toContain('×'),按标签形态判
    expect(src).not.toMatch(/>\s*×\s*</)
    // 分享图仍是截图目标,必须留在内容段
    expect(src).toContain('shareViewRef')
  })
})

describe('贴底弹层委托 BottomPops(2026-12-12 第二/三批)', () => {
  it('该族只留内容段:零 hook、零自绘遮罩/标题/顶部圆角,按具名档封顶', () => {
    for (const rel of BOTTOM_POPS_DELEGATES) {
      const src = readSrc(rel)
      expect(HOOK_RE.test(src), rel).toBe(false)
      expect(src, rel).toMatch(/from '(?:\.\.\/|\.\/)(?:components\/)?BottomPops'/)
      expect(src, rel).toMatch(/DIALOG_HEIGHT_RATIOS\.\w+/)
      expect(src, rel).not.toContain('AppModal')
      expect(src, rel).not.toContain('<KeyboardAware')
      expect(src, rel).not.toContain('maxHeight: undefined')
      expect(src, rel).not.toContain('borderTopLeftRadius')
    }
  })

  it('文章详情评论弹层委托共用 CommentPanel,屏内不再自绘贴底容器', () => {
    const src = readSrc('screens/ArticleDetailScreen.tsx')
    expect(src).toContain('<CommentPanel')
    expect(src).not.toContain('<BottomPops')
    expect(src).not.toContain('<AppModal')
  })

  it('业务表单:标题与状态徽标交给底座 header,决策按钮行留在内容区(不随表单滚)', () => {
    const src = readSrc('components/ai/BusinessFormSheet.tsx')
    expect(src).toContain('headerAction=')
    expect(src).toContain('scroll={false}')
    expect(src).toContain('flexShrink: 0')
  })

  it('消息搜索:标题走底座、FlatList 自带滚动,底座不叠第二层 ScrollView', () => {
    const src = readSrc('components/chat/ChatSearchModal.tsx')
    expect(src).toContain("title={t('chat.searchMessages')}")
    expect(src).toContain('scroll={false}')
    expect(src).toContain('FlatList')
  })

  it('目标卡与轮次追踪:自画标题行(保留图标/副标题/动作钮),遮罩与封顶交底座', () => {
    for (const rel of ['components/chat/GoalCard.tsx', 'components/chat/TurnTraceSheet.tsx']) {
      const src = readSrc(rel)
      expect(src, rel).toContain('showHeader={false}')
      expect(src, rel).toContain('scroll={false}')
      expect(src, rel).toContain('DIALOG_HEIGHT_RATIOS.extraTall')
    }
  })

  it('通知中心:列表面板委托底座(两枚头部动作走 headerAction),横幅仍自持', () => {
    const src = readSrc('components/NotificationPanel.tsx')
    expect(src).toContain('<BottomPops')
    expect(src).toContain("title={tStatic('notificationList.title')}")
    expect(src).toContain('headerAction=')
    expect(src).toContain('scroll={false}')
    // 旧实现的三处硬伤:字符 × 当关闭钮、手写顶部圆角、裸写高度上下限
    expect(src).not.toContain('borderTopLeftRadius')
    expect(src).not.toContain('×')
    expect(src).not.toContain('max-h-[70%]')
    // PushBanner 是顶部横幅(另一种形态),它的 AppModal 保留
    expect(src).toContain('PushBanner')
  })
})

describe('全量弹层接线(防回归)', () => {
  it('所有消费单一真相源的源码文件都登记在清单里(新增弹层必须登记)', () => {
    const actual = walk(SRC_DIR)
      .filter((rel) => HOOK_RE.test(readSrc(rel)))
      // 测试文件只是**引用 hook 名做断言**,不是弹层消费方(2026-11-11:本清单原先没排
      // `__tests__`,xui-074 把断言换成新契约后写了 `useDialogMaxHeightStyle(...)` 字面量,
      // 就被误计成第 21 个消费方 ⇒ 清单必红。扫描面本就该只覆盖生产源码)。
      .filter((rel) => !rel.includes('__tests__'))
      .filter((rel) => rel !== 'lib/dialog-geometry.ts' && rel !== 'lib/use-dialog-height.ts')
      .sort()
    expect(actual).toEqual(ALL_CONSUMERS)
  })

  for (const c of CONSUMERS) {
    describe(c.rel, () => {
      const src = readSrc(c.rel)
      it('样式表里不再出现百分比上限 / 手写比例', () => {
        expect(src).not.toContain("'70%'")
        expect(src).not.toContain("'40%'")
        expect(src).not.toContain('modelPickerHeight')
        expect(src).not.toContain('Math.round(windowHeight')
      })
      it('从单一真相源接线并产出统一 style', () => {
        expect(HOOK_RE.test(src)).toBe(true)
        expect(src).toContain('dialogHeightStyle')
      })
      it('所有弹层容器消费点都接上确定高度', () => {
        const refs = c.keys.reduce((n: number, k: string) => n + countOf(src, k), 0)
        const consumers = styleBlocks(src).filter(
          (b) => c.keys.some((k) => b.includes(k)) || b.includes('listDialogStyle'),
        )
        expect(refs).toBeGreaterThanOrEqual(c.min)
        expect(consumers.length).toBeGreaterThanOrEqual(c.min)
        for (const block of consumers)
          expect(block.includes('dialogHeightStyle') || block.includes('listDialogStyle')).toBe(
            true,
          )
        for (const k of c.keys) expect(src).toContain('[' + k + ', dialogHeightStyle]')
      })
    })
  }

  for (const p of PANELS) {
    describe(p.rel, () => {
      const src = readSrc(p.rel)
      it('样式表保留 maxHeight / height 键供门 217 识别 bounded,但值不再写百分比', () => {
        expect(src).not.toMatch(/\b(?:maxHeight|minHeight)\s*:\s*'\d+%'/)
        expect(src).toMatch(/\b(?:maxHeight|height)\s*:\s*undefined\b/)
      })
      it('从统一接线口按登记的那一档比例取高', () => {
        expect(src).toContain('/lib/use-dialog-height')
        expect(src).toContain(p.hook)
      })
      it('所有限高容器消费点都叠加运行时数值高度', () => {
        // 键后必须紧跟 , 或 } —— 否则 styles.sheet 会被 styles.sheetHead /
        // shellStyles.materialSheetBar 这类同前缀键误命中,夹具与实现同错。
        const mentionsKey = (b: string, k: string) => b.includes(k + ',') || b.includes(k + '}')
        const blocks = styleBlocks(src).filter((b) => p.keys.some((k) => mentionsKey(b, k)))
        expect(blocks.length).toBeGreaterThanOrEqual(p.min)
        for (const block of blocks) expect(p.vars.some((v) => block.includes(v))).toBe(true)
      })
    })
  }
})

describe('共享层 Sheet 底座能力(2026-12-12 下沉第一步)', () => {
  const SHEET = readShared('ui-native/src/sheet.tsx')

  it('底座自带标题栏 / 高度档 / 滚动容器 / 抓手开关,调用方不必再各抄一份', () => {
    expect(SHEET).toContain('title?: string')
    expect(SHEET).toContain('headerAction?: ReactNode')
    expect(SHEET).toContain('scroll = true')
    expect(SHEET).toContain('heightRatio = DIALOG_HEIGHT_RATIOS.extraTall')
    expect(SHEET).toContain('useDialogMaxHeightStyle(heightRatio)')
    expect(SHEET).toContain('showHandle')
  })

  it('内容滚动容器可收缩,否则父级 maxHeight 封不住超长内容', () => {
    // 2026-12-23 Sheet 改 RN StyleSheet:原 className="shrink" 等价落成滚动容器的 flexShrink: 1
    expect(SHEET).toMatch(/<ScrollView[\s\S]{0,240}flexShrink:\s*1/)
  })

  it('高度档与 hook 从包入口导出,packages/app 不必再走深路径', () => {
    const INDEX = readShared('ui-native/src/index.ts')
    expect(INDEX).toContain('DIALOG_HEIGHT_RATIOS')
    expect(INDEX).toContain('useDialogMaxHeightStyle')
    expect(INDEX).toContain('Sheet')
  })

  it('消息详情已委托该底座:裸百分比上限与手写顶部圆角退场', () => {
    const src = readShared('app/src/features/message-center/NoticeDetailSheet.tsx')
    expect(src).toContain('<Sheet')
    expect(src).toContain('heightRatio={DIALOG_HEIGHT_RATIOS.extraTall}')
    expect(src).toContain('scroll={false}')
    expect(src).toContain('headerAction={')
    expect(src).not.toMatch(/\bmaxHeight\s*:\s*'\d+%'/)
    expect(src).not.toContain('borderTopLeftRadius')
  })

  it('付费模型授权确认弹窗走统一 Dialog:高度档与滚动交给底座,不再自绘遮罩卡片', () => {
    const src = readSrc('components/PaidConsentModal.tsx')
    expect(src).toContain('<Dialog')
    expect(src).toContain('heightRatio={DIALOG_HEIGHT_RATIOS.nearFull}')
    expect(src).toContain('scroll')
    expect(src).not.toContain('<AppModal')
    expect(src).not.toContain('styles.modalRoot')
    expect(src).not.toContain('styles.modalCard')
    expect(src).not.toContain('useDialogMaxHeightStyle')
  })

  it('模型设置屏:新手向导走全屏 AppModal,两件现状文件均无裸百分比限高', () => {
    const screen = readShared('app/src/features/llm-settings/LlmSettingsScreen.tsx')
    expect(screen).toContain('<AppModal visible={wizardOpen} variant="full"')
    expect(screen).not.toMatch(/\bmaxHeight:\s*'\d+%'/)
    const byok = readShared('app/src/features/llm-settings/byok-providers.tsx')
    expect(byok).not.toMatch(/\bmaxHeight:\s*'\d+%'/)
  })

  it('居中 Dialog 底座补上宽度/高度档/内边距/标题栏/底部区,调用方可原样沿用旧值', () => {
    const DIALOG = readShared('ui-native/src/dialog.tsx')
    expect(DIALOG).toContain('maxWidth?: number')
    expect(DIALOG).toContain('heightRatio?: DialogHeightRatio')
    expect(DIALOG).toContain('padding?: number')
    expect(DIALOG).toContain('title?: string')
    expect(DIALOG).toContain('footer?: ReactNode')
    expect(DIALOG).toContain('titleLines = 1')
  })

  it('集市卡片详情已委托居中 Dialog:自绘遮罩与裸百分比高度退场', () => {
    const src = readShared('app/src/features/plaza/PlazaDetailModal.tsx')
    expect(src).toContain('<Dialog')
    expect(src).toContain('heightRatio={DIALOG_HEIGHT_RATIOS.businessForm}')
    expect(src).not.toMatch(/\bmaxHeight\s*:\s*'\d+%'/)
    expect(src).not.toContain('styles.card')
  })

  it('集市身份切换弹层同走居中 Dialog:自绘遮罩与卡片容器退场', () => {
    const src = readShared('app/src/features/plaza/PlazaIdentitySheet.tsx')
    expect(src).toContain('<Dialog')
    expect(src).toContain('maxWidth={360}')
    expect(src).not.toContain('styles.mask')
    expect(src).not.toContain('styles.card')
  })

  it('快捷笔记编辑器同走居中 Dialog:自绘遮罩与 92% 宽卡片退场', () => {
    const src = readShared('app/src/features/notes/QuickNoteEditor.tsx')
    expect(src).toContain('<Dialog')
    expect(src).not.toContain('<AppModal')
    expect(src).not.toContain('styles.modalOverlay')
    const styles = readShared('app/src/features/notes/quick-notes-styles.ts')
    expect(styles).not.toContain('modalOverlay:')
    expect(styles).not.toContain('modalContent:')
  })

  it('导入会话分析弹层同走贴底 Sheet:自拼 header 与裸 88% 高度退场', () => {
    const src = readShared('app/src/features/conversation-import/ImportAnalysisSheet.tsx')
    expect(src).toContain('<Sheet')
    expect(src).toContain('heightRatio={DIALOG_HEIGHT_RATIOS.nearFull}')
    expect(src).toContain('scroll={false}')
    expect(src).not.toMatch(/\bmaxHeight\s*:\s*'\d+%'/)
    expect(src).not.toContain('styles.sheet')
  })

  it('错题本 AI 讲解弹层同走贴底 Sheet:裸 70% 高度与自绘遮罩退场', () => {
    const src = readShared('app/src/features/wrong-questions/WrongQuestionsScreen.tsx')
    expect(src).toContain('<Sheet')
    expect(src).toContain('heightRatio={DIALOG_HEIGHT_RATIOS.standard}')
    expect(src).not.toMatch(/\bmaxHeight\s*:\s*'\d+%'/)
    expect(src).not.toContain('styles.mask')
    expect(src).not.toContain("justifyContent: 'flex-end'")
  })

  it('底座可关闭统一内容间距:字段自带外边距时不再叠成双倍行距', () => {
    const SHEET = readShared('ui-native/src/sheet.tsx')
    expect(SHEET).toContain('contentGap?: boolean')
    expect(SHEET).toContain('contentGap = true')
    // 2026-12-23 Sheet 改 RN StyleSheet:gap-md 类换成 sheet-spec 的 SHEET_CONTENT_GAP_PX 数值
    expect(SHEET).toMatch(/contentGap\s*\?\s*\{\s*gap:\s*SHEET_CONTENT_GAP_PX\s*\}\s*:\s*undefined/)
  })

  it('团队页日期选择收进页头 CategoryMenu:自绘遮罩与贴底面版两段退场', () => {
    const src = readShared('app/src/features/team/TeamScreen.tsx')
    expect(src).toContain('<CategoryMenu')
    expect(src).toContain('testID="team-sort-filter"')
    expect(src).not.toContain('<Sheet')
    expect(src).not.toContain('<AppModal')
    expect(src).not.toContain('styles.modalScrim')
    expect(src).not.toContain('styles.modalPanel')
    expect(src).not.toContain("justifyContent: 'flex-end'")
  })

  it('记忆页新建表单同走贴底 Sheet:头行/贴底卡/遮罩三件退场', () => {
    const src = readShared('app/src/features/memory/MemoryScreen.tsx')
    expect(src).toContain('<Sheet')
    expect(src).toContain('contentGap={false}')
    expect(src).not.toContain('<AppModal')
    expect(src).not.toContain('styles.sheetHeaderRow')
    expect(src).not.toContain('styles.overlay')
  })

  it('模型收益提现弹层同走贴底 Sheet:头行/贴底卡/遮罩三件退场', () => {
    const src = readShared('app/src/features/model-income/ModelIncomeScreen.tsx')
    expect(src).toContain('<Sheet')
    expect(src).toContain('contentGap={false}')
    expect(src).not.toContain('<AppModal')
    expect(src).not.toContain('styles.modalMask')
    expect(src).not.toContain('styles.modalHead')
    expect(src).not.toContain('styles.modalBody')
  })

  it('智能体模型参数弹层同走贴底 Sheet:自绘头行与 mt-auto 卡片退场', () => {
    const src = readSrc('components/ModelConfigDialog.tsx')
    expect(src).toContain('<Sheet')
    expect(src).toContain('contentGap={false}')
    // 参数体自带 max-h 60% 滚动容器,底座不叠第二层
    expect(src).toContain('scroll={false}')
    expect(src).not.toContain('<AppModal')
    expect(src).not.toContain('mt-auto')
  })

  it('教育商城取消订单弹层同走居中 Dialog:自绘遮罩与卡片退场', () => {
    const src = readShared('app/src/features/edu-shop/EduShopScreen.tsx')
    expect(src).toContain('<Dialog')
    expect(src).not.toContain('<AppModal')
    expect(src).not.toContain('styles.modalCard')
    expect(src).not.toContain('styles.modalOverlay')
  })

  it('模型备案筛选项弹层同走居中 Dialog:360 固定宽与自绘遮罩退场', () => {
    const src = readShared('app/src/features/model-record/ModelRecordScreen.tsx')
    expect(src).toContain('<Dialog')
    expect(src).toContain('maxWidth={360}')
    expect(src).not.toContain('<AppModal')
    expect(src).not.toContain('styles.modalBackdrop')
  })

  it('教师学习计划两处选择器同走贴底 Sheet:同型弹层只留一份写法', () => {
    const src = readShared('app/src/features/edu-teacher-study-plan/EduTeacherStudyPlanScreen.tsx')
    // 学期/班级两个选择器各一个 Sheet;第三处计划表单是键盘表单,保留自带避让
    expect((src.match(/<Sheet/g) ?? []).length).toBe(2)
    expect(src).not.toContain('styles.modalPanel')
    expect(src).not.toContain('styles.modalList')
  })

  it('笔记编辑弹层同走居中 Dialog:400 定宽与自绘遮罩退场', () => {
    const src = readShared('app/src/features/note/NoteScreen.tsx')
    expect(src).toContain('<Dialog')
    expect(src).toContain('maxWidth={400}')
    expect(src).not.toContain('<AppModal')
    expect(src).not.toContain('styles.modalContent')
  })

  it('共享层限高不再写裸百分比:九处统一走比例档(门 217 R3 清零)', () => {
    const pct = /\bmaxHeight:\s*'\d+%'/
    // 消费方各自按档取高,样式表只剩网格与配色
    for (const rel of [
      'app/src/features/chat/ChatFlowCanvas.tsx',
      'app/src/features/master/master-styles-editor.ts',
      'app/src/features/master/master-styles-menu.ts',
      'app/src/features/news/news-free-token-claim-styles.ts',
      'app/src/features/news/news-stories-styles.ts',
      'app/src/features/news/news-topics-styles.ts',
      'app/src/features/traders/TraderScreen.styles.ts',
      'app/src/features/vip/VipScreen.tsx',
      'app/src/features/vip-benefit/VipBenefitScreen.tsx',
    ]) {
      expect(readShared(rel)).not.toMatch(pct)
    }
    expect(readShared('app/src/features/chat/ChatFlowCanvas.tsx')).toContain(
      'useDialogMaxHeightStyle(DIALOG_HEIGHT_RATIOS.businessForm)',
    )
    expect(readShared('app/src/features/master/master-screen-more-sheet.tsx')).toContain(
      'useDialogMaxHeightStyle(DIALOG_HEIGHT_RATIOS.nearFull)',
    )
    expect(readShared('app/src/features/news/NewsFreeTokenClaimModal.tsx')).toContain(
      'useDialogMaxHeightStyle(DIALOG_HEIGHT_RATIOS.nearFull)',
    )
    expect(readShared('app/src/features/news/NewsStoryDetailModal.tsx')).toContain(
      'useDialogMaxHeightStyle(DIALOG_HEIGHT_RATIOS.nearFull)',
    )
    expect(readShared('app/src/features/news/NewsTopicChronicleModal.tsx')).toContain(
      'useDialogMaxHeightStyle(DIALOG_HEIGHT_RATIOS.nearFull)',
    )
    expect(readShared('app/src/features/traders/TraderScreen.tsx')).toContain(
      'useDialogMaxHeightStyle(DIALOG_HEIGHT_RATIOS.tall)',
    )
    expect(readShared('app/src/features/vip/VipScreen.tsx')).toContain(
      'useDialogMaxHeightStyle(DIALOG_HEIGHT_RATIOS.extraTall)',
    )
    expect(readShared('app/src/features/vip-benefit/VipBenefitScreen.tsx')).toContain(
      'useDialogMaxHeightStyle(DIALOG_HEIGHT_RATIOS.extraTall)',
    )
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
