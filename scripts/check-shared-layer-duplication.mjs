// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 共享层重复检测守门脚本 (AGENTS.md S3 "shared-layer-first" 配套)
// 检测 apps/*/src 下是否有文件重新实现了 packages/shared 已提供的 hook/util
// 原理: 扫描 apps/*/src 下的 export 语句, 与 packages/shared/src 的 export 做交集
// 维度(G-880 判据③,2026-10-23):hook 维(use[A-Z] 同名)= 旧阻断档;
//   util 维(非 hook function/const 同名)= 新加固档,按 HEAD 存量棘轮接 —— 全量面只报数,
//   --staged 只拦本次提交新增行(立项现读存量非 0,绝不因存量恒红,§0.5/§12e)。
//   白名单每条带 reviewBy 到期字段:过期不再豁免、照计违规(形态仿 fixture-tmpdir-exemptions.json)。
// 用法: node scripts/check-shared-layer-duplication.mjs            全量档(判 HEAD blob)
//       node scripts/check-shared-layer-duplication.mjs --staged   提交档(判索引 blob)
//       node scripts/check-shared-layer-duplication.mjs --worktree 人工逃生舱(判磁盘)
//       node scripts/scan-duplicate-bodies.mjs      补盲区:本门只按「导出名与 shared 同名」判,
//                                                   抓不到"名字不同、实现一字不差"的第二套实现;
//                                                   那个面用这个脚本按**实现内容**扫(实测 266 组)
//       node scripts/check-shared-layer-duplication.mjs --help     显示帮助
// 退出码: 0=通过, 1=发现重复, 2=无法判定(被审面取不到 / 枚举到 0,不冒红也不记绿)
//
// 判定面(AGENTS §0.4):全量判 HEAD blob、`--staged` 判索引 blob、`--worktree` 仅人工逃生舱;
// 清单(git ls-tree / ls-files)与正文(同面 blob)取自**同一个**被审面,取不到绝不回落另一面。
// 旧版按磁盘 walk + `readFileSync`:共享工作树常年滞后 HEAD,判的可能是别人没提交的半编辑态。
//
// §22d:模块顶层零副作用、零 exit —— CLI 直跑(底部 isDirectRun)与被镜像测试 import(`__test__`)两用。
import { faceFromArgvOf } from './lib/scan-utils.mjs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { Undetermined, assertRepoRoot, listFaceFiles } from './lib/face-reader.mjs'
import { addedLineNumbers, readSources } from './lib/face-scan.mjs'
import { localDayKey } from './lib/today.mjs'
import {
  PURITY_ROOTS,
  firstSignalLine,
  judgePlatformPurity,
  platformPurityCounts,
  readPurityLedger,
  writePurityLedger,
} from './lib/shared-layer-purity.mjs'

/** ROOT 由脚本自身位置推导(AGENTS §15:不得用 process.cwd() 定根) */
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')

const HELP_TEXT = `
check-shared-layer-duplication.mjs — 共享层重复检测(端内不得重写 shared 已提供的 hook/util)

用法:
  node scripts/check-shared-layer-duplication.mjs            全量档:判 HEAD blob
  node scripts/check-shared-layer-duplication.mjs --staged   提交档:判索引 blob
  node scripts/check-shared-layer-duplication.mjs --worktree 人工逃生舱:判磁盘(不作提交门禁)
  node scripts/check-shared-layer-duplication.mjs --platform-purity S3 共享层平台纯度(独立判定维)
  node scripts/check-shared-layer-duplication.mjs --platform-purity --json
  node scripts/check-shared-layer-duplication.mjs --emit-purity-ledger 重固化 S3 台账(存量计数)
  node scripts/check-shared-layer-duplication.mjs --help     显示本帮助

判定:
  apps/<端>/src 下的 export 与 packages/shared|types/src 的 export 同名 ⇒ 违规
  hook 维(use[A-Z] 同名):阻断档,与旧口径一致。
  util 维(非 hook 的 function/const 同名,G-880 加固):存量棘轮档 —— 全量面只报数,
    --staged 只拦本次提交新增行;shared 侧只认 function/const(类型同名是撞车不是重实现)。
  S3 平台纯度(packages/app/src/features|components):裸 rpx / 内联 var(--) / hoverClass /
    className 四信号按文件棘轮;平台专属资产须在 scripts/data/shared-layer-platform-purity.jsonl
    登记 consumption 证据(带 owner/expires/why),未登记或上调即红。
  例外:re-export wrapper(命中 from '@ihui/shared' 且 < 50 行)、export 行自带 from、
        WHITELIST 登记的深度集成/平台 adapter(每条带 reviewBy,到期不再豁免、照计违规)
`

/** 共享层取源顺序 = 采集顺序(同名 export 以先出现者为准,与旧 walk 的注册序一致) */
const SHARED_ROOTS = ['packages/shared/src', 'packages/types/src']

/** ===== 收集 shared 的 export 名称(5 条式样,与旧实现逐字一致) ===== */
const SHARED_EXPORT_PATTERNS = [
  /export\s+function\s+([A-Za-z_$][\w$]*)/g,
  /export\s+const\s+([A-Za-z_$][\w$]*)\s*[:=]/g,
  /export\s+\{[^}]*\b([A-Za-z_$][\w$]*)\b[^}]*\}/g,
  /export\s+type\s+([A-Za-z_$][\w$]*)/g,
  /export\s+interface\s+([A-Za-z_$][\w$]*)/g,
]

/** 只收 .ts/.tsx 且排除测试文件(文件名判,与旧 walk 同口径) */
function isSharedCandidate(rel) {
  const base = rel.slice(rel.lastIndexOf('/') + 1)
  return /\.(ts|tsx)$/.test(base) && !base.includes('.test.') && !base.includes('.spec.')
}

/**
 * @param {{rel:string,text:string}[]} sources 按采集序(shared/src 在前,types/src 在后)
 * @returns {Map<string,string>} exportName → 相对仓库根的路径(**先出现者为准**,同名不覆盖)
 */
function collectExports(sources) {
  const map = new Map()
  for (const { rel, text } of sources) {
    for (const pattern of SHARED_EXPORT_PATTERNS) {
      pattern.lastIndex = 0
      let match
      while ((match = pattern.exec(text)) !== null) {
        const name = match[1]
        if (name && !map.has(name)) map.set(name, rel)
      }
    }
  }
  return map
}

