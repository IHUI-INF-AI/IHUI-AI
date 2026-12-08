#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/* eslint-disable no-console -- 守门脚本为 CLI 工具,需 console 输出诊断信息 */
/**
 * 语义图标单一真相源守门 —— 杜绝「各端独立维护 / 历史混用」回潮。
 *
 * 立因(2026-12-05 用户口径「全端统一,不允许乱七八糟,不留历史技术债」):
 *   技能图标曾散在 27+ 文件,Sparkles/Wand2/wand-sparkles 混用;根因是
 *   「语义→图标」没有唯一决策点。现收敛为 shared/icons/semantic-icons.ts 一处真相 +
 *   生成器派生六端适配表。本门守住两条:
 *
 *   ① 生成物不漂移:调 gen-semantic-icons.mjs --check,任何一端手改生成物或改真相源
 *      未再生 → 判红。
 *   ② UI 层零硬编码:apps/* 与 packages/* 下所有 UI 源码目录的 .ts/.tsx 不得出现
 *      裸 `Wand2` 组件引用或 `wand-sparkles` 字面量 —— 这些语义必须经
 *      semanticIconComponent/semanticIconName 从真相源取,否则又多一份"选哪个图标"的真相。
 *      射程为动态发现(非手工枚举),新增端/包自动纳入,杜绝"漏扫某个包"。
 *   ③ 技能项位错配符号:历史演进中「技能本体」图标除了 Wand2 还用过 Package/Zap/Bot,
 *      只禁 Wand2 会漏(2026-12-05 第二轮实测又抓出 skills-panel=Package /
 *      AiSkillsPage=Zap / SkillTable=Bot 三处)。对「技能清单/市场」类文件里作为
 *      技能项图标的 Package/Zap 判红。用精确路径+精确行判定,不按文件名泛化 ——
 *      specific skill 自身图标(如 codeRunner 的 Zap)、统计指标(admin/ai-skills 的
 *      Zap=调用次数)、图标名白名单(skill-categories helpers)都是正当语义,不误伤。
 *   ④ 字符串形态 + 手工同步表(2026-12-05 第三轮实测):前两轮只 grep 组件形态
 *      `<Wand2/>` 与文件名含 skill 的 .tsx,漏了两类 —— (a) 字符串形态 `skill: 'Bot'`
 *      (工作流 STEP_ICONS 用 PascalCase 字符串);(b) 本地表手工对齐真相源语义档
 *      (timeline TYPE_ICON 的 plan/subagent/question/tool/thinking、notice-log
 *      两端 ICONS 的 success/error/warning 用旧别名 X/AlertTriangle)。
 *      这几处已改为从生成物取(组件或 PascalCase 名),本轮锁定精确文件 + 禁用符号防回潮。
 *   ⑤ 运行期字符串载体(2026-12-05 第五轮实测):前四轮只判组件/Pascal 形态与 .ts/.tsx,
 *      漏掉小写运行期字符串 `'wand2'` —— 它作为 AI 技能导入的默认 icon 值,既出现在
 *      代码(web/mobile-rn PageClient),也写进 5 种语言 i18n 的导入模板 JSON。
 *      `icon: string` 存的是 lucide kebab 名(见 user-chat-skills schema 注释),'wand2'
 *      不是合法 kebab 字形(正确是 wand-sparkles),渲染端会显示成文本 "wand2"。已改为
 *      semanticIconName('skill') / 真相源字形,本轮守 .ts/.tsx + i18n JSON 两层防回潮。
 *   ⑥ 反白名单 + 未覆盖端(第六轮):shared 数据层两处(前五轮以循环依赖为由白名单放过)
 *      技能语义用 Wand2 而非真相源 WandSparkles;Python ai-service 的 Pydantic 默认值
 *      'wand2' 才是运行期 bug 源头。已修,并用 slot 锁白名单文件、walk() 收 .py。
 *   ⑦ 通用状态表字形漂移(第七轮):9 张本地状态表把 success/error/loading/pending/
 *      canceled 各自挑字形(success 三种、error 四种)。已把这些 1:1 语义位改为
 *      semanticIconComponent,STATE_TABLE_SLOTS 按表名+key 锁定,领域专属 key 不动。
 *
 * 豁免判据(精确列举,不新增第二套词法):
 *   - 真相源文件与六端生成物(本就是字形定义处)
 *   - shared 数据层两个插件文件(存 LucideIcon 组件引用,不能反向 import 生成物)
 *   - miniapp 测试 stub(lucide-react-native 的替身,导出同名以维持 mock 兼容)
 *   - 注释行(Wand2 出现在 * 开头的行,如历史变更说明)
 *   - scripts/ 下的生成器/迁移/本守门脚本自身
 *
 * 用法:
 *   node scripts/check-semantic-icons.mjs   全量(判工作树)
 *
 * 注:本脚本刻意**只做全量扫描**,不实现 --staged 分支 —— guardian 门 334 以 blocking
 * 模式全量调用,任何绕过真相源的硬编码无论是否暂存都必须判红。若传 --staged 等参数
 * 会被忽略(仍全量),这是有意为之,不是遗漏。
 */