/**
 * 加固维度(G-880 判据③)的 shared 比对集:只认 function/const 导出。
 * 类型/接口/export{} 转发名不进 util 比对 —— 实测假阳:`export interface KanbanColumn`
 * (types 包)与端内同名 React 组件是命名撞车,不是"端内重实现 shared util"。
 */
function collectUtilExports(sources) {
  const map = new Map()
  for (const { rel, text } of sources) {
    for (const pattern of SHARED_EXPORT_PATTERNS.slice(0, 2)) {
      pattern.lastIndex = 0
      let match
      while ((match = pattern.exec(text)) !== null) {
        const name = match[1]
        if (name && !map.has(name)) map.set(name, rel)
      }
    }
  }
  return map
}

// ===== 白名单:端内允许的独立实现(有合理理由不和 shared 共享) =====
// 格式: {app, name, reason, reviewBy} — 这些 export 虽与 shared 同名,但是合理的深度集成/平台 adapter。
// 形态仿 scripts/fixture-tmpdir-exemptions.json(G-880 判据③,2026-10-23 立):
//   每条必须带非空 reason(可复核的事实)与 reviewBy(ISO 日期);
//   **到期(reviewBy < 当刻本地日)⇒ 不再豁免且照计违规** —— 须按当刻现读重新评估:
//   改 import shared,或带新理由续期;形态坏(缺 reason / reviewBy 非法)同样不豁免(fail-closed)。
const WHITELIST = [
  {
    app: 'web',
    name: 'useAgentRuntime',
    reason: 'web 深度集成版(集成 applyDiff/工具调用),shared 是依赖注入抽象',
    reviewBy: '2027-03-31',
  },
  {
    app: 'web',
    name: 'useAuth',
    reason: 'web 深度集成版(集成 next/navigation/react-query),shared 是纯逻辑层',
    reviewBy: '2027-03-31',
  },
  {
    app: 'web',
    name: 'useChat',
    reason: 'web 1678 行深度集成版(集成 store/router/applyDiff),shared 是依赖注入抽象',
    reviewBy: '2027-03-31',
  },
  {
    app: 'web',
    name: 'useClipboard',
    reason: '工厂模式: createUseClipboard + 浏览器 adapter,不是独立实现',
    reviewBy: '2027-03-31',
  },
  {
    app: 'web',
    name: 'useNotificationStore',
    reason: 'web 特有 notification store(集成浏览器 Notification API)',
    reviewBy: '2027-03-31',
  },
  {
    app: 'mobile-rn',
    name: 'useAuth',
    reason: 'RN AuthContext wrapper(集成 AsyncStorage),shared 是纯逻辑层',
    reviewBy: '2027-03-31',
  },
  {
    app: 'mobile-rn',
    name: 'useNotificationStore',
    reason:
      'RN 薄封装:re-export @ihui/shared/notifications/notification-store;另在 addFromWs 上只过滤 agent-control 指令帧(agent.action),其余字段原样透传。属 AGENTS.md §3 允许的"re-export wrapper + 平台 adapter",非端内独立实现;本守门的 re-export 判定只看 export 那一行有没有 from,故函数型 wrapper 必须显式登记。',
    reviewBy: '2027-03-31',
  },
  {
    app: 'miniapp-taro',
    name: 'useAuth',
    reason:
      '小程序 rn-compat 壳:从端内唯一身份源 stores/user 读 user/token,并把登录动作委托给「我的」页;shared useAuth 是依赖注入抽象,小程序不能注入 RN AuthContext,属平台 adapter。',
    reviewBy: '2027-03-31',
  },

  // ===== util 维(2026-12-15 逐条人工核过) =====
  // 判定口径:**同名 ≠ 同一实现**。下面分三族,每条都写清「为什么两版不能并成一个」,
  // 合并会改用户可见文字、改变安全语义或改变返回结构 —— 这些不是"第二套",是两件事恰好同名。
  // 真正的逐字同逻辑副本本轮已全部改成转出(见 2026-12-15 收口提交),不进这张表。

  {
    app: 'cli',
    name: 'projectChangeIndex',
    file: 'apps/cli/src/checkpoints/change-projection.ts',
    reason: '批量变更投影(多文件聚合索引);shared 同名函数是单行裁决。入参形状不同,不可互换',
    reviewBy: '2027-06-30',
  },
  {
    app: 'cli',
    name: 'redactUrl',
    file: 'apps/cli/src/redact.ts',
    reason:
      '安全敏感:CLI 版带本地 SENSITIVE_QUERY_PARAMS 14 项 + home/user 路径缓存与 _resetPathCachesForTest;shared 无重置出口。切换前须先建两版打码结果对拍测试',
    reviewBy: '2027-06-30',
  },
  {
    app: 'cli',
    name: 'redactUserPaths',
    file: 'apps/cli/src/redact.ts',
    reason: '安全敏感:同上,CLI 版依赖本地路径缓存;shared 无缓存与重置出口。对拍测试未建前不切',
    reviewBy: '2027-06-30',
  },
  {
    app: 'cli',
    name: 'redactSecrets',
    file: 'apps/cli/src/redact.ts',
    reason:
      '安全敏感:CLI 版 SENSITIVE_PATTERNS 11 条 + 查询参数 14 个;shared 版规则面不同。打码面漏一处即泄密',
    reviewBy: '2027-06-30',
  },
  {
    app: 'cli',
    name: 'globMatches',
    file: 'apps/cli/src/sandbox/glob-pattern.ts',
    reason:
      '安全判定:CLI compileGlobSource 支持 `**` 且区分大小写;shared 只把 `*` 替成 `.*` 且带 i 旗。合并会放宽沙箱权限判定',
    reviewBy: '2027-06-30',
  },
  {
    app: 'cli',
    name: 'sha256Hex',
    file: 'apps/cli/src/skills/packaging/canonical.ts',
    reason:
      '实现面不同:CLI 走 node:crypto(同步摘要);shared 是纯 JS 手写实现(供浏览器/RN 用)。输出同值但依赖面不同',
    reviewBy: '2027-06-30',
  },
  {
    app: 'cli',
    name: 'canonicalJson',
    file: 'apps/cli/src/skills/packaging/canonical.ts',
    reason:
      '返回结构不同:CLI 返回 Buffer 且 2 空格缩进(打包产物直接落盘);shared 返回紧凑字符串。合并会改打包产物字节',
    reviewBy: '2027-06-30',
  },
  {
    app: 'cli',
    name: 'isSubagentTerminalStatus',
    file: 'apps/cli/src/subagents/types.ts',
    reason:
      '终止集不同:CLI = completed/failed/cancelled;**不含 stub**;shared 版含 stub。合并会让 stub 态子代理被误判收场',
    reviewBy: '2027-06-30',
  },
  {
    app: 'cli',
    name: 'DANGEROUS_COMMAND_PATTERNS',
    file: 'apps/cli/src/tools/command-safety.ts',
    reason:
      '类型与用途不同:CLI 是 15 条 RegExp(匹配整条破坏性命令);shared 是命令名 string 数组(分片策略用)',
    reviewBy: '2027-06-30',
  },
  {
    app: 'cli',
    name: 'countLines',
    file: 'apps/cli/src/tools/line-window-reader.ts',
    reason: '语义不同:CLI 读文件并按字节预算返回对象(带截断标记);shared 在内存字符串上算行数',
    reviewBy: '2027-06-30',
  },
  {
    app: 'cli',
    name: 'redactSecrets',
    file: 'apps/cli/src/tools/secret-redaction.ts',
    reason:
      '返回结构不同:CLI 返回 `{ text, hits }`(带命中明细供审计);shared 返回 string。安全敏感,须先对拍',
    reviewBy: '2027-06-30',
  },
  {
    app: 'cli',
    name: 'escapeHtml',
    file: 'apps/cli/src/utils/markdown-to-html.ts',
    reason:
      '转义面不同:CLI 只转 4 个字符(不转单引号,输出给自家 HTML 模板);shared 转 5 个含单引号。合并会改转义结果',
    reviewBy: '2027-06-30',
  },

  // ---- A2:extension / mobile-rn 同名不同义 ----
  {
    app: 'extension',
    name: 'THEME_STORAGE_KEY',
    file: 'apps/extension/src/hooks/use-system-theme.ts',
    reason:
      '值不同:扩展用 `ihui.theme.preference`(与 web 同库);shared 侧键名是 `ihui-theme`。共用会读不到既有用户偏好',
    reviewBy: '2027-06-30',
  },
  {
    app: 'mobile-rn',
    name: 'playRingtone',
    file: 'apps/mobile-rn/src/lib/notification-ringtone.ts',
    reason:
      '平台能力不同:RN 走原生播放器(expo-av);shared 的 notifications/ringtone-web 是 Web Audio。无共用可能',
    reviewBy: '2027-06-30',
  },
  {
    app: 'mobile-rn',
    name: 'previewRingtone',
    file: 'apps/mobile-rn/src/lib/notification-ringtone.ts',
    reason: '同上:RN 原生试听(带停止/音量控制),shared 是 Web Audio 试听',
    reviewBy: '2027-06-30',
  },
  {
    app: 'mobile-rn',
    name: 'formatDurationMs',
    file: 'apps/mobile-rn/src/utils/chat-render-model.ts',
    reason:
      '口径不同:RN 渲染模型要 `850ms`(无空格、一位小数);shared 报告口径是 `850 ms`(有空格、两位)。合并会改聊天流样式',
    reviewBy: '2027-06-30',
  },

  // ---- A3:web 侧同名不同义 ----
  {
    app: 'web',
    name: 'formatDuration',
    file: 'apps/web/src/components/agents/KanbanTaskCard.tsx',
    reason:
      '入参不同:收两个 ISO 时间戳算差,输出 `12s / 3m 5s / 2h 10m`;shared formatDuration 收「秒」输出 HH:MM:SS',
    reviewBy: '2027-06-30',
  },
  {
    app: 'web',
    name: 'formatRelativeTime',
    file: 'apps/web/src/components/ai/progress-sections/foldable-section.tsx',
    reason:
      '取词来源不同:这里收 i18n 的 t 取词函数(词条文案);shared 版走 Intl.RelativeTimeFormat。合并会改进度条文案语种回退行为',
    reviewBy: '2027-06-30',
  },
  {
    app: 'web',
    name: 'formatFileSize',
    file: 'apps/web/src/config/downloads.config.ts',
    reason:
      '口径不同:空值/负值给 `-`、单位不带空格、最大到 GB;shared 版给 `0 B`、带空格、含 TB。合并会改下载页显示',
    reviewBy: '2027-06-30',
  },
  {
    app: 'web',
    name: 'parseElementPackFrames',
    file: 'apps/web/src/lib/element-pack-history.ts',
    reason:
      '读侧宽容度不同:web 对缺 status 的历史帧归一成 done(老数据不丢);shared 严格丢弃。合并会丢历史帧',
    reviewBy: '2027-06-30',
  },
  {
    app: 'web',
    name: 'formatNumber',
    file: 'apps/web/src/lib/format.ts',
    reason:
      'web 是 Intl 通用展示口径(可传 locale/千分位开关/空值占位);shared utils/format 是业务口径(分转元、中文万/亿、手机号脱敏)。同名不同物,合并会改全站渲染',
    reviewBy: '2027-06-30',
  },
  {
    app: 'web',
    name: 'formatMoney',
    file: 'apps/web/src/lib/format.ts',
    reason:
      'web 版走 Intl currency(带 ¥ 与 locale);shared 版是「千分位+2 位小数」的纯数字串。合并会给不该带符号的位置加 ¥',
    reviewBy: '2027-06-30',
  },
  {
    app: 'web',
    name: 'formatDate',
    file: 'apps/web/src/lib/format.ts',
    reason: 'web 版走 Intl.DateTimeFormat(dateStyle 可选);shared 无同名导出。此处登记防后继者误并',
    reviewBy: '2027-06-30',
  },
  {
    app: 'web',
    name: 'formatRelativeTime',
    file: 'apps/web/src/lib/format.ts',
    reason:
      'web 版走 Intl.RelativeTimeFormat(可传 now 锚点);shared 无同名导出。与 foldable-section 那一份的取词口径也不同',
    reviewBy: '2027-06-30',
  },
  {
    app: 'web',
    name: 'logger',
    file: 'apps/web/src/lib/logger.ts',
    reason:
      '契约不同:web 是变参 + PII 脱敏 + SSR 安全(文件头已写明不消费 shared 的原因);shared 是三参数结构化、默认 error 级',
    reviewBy: '2027-06-30',
  },
  {
    app: 'web',
    name: 'formatDuration',
    file: 'apps/web/src/lib/permission-mode-history.ts',
    reason:
      '口径不同:输出中文「1小时5分钟」(权限模式历史列表);shared 输出 HH:MM:SS。合并会改列表文案',
    reviewBy: '2027-06-30',
  },
  {
    app: 'web',
    name: 'formatRelativeTime',
    file: 'apps/web/src/lib/permission-mode-history.ts',
    reason: '口径不同:「X分钟前」紧凑中文、超 30 天改显日期;shared 走 Intl 且不切日期',
    reviewBy: '2027-06-30',
  },
  {
    app: 'web',
    name: 'formatCompactCount',
    file: 'apps/web/src/lib/stream-telemetry.ts',
    reason: '口径不同:遥测表用 k/M(1.2k / 3.4M),非法值给空串;shared 版用中文 w(1.2w)且非法给 `0`',
    reviewBy: '2027-06-30',
  },

  // ---- A4:2026-12-27 共享层同名不同物登记 ----
  {
    app: 'miniapp-taro',
    name: 'Button',
    file: 'apps/miniapp-taro/src/components/Button.tsx',
    reason: '端内按钮组件（基于设计令牌的 Button 组件）；shared 同名导出是博客内容数据模型类型，语义无关',
    reviewBy: '2027-06-30',
  },
  {
    app: 'web',
    name: 'textareaClass',
    file: 'apps/web/src/lib/edu.ts',
    reason: '基于 shared textareaClass 追加 font-mono 的教育域派生类，不是独立重复实现',
    reviewBy: '2027-06-30',
  },
  {
    app: 'web',
    name: 'MASTER_PINNED_KEYS',
    file: 'apps/web/src/components/master/master-quick-links.ts',
    reason: '投影:值只取 shared 的 MASTER_PINNED_KEYS,这里包成 Set 供 O(1) 判定',
    reviewBy: '2027-06-30',
  },

  // ---- B:合法端内投影(shared 给数据/判据,端内只补图标、样式类或用 Set 包装) ----
  {
    app: 'web',
    name: 'judgeAgentHealth',
    file: 'apps/web/src/components/master/master-agent-health.ts',
    reason: '投影:判据 import 自 shared(judgeShared),端内只补 LEVEL_STYLE 的 Tailwind 色板类名',
    reviewBy: '2027-06-30',
  },
  {
    app: 'web',
    name: 'TERMINAL_RUN_STATUSES',
    file: 'apps/web/src/components/master/my-tasks-api.ts',
    reason: '投影:值只取 shared 的 TERMINAL_RUN_STATUS_VALUES,这里只包成 Set 供 O(1) 判定',
    reviewBy: '2027-06-30',
  },
  {
    app: 'web',
    name: 'DOWNLOAD_PLATFORMS',
    file: 'apps/web/src/config/downloads.config.ts',
    reason:
      '投影:第 4 项平台的名称/图标/包名是下载页专属展示数据,shared 无对应表(shared 只有下载路由判据)',
    reviewBy: '2027-06-30',
  },
  {
    app: 'web',
    name: 'getCapability',
    file: 'apps/web/src/gen-ui/spec/capabilities.ts',
    reason: '投影:数据源是 gen-ui 的组件白名单表(端内规格),shared 同名函数服务的是另一套能力目录',
    reviewBy: '2027-06-30',
  },
  {
    app: 'web',
    name: 'buildLegacyAnswerText',
    file: 'apps/web/src/hooks/use-chat/question-response.ts',
    reason: '投影:薄委托 shared buildLegacyAnswerText + 端内类型窄化(把 unknown 收成 string)',
    reviewBy: '2027-06-30',
  },
  {
    app: 'web',
    name: 'buildPageAssistPrompt',
    file: 'apps/web/src/lib/page-context.ts',
    reason:
      '投影:只把端内 PageContext 映射成 shared 的入参形状,提示词字面量全在 shared(chat/page-assist)',
    reviewBy: '2027-06-30',
  },

  // ---- C:miniapp-taro 冻结(2026-12 用户定案:不再使用小程序端、不再要求回归与维护) ----
  // 存量不动;若将来重启小程序维护,先按端内→shared 逐条转出,不得直接删这些行。
  {
    app: 'miniapp-taro',
    name: 'semanticIconName',
    file: 'apps/miniapp-taro/src/components/LineIcon/semantic-icons.ts',
    reason: '小程序端已按 2026-12 定案冻结(不再维护);重启维护时优先改调 shared',
    reviewBy: '2027-06-30',
  },
  {
    app: 'miniapp-taro',
    name: 'TAB_BAR_GLOW_RADIUS_PX',
    file: 'apps/miniapp-taro/src/constants/tab-bar-metrics.ts',
    reason: '小程序端已按 2026-12 定案冻结(不再维护);重启维护时并入 shared 档位表',
    reviewBy: '2027-06-30',
  },
  {
    app: 'miniapp-taro',
    name: 'readStoredRingtoneId',
    file: 'apps/miniapp-taro/src/lib/notification-ringtone.ts',
    reason: '小程序端已按 2026-12 定案冻结(不再维护)',
    reviewBy: '2027-06-30',
  },
  {
    app: 'miniapp-taro',
    name: 'writeStoredRingtoneId',
    file: 'apps/miniapp-taro/src/lib/notification-ringtone.ts',
    reason: '小程序端已按 2026-12 定案冻结(不再维护)',
    reviewBy: '2027-06-30',
  },
  {
    app: 'miniapp-taro',
    name: 'previewRingtone',
    file: 'apps/miniapp-taro/src/lib/notification-ringtone.ts',
    reason: '小程序端已按 2026-12 定案冻结(不再维护)',
    reviewBy: '2027-06-30',
  },
  {
    app: 'miniapp-taro',
    name: 'THEME_STORAGE_KEY',
    file: 'apps/miniapp-taro/src/lib/theme.ts',
    reason: '小程序端已按 2026-12 定案冻结(不再维护);且键值与其他端不同',
    reviewBy: '2027-06-30',
  },
  {
    app: 'miniapp-taro',
    name: 'dataPayloadOfLine',
    file: 'apps/miniapp-taro/src/lib/tool-approval-frame.ts',
    reason: '小程序端已按 2026-12 定案冻结(不再维护)',
    reviewBy: '2027-06-30',
  },
  {
    app: 'miniapp-taro',
    name: 'ABOUT_VALUES',
    file: 'apps/miniapp-taro/src/pkg-about/about/aboutSections.ts',
    reason: '小程序端已按 2026-12 定案冻结(不再维护)',
    reviewBy: '2027-06-30',
  },
  {
    app: 'miniapp-taro',
    name: 'ABOUT_PLATFORMS',
    file: 'apps/miniapp-taro/src/pkg-about/about/aboutSections.ts',
    reason: '小程序端已按 2026-12 定案冻结(不再维护)',
    reviewBy: '2027-06-30',
  },
  {
    app: 'miniapp-taro',
    name: 'ABOUT_STATS',
    file: 'apps/miniapp-taro/src/pkg-about/about/aboutSections.ts',
    reason: '小程序端已按 2026-12 定案冻结(不再维护)',
    reviewBy: '2027-06-30',
  },
  {
    app: 'miniapp-taro',
    name: 'parseElementPackFrames',
    file: 'apps/miniapp-taro/src/pkg-ai/ai/cards/element-pack-history.ts',
    reason: '小程序端已按 2026-12 定案冻结(不再维护)',
    reviewBy: '2027-06-30',
  },
  {
    app: 'miniapp-taro',
    name: 'ELEMENT_PACK_METADATA_KEY',
    file: 'apps/miniapp-taro/src/pkg-ai/ai/cards/element-pack-history.ts',
    reason: '小程序端已按 2026-12 定案冻结(不再维护)',
    reviewBy: '2027-06-30',
  },
  {
    app: 'miniapp-taro',
    name: 'ELEMENT_PACK_FRAMES_KEY',
    file: 'apps/miniapp-taro/src/pkg-ai/ai/cards/element-pack-history.ts',
    reason: '小程序端已按 2026-12 定案冻结(不再维护)',
    reviewBy: '2027-06-30',
  },
  {
    app: 'miniapp-taro',
    name: 'maskPhone',
    file: 'apps/miniapp-taro/src/pkg-user/user/settings.tsx',
    reason: '小程序端已按 2026-12 定案冻结(不再维护);shared 同能力在 utils/format.formatPhone',
    reviewBy: '2027-06-30',
  },
  {
    app: 'miniapp-taro',
    name: 'getSharePath',
    file: 'apps/miniapp-taro/src/utils/share.ts',
    reason: '小程序端已按 2026-12 定案冻结(不再维护);微信分享路径是小程序专属形态',
    reviewBy: '2027-06-30',
  },
  {
    app: 'miniapp-taro',
    name: 'getShareInfo',
    file: 'apps/miniapp-taro/src/utils/share.ts',
    reason: '小程序端已按 2026-12 定案冻结(不再维护)',
    reviewBy: '2027-06-30',
  },
  {
    app: 'miniapp-taro',
    name: 'getTimelineShareInfo',
    file: 'apps/miniapp-taro/src/utils/share.ts',
    reason: '小程序端已按 2026-12 定案冻结(不再维护)',
    reviewBy: '2027-06-30',
  },
  {
    app: 'miniapp-taro',
    name: 'useSearchHistory',
    file: 'apps/miniapp-taro/src/hooks/use-search-history.ts',
    reason: '小程序端已按 2026-12 定案冻结(不再维护);web 与 RN 两侧已收进 shared 工厂',
    reviewBy: '2027-06-30',
  },
  {
    app: 'web',
    name: 'DANGEROUS_COMMAND_PATTERNS',
    file: 'apps/web/src/components/ai/tool-approval-helpers.ts',
    reason:
      '同名不同物:web 审批卡是命令全文命中的字面片段表(10 条,前端二次确认用);shared 是生成式命令策略正则表,用于分片与后端沙箱。合并会放宽或收紧审批提示',
    reviewBy: '2027-06-30',
  },
  {
    app: 'web',
    name: 'isDangerousCommand',
    file: 'apps/web/src/components/ai/tool-approval-helpers.ts',
    reason:
      '入参与判据不同:web 按 argv 拼接后匹配字面片段表;shared 同名函数匹配另一套命令策略正则。属审批展示专用判据',
    reviewBy: '2027-06-30',
  },
  {
    app: 'web',
    name: 'CAPABILITY_DOMAINS',
    file: 'apps/web/src/components/marketing/home-capability-atlas.ts',
    reason:
      '同名不同物:首页能力图谱是带中文名称/图标/落地页的展示数据;shared types 是开放 API 的能力域字符串联合。数据结构完全不同',
    reviewBy: '2027-06-30',
  },
  {
    app: 'web',
    name: 'truncateText',
    file: 'apps/web/src/lib/agent-task-view.ts',
    reason:
      '薄适配:委托 shared truncateText,但固定开启 collapseWhitespace + reserveEllipsis 并默认 120;调用方依赖该预设,直接换 shared 默认参数会改卡片截断效果',
    reviewBy: '2027-06-30',
  },
  {
    app: 'web',
    name: 'formatDateYmd',
    file: 'apps/web/src/lib/format.ts',
    reason:
      '展示口径不同:web 版走 Intl.DateTimeFormat(跟随 locale,受 locale 影响分隔符);shared 版锁死 YYYY-MM-DD 模板。已有多页测试钉住 locale 形态,合并会改日期显示',
    reviewBy: '2027-06-30',
  },
  {
    app: 'web',
    name: 'formatDateTimeYmdHm',
    file: 'apps/web/src/lib/format.ts',
    reason:
      '展示口径不同:web 版走 Intl(locale + 2-digit)输出;shared 版固定 YYYY-MM-DD HH:mm 模板。合并会改全站日期时间渲染',
    reviewBy: '2027-06-30',
  },
  {
    app: 'web',
    name: 'formatCompactCount',
    file: 'apps/web/src/lib/number-format.ts',
    reason:
      '口径不同:web 版输出固定一位小数的大写 K/M/B/T 且千分位兜底;shared 版是中文万/亿业务口径。单测逐字钉住两套输出,不能合并',
    reviewBy: '2027-06-30',
  },
  {
    app: 'web',
    name: 'formatCompact',
    file: 'apps/web/src/lib/number-format.ts',
    reason:
      '薄适配:委托 shared formatCompact,仅补 web 端 locale 可选默认值(getLocale 读 DOM lang);shared 要求 locale 必传,保留兼容导出',
    reviewBy: '2027-06-30',
  },
  {
    app: 'web',
    name: 'snapshotPlan',
    file: 'apps/web/src/lib/plan-version-history.ts',
    reason:
      '薄适配:委托 shared snapshotPlan,仅补默认轮次标签「第 N 轮」;其余字段完全来自 shared,直接换 shared 会让历史标签变空',
    reviewBy: '2027-06-30',
  },
  {
    app: 'web',
    name: 'shouldRecordVersion',
    file: 'apps/web/src/lib/plan-version-history.ts',
    reason:
      '纯转发薄包装:只为保留 web 既有导出名与类型给页面/测试使用,判据 100% 来自 shared shouldRecordVersionCore',
    reviewBy: '2027-06-30',
  },
  {
    app: 'web',
    name: 'appendVersion',
    file: 'apps/web/src/lib/plan-version-history.ts',
    reason: '纯转发薄包装:委托 shared appendVersionCore 判据,保留 web 既有导出名给计划页与测试使用',
    reviewBy: '2027-06-30',
  },
  {
    app: 'web',
    name: 'diffPlanVersions',
    file: 'apps/web/src/lib/plan-version-history.ts',
    reason:
      '展示层包装:diff 核心算法来自 shared diffPlanVersionsCore,web 只把 change.fields 映射成中文 detail 文案',
    reviewBy: '2027-06-30',
  },
]

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/

/**
 * 白名单命中判定(纯函数,now 可注入 ⇒ 镜像测试能构造"到期前/到期后/形态坏"三态)。
 * 未登记 / 已过期 / 形态坏(reason 空或 reviewBy 非 ISO)⇒ 一律不豁免(fail-closed)。
 */
function isWhitelisted(whitelist, appName, exportName, now = new Date(), file = null) {
  // 条目若带 file 就只对该文件生效(同名函数在不同文件里口径可能不同,一处登记不得顺带免掉别处);
  // 不带 file 的是 hook 维旧条目,仍按「端+名」整端命中。
  const entry = whitelist.find(
    (e) =>
      e &&
      e.app === appName &&
      e.name === exportName &&
      (!e.file || (file != null && e.file === file)),
  )
  if (!entry) return false
  if (!entry.reason || !ISO_DATE_RE.test(String(entry.reviewBy))) return false
  return String(entry.reviewBy) >= localDayKey(now)
}

// ===== re-export wrapper 检测标识 =====
const RE_EXPORT_INDICATORS = [
  "from '@ihui/shared",
  'from "@ihui/shared',
  'export * from',
  'createUse', // 工厂模式
  'createAuth',
  'createTheme',
  'createAsyncStorage',
  'createSyncTransport',
]

// ===== 端内 export 句式(与旧实现逐字一致) =====
const APP_EXPORT_PATTERNS = [
  /export\s+function\s+(use[A-Z]\w*)/g,
  /export\s+const\s+(use[A-Z]\w*)\s*[:=]/g,
]