import { spawnSync } from 'node:child_process'
import { readdirSync, statSync } from 'node:fs'
import { dirname, join, relative } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
// 门 118/312 合规:门脚本必须经统一取材层 face-reader 读取仓库内容,不得裸 readFileSync+ROOT。
import { readWorktreeFile } from './lib/face-reader.mjs'

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)))
const GEN = join(ROOT, 'scripts/gen-semantic-icons.mjs')

/**
 * 递归收集目录里的 UI/源码文件。
 * 第五轮反白名单审计:.py 也纳入 —— ai-service 的 Pydantic model 默认值('wand2')
 * 是运行期 icon 字符串的后端源头,前四轮只扫 .ts/.tsx 完全够不到。
 * .venv(Python 虚拟环境)按目录名排除,与 node_modules 同级。
 */
function walk(dir, out = []) {
  let names
  try {
    names = readdirSync(dir)
  } catch (e) {
    // 数据目录可能带拒绝 ACL(如实测 apps/ai-service/data/scan-profiles 的样本目录):
    // 读不到就不是“没有硬编码”,但也不能让整道门崩成 EPERM。点名跳过,不静默。
    if (e?.code === 'EPERM' || e?.code === 'EACCES' || e?.code === 'ENOENT') {
      console.error(`⚠ 跳过不可读目录(权限拒绝,非 UI 源码): ${relative(ROOT, dir)}`)
      return out
    }
    throw e
  }
  for (const name of names) {
    const p = join(dir, name)
    let st
    try {
      st = statSync(p)
    } catch (e) {
      if (e?.code === 'EPERM' || e?.code === 'EACCES' || e?.code === 'ENOENT') {
        console.error(`⚠ 跳过不可读路径(权限拒绝,非 UI 源码): ${relative(ROOT, p)}`)
        continue
      }
      throw e
    }
    if (st.isDirectory()) {
      if (name === 'node_modules' || name === 'dist' || name === '.next' || name === '__tests__' || name === 'tests' || name === 'test' || name === 'dist.__old__' || name === 'build' || name === 'coverage' || name === '.venv' || name === '__pycache__') continue
      walk(p, out)
    } else if (/\.(tsx?|py)$/.test(name)) {
      out.push(p)
    }
  }
  return out
}

/** 豁免:路径相对仓库根的 POSIX 形式命中即跳过。 */
const EXEMPT_PATH = [
  /packages\/shared\/src\/icons\/semantic-icons\.ts$/,
  /semantic-icons\.ts$/, // 六端生成物 + 真相源 barrel
  /LineIcon\/icons\.ts$/,
  /rn-compat\/icons-generated\.tsx$/,
  /plugins-data\/(project-plugins|market-plugins-parts\/part-3)\.ts$/,
  /tests\/stubs\/lucide-react-native\.ts$/,
]

function isExempt(rel) {
  return EXEMPT_PATH.some((re) => re.test(rel))
}

/**
 * 已知「技能本体」图标位(2026-12-05 第二轮实审查出的 3 处错配,已修复为语义表)。
 * 每项锁定 精确文件 + 禁用符号:整份文件中重新出现历史错配符号即判红,防止回潮。
 * 按精确文件判定(非行号、非文件名泛化)——行号会随编辑漂移,文件名泛化会误伤
 * codeRunner=Zap / 统计 Zap / 图标名白名单 / skill-library 分类 Bot 等正当语义。
 * 这三份文件已把对应符号彻底移除,故"整文件不含该符号"是稳健判据。
 */
const SKILL_ITEM_SLOTS = [
  { file: 'apps/web/src/components/openclaw/skills-panel.tsx', symbol: 'Package', mustNotMatch: /\bPackage\b/ },
  { file: 'apps/extension/entrypoints/sidepanel/pages/AiSkillsPage.tsx', symbol: 'Zap', mustNotMatch: /\bZap\b/ },
  // 第九轮: AiSkillMeta.icon 是 kebab 字符串,直接当 ReactNode 渲染会显示成文本
  // (历史 bug: {s.icon ? s.icon : <SkillIcon/>})。必须按 category 取真相源组件。
  {
    file: 'apps/extension/entrypoints/sidepanel/pages/AiSkillsPage.tsx',
    symbol: 'icon 字符串当 ReactNode 渲染',
    mustNotMatch: /\{s\.icon\s*\?\s*s\.icon/,
  },
  { file: 'apps/web/app/(main)/admin/skills/SkillTable.tsx', symbol: 'Bot', mustNotMatch: /\bBot\b/ },
]

/**
 * 第三轮实审查出的「字符串形态错配 / 手工同步表」位,已改为从生成物取。
 * 判据同 SKILL_ITEM_SLOTS:精确文件 + 整文件禁用符号(行号会漂移,文件名泛化会误伤)。
 * - STEP_ICONS: skill 曾为 'Bot' 字符串,工具/终端/思考语义也手工硬编码。
 * - timeline TYPE_ICON: 5 个语义 key 曾手工同步 ListTodo/Bot/... 组件。
 * - notice-log 两端: success/error/warning 曾用旧别名 X/AlertTriangle/Check。
 */
const STRING_AND_TABLE_SLOTS = [
  {
    file: 'apps/web/app/(main)/workflows/editor/types.ts',
    symbol: "skill:'Bot' 字符串错配",
    mustNotMatch: /skill:\s*['"]Bot['"]/,
  },
  {
    file: 'apps/web/src/components/ai/progress-sections/timeline-event.tsx',
    symbol: 'TYPE_ICON 手工同步(ListTodo/Bot/MessageCircleQuestion/Wrench/Brain)',
    mustNotMatch: /\b(?:ListTodo|MessageCircleQuestion)\b/,
  },
  {
    file: 'apps/web/src/components/chat/notice-log.tsx',
    symbol: 'ICONS 旧别名(AlertTriangle/X)',
    mustNotMatch: /\b(?:AlertTriangle|X)\b/,
  },
  {
    file: 'apps/mobile-rn/src/components/chat/NoticeLog.tsx',
    symbol: 'ICONS 旧别名(AlertTriangle/X)',
    mustNotMatch: /\b(?:AlertTriangle|X)\b/,
  },
  // 第五轮反白名单审计:shared 数据层两处技能语义图标已由 Wand2 改为 WandSparkles
  // (与真相源 skill=wand-sparkles 同字形)。这两文件在 EXEMPT_PATH 里整文件豁免裸 Wand2,
  // 故用 slot 规则单独锁住,防止改回 Wand2 后因豁免而漏检。
  {
    file: 'packages/shared/src/plugins-data/project-plugins.ts',
    symbol: '技能语义图标回退为 Wand2(应为 WandSparkles)',
    mustNotMatch: /\bWand2\b/,
  },
  {
    file: 'packages/shared/src/plugins-data/market-plugins-parts/part-3.ts',
    symbol: '技能语义图标回退为 Wand2(应为 WandSparkles)',
    mustNotMatch: /\bWand2\b/,
  },
  // 第九轮(2026-12-05)后端默认值审计:ai-service Skill dataclass 的 icon 默认值是
  // 未显式指定 icon 的 13 个预置/auto 技能的图标来源,前端 PageClient 用
  // `parsed.icon ?? semanticIconName('skill')` 消费——默认给 sparkles(aiAccent 语义)
  // 会覆盖真相源 skill=wand-sparkles。守门原先只禁 wand2,对合法字形 sparkles 无感,
  // 故用精确形态锁定默认值不得回退(注释行由 isCommentLine 过滤,不误伤)。
  {
    file: 'apps/ai-service/app/services/skills.py',
    symbol: 'Skill.icon 默认值回退为 sparkles(应为 wand-sparkles)',
    mustNotMatch: /icon:\s*str\s*=\s*['"]sparkles['"]/,
  },
]

/**
 * 第七轮(2026-12-05)审计出的「通用状态语义表字形漂移」:同一 success/error/loading/
 * pending/canceled 语义在 9 张本地表里用了不同字形(success 有 Check/CheckCircle2/
 * ChevronRight 三种,error 有 AlertCircle/AlertTriangle/X/XCircle 四种)。已把这些
 * 1:1 语义位改为 semanticIconComponent(...),领域专属 key(spawned/dead/stub/interrupted/
 * skipped/partial/idle/timedOut 等,真相源无 1:1 key)保留原字形且不在锁定名单。
 *
 * 判据不能用「整文件禁旧符号」——这些文件里 Loader2/Check/AlertCircle 在 JSX 别处
 * 仍正当使用。改用「表名 + 括号配平提取表体 + 逐 key 校验值必须来自 semanticIconComponent」:
 * 不受行号漂移影响,不误伤领域态 key,不碰 JSX 别处。
 */
const STATE_TABLE_SLOTS = [
  {
    file: 'apps/web/src/components/ai/agent-task-progress-pane.tsx',
    table: 'PLAN_ICON',
    keys: ['pending', 'in_progress', 'completed', 'failed'],
  },
  {
    file: 'apps/web/src/components/ai/progress-sections/batch-header.tsx',
    table: 'STATUS_ICON',
    keys: ['running', 'completed', 'failed'],
  },
  {
    file: 'apps/web/src/components/ai/progress-sections/overview-section.tsx',
    table: 'STATUS_ICON',
    keys: ['running', 'completed', 'failed'],
  },
  {
    file: 'apps/web/src/components/ai/progress-sections/sub-agent-task-tree.tsx',
    table: 'STATUS_ICON',
    keys: ['running', 'done', 'failed'],
  },
  {
    file: 'apps/web/src/components/ai/progress-sections/subagent-section.tsx',
    table: 'SUBAGENT_STATUS_ICON',
    keys: ['running', 'done', 'failed'],
  },
  {
    file: 'apps/web/src/components/ai/task-status-bar.tsx',
    table: 'STEP_ICON',
    keys: ['pending', 'in_progress', 'completed', 'failed'],
  },
  {
    file: 'apps/web/src/components/ai/task-status-bar.tsx',
    table: 'KIND_GLYPH',
    keys: ['running', 'completed', 'failed'],
  },
  {
    file: 'apps/web/src/components/ai/progress-sections/timeline-event.tsx',
    table: 'STATUS_ICON',
    keys: ['pending', 'running', 'done', 'failed'],
  },
  {
    file: 'apps/web/src/components/ai/progress-sections/tool-calls-section.tsx',
    table: 'TOOL_STATUS_ICON',
    keys: ['running', 'success', 'error', 'cancelled'],
  },
  {
    file: 'apps/web/src/components/chat/message-list/hook-failure-card.tsx',
    table: 'STATE_ICON',
    keys: ['succeeded', 'retryScheduled', 'failed'],
  },
]

/**
 * 第八轮(2026-12-05)跨端/跨目录审计:第七轮只锁了 web progress-sections 9 张表,
 * 漏了三类同构语义位 —— (a) extension/mobile-rn 的 TaskStatusBar(注释明写"与 web 同语义");
 * (b) web agent-runtime / agent-workbench / ide / publish / feature-center / edu-ai 的
 * 同类状态表;(c) packages/ui-react(唯一无生成物的共享 UI 包,log-viewer 硬编码旧别名)、
 * packages/app(EduAiVideoComposeScreen)。共 16 张表,同样把 1:1 通用语义位收敛到真相源,
 * 领域专属 key(skipped/idle/interrupted/blocked/pending-Clock 等)保留原字形不锁。
 */
const STATE_TABLE_SLOTS_ROUND8 = [
  // (a) 跨端 TaskStatusBar —— 与 web task-status-bar.tsx 同语义
  {
    file: 'apps/extension/entrypoints/sidepanel/components/TaskStatusBar.tsx',
    table: 'STEP_ICON',
    keys: ['pending', 'in_progress', 'completed', 'failed'],
  },
  {
    file: 'apps/extension/entrypoints/sidepanel/components/TaskStatusBar.tsx',
    table: 'KIND_GLYPH',
    keys: ['running', 'completed', 'failed'],
  },
  // (b) web 端其余 AI 状态表
  {
    file: 'apps/web/src/components/ai/agent-progress-panel.tsx', table: 'STEP_META',
    keys: ['running', 'done', 'error'],
  },
  {
    file: 'apps/web/src/components/ai/agent-manager.tsx', table: 'STATUS_META',
    keys: ['running', 'done', 'error'],
  },
  {
    file: 'apps/web/src/components/ai/collapsible-output.tsx', table: 'STATUS_CONFIG',
    keys: ['running', 'success', 'error'],
  },
  {
    file: 'apps/web/src/components/ai/hook-summary-card.tsx', table: 'STATE_GLYPH',
    keys: ['running', 'failed', 'ok'],
  },
  {
    file: 'apps/web/src/components/publish/UploadProgress.tsx', table: 'STATUS_ICON',
    keys: ['uploading', 'success', 'error'],
  },
  {
    file: 'apps/web/app/(main)/agent-runtime/components/ToolCallTree.tsx', table: 'STATUS_META',
    keys: ['pending', 'success', 'failed'],
  },
  {
    file: 'apps/web/app/(main)/agent-workbench/components/ToolCallChain.tsx', table: 'STATUS_CONFIG',
    keys: ['pending', 'success', 'error'],
  },
  {
    file: 'apps/web/app/(main)/agent-workbench/components/SelfHealTimeline.tsx', table: 'cfg',
    keys: [], // 三元表达式非对象表,靠下方 inline 规则判
  },
  {
    file: 'apps/web/app/(main)/agent-workbench/components/AgentRuntimeLog.tsx', table: 'TYPE_CONFIG',
    keys: ['tool_result', 'error'],
  },
  {
    file: 'apps/web/src/components/ide/agent-pane/PlanStepsList.tsx', table: 'PLAN_ICON',
    keys: ['in_progress', 'completed', 'failed'],
  },
  {
    file: 'apps/web/src/components/ide/agent-pane/AgentVerificationSection.tsx', table: 'KIND_ICON',
    keys: ['achieved', 'unmet'],
  },
  {
    file: 'apps/web/src/components/ide/agent-pane/AgentResultFooter.tsx', table: 'TONE_ICON',
    keys: ['success', 'failure'],
  },
  {
    file: 'apps/web/src/components/feature-center/NotificationCenter.tsx', table: 'NOTICE_TYPE_META',
    keys: ['success', 'warning', 'error'],
  },
  {
    file: 'apps/web/app/(main)/edu-ai/video-compose/page.tsx', table: 'STATUS_ICON',
    keys: ['running', 'succeeded', 'failed'],
  },
  // (c) 共享包
  {
    file: 'packages/ui-react/src/components/log-viewer.tsx', table: 'STATUS_CONFIG',
    keys: ['running', 'success', 'error'],
  },
  {
    file: 'packages/app/src/features/edu-ai/EduAiVideoComposeScreen.tsx', table: 'STATUS_ICON',
    keys: ['running', 'succeeded', 'failed'],
  },
]

/** 判一行是否仅为注释(以 * / // / /* / # 开头,去掉前导空白; # 是 Python 注释)。 */
function isCommentLine(line) {
  const t = line.trim()
  return t.startsWith('*') || t.startsWith('//') || t.startsWith('/*') || t.startsWith('#')
}

/**
 * 自动发现 apps/* 与 packages/* 的包根,避免新增端/包/目录逃出守门射程。
 * 2026-12-05 第四轮修复:旧实现枚举固定子目录名(src/app/entrypoints),漏掉
 * `apps/extension/lib/` 这类非标准源码目录。改为直接返回包根 —— walk() 会递归
 * 全部子目录并排除 node_modules/dist/tests/build 等,任何新目录结构自动纳入。
 */
function uiRoots() {
  const roots = new Set()
  for (const base of ['apps', 'packages']) {
    for (const name of readdirSync(join(ROOT, base))) {
      const dir = join(ROOT, base, name)
      try {
        if (statSync(dir).isDirectory()) roots.add(relative(ROOT, dir).replace(/\\/g, '/'))
      } catch {
        // 非目录项,跳过
      }
    }
  }
  return [...roots]
}

function scanHardcode() {
  const roots = uiRoots()
  const hits = []
  for (const r of roots) {
    const abs = join(ROOT, r)
    let files
    try {
      files = walk(abs)
    } catch {
      continue
    }
    for (const f of files) {
      const rel = relative(ROOT, f).replace(/\\/g, '/')
      const src = readWorktreeFile(ROOT, rel)
      if (!src) continue
      // ③/⑤ 精确 slot 规则(技能项位错配 + 数据层回退)必须先于 EXEMPT_PATH 判定:
      //    shared 数据层两文件整文件豁免裸 Wand2 扫描,但本轮已改用 WandSparkles,
      //    需靠 slot 锁住不得改回;若放在 isExempt 之后会因 continue 而形同虚设。
      const allSlots = [...SKILL_ITEM_SLOTS, ...STRING_AND_TABLE_SLOTS]
      for (const slot of allSlots) {
        if (slot.file !== rel) continue
        const lineNo = src.split('\n').findIndex((l) => !isCommentLine(l) && slot.mustNotMatch.test(l)) + 1
        if (lineNo > 0) {
          hits.push({
            rel,
            line: lineNo,
            text: `语义图标错配回潮(${slot.symbol})`,
            src: src.split('\n')[lineNo - 1].trim(),
          })
        }
      }
      if (isExempt(rel)) continue
      src.split('\n').forEach((line, idx) => {
        if (isCommentLine(line)) return
        // 裸 Wand2 组件引用(排除 semanticIconComponent 文件已豁免)
        if (/\bWand2\b/.test(line)) hits.push({ rel, line: idx + 1, text: '裸 Wand2 组件引用', src: line.trim() })
        // wand-sparkles 字面量(绕过真相源直接写 kebab 名)
        // 注意:.py 后端存的就是真相源 kebab 字形本身(ai-service SkillImportData.icon),
        // 它无生成物可绕过,写 wand-sparkles 是正确值,故该判据只针对 UI 层(.ts/.tsx)。
        if (!rel.endsWith('.py') && /['"]wand-sparkles['"]/.test(line)) hits.push({ rel, line: idx + 1, text: 'wand-sparkles 字面量', src: line.trim() })
        // ⑤ 运行期小写字符串 'wand2'(非法 kebab 字形,导入技能默认 icon;前四轮正则 \bWand2\b 抓不到)
        if (/['"]wand2['"]/.test(line)) hits.push({ rel, line: idx + 1, text: "运行期裸 'wand2' 字符串(应用 semanticIconName('skill'))", src: line.trim() })
      })
    }
  }
  return hits
}

/**
 * ⑤ 运行期字符串的第二层载体:i18n 导入模板 JSON。
 * 这些 JSON 里的 `\"icon\": \"wand2\"` 是给用户照抄的导入模板,会驱动真实写入。
 * walk() 只收 .ts/.tsx/.py,故单独扫 JSON。
 *
 * 第八轮修复(2026-12-05):旧实现只扫 packages/i18n/messages/<locale>/*.json,
 * 漏掉仓库根被 git 跟踪的 `.head-zh-tmp.json`(i18n 导出残留),其中仍有非法字形。
 * 改为全仓递归扫 .json(排除依赖/构建目录),任何位置的运行期非法字形都判红,
 * 新增语言/临时导出文件自动纳入射程,不再靠目录白名单。
 */
const JSON_SKIP_DIRS = new Set([
  'node_modules', '.pnpm-store', '.next', 'dist', 'build', 'coverage',
  '.venv', '__pycache__', '.git', '.turbo', '.tmp', '.tmp-sync', '.worktrees',
  '.mypy_cache', '.ruff_cache', '.runtime',
])

function walkJson(dir, out = []) {
  let names
  try {
    names = readdirSync(dir)
  } catch (e) {
    if (e?.code === 'EPERM' || e?.code === 'EACCES' || e?.code === 'ENOENT') {
      console.error(`⚠ 跳过不可读目录(权限拒绝,非 i18n 源码): ${relative(ROOT, dir)}`)
      return out
    }
    throw e
  }
  for (const name of names) {
    const p = join(dir, name)
    let st
    try {
      st = statSync(p)
    } catch (e) {
      if (e?.code === 'EPERM' || e?.code === 'EACCES' || e?.code === 'ENOENT') {
        console.error(`⚠ 跳过不可读路径(权限拒绝,非 i18n 源码): ${relative(ROOT, p)}`)
      }
      continue
    }
    if (st.isDirectory()) {
      // 隐藏目录(.ihui-agent/.trae/.workbuddy/.git 等)是工具工作区/临时导出,
      // 非运行期源码,整支跳过 —— 否则 .ihui-agent/tmp 下的 i18n 备份会误报。
      if (!name.startsWith('.') && !JSON_SKIP_DIRS.has(name)) walkJson(p, out)
    } else if (name.endsWith('.json')) {
      out.push(p)
    }
  }
  return out
}

function scanI18nRuntimeStrings() {
  const hits = []
  for (const f of walkJson(ROOT)) {
    const rel = relative(ROOT, f).replace(/\\/g, '/')
    const src = readWorktreeFile(ROOT, rel)
    if (!src) continue
    src.split('\n').forEach((line, idx) => {
      // JSON 字符串里的转义写法 \\"icon\\": \\"wand2\\" 与直接写法都抓
      if (/\\?"wand2\\?"/.test(line)) {
        hits.push({ rel, line: idx + 1, text: "JSON 模板 'wand2'(应为 wand-sparkles)", src: line.trim().slice(0, 120) })
      }
    })
  }
  return hits
}

/**
 * ⑦ 通用状态语义表字形漂移:按表名提取表体,逐 key 校验值来自 semanticIconComponent。
 * 用括号配平定位表体(不靠行号),再按 key 切段(兼容 KIND_GLYPH 的 { icon, cls } 值)。
 */
function scanStateTableDrift() {
  const hits = []
  for (const slot of [...STATE_TABLE_SLOTS, ...STATE_TABLE_SLOTS_ROUND8]) {
    let src
    try {
      src = readWorktreeFile(ROOT, slot.file)
    } catch {
      continue
    }
    if (!src) continue
    // 定位 `const <table>` 后的第一个 { (跳过 Record<...> 类型里的 { className })
    const declRe = new RegExp('(?:export\\s+)?const\\s+' + slot.table + '\\s*:')
    const dm = declRe.exec(src)
    if (!dm) continue
    const eqIdx = src.indexOf('=', dm.index)
    const open = src.indexOf('{', eqIdx)
    if (open < 0) continue
    let depth = 0, close = -1
    for (let i = open; i < src.length; i++) {
      if (src[i] === '{') depth++
      else if (src[i] === '}') { depth--; if (depth === 0) { close = i; break } }
    }
    if (close < 0) continue
    const body = src.slice(open + 1, close)
    // 切成 key 段:每个 `key:` 到下一个 key 之间
    for (const key of slot.keys) {
      const keyRe = new RegExp('(?:^|[,\\n])\\s*' + key + '\\s*:')
      const km = keyRe.exec(body)
      if (!km) continue // key 不存在(表结构变了)不误判,由 typecheck 兜底
      const start = km.index
      // 下一个"状态 key"用本表声明的全部 keys 定位,不能用泛化的 \w+: —— prettier 会把
      // `running: { icon: ... }` 折成多行,泛化正则会把表内属性 icon:/cls:/tone: 误当下一个
      // key,把 seg 截断在 `running: {` 处而漏看换行后的 semanticIconComponent,造成误报。
      const otherKeys = slot.keys.filter((k) => k !== key)
      let seg = body.slice(start)
      if (otherKeys.length) {
        const nextKeyRe = new RegExp('(?:^|[,\\n])\\s*(?:' + otherKeys.join('|') + ')\\s*:')
        const nm = nextKeyRe.exec(body.slice(start + km[0].length))
        if (nm) seg = body.slice(start, start + km[0].length + nm.index)
      }
      if (!/semanticIconComponent\s*\(/.test(seg)) {
        const lineNo = src.slice(0, open + 1 + start).split('\n').length
        hits.push({
          rel: slot.file,
          line: lineNo,
          text: `${slot.table}.${key} 未从真相源取字形(回潮为裸字形)`,
          src: seg.trim().slice(0, 90),
        })
      }
    }
  }
  return hits
}

/**
 * 第八轮补充:两类无法用「表名 + key 段」表达的同构语义位,改用精确文件 + 禁用符号。
 * - SelfHealTimeline 的 cfg 是三元表达式而非对象表;收敛后文件内不得再出现裸
 *   CheckCircle2/XCircle/Loader2(域专属 ShieldCheck/RotateCcw 仍在,不泛化禁用)。
 * - mobile-rn TaskStatusBar 的 StatusIcon 是字符串 glyph 分支;收敛后渲染分支不得再用
 *   裸 Check/X/Loader2 组件(改为从 semanticIconComponent 取),仅 CircleDashed 域专属保留。
 */
const INLINE_ICON_SLOTS = [
  {
    file: 'apps/web/app/(main)/agent-workbench/components/SelfHealTimeline.tsx',
    symbol: 'cfg 三元里回退裸 CheckCircle2/XCircle/Loader2',
    mustNotMatch: /\b(?:CheckCircle2|XCircle|Loader2)\b/,
  },
  {
    file: 'apps/mobile-rn/src/components/ai/TaskStatusBar.tsx',
    symbol: 'StatusIcon 回退裸 Check/X/Loader2(应走 semanticIconComponent)',
    mustNotMatch: /\b(?:Check|Loader2|CircleX)\b/,
  },
]

function scanInlineSlots() {
  const hits = []
  for (const slot of INLINE_ICON_SLOTS) {
    let src
    try {
      src = readWorktreeFile(ROOT, slot.file)
    } catch {
      continue
    }
    if (!src) continue
    src.split('\n').forEach((line, idx) => {
      if (isCommentLine(line)) return
      if (slot.mustNotMatch.test(line)) {
        hits.push({
          rel: slot.file,
          line: idx + 1,
          text: `语义图标回潮(${slot.symbol})`,
          src: line.trim().slice(0, 120),
        })
      }
    })
  }
  return hits
}

function main() {
  // ① 生成物一致性(全量,与 --staged 无关 —— 生成物必须与真相源同步)
  const gen = spawnSync(process.execPath, [GEN, '--check'], { cwd: ROOT, encoding: 'utf8', windowsHide: true })
  if (gen.status !== 0) {
    console.error('✗ 语义图标生成物与真相源不一致:')
    console.error((gen.stdout || '') + (gen.stderr || ''))
    process.exit(1)
  }
  console.log('✓ 生成物一致性:六端适配表与 shared 真相源同步')

  // ② UI 层零硬编码 + ⑤ 运行期字符串载体(.ts/.tsx + i18n JSON)
  const hits = [...scanHardcode(), ...scanI18nRuntimeStrings(), ...scanStateTableDrift(), ...scanInlineSlots()]
  if (hits.length) {
    console.error(`✗ 发现 ${hits.length} 处绕过真相源的技能图标硬编码:`)
    for (const h of hits.slice(0, 40)) {
      console.error(`  ${h.rel}:${h.line} [${h.text}] ${h.src.slice(0, 120)}`)
    }
    console.error('\n修复:改用 semanticIconComponent(\'skill\'|\'aiMagic\') / semanticIconName(...),')
    console.error('      见 apps/web/src/lib/generated/semantic-icons.ts 与各端生成物。')
    process.exit(1)
  }
  console.log('✓ 零硬编码:UI 层技能/AI动作图标全部经语义注册表取用')
  console.log('✓ 语义图标单一真相源守门通过')
}

// §22d 入口守卫:只在直接运行时执行(被 import 时不自跑)。
const isDirectRun = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href
if (isDirectRun) {
  main()
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