/**
 * 加固维度(G-880 判据③,2026-10-23 立):旧判据只认 `use[A-Z]` 且名逐字相等,
 * 非 hook 的同名重实现(formatDate / formatDuration / redactUrl …)整族看不见。
 * 现收全量 function/const 导出,与 collectUtilExports(shared 侧 function/const)比对;
 * `use[A-Z]` 名归 hook 维(旧阻断档),其余归 util 维(**存量棘轮**:实测 HEAD 存量非 0,
 * 全量档只报数,--staged 只拦本次提交新增行,绝不因存量恒红)。
 */
const HOOK_NAME_RE = /^use[A-Z]/
/**
 * 保留标记名:AGENTS §22c/§22d **强制**每个判据源脚本/纯 lib 都 `export const __test__`,
 * 镜像测试靠它 import 源判据(禁复制)。它因此是全仓同名的机械标记,不承载功能语义 ——
 * 按"导出名同名"比对时若不摘掉它,任何新增端内 lib 只要守规约导出 `__test__` 就必被这条
 * util 维命中(实测 2026-11-04:小程序/RN 考勤两枚新 lib 因此判红,而"修法"是叫测试复制判据)。
 * 只豁免这一枚具名标记,其余同名照计(镜像测试 S11 带正向对照,豁免不外溢)。
 */
const RESERVED_MIRROR_MARKERS = new Set(['__test__'])
const APP_UTIL_EXPORT_PATTERNS = [
  /export\s+function\s+([A-Za-z_$][\w$]*)/g,
  /export\s+const\s+([A-Za-z_$][\w$]*)\s*[:=]/g,
]

const APPS = ['web', 'mobile-rn', 'miniapp-taro', 'extension', 'cli']
/** 端内扫描剪枝(与旧 walk 同名同序) */
const APP_EXCLUDED_DIRS = ['node_modules', '.next', 'dist', '__tests__', 'tests']

/** 路径 → 端名(只认 `apps/<APPS>/src/` 前缀;不在射程内返回 null) */
function appOf(rel) {
  const m = /^apps\/([^/]+)\/src\//.exec(rel)
  return m && APPS.includes(m[1]) ? m[1] : null
}

/** 端内候选:apps/<端>/src 下的 .ts/.tsx,排除测试文件与构建/夹具目录(同旧 walk 口径) */
function isAppCandidate(rel) {
  const parts = rel.split('/')
  const base = parts[parts.length - 1] ?? ''
  if (!/\.(ts|tsx)$/.test(base)) return false
  if (base.includes('.test.') || base.includes('.spec.')) return false
  return !parts.some((p) => APP_EXCLUDED_DIRS.includes(p))
}

/**
 * 单文件判定(判据本体):
 *   ① re-export wrapper(命中 indicator 且 < 50 行)⇒ 放过;
 *   ② export 名不在 shared 比对集里 ⇒ 放过(hook 维对全量 sharedExports,util 维只对 function/const);
 *   ②' 保留标记名(RESERVED_MIRROR_MARKERS,现只有 §22c 强制的 `__test__`)⇒ 放过,不参与同名比对;
 *   ③ 白名单登记**且未过期** ⇒ 放过(到期/形态坏不再豁免,照计违规);
 *   ④ export 那一行自带 `from ` ⇒ 是 re-export,放过;
 *   ⑤ 其余 ⇒ 违规,带 dimension('hook' 旧阻断档 / 'util' 加固棘轮档)。
 * @returns {{appName:string,file:string,exportName:string,sharedLocation:string,line:number,dimension:'hook'|'util'}[]}
 */
function judgeAppSource(
  rel,
  content,
  sharedExports,
  sharedUtilExports,
  whitelist = WHITELIST,
  now = new Date(),
) {
  const appName = appOf(rel)
  if (!appName) return []
  const violations = []
  // 跳过 re-export wrapper(内容主要是 from '@ihui/shared')
  const isReExport = RE_EXPORT_INDICATORS.some((indicator) => content.includes(indicator))
  // 进一步检查:如果文件 < 50 行且包含 re-export indicator,肯定是 wrapper
  const lineCount = content.split('\n').length
  if (isReExport && lineCount < 50) return violations

  const dims = [
    { dimension: 'hook', patterns: APP_EXPORT_PATTERNS, set: sharedExports },
    { dimension: 'util', patterns: APP_UTIL_EXPORT_PATTERNS, set: sharedUtilExports },
  ]
  for (const { dimension, patterns, set } of dims) {
    for (const pattern of patterns) {
      pattern.lastIndex = 0
      let match
      while ((match = pattern.exec(content)) !== null) {
        const exportName = match[1]
        // 保留标记名不参与"同名重实现"比对(§22c 强制导出,全仓同名是构造性事实,不是重复实现)
        if (RESERVED_MIRROR_MARKERS.has(exportName)) continue
        // 维度分流:use[A-Z] 名归 hook 维,util 维不重复计同一命中
        if (dimension === 'util' && HOOK_NAME_RE.test(exportName)) continue
        if (!set.has(exportName)) continue
        // 白名单跳过(已登记且未到期;到期/形态坏 ⇒ 不豁免,照计违规)
        if (isWhitelisted(whitelist, appName, exportName, now, rel)) continue
        // 确认不是 re-export:单行与多行的 `export { ... } from '...'` 都要放过。
        // (多行转出曾被逐条读成"端内独立实现",是 2026-12-15 之前最集中的假阳性来源:
        //  同一份 shared 实现被 3 个文件转出,门却报了 22 处"重复")
        const span = content.slice(match.index, match.index + 1200)
        const braceAt = span.indexOf('}')
        const head = braceAt >= 0 ? span.slice(0, braceAt + 1) : span
        const afterBrace = braceAt >= 0 ? span.slice(braceAt, braceAt + 80) : ''
        const isBracedReExport =
          /^export\s+(type\s+)?\{/.test(span) &&
          (head.includes('from ') || afterBrace.includes('from '))
        if (isBracedReExport) continue
        const lineStart = content.lastIndexOf('\n', match.index) + 1
        const lineEnd = content.indexOf('\n', match.index)
        const exportLine = content.slice(lineStart, lineEnd > 0 ? lineEnd : undefined)
        if (exportLine.includes('from ')) continue
        violations.push({
          appName,
          file: rel,
          exportName,
          sharedLocation: set.get(exportName),
          line: content.slice(0, match.index).split('\n').length,
          dimension,
        })
      }
    }
  }
  return violations
}

/**
 * 取样 + 判定。清单与正文取自**同一个**被审面(AGENTS §0.4);任一侧枚举到 0 ⇒ `Undetermined`
 * (调用方折成 exit 2),不把"没扫到"读成"没重复"。
 */
function analyze({ root = ROOT, face = 'head' } = {}) {
  const sharedFiles = listFaceFiles(root, face, { paths: SHARED_ROOTS }).filter(isSharedCandidate)
  if (sharedFiles.length === 0) {
    throw new Undetermined(
      `被审面 ${face} 在 ${SHARED_ROOTS.join(' / ')} 下枚举到 0 个 .ts/.tsx 文件 ⇒ 无法判定(不冒红也不记绿)`,
    )
  }
  const sharedSrc = readSources(root, face, sharedFiles)
  const sharedSources = sharedFiles.map((rel) => ({ rel, text: sharedSrc.texts.get(rel) ?? '' }))
  const sharedExports = collectExports(sharedSources)
  const sharedUtilExports = collectUtilExports(sharedSources)

  const appFiles = listFaceFiles(root, face, { paths: APPS.map((a) => `apps/${a}/src`) })
    .filter((rel) => appOf(rel) !== null)
    .filter(isAppCandidate)
  if (appFiles.length === 0) {
    throw new Undetermined(
      `被审面 ${face} 在 ${APPS.length} 个 apps/*/src 下枚举到 0 个 .ts/.tsx 文件 ⇒ 无法判定(不冒红也不记绿)`,
    )
  }
  const appSrc = readSources(root, face, appFiles)
  // util 加固维度的棘轮基线(§0.5/§12e):staged 档拿"本次提交新增行"做差,
  // 命中行不在新增集 ⇒ 属存量,只报数;全量档(HEAD/worktree)无新增集 ⇒ util 全记存量。
  const added = face === 'staged' ? addedLineNumbers(root) : null
  const violations = [] // 阻断集:hook 维(旧口径,判整面)+ staged 档"本次新增行"上的 util 命中
  const utilStock = [] // 棘轮存量集:只报数不阻断
  for (const rel of appFiles) {
    if (!appSrc.texts.has(rel)) continue // 只有 worktree 档会缺(并发删除),不得判空串
    for (const v of judgeAppSource(rel, appSrc.texts.get(rel), sharedExports, sharedUtilExports)) {
      const isNewLine = !!added && !!added.get(rel) && added.get(rel).has(v.line)
      if (v.dimension === 'util' && !isNewLine) utilStock.push(v)
      else violations.push(v)
    }
  }
  return {
    face,
    sharedFiles: sharedFiles.length,
    appFiles: appFiles.length,
    violations,
    utilStock,
  }
}

/** ===== S3 共享层平台纯度(2026-11-06 追加;独立判定维,不与门 291 文案/299 复制页/218 配色混用)=====
 * 共享层(web/RN/小程序三方都 import 的 features/components)不得出现平台专属写法:
 * 裸 `rpx` 字面量、内联 `var(--)`、`hoverClass`、以及 `className` 直接落盘。
 * 设计稿裁定:平台专属资产(仅一端消费)可保留,但必须在台账登记 consumption 证据,
 * 不硬改成"看起来纯"再回头在消费端打补丁。存量按文件计数棘轮:只降不升。
 *
 * 判据与台账读写全部下沉 `lib/shared-layer-purity.mjs`:本门既有形状锁要求门内零 `readFileSync`
 * (取材只走 face-reader/face-scan 同一被审面),且纯判定可被单测直接调用。此处只留编排。
 */

function emitPurityLedger(face) {
  let files
  try {
    files = listFaceFiles(ROOT, face, { paths: PURITY_ROOTS })
      .map((p) => String(p).replace(/\\/g, '/'))
      .filter((r) => /\.(tsx|ts)$/.test(r) && !/\.test\.[tj]sx?$/.test(r))
  } catch (e) {
    console.error(`❌ 未判定:取不到被审面(${e?.message ?? e})`)
    return 2
  }
  let texts
  try {
    texts = readSources(ROOT, face, files).texts
  } catch (e) {
    console.error(`❌ 未判定:取不到正文(${e?.message ?? e})`)
    return 2
  }
  const prev = readPurityLedger(ROOT)
  const rows = []
  for (const f of files) {
    const counts = platformPurityCounts(texts.get(f) ?? '')
    if (!Object.values(counts).some((n) => n > 0)) continue
    const old = prev.ok ? prev.ledger[f] : null
    const line = firstSignalLine(texts.get(f) ?? '')
    if (old?.kind === 'platform-asset') {
      // 平台专属资产的 consumption 证据是人写的,重固化只更新计数,不改证据
      rows.push({ ...old, counts })
      continue
    }
    rows.push({
      file: f,
      kind: 'legacy-ratchet',
      owner: 'cross-end-style',
      expires: '2027-06-30',
      evidence: [`${f}:${line}`],
      why: '存量登记(共享层平台杂质):待按平台专属资产处置或纯化;新增/上调由门 S3 拦截',
      counts,
    })
  }
  writePurityLedger(ROOT, rows)
  console.log(`已固化共享层平台纯度台账:${rows.length} 个文件(含四信号计数)`)
  return 0
}

async function platformPurityMain({ argv, face }) {
  let files
  try {
    files = listFaceFiles(ROOT, face, { paths: PURITY_ROOTS })
      .map((p) => String(p).replace(/\\/g, '/'))
      .filter((r) => /\.(tsx|ts)$/.test(r) && !/\.test\.[tj]sx?$/.test(r))
  } catch (e) {
    console.error(`❌ 未判定:取不到共享层文件清单(${e?.message ?? e})`)
    return 2
  }
  if (files.length === 0) {
    console.error('❌ 未判定:共享层枚举到 0 个文件(不记绿)')
    return 2
  }
  let texts
  try {
    texts = readSources(ROOT, face, files).texts
  } catch (e) {
    console.error(`❌ 未判定:取不到共享层正文(${e?.message ?? e})`)
    return 2
  }
  const countsByFile = {}
  for (const f of files) {
    const c = platformPurityCounts(texts.get(f) ?? '')
    if (Object.values(c).some((n) => n > 0)) countsByFile[f] = c
  }
  const read = readPurityLedger(ROOT)
  if (!read.ok) {
    console.error(`❌ 未判定:${read.why}`)
    return 2
  }
  const judged = judgePlatformPurity({ countsByFile, ledger: read.ledger })
  const out = { face, scanned: files.length, hitFiles: Object.keys(countsByFile).length, ...judged }
  if (argv.includes('--json')) {
    console.log(JSON.stringify(out, null, 2))
  } else {
    console.log(
      `S3 共享层平台纯度:扫描 ${files.length} 文件,命中 ${Object.keys(countsByFile).length} 文件,台账 ${Object.keys(read.ledger).length} 条`,
    )
    for (const v of judged.violations) {
      const tail =
        v.type === 'increase'
          ? `${v.signal} ${v.base} → ${v.now}`
          : v.type === 'expired'
            ? `台账到期 ${v.expires ?? '(缺)'}`
            : '未在台账登记'
      console.error(`  ❌ ${v.file} — ${tail}`)
    }
    for (const r of judged.rot) console.log(`  · 可回收台账 ${r.file}(当前已无信号,不阻断)`)
  }
  return judged.state === 'violated' ? 1 : 0
}

/** CLI 主流程。**返回退出码**而不是 process.exit —— 测试 import 不得打死宿主(§22d)。 */
async function main(argv = process.argv.slice(2)) {
  if (argv.includes('--help')) {
    console.log(HELP_TEXT)
    return 0
  }
  const picked = faceFromArgvOf(argv, { def: 'head' })
  if (picked.error) {
    console.error(`❌ ${picked.error}`)
    return 2
  }
  const { face } = picked
  try {
    assertRepoRoot(ROOT, '共享层重复检测')
  } catch (e) {
    console.error(`❌ 无法判定:${e?.message ?? e}`)
    return 2
  }
  if (argv.includes('--emit-purity-ledger')) return emitPurityLedger(face)
  if (argv.includes('--platform-purity')) return platformPurityMain({ argv, face })
  let result
  try {
    result = analyze({ root: ROOT, face })
  } catch (e) {
    console.error(`❌ 无法判定:${e?.message ?? e}`)
    return 2
  }

  const { violations, utilStock } = result
  if (utilStock.length > 0) {
    console.log(
      `🔎 加固维度(非 hook 同名 util)存量 ${utilStock.length} 处 — 棘轮档:全量面只报数不阻断,--staged 只拦本次提交新增行`,
    )
    for (const v of utilStock.slice(0, 10)) {
      console.log(
        `  ${v.appName}/${v.file}:${v.line} — export ${v.exportName}() 与 shared/${v.sharedLocation} 同名`,
      )
    }
    if (utilStock.length > 10)
      console.log(`  …另 ${utilStock.length - 10} 处从略(全量清单见 --worktree 人工档)`)
    console.log('')
  }
  if (violations.length === 0) {
    console.log('✅ 共享层重复检测通过:未发现端内独立实现 shared 已提供的 hook/util')
    return 0
  }
  console.error(`❌ 发现 ${violations.length} 处端内重复实现 shared hook/util:`)
  for (const v of violations) {
    console.error(
      `  ${v.appName}/${v.file}:${v.line} — export ${v.exportName}() 与 shared/${v.sharedLocation} 重复`,
    )
  }
  console.error(
    '\n修复:删除端内实现,改为 import { ' + violations[0].exportName + ' } from "@ihui/shared"',
  )
  return 1
}

// §22d:模块加载不得触发主流程(镜像测试 import 判据就是这个姿势)。
const isDirectRun = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href
if (isDirectRun) {
  main()
    .then((code) => process.exit(code))
    .catch((e) => {
      console.error(`❌ ${e?.message ?? e}\n${e?.stack ?? ''}`)
      process.exit(2)
    })
}

export const __test__ = {
  appOf,
  isAppCandidate,
  isSharedCandidate,
  collectExports,
  collectUtilExports,
  isWhitelisted,
  judgeAppSource,
  analyze,
  main,
  SHARED_ROOTS,
  SHARED_EXPORT_PATTERNS,
  RE_EXPORT_INDICATORS,
  APP_EXPORT_PATTERNS,
  APP_UTIL_EXPORT_PATTERNS,
  HOOK_NAME_RE,
  RESERVED_MIRROR_MARKERS,
  ISO_DATE_RE,
  APPS,
  APP_EXCLUDED_DIRS,
  WHITELIST,
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
