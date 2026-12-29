#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/* eslint-disable no-console -- 守门脚本为 CLI 工具,需 console 输出诊断信息 */
/**
 * i18n 死 key 审计器公共函数(2026-07-26 立)
 *
 * 抽出 scripts/scan-dead-i18n-keys.mjs 中的核心逻辑,
 * 供 4 端独立扫描脚本(extension / mobile-rn / desktop / miniapp-taro)
 * 与 web 兼容入口(scan-dead-i18n-keys.mjs)复用,避免 5 份代码复制。
 *
 * 不直接运行,仅供其他脚本 import:
 *
 *   import { main as runScan } from './_i18n-scan-helpers.mjs'
 *   const code = runScan({
 *     name: 'extension',
 *     messagesPath: 'packages/i18n/messages/extension/zh-CN.json',
 *     scanTargets: ['apps/extension/entrypoints', 'apps/extension/src'],
 *     outputPattern: '.ihui-agent/tmp/i18n-extension-dead-keys-{date}.md',
 *   })
 *   process.exit(code)
 *
 * 死 key 判定:zh-CN.json 存在 + 代码无静态 t('key') 引用 + 不在任何 useTranslations/getTranslations namespace 下 = 死 key
 * 翻译不完整:5 语言任一缺该 key(不计入死 key,单列)
 * 动态 key:t(`prefix.${var}`) 模板字符串不算静态引用,会列在"动态 key 提示"段
 * 契约键出口:scripts/i18n-contract-keys.json —— 跨端词包契约键 / 被测试钉住的形状键在此声明,
 *          依据逐条按 HEAD 核验(见 CONTRACT_FILE_REL 处注释);它只免除"死键"一项,不影响其他判据
 *
 * 判定面(2026-09-28 立,2026-10-16 收口到 AGENTS §0.4 三面口径,与守门 70/118 同律):
 *   - 缺省 / `face:'head'` ⇒ **HEAD blob**:清单经 `git ls-tree -r HEAD` 枚举,内容经一次
 *     `cat-file --batch` 读满(`HEAD:<rel>` 规格)—— 清单与内容**同面同轮**。全量档判提交真正
 *     带上的那一份,共享工作树上别人未提交的磁盘改动(含"HEAD 已删而盘上仍留一份等字节副本"
 *     这种残留)一律不参与判定。2026-10-16 实测:磁盘档把 miniapp-taro 一枚孤儿键判成绿,而 CI
 *     在干净检出判红 —— 差的就是那 4 份已随 `a86e4cc821` 摘除、盘上却没被刷掉的组件残留。
 *   - `face:'staged'` ⇒ **索引 blob**:同一套装配,规格换成 `:<rel>`(清单 = `git ls-files -z`)。
 *     提交链门禁档:并行会话未暂存的半编辑态结构上进不了索引,所以判不红本次提交(立项成因:本步
 *     作为批外 blocking 曾因他人未提交的 apps/web/app/status/page.tsx 红过,各会话唯一出路是
 *     --no-verify,一次绕过约等于链上全部守门作废,AGENTS §12e/§12f)。
 *   - `face:'worktree'` ⇒ **工作树磁盘**:人工逃生舱,只用于"我就是要看盘上现在什么样"。
 *   两面旗同给 ⇒ 由入口 exit 2(判据互斥)。任何 git 面取不到 ⇒ **exit 2 未判定**并点名原因,
 *   **不回退磁盘**、不记通过;枚举到 0 个可扫源码同样判死不记绿。
 *
 * 跳过条件:
 *   - messagesPath 不存在(messages 目录缺失,如 desktop 端;git 面 = 不在该面上)
 *   - scanTargets 为空数组(端无 JS 代码,如 desktop 端)
 *   两种情况都直接 exit 0,不计入死 key。
 */
import fs from 'node:fs'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { resolveGitBin } from './lib/gitdir.mjs'
// 判定面取材的唯一出口(守门 118 的 loose/half-wired 收口):绝对 git + safe.directory +
// stdio[0]=pipe + 一次 cat-file --batch 读完整批 + 取不到抛 Undetermined,由调用方折成 exit 2。
import { Undetermined, catBatch, gitRaw, assertRepoRoot } from './lib/face-reader.mjs'
// G-167 ②(2026-10-19):流键提取与门 2 共用同一份派生(唯一入口 lib/i18n-key-flow.mjs)。
// 死键族原先只有正则表,"键先存进 state、再由 t(reader) 取用"的形态在它眼里等于没人用。
import { flowKeysOf } from './lib/i18n-key-flow.mjs'
import { makeStagedHeadSpecResolver } from './lib/face-rel-paths.mjs'

// 磁盘档(缺省全量)沿用进程 cwd —— 这是既有 CLI 契约:5 份端内测试套件的夹具靠
// `process.chdir(tmpDir)` + dynamic import 在**进程内**调 main(),改默认值会整批打爆它们
// (迁移属另票)。统一入口 scripts/scan-dead-i18n-keys.mjs 的默认根已改由脚本自身位置推导,
// 且 main(opts) 接受显式 opts.root —— 提交链与镜像测试一律走显式 root,不依赖 cwd。
const ROOT = process.cwd()
export const LOCALES = ['zh-CN', 'en', 'ja', 'ko', 'zh-TW']
const EXCLUDE_DIRS = new Set([
  'node_modules',
  '.next',
  '.git',
  'dist',
  'build',
  // 2026-12-24 体检 9.33：不按目录名全局排除 coverage —— 源码目录 apps/web/src/components/connectors/coverage
  // 是真实连接器覆盖面板组件，此前被误当测试覆盖率输出目录跳过，导致 coveragePanel.* 63 个活键被判死。
  '__tests__',
  'tests',
  'test',
  '__mocks__',
  'fixtures',
])
const EXCLUDE_FILE_PATTERNS = [
  /\.test\.(ts|tsx)$/,
  /\.spec\.(ts|tsx)$/,
  /\.d\.ts$/,
  // 只排除 i18n locale 资源目录(packages/i18n/messages/**)本身,避免把 JSON 当代码扫。
  // 2026-09-10 修复(跨平台漏扫 bug):原为 /messages\//,只匹配正斜杠 →
  //   · Linux(CI):任何含 `messages/` 的路径都被整段排除,误伤业务路由
  //     apps/web/app/(main)/messages/**(内含 useTranslations('privateMessages') 的
  //     PageClient.tsx),导致 11 个 privateMessages.* 被误判为死 key;
  //   · Windows(path.join 产出反斜杠):`messages\` 不匹配 → 该目录照常扫描,
  //     于是同一提交本地 0 死 key / CI 11 死 key,结果不一致。
  //   现精确锚定 i18n 资源目录,并在 walkDir 中把路径归一化为 `/` 后再匹配(平台无关)。
  /(?:^|\/)packages\/i18n\/messages\//,
]

// 静态 t('key') / t("key") - 全路径点分命名空间
// 2026-07-26 增强:支持 t('key', { args }) / t('key', count) 带参数调用形式(原正则要求引号后紧跟 `)`,导致带参数时漏报)
// 新增 `(?:,[^)]*)?` 可选组:逗号 + 非 `)` 字符序列(到第一个 `)` 前,可跨嵌套 `(`),保证向后兼容(无参数形式仍命中)
// 注:`[^)]*` 不能跨 `)`,所以 `t('a.b', { x: foo(y) })` 匹配到 `t('a.b', { x: foo(y)` 即停,捕获组 1 = 'a.b' 正确
// 2026-07-26 二次增强:识别 tt('key', fallback) 多参数调用(miniapp-taro/mobile-rn 普遍使用 const tt = (k, fb) => ... fallback wrapper)
// 原 `\bt\(` 只匹配单字母 t,导致 miniapp-taro 1230 个 tt() 调用全部漏识别,1244 死 key 中 1227 个为误判
// 2026-07-26 三次增强:scanCode 改为整文件级匹配(配合 stripComments),支持多行 tt/t 调用
// 背景:miniapp-taro 普遍存在 `tt('a.b', '默认值', {\n  n: x,\n})` 跨多行调用,按行扫描时第一行没有 `)`,
// `[^)]*\)` 整体匹配失败,导致 course.nextLesson / exam.result.rankValue / member.coupon.thresholdText /
// member.couponList.thresholdText 4 个 key 被误判为死 key。`[^)]*` 字符类天然跨行(不依赖 `.`),整文件级匹配可命中。
// 2026-07-26 四次增强:简化正则,只匹配到引号结束,不要求 `)` 闭合
// 背景:嵌套调用 `t('a.b', { title: ... || t('course.startLearning') })` 中,`[^)]*\)` 整体匹配会消费内层 `)`,
// 导致内层 key 漏识别(course.startLearning 即此种场景,在 course/detail.tsx:247)。
// 简化为只匹配 key 部分 `t('a.b'`,允许嵌套调用内层也被识别。配合 stripComments 剥离注释避免假引用。
// 注:简化后 false positive 风险低 — 字符串字面量里 `t('a.b.c')` 形式极罕见,且 i18n key 不含特殊字符。
// 历史追溯:此前所有现有测试(单参/多参/嵌套对象/同行多调用)在简化后仍 pass,行为一致。
export const STATIC_T_RE =
  /\b(?:t|tt|tr)\(\s*['"`]([a-zA-Z][a-zA-Z0-9_]*(?:\.[a-zA-Z0-9_-]+)+)['"`]/g
// 2026-07-26 新增:tList('key') 字符串数组辅助函数识别
// 背景:miniapp-taro useI18n() 返回 tList 函数,用于读取字符串数组(appPermission.names/descs, course.ratingLabels 等),
// 普遍存在于 about/app-permission、ai/chat、ai/image、course/detail、plaza/set-need、vip/upgrade、study/publish 等页面。
// 原扫描器仅识别 t/tt,漏识别 tList,导致 16 个 key 被误判为死 key。
// 2026-07-26 四次增强(与 STATIC_T_RE 同步):简化正则,只匹配到引号结束,不要求 `)` 闭合,
// 支持嵌套调用 `tList('a.b', { x: tList('inner') })` 中内层 key 也被识别。
export const TLIST_RE = /\btList\s*\(\s*['"`]([a-zA-Z][a-zA-Z0-9_]*(?:\.[a-zA-Z0-9_-]+)+)['"`]/g
// 动态 t(`prefix.${var}`) - 仅提示用
// 2026-09-23 与 STATIC_T_RE / TLIST_RE 的"四次增强"对齐:不再要求 `)` 闭合。
// 原尾部 `\s*\)` 让 `t(\`chat.${key}\`, values)`(带 values 实参)整条不命中 ⇒ 该前缀既不记为动态提示、
// 又不算静态引用,旗下键被误判死 key(extension 侧 `chat.injection*` 7 枚即此因,实测 dynamicHits=0 是最小复现)。
// 2026-10-18 五次增强:别名集与 STATIC_T_RE 对齐为 `(?:t|tt|tr)` —— 此前同一文件里静态档认 tt/tr、动态档只认 t。
// 现场:miniapp-taro 的 tt(`ai.businessForms.fields.${field.key}`, field.key)(BusinessFormCard.tsx,
// 该文件另有 tt(`ai.businessForms.${formFieldErrorKey(fieldError)}`) 并自带注释「前缀只接到 businessForms
// 命名空间一层」)整条不命中 ⇒ 前缀进不了 usedNamespaces ⇒ 旗下 16 枚键全被判死。
// 逐键核验(HEAD 面):16/16 有动态拼接消费点、0 枚有字面引用 ⇒ 红的不是语言包,是这把尺子的前提。
// 反向自证:把别名集摘回 `\bt\(`,这 16 枚当场翻红;镜像用例 scripts/tests/i18n-scan-helpers.test.mjs 同批成对。
export const DYNAMIC_T_RE = /\b(?:t|tt|tr)\(\s*['"`]([^'"`]*\$\{[^'"`]+}[^'"`]*)['"`]/g
/**
 * 动态模板的静态前缀:`ai.businessForms.fields.${field.key}` → `ai.businessForms.fields`;无点分前缀 → null。
 * 逐行档与整文件档共用这一份(§0.6 单一真相源 —— 两把尺子不同形时,补的那一半永远和原的一半不一致)。
 */
export function dynamicPrefixOf(captured) {
  const dollar = captured.indexOf('${')
  if (dollar <= 0) return null
  const raw = captured.slice(0, dollar)
  // 完整段前缀 `order.status.${x}` → `order.status`
  if (/^[a-zA-Z0-9_-]+(?:\.[a-zA-Z0-9_-]+)*\.$/.test(raw)) return raw.slice(0, -1)
  // 末段只拼了一部分:`devices.diffStatus_${x}` / `byok.step${x}`
  // 前者保留到下划线边界;后者无法知道拼到哪一位,退回父命名空间。
  if (/^[a-zA-Z0-9_-]+(?:\.[a-zA-Z0-9_-]+)*\.?[a-zA-Z0-9_-]+[_-]$/.test(raw)) {
    return raw.replace(/\.$/, '')
  }
  const parent = /^([a-zA-Z0-9_-]+(?:\.[a-zA-Z0-9_-]+)*)\.[a-zA-Z0-9_-]+$/.exec(raw)
  return parent ? parent[1] : null
}
// useTranslations('namespace') / getTranslations('namespace') - 命名空间下所有 key 视为潜在引用(启发式)
// 2026-07-26 增强:getTranslations 是 next-intl/server 在 server component 使用的 API(等价于 useTranslations),
// subagent-D commit 5ebb17915 仅识别 useTranslations 模式,导致 server component 引用 namespace 被误判为死 key。
export const USE_T_RE =
  /\b(?:useTranslations|getTranslations)\s*\(\s*['"`]([a-zA-Z][a-zA-Z0-9_.\-]*)['"`]\s*\)/g
// 2026-08-02 新增:无参数 useTranslations() / getTranslations() 调用检测(根命名空间)
// 背景:AdminNav.tsx L964 useTranslations()(无参数)+ L1081 t('title') 引用根级别 title,
// 原 USE_T_RE 只匹配带参数调用,漏判无参数形式,导致根级别 title 被误判为死 key(真实事故 2026-08-02)。
// 无参数 useTranslations() 返回根级别 t 函数,t('key') 引用根级别 key(不含点的单段 key)。
// 修复:检测到无参数调用时,启用 STATIC_T_ROOT_RE 扫描单段 key,加入 staticRefs。
export const USE_T_NO_ARG_RE = /\b(?:useTranslations|getTranslations)\s*\(\s*\)/g
// 2026-08-02 新增:单段 key 扫描 t('key') / tt('key') — 不含点,根级别引用
// 仅在文件含无参数 useTranslations() 时启用,避免误报(误报风险低:useTranslations 是 next-intl API)
// 正则说明:[a-zA-Z][a-zA-Z0-9_]* 不含点,引号后紧跟 ) 或 ,(与 STATIC_T_RE 的多段 key 互补)
export const STATIC_T_ROOT_RE = /\b(?:t|tt|tr)\(\s*['"`]([a-zA-Z][a-zA-Z0-9_-]*)['"`]\s*(?:\)|,)/g
// 备用:i18n.t / getFixedT 链式调用
export const I18N_T_RE =
  /\b(?:i18n\.t|getFixedT|useTranslations)\s*\(\s*['"`]?[a-zA-Z-]*['"`]?\s*\)\s*\(\s*['"`]([a-zA-Z][a-zA-Z0-9_]*(?:\.[a-zA-Z0-9_-]+)+)['"`]/g
// JSX prop 字面量: <Xxx namespace="literal" />
export const JSX_PROP_NS_RE = /\bnamespace\s*=\s*['"`]([a-zA-Z][a-zA-Z0-9_.\-]*)['"`]/g
// TypeScript 联合类型字面量: namespace?: 'a' | 'b'
export const UNION_TYPE_NS_RE =
  /\bnamespace\s*\??\s*:\s*['"`]([a-zA-Z][a-zA-Z0-9_.\-]*)['"`](\s*\|\s*['"`]([a-zA-Z][a-zA-Z0-9_.\-]*)['"`])*/g
// 属性赋值全路径 i18n key:nameKey/titleKey/labelKey/descriptionKey/textKey/i18nKey/descKey: 'a.b.c'
// 2026-07-26 增强:识别 { nameKey: 'design.responsive.deviceMobilePortrait' } 等属性赋值形式的全路径 i18n key 引用
// 原扫描器仅识别 t('a.b.c') / useTranslations('ns') 模式,漏识别属性赋值形式,
// 导致 design.responsive.device* 6 个 key(在 responsive-devices.ts 中以 nameKey 属性赋值引用)被误判为死 key。
// 限定:值必须含至少 1 个点(多段全路径),避免误命中 nameKey: 'kouzi' 等单段相对引用(运行时解析,非静态全路径)。
// 2026-07-26 二次增强:PROP_KEY_RE 白名单新增 i18nKey
// 背景:miniapp-taro custom-tab-bar/index.tsx 用 `i18nKey: 'nav.community'` / `i18nKey: 'nav.profile'` 引用 tab 标签,
// 原白名单(name/title/label/description/text)漏识别 i18nKey,导致 nav.community / nav.profile 2 个 key 被误判为死 key。
// 2026-07-26 三次增强:PROP_KEY_RE 白名单新增 desc
// 背景:extension 端 MeAppsPage.tsx 用 `descKey: 'apps.favoritesDesc'` 等对象字面量赋值引用 apps.*Desc 描述文案,
// 原白名单(name/title/label/description/text/i18n)漏识别 desc,导致 extension 42 个 apps.*Desc 死 key 误判。
// 属性名白名单:name/title/label/description/text/i18n/desc/value + Key 后缀(常见 i18n 相关属性命名约定)
// 2026-12-24 增补 value:关于页统计项 valueKey 与 ICP 备案 valueKey 均由 t(row.valueKey) 消费,原白名单漏识别。
export const PROP_KEY_RE =
  /\b(?:name|title|label|description|text|i18n|desc|value)Key\s*:\s*['"`]([a-zA-Z][a-zA-Z0-9_]*(?:\.[a-zA-Z0-9_-]+)+)['"`]/g
// JSX prop 字面量:titleKey="a.b.c" / descKey="a.b.c"(2026-07-26 三次增强新增)
// 背景:extension 端 SidepanelApp.tsx / AIAppsPage.tsx 等通过 <XxxPage titleKey="apps.aiTitle" /> JSX prop 形式引用,
// 原 PROP_KEY_RE 只识别 `titleKey:`(对象字面量赋值,冒号),不识别 `titleKey=`(JSX prop,等号),
// 导致 extension 8 个 apps.*Title/about/contact/help/agreement/pricing 死 key 误判。
// 与 PROP_KEY_RE 区别:用 `=` 不用 `:`,且 JSX 字符串字面量只用单/双引号(模板字面量在 JSX 表达式容器 {} 内,不在此处理)。
export const JSX_PROP_KEY_RE =
  /\b(?:name|title|label|description|text|i18n|desc|value)Key\s*=\s*['"]([a-zA-Z][a-zA-Z0-9_]*(?:\.[a-zA-Z0-9_-]+)+)['"]/g
// 跨行 t('key', 形式(2026-07-26 三次增强新增)
// 背景:STATIC_T_RE 要求 `)` 闭合,逐行扫描无法识别跨行 `t('key', {\n  args,\n})` 调用,
// 导致 extension chat.compactionNotice + mobile-rn taskDispatch.file.attached 等跨行 t() 调用引用的 key 误判为死 key。
// 此正则只要求 `t('key',`(逗号后任意,不要求 `)` 闭合),补跨行调用缺口。
// 注:与 STATIC_T_RE 部分重叠(单行带参数调用两者都匹配),但 Set 去重,无副作用。
export const STATIC_T_MULTILINE_RE =
  /\b(?:t|tt|tr)\(\s*['"`]([a-zA-Z][a-zA-Z0-9_]*(?:\.[a-zA-Z0-9_-]+)+)['"`]\s*,/g
// 联合类型字面量:'a.b' | 'c.d'(2026-07-26 三次增强新增)
// 背景:mobile-rn LiveScreen.tsx 通过 `function statusKey(live): 'live.ongoing' | 'live.upcoming' | 'live.ended'` 联合类型字面量引用,
// 原 UNION_TYPE_NS_RE 只识别 `namespace:` 关键字,无法识别函数返回类型的联合类型字面量,导致 live.ended 误判为死 key。
// 用两个正则覆盖多个联合(3+ 段):FIRST 识别"字面量后跟 |",SECOND 识别"| 后跟字面量"。
// 误报风险:SECOND 会匹配任何 `| 'a.b'` 形式(包括 `if (x || 'a.b')` 逻辑或),但只要 'a.b' 不在 zh-CN.json 中不影响死 key 刡定。
export const UNION_TYPE_KEY_RE_FIRST =
  /['"`]([a-zA-Z][a-zA-Z0-9_]*(?:\.[a-zA-Z0-9_-]+)+)['"`]\s*\|\s*(?=['"`])/g
export const UNION_TYPE_KEY_RE_SECOND =
  /\|\s*['"`]([a-zA-Z][a-zA-Z0-9_]*(?:\.[a-zA-Z0-9_-]+)+)['"`]/g
// 对象字面量值全路径 i18n key:key: 'namespace.leaf'(2026-07-26 三次增强新增)
// 背景:mobile-rn PaymentScreen.tsx / TaskDispatchPage.tsx 通过 `const STATUS_KEY = { pending: 'payment.status.pending', ... }` 对象字面量映射引用,
// 原 PROP_KEY_RE 只识别 `xxxKey:` 白名单属性,不识别 `pending:` 等任意键名,导致 10 个 payment/taskDispatch.status.* 死 key 误判。
// 限定:值必须含至少 1 个点(多段全路径),避免误命中 `host: 'example'` 等单段非 i18n 字面量。
// 误报风险:任何 `key: 'foo.bar.baz'` 字面量都被识别为引用,但只要 'foo.bar.baz' 不在 zh-CN.json 中不影响死 key 刡定。
export const OBJECT_LITERAL_KEY_RE =
  /\b[a-zA-Z_][a-zA-Z0-9_]*:\s*['"`]([a-zA-Z][a-zA-Z0-9_]*(?:\.[a-zA-Z0-9_-]+)+)['"`]/g
// 动态前缀拼接赋值:`= \`prefix.${var}\` as const`(2026-07-26 三次增强新增)
// 背景:mobile-rn OrderScreen.tsx 通过 `const statusKey = \`order.status.${item.status}\` as const` 模板字符串拼接引用,
// 扫描器无法静态识别 `${item.status}` 的值,但前缀 `order.status` 是静态的。
// 此正则识别 `= \`prefix.${var}\`` 形式,捕获前缀 `prefix`(不含末尾点),把前缀加入 usedNamespaces,
// 使 isInUsedNamespace('order.status.pending', Set(['order.status'])) = true(因 'order.status.pending'.startsWith('order.status.'))
export const DYNAMIC_PREFIX_RE =
  /=>?\s*[`'"]([a-zA-Z][a-zA-Z0-9_]*(?:\.[a-zA-Z0-9_-]+)*)\.?\$\{[a-zA-Z_][a-zA-Z0-9_.]*\}[^'"`]*[`'"]/g
// 字符串常量 return:`return 'namespace.leaf'`(2026-08-20 增强)
// 背景:mobile-rn LiveDetailScreen.chatStatusLabelKey() 通过 switch 返回 'liveDetail.chatConnecting'
// 等字符串常量,再由 t(statusKey) 间接引用,静态扫描器无法做值流分析,导致 5 个 liveDetail.chat* 误判为死 key。
// 此正则捕获 `return '<多段点分 key>'` 形式(含 `=> 'x.y.z'` 精简写法),把该 key 加入 staticRefs。
// 误报风险同 OBJECT_LITERAL_KEY_RE:命中 'foo.bar' 字面量,但只要其不在 zh-CN.json 中不影响死 key 刡定。
export const RETURN_KEY_RE = /return\s+['"`]([a-zA-Z][a-zA-Z0-9_]*(?:\.[a-zA-Z0-9_-]+)+)['"`]/g
// 三元条件字符串字面量:`cond ? 'a.b.c' : 'd.e.f'`(2026-08-20 增强)
// 背景:extension ComingSoonPage 用 `t(isOpenInWeb ? 'apps.openInWebDesc' : 'apps.comingSoon')`
// 三元条件形式引用 key,直接 `t('key')` 正则(要求引号紧跟左括号)无法命中 `t(cond ? 'key'`,
// 导致 apps.openInWebDesc / apps.comingSoon 被误判为死 key。
// IF 分支匹配 `? 'a.b.c'`(紧跟问号),ELSE 分支匹配 `: 'a.b.c'`(紧跟冒号)。
// 误报风险同 OBJECT_LITERAL_KEY_RE:命中 'foo.bar' 字面量,但只要其不在 zh-CN.json 中不影响死 key 刡定。
export const TERNARY_KEY_RE_IF = /\?\s*['"`]([a-zA-Z][a-zA-Z0-9_]*(?:\.[a-zA-Z0-9_-]+)+)['"`]/g
export const TERNARY_KEY_RE_ELSE = /:\s*['"`]([a-zA-Z][a-zA-Z0-9_]*(?:\.[a-zA-Z0-9_-]+)+)['"`]/g
// 自定义翻译包装器带 locale 参数:`translateBg(locale, 'a.b.c')`(2026-08-20 增强)
// 背景:extension entrypoints/background.ts 用 `translateBg(locale, 'contextMenu.translate')`
// 等自定义包装器在非 React 环境读取翻译,静态扫描只识别 t/tt/tList 名,导致 3 个 contextMenu.* 误判为死 key。
// 匹配任意以 t 开头 XX 单词 + 元组第 2 参为多段点分 key: `wordToScan(locale, 'a.b.c')`。
// 误报风险同 OBJECT_LITERAL_KEY_RE:命中 'foo.bar' 字面量,但只要其不在 zh-CN.json 中不影响死 key 刡定。
export const WRAPPER_ARG_KEY_RE = /,\s*['"`]([a-zA-Z][a-zA-Z0-9_]*(?:\.[a-zA-Z0-9_-]+)+)['"`]/g
// 2026-08-21 新增:字符串数组 i18n key 列表识别(含行首空格)
// 背景:extension VipPage/PricingPage/MemberPage 用:
//   const benefits = [
//     'page.benefit1',
//     'page.benefit2',
//     ...
//   ]
// 原扫描器无法识别数组元素中的点分 key,导致 benefit1-5 误判为死 key。
// 此正则:匹配行首/空白/`[`/`(` 后的单/双引号包裹的多段点分 key(如 'page.benefit1')。
// 注:为避免误命中非数组字符串字面量,只在行含 `[` 时启用此扫描。
// 2026-09-12 增强:前缀字符类新增 `[` 与 `(` —
// 背景:miniapp-taro pkg-shop/pay/result/index.tsx 用 `pending: ['pay.result.pending', '支付处理中']`
// [key, fallback] 数组元组形式引用 key,首元素引号前是 `[` 而非空白,
// 原 `(?:^|\s)` 不命中,导致 pay.result.pending / pay.result.failed 2 个 key 被误判为死 key。
export const STRING_ARRAY_KEY_RE =
  /(?:^|[\s[(])['"`]([a-zA-Z][a-zA-Z0-9_]*(?:\.[a-zA-Z0-9_-]+)+)['"`]/g
// 2026-08-21 新增:JSX prop 传递 i18n key (emptyKey/descKey/titleKey 等)
// 背景:extension FollowingPage/FansPage 用 `<EmptyState emptyKey="page.follow.emptyFollowing" />` JSX prop 形式
// 传递 i18n key,原扫描器只识别冒号赋值(PROP_KEY_RE)不识别等号(JSX prop),导致 emptyFollowing/emptyFans 误判。
// 与 JSX_PROP_KEY_RE 互补:JSX_PROP_KEY_RE 只识别白名单属性(name/title/label/...),此正则识别任意属性名的等号赋值。
export const JSX_PROP_KEY_EQ_RE =
  /\b[a-zA-Z][a-zA-Z0-9_]*Key\s*=\s*['"]([a-zA-Z][a-zA-Z0-9_]*(?:\.[a-zA-Z0-9_-]+)+)['"]/g

// 2026-07-26 新增:剥离 JS/TS 注释,保持行号(把注释字符替换为等长空格)
// 用于整文件级 STATIC_T_RE / TLIST_RE 匹配前预处理,避免命中注释行内的 t('commented.out') 等假引用。
// 注:不处理字符串字面量内的 //,但实际 i18n key 路径不含 //,且即便误剥离也只产生漏报(漏识别),
// 不会产生误报(误识别),不影响死 key 判定的保守性。
function stripComments(code) {
  // 行注释 `// ...` 到行尾
  let result = code.replace(/\/\/[^\n]*/g, (m) => ' '.repeat(m.length))
  // 块注释 `/* ... */` 跨行
  result = result.replace(/\/\*[\s\S]*?\*\//g, (m) => ' '.repeat(m.length))
  return result
}

// 递归展开 JSON → 点分 key 集合(叶子值才算 key,纯命名空间不计)
export function flatten(obj, prefix = '', out = new Set()) {
  if (obj === null || obj === undefined) return out
  if (Array.isArray(obj)) {
    // 字符串数组整体算一个叶子 key(prefix)
    if (obj.length > 0 && obj.every((v) => typeof v === 'string' || typeof v === 'number')) {
      if (prefix) out.add(prefix)
    }
    return out
  }
  if (typeof obj !== 'object') {
    if (prefix) out.add(prefix)
    return out
  }
  const keys = Object.keys(obj)
  if (keys.length === 0) {
    if (prefix) out.add(prefix)
    return out
  }
  for (const k of keys) {
    const v = obj[k]
    const np = prefix ? `${prefix}.${k}` : k
    if (
      v !== null &&
      v !== undefined &&
      typeof v === 'object' &&
      !Array.isArray(v) &&
      Object.keys(v).length > 0
    )
      flatten(v, np, out)
    else out.add(np) // 字符串/数字/字符串数组/空对象/空数组 → 叶子
  }
  return out
}

export function loadJson(p) {
  if (!fs.existsSync(p)) throw new Error(`文件不存在: ${p}`)
  const raw = fs.readFileSync(p, 'utf8')
  try {
    return JSON.parse(raw)
  } catch (e) {
    throw new Error(`JSON 解析失败: ${p} (${e.message})`)
  }
}

/**
 * 「这一份路径算不算可扫源码」的**唯一**判据(2026-09-28 立)。
 * 磁盘枚举(walkDir)与索引枚举(indexScannableRels)必须共用它 —— 两种取材面若各写一遍排除规则,
 * 必然漂开(本仓"两处算同一件事必漂移"记过多次)。
 * @param {string} rel 相对仓库根的 POSIX 风格路径
 */
export function isScannableRel(rel) {
  const norm = rel.split('\\').join('/')
  if (!/\.(tsx|ts)$/.test(norm)) return false
  // 目录段命中 EXCLUDE_DIRS 即排除(与 walkDir 的"进目录前剪枝"同语义:只看目录段,不看文件名段)
  const segs = norm.split('/')
  for (const seg of segs.slice(0, -1)) if (EXCLUDE_DIRS.has(seg)) return false
  // EXCLUDE_FILE_PATTERNS 里带 `(?:^|/)` 锚的按"根锚定"跑,与旧 walkDir 传绝对路径时的 \/ 分支同形
  return !EXCLUDE_FILE_PATTERNS.some((re) => re.test('/' + norm))
}

/** walkDir 的语义保持不变:剪掉排除目录后收集 .ts/.tsx —— 判据本体在 isScannableRel,不重复。 */
export function walkDir(dir, out = []) {
  if (!fs.existsSync(dir)) return out
  // 2026-10-30:端 scanTargets 允许**逐文件**目标。miniapp-taro 的 RN 宿主面是「承载闭包」
  // (端内只承载 184/344 枚 RN 屏):整目录收 screens 会把 RN 专属屏的真死键算成本端存活,
  // 而不收又会让壳自己的取词整片判死。文件目标按同一份 isScannableRel 剪枝后直接计入,
  // 目录分支一字不动 —— 两种目标的排除规则仍是唯一那一份。
  if (fs.statSync(dir).isFile()) {
    const norm = path.relative(ROOT, dir).split(path.sep).join('/')
    if (isScannableRel(norm)) out.push(dir)
    return out
  }
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (EXCLUDE_DIRS.has(entry.name)) continue
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) walkDir(full, out)
    else if (/\.(tsx|ts)$/.test(entry.name)) {
      // 归一化为 `/` 再匹配排除规则,避免 Windows(反斜杠)与 Linux(正斜杠)结果分叉
      const norm = path.relative(ROOT, full).split(path.sep).join('/')
      if (!isScannableRel(norm)) continue
      out.push(full)
    }
  }
  return out
}

/**
 * 索引面枚举:**清单**也来自被审面(git ls-files 读的是索引),不是磁盘目录树。
 * git 问不到 ⇒ 抛 Undetermined,由调用方折成 exit 2「无法判定」,绝不静默换一把尺子。
 * @param {string} root 仓库根(必须 == git toplevel,由 assertRepoRoot 在调用侧先核)
 * @param {string[]} scanTargets 相对根的目录清单(与磁盘档同一份配置)
 */
export function indexScannableRels(root, scanTargets) {
  return relsFromGit(['ls-files', '-z', '--', ...scanTargets], root)
}

/**
 * HEAD 面枚举:清单来自 `git ls-tree -r HEAD`(提交真正带上的那一份),
 * 与索引档共用同一份剪枝/归一化/排序实现 —— 不允许"索引一套目录规则、HEAD 另一套"。
 */
export function headScannableRels(root, scanTargets, rev = 'HEAD') {
  return relsFromGit(['ls-tree', '-r', '--name-only', '-z', rev, '--', ...scanTargets], root)
}

function relsFromGit(args, root) {
  const out = gitRaw(args, root, { timeout: 120000 })
  return out
    .split('\0')
    .filter(Boolean)
    .map((p) => p.split('\\').join('/'))
    .filter(isScannableRel)
    .sort()
}

/**
 * 从**一批文本**提取静态引用 / 命名空间 / 动态命中(判据本体,2026-09-28 自 scanCode 抽出)。
 * 输入是 `{rel, text}` —— 磁盘档与索引档把"取材"隔开之后,判定只认这一份实现,
 * 不允许出现"磁盘一套正则、索引另一套"。
 */
export function scanTexts(items) {
  const staticRefs = new Set()
  const usedNamespaces = new Set()
  const dynamicHits = []
  for (const { rel, text: content } of items) {
    // 2026-07-26 三次增强:整文件级匹配 STATIC_T_RE / TLIST_RE
    // 背景:miniapp-taro 普遍存在 `tt('a.b', '默认值', {\n  n: x,\n})` 跨多行调用,
    // 按行扫描时第一行没有 `)`,`[^)]*\)` 整体匹配失败,导致 4 个 key 被误判为死 key。
    // `[^)]*` 字符类天然跨行(不依赖 `.`),整文件级匹配可命中。配合 stripComments 预处理
    // 剥离注释(行注释 + 块注释,保持行号),避免命中 `// t('commented.out')` 等假引用。
    // 其他正则(I18N_T_RE / PROP_KEY_RE / USE_T_RE / JSX_PROP_NS_RE / UNION_TYPE_NS_RE / DYNAMIC_T_RE)
    // 仍按行匹配,保留行号信息用于 dynamicHits 报告。
    const codeOnly = stripComments(content)
    // 2026-09-23 声明式命名空间登记:键池自己声明的 `X_I18N_NAMESPACE = 'ns'` 常量即"命名空间持有者"证据。
    // 成因:`packages/shared/src/chat/waiting-pool.ts:326` 声明 `WAITING_I18N_NAMESPACE = 'waiting'`,
    // :328-335 用 `${NS}.${quadrant}.${phase}.${index}` 运行时拼出全池 76 键,静态正则一条都看不见 ⇒
    // 四端各报 76 枚假死键(rn / cli / extension / taro,三票独立取证同一根因)。
    // 只扩 usedNamespaces、不改正则、不动端 scanTargets ⇒ 不引入假阴,也不把别端专属键倒灌成本端存活。
    for (const dm of codeOnly.matchAll(
      /\b([A-Z][A-Z0-9_]*I18N_NAMESPACE)\s*=\s*['"]([a-zA-Z][a-zA-Z0-9_]*)['"]/g,
    )) {
      usedNamespaces.add(dm[2])
    }
    const lines = content.split('\n')
    let m
    STATIC_T_RE.lastIndex = 0
    while ((m = STATIC_T_RE.exec(codeOnly)) !== null) staticRefs.add(m[1])
    TLIST_RE.lastIndex = 0
    while ((m = TLIST_RE.exec(codeOnly)) !== null) staticRefs.add(m[1])
    // 2026-08-02 修复:无参数 useTranslations() / getTranslations() + 单段根级别 key 扫描
    // 背景:AdminNav.tsx L964 useTranslations()(无参数)+ L1081 t('title') 引用根级别 title,
    // 原 STATIC_T_RE 要求 key 含至少 1 个点(`\.[a-zA-Z0-9_]+`),漏识别单段 key,
    // 导致根级别 title 被误判为死 key(真实事故 2026-08-02)。
    // 修复:① 先检测文件是否含无参数 useTranslations()/getTranslations() 调用;
    // ② 若命中,启用 STATIC_T_ROOT_RE 扫描单段 key(不含点),加入 staticRefs。
    // 限定:仅在无参数调用命中时启用,避免误报(任意 t('foo') 不一定都是 i18n key)。
    USE_T_NO_ARG_RE.lastIndex = 0
    let hasNoArgUseT = false
    while ((m = USE_T_NO_ARG_RE.exec(codeOnly)) !== null) {
      hasNoArgUseT = true
      break
    }
    if (hasNoArgUseT) {
      STATIC_T_ROOT_RE.lastIndex = 0
      while ((m = STATIC_T_ROOT_RE.exec(codeOnly)) !== null) staticRefs.add(m[1])
    }
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i]
      const trimmed = line.trim()
      if (trimmed.startsWith('//') || trimmed.startsWith('*') || trimmed.startsWith('/*')) continue
      I18N_T_RE.lastIndex = 0
      while ((m = I18N_T_RE.exec(line)) !== null) staticRefs.add(m[1])
      PROP_KEY_RE.lastIndex = 0
      while ((m = PROP_KEY_RE.exec(line)) !== null) staticRefs.add(m[1])
      // 2026-07-26 三次增强:JSX prop 字面量 titleKey="a.b.c"(extension 端 apps.*Title 引用模式)
      JSX_PROP_KEY_RE.lastIndex = 0
      while ((m = JSX_PROP_KEY_RE.exec(line)) !== null) staticRefs.add(m[1])
      // 2026-07-26 三次增强:联合类型字面量 'a.b' | 'c.d'(mobile-rn live.ended 引用模式)
      // 用 FIRST/SECOND 两个正则覆盖 3+ 段联合类型,FIRST 识别"字面量后跟 |",SECOND 识别"| 后跟字面量"
      UNION_TYPE_KEY_RE_FIRST.lastIndex = 0
      while ((m = UNION_TYPE_KEY_RE_FIRST.exec(line)) !== null) staticRefs.add(m[1])
      UNION_TYPE_KEY_RE_SECOND.lastIndex = 0
      while ((m = UNION_TYPE_KEY_RE_SECOND.exec(line)) !== null) staticRefs.add(m[1])
      // 2026-07-26 三次增强:对象字面量值 key: 'namespace.leaf'(mobile-rn payment/taskDispatch.status.* 引用模式)
      OBJECT_LITERAL_KEY_RE.lastIndex = 0
      while ((m = OBJECT_LITERAL_KEY_RE.exec(line)) !== null) staticRefs.add(m[1])
      // 2026-08-20 增强:字符串常量 return 'a.b.c'(LiveDetailScreen.chatStatusLabelKey 引用模式)
      RETURN_KEY_RE.lastIndex = 0
      while ((m = RETURN_KEY_RE.exec(line)) !== null) staticRefs.add(m[1])
      // 2026-08-20 增强:三元条件字符串字面量 cond ? 'a.b.c' : 'd.e.f'(extension ComingSoonPage 引用模式)
      TERNARY_KEY_RE_IF.lastIndex = 0
      while ((m = TERNARY_KEY_RE_IF.exec(line)) !== null) staticRefs.add(m[1])
      TERNARY_KEY_RE_ELSE.lastIndex = 0
      while ((m = TERNARY_KEY_RE_ELSE.exec(line)) !== null) staticRefs.add(m[1])
      // 2026-08-20 增强:自定义翻译包装器第二参 translateBg(locale, 'a.b.c')(extension background 引用模式)
      WRAPPER_ARG_KEY_RE.lastIndex = 0
      while ((m = WRAPPER_ARG_KEY_RE.exec(line)) !== null) staticRefs.add(m[1])
      // 2026-08-21 增强:字符串数组 i18n key 列表识别
      // 背景:extension VipPage/PricingPage/MemberPage 用 const benefits = ['page.benefit1', ...] 形式引用,
      // 扫描器需识别单/双引号包裹的多段点分 key(如 'page.benefit1'),补字符串数组元素扫描缺口。
      // 注:误报风险极低 — 匹配多段点分 key(含至少 1 个点),只要不在 zh-CN.json 中不影响死 key 判定;
      // 即便误命中也不会增加死 key 数(更多 staticRefs = 更少死 key,判定保守)。
      STRING_ARRAY_KEY_RE.lastIndex = 0
      while ((m = STRING_ARRAY_KEY_RE.exec(line)) !== null) staticRefs.add(m[1])
      // 2026-08-21 增强:JSX prop 传递 i18n key emptyKey="page.follow.emptyFollowing"(extension FollowingPage/FansPage)
      JSX_PROP_KEY_EQ_RE.lastIndex = 0
      while ((m = JSX_PROP_KEY_EQ_RE.exec(line)) !== null) staticRefs.add(m[1])
      // 2026-07-26 三次增强:动态前缀拼接 `prefix.${var}`(mobile-rn order.status.* 引用模式)
      // 把前缀加入 usedNamespaces,使 isInUsedNamespace('order.status.pending', Set(['order.status'])) = true
      DYNAMIC_PREFIX_RE.lastIndex = 0
      while ((m = DYNAMIC_PREFIX_RE.exec(line)) !== null) {
        if (m[1]) usedNamespaces.add(m[1])
      }
      USE_T_RE.lastIndex = 0
      while ((m = USE_T_RE.exec(line)) !== null) usedNamespaces.add(m[1])
      JSX_PROP_NS_RE.lastIndex = 0
      while ((m = JSX_PROP_NS_RE.exec(line)) !== null) usedNamespaces.add(m[1])
      UNION_TYPE_NS_RE.lastIndex = 0
      while ((m = UNION_TYPE_NS_RE.exec(line)) !== null) {
        usedNamespaces.add(m[1])
        if (m[3]) usedNamespaces.add(m[3])
      }
      DYNAMIC_T_RE.lastIndex = 0
      while ((m = DYNAMIC_T_RE.exec(line)) !== null) {
        dynamicHits.push({
          file: rel,
          line: i + 1,
          snippet: trimmed.slice(0, 200),
        })
        // 提取动态模板静态前缀 t(`order.status.${var}`) → "order.status",作为已用命名空间
        // 使 order.status.* 等动态拼接引用的 key 不再被误判为死 key(2026-08-20 增强,对齐 DYNAMIC_PREFIX_RE 语义)
        const p = dynamicPrefixOf(m[1])
        if (p) usedNamespaces.add(p)
      }
    }
    // 2026-10-18 二次增强:动态拼接也要跨行看 —— 整文件级(剥注释后)只补 usedNamespaces。
    // 现场:miniapp-taro BusinessFormCard.tsx 把带插值的取词写成
    //   tt(
    //     `ai.businessForms.${formFieldErrorKey(fieldError)}`,
    //     fieldError === 'required' ? … ,
    //   )
    // 逐行档里这一行只有 `tt(`,捕获不到模板串 ⇒ 前缀进不了 usedNamespaces ⇒ 旗下 error.* 4 枚(以及同命名
    // 空间里仅由测试钉住的 ariaLabel)共 5 枚仍被判死。STATIC_T_RE / TLIST_RE 早在 2026-07-26「三次增强」就
    // 改成整文件级(同一成因),动态档当时漏了;dynamicHits 的逐行计数保持不动,报告里"第几行"仍是给人看的。
    DYNAMIC_T_RE.lastIndex = 0
    while ((m = DYNAMIC_T_RE.exec(codeOnly)) !== null) {
      const p = dynamicPrefixOf(m[1])
      if (p) usedNamespaces.add(p)
    }
    // G-167 ②(2026-10-19):流键并入 staticRefs —— 与门 2 同一份派生(deriveStatePairs +
    // traceKeyFlow + translationConsumesReader),归属判据同形:state 读数必须被本文件的翻译变量
    // 当整实参消费才收,`copied`/`success` 这类非 i18n state 值不收(按名字并桶会静默掩盖真死键)。
    // 接线前量测(HEAD 面,五端逐端):新增键 0/0/0/0/0 ⇒ 不改变任何现有死键读数。
    for (const key of flowKeysOf(content)) staticRefs.add(key)
  }
  // 2026-09-03 增强:扫描 path-labels.ts 中的命名空间注册,
  // 这些命名空间通过 TagsView 的 useTranslations(spec.ns) 动态引用,静态扫描无法检测。
  // 判序与旧实现一致:走**未剥注释**的原文(取材换成 items 里的同一份 text,不再二次读盘 ——
  // 磁盘档逐字节同值,索引档由此也看得见同一面)。
  for (const it of items) {
    if (!it.rel.includes('path-labels.ts')) continue
    const NS_RE = /ns:\s*'([a-zA-Z][a-zA-Z0-9_]*)/g
    let m
    while ((m = NS_RE.exec(it.text)) !== null) usedNamespaces.add(m[1])
  }
  return { staticRefs, usedNamespaces, dynamicHits, scanned: items.length }
}

/** 磁盘档薄包装:读盘 → 交给同一份 scanTexts(判据只有一份,§22c)。 */
export function scanCode(files) {
  return scanTexts(
    files.map((f) => ({
      rel: path.relative(ROOT, f).split(path.sep).join('/'),
      text: fs.readFileSync(f, 'utf8'),
    })),
  )
}

// 判定 leaf key 是否在某个 used namespace 下
export function isInUsedNamespace(key, usedNamespaces) {
  for (const ns of usedNamespaces) {
    if (key === ns || key.startsWith(ns + '.')) return true
    // 下划线/连字符是合法的动态拼接边界(devices.diffStatus_${status})
    if ((ns.endsWith('_') || ns.endsWith('-')) && key.startsWith(ns)) return true
  }
  return false
}

export function groupByNamespace(keys) {
  const groups = new Map()
  for (const k of keys) {
    const ns = k.split('.')[0]
    if (!groups.has(ns)) groups.set(ns, [])
    groups.get(ns).push(k)
  }
  return new Map([...groups.entries()].sort((a, b) => a[0].localeCompare(b[0])))
}

/**
 * 契约键声明(2026-09-24 立,补本扫描器缺失的那一半机制)
 *
 * 成因:`--target all --exit 1` 在 main 上恒红,红点唯一来源是 mobile-rn 端 1 枚
 * `permissionTier.label`。它**不是孤儿键**:
 *   - `packages/shared/src/chat/permission-tier.ts:9` 把它列为跨端词包形状的一部分;
 *   - extension 端两处运行时真取(`AgentRuntimePanel.tsx:71` / `MessageContent.tsx:682`);
 *   - mobile-rn 自己的测试 `tests/permission-tier-pack.test.ts:41` 把"五语都必须有它"钉死,
 *     删键 = 打爆别人的测试;
 *   - 同端 `tests/agent-runtime-permission-mode.test.tsx:118` 写明该端审批面板**有意**改用
 *     既有键 `agent.runtimePermissionMode` 作行 label —— 所以"本端暂无运行时消费方"是设计选择。
 * 也就是说:静态扫描只能看见"本端有没有人取这个词",看不见"这个词是不是契约的一部分"。
 * 缺的不是一个绿点,是**声明出口**;没有它,唯一出路就是把 `--target all` 缩回单端(HEAD
 * 提交 `5de2116f1` 的目的恰恰是"逐端判定",缩回去等于把其余四端的红点重新藏起来)。
 *
 * 出口形态照守门 70 在 2026-09-24 补的 `i18n-content-exempt-file:` 同款:
 * **豁免永远是一行可见、可审计、带理由的声明,而不是藏在基线数字里的计数**,并且如实计数、
 * 逐条打印,绝不静默。数据放 `scripts/i18n-contract-keys.json`(不在代码里硬写清单)。
 *
 * 三条硬边界:
 *  1. **依据必须可核验**(与守门 89 的 R7、守门 90 的"清单腐烂即红"同取向):每条 evidence 指向的
 *     文件必须在 HEAD 里真实存在、行号在范围内、该行确实含被引用的标识符。不成立即判红。
 *     未经核验的豁免就是第二条"藏在数字里"的口子。取 HEAD 而非工作区,理由与守门 77 一致:
 *     并行会话的未提交草稿会让磁盘内容滞后,按磁盘核验会产出与仓库真实状态相反的结论。
 *  2. **只免除"死键"这一项**:parity / 翻译不完整 / 语言纯度一律不受影响。
 *  3. **声明过期也算红**:键已不再是死键、或键根本不在本端语言包里,都点名要求删除条目 ——
 *     否则这份清单只会越长越没人看。
 */
export const CONTRACT_FILE_REL = 'scripts/i18n-contract-keys.json'
const CONTRACT_REASON_MIN_CHARS = 12

/**
 * 逐面板结论的**唯一**拼装实现(2026-11-01 立,根因见 scan-dead-i18n-keys.mjs 头注):
 * 旧末行标签只映射退出码 —— 不并 `--exit 1` 时死键面板也印 `ok`,与 all 档(带旗)给出
 * 相反结论;同旗时两面判定本就一致。本函数把**死键计数与旗态**编进结论本体,
 * 使 `--target all` 的第 i 面板 token 与 `--target <端>` 单跑 token 在同码同面下逐字同值。
 * @param {string} name 端名
 * @param {number} code main() 的退出码
 * @param {Object} [report] main(opts.report) 回填的判定凭据
 * @returns {string} `<name>=<结论>` 形态的单面板 token
 */
export function panelVerdictOf(name, code, report = {}) {
  if (code === 2) return `${name}=未判定(exit 2)`
  if (code === 1) {
    if (report.contractHardFail)
      return `${name}=exit 1(契约声明失效${report.contractIssueCount ?? '?'}条)`
    return `${name}=exit 1(死键${report.deadCount ?? '?'},基线${report.maxDead ?? 0})`
  }
  if (report.skipped) return `${name}=ok(跳过:${String(report.skipped).replaceAll(' ', '')})`
  if (typeof report.deadCount === 'number') {
    const over = report.deadCount > (report.maxDead ?? 0)
    if (over && !report.exitOnDead) return `${name}=ok(死键${report.deadCount},带--exit1则红)`
    return `${name}=ok(死键${report.deadCount})`
  }
  return `${name}=ok`
}

/** 读声明文件本身:不存在 = 没有任何声明(不是错误);内容损坏由 loadJson 抛。 */
export function loadContractFile(root = ROOT) {
  const p = path.join(root, CONTRACT_FILE_REL)
  if (!fs.existsSync(p)) return { path: p, exists: false, raw: null }
  return { path: p, exists: true, raw: loadJson(p) }
}

/**
 * 声明里出现未知 target → 点名。拼错的端名永远不会被任何一次判定读到,
 * 等于把一枚没有读者的豁免留在清单里(守门 90 的"清单腐烂"同型)。
 * @param {unknown} raw - 声明文件解析结果
 * @param {string[]} knownTargets - 扫描器真实支持的端名
 * @returns {string[]} 未知端名(已按字面排序)
 */
export function unknownContractTargets(raw, knownTargets) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return []
  const targets = raw.targets
  if (!targets || typeof targets !== 'object' || Array.isArray(targets)) return []
  const known = new Set(knownTargets)
  return Object.keys(targets)
    .filter((t) => !known.has(t))
    .sort()
}

/**
 * 取出本端的声明并做形状校验。形状不成立的条目**不进 entries、只进 issues**(必判红),
 * 因为"少写一个 line"若被当作没有依据,就会被静默跳过。
 * @returns {{ entries: Map<string, {reason: string, evidence: Array<{file:string,line:number,contains:string}>}>, issues: Array<{key:string,problems:string[]}> }}
 */
export function contractEntriesFor(raw, target) {
  const entries = new Map()
  const issues = []
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return { entries, issues }
  const targets = raw.targets
  if (!targets || typeof targets !== 'object' || Array.isArray(targets)) {
    return { entries, issues: [{ key: '(root)', problems: ['缺少对象字段 targets'] }] }
  }
  const block = targets[target]
  if (block === undefined || block === null) return { entries, issues }
  if (typeof block !== 'object' || Array.isArray(block)) {
    return {
      entries,
      issues: [{ key: target, problems: ['targets.<端> 必须是「键 → 声明对象」的字典'] }],
    }
  }
  for (const [key, decl] of Object.entries(block)) {
    const problems = []
    let reason = ''
    let evidence = []
    if (!decl || typeof decl !== 'object' || Array.isArray(decl))
      problems.push('声明必须是对象 { reason, evidence }')
    else {
      reason = typeof decl.reason === 'string' ? decl.reason.trim() : ''
      if (reason.length < CONTRACT_REASON_MIN_CHARS)
        problems.push(
          `reason 必须是不短于 ${CONTRACT_REASON_MIN_CHARS} 字的理由(现 ${reason.length} 字)`,
        )
      const rawEvidence = decl.evidence
      if (!Array.isArray(rawEvidence) || rawEvidence.length === 0)
        problems.push('evidence 至少 1 条,且每条都要可核验')
      else {
        evidence = []
        rawEvidence.forEach((e, i) => {
          if (!e || typeof e !== 'object' || Array.isArray(e)) {
            problems.push(`evidence[${i}] 必须是对象 { file, line, contains }`)
            return
          }
          const okFile = typeof e.file === 'string' && e.file.trim() !== ''
          const okLine = Number.isInteger(e.line) && e.line >= 1
          const okText = typeof e.contains === 'string' && e.contains.trim() !== ''
          if (!okFile) problems.push(`evidence[${i}].file 必须是非空字符串`)
          if (!okLine) problems.push(`evidence[${i}].line 必须是 ≥1 的整数`)
          if (!okText)
            problems.push(`evidence[${i}].contains 必须是非空字符串(HEAD 该行必须真的含它)`)
          if (okFile && okLine && okText)
            evidence.push({
              file: e.file.trim().split('\\').join('/'),
              line: e.line,
              contains: e.contains,
            })
        })
      }
    }
    if (problems.length > 0) {
      issues.push({ key, problems })
      continue
    }
    entries.set(key, { reason, evidence })
  }
  return { entries, issues }
}

/**
 * 逐条核验依据,产出「可免除」与「违规」两张清单。
 * @param {Object} p
 * @param {Map<string, {reason:string, evidence:Array<Object>}>} p.entries - contractEntriesFor 的结果
 * @param {Set<string>} p.leafKeys - 本端基准语言包 leaf key 全集
 * @param {Set<string>} p.deadKeys - 本端判出的死键集合
 * @param {(rel: string) => string|null} p.readHead - 读被审面上的文件内容,取不到返回 null
 * @param {string} [p.target]
 * @param {string} [p.faceLabel='HEAD'] - 结论文案里的面名(全量档 HEAD / --staged 档「索引面」)
 * @returns {{ violations: Array<{key:string,code:string,msg:string}>, exempted: Array<{key:string,reason:string,evidence:Array<Object>}> }}
 */
export function verifyContractEntries({
  entries,
  leafKeys,
  deadKeys,
  readHead,
  target = '',
  faceLabel = 'HEAD',
}) {
  const violations = []
  const exempted = []
  for (const [key, decl] of entries) {
    if (!leafKeys.has(key)) {
      violations.push({
        key,
        target,
        code: 'KEY_NOT_IN_PACK',
        msg: '声明的键不在本端基准语言包里(条目已过期或写错端,请删除/改正 —— 它现在免除的是一枚不存在的键)',
      })
      continue
    }
    const evidenceProblems = []
    for (const ev of decl.evidence) {
      const content = readHead(ev.file)
      if (typeof content !== 'string') {
        evidenceProblems.push(`${ev.file}:${ev.line} 依据文件在 ${faceLabel} 中不存在`)
        continue
      }
      // §1 证据指针禁止行号(行号一次 append 就挪位)⇒ 依据按「内容锚点」核验:contains 必须在该文件
      // HEAD blob 里真出现,但不再钉死它落在第几行 —— 钉死行号会造"被引文件上方一改即翻红"的结构性恒红(§12e)。
      if (!content.includes(ev.contains)) {
        evidenceProblems.push(
          `${ev.file}:${ev.line} HEAD 该文件未出现被引用的标识符 ${JSON.stringify(ev.contains)}(依据已漂移)`,
        )
      }
    }
    if (evidenceProblems.length > 0) {
      violations.push({
        key,
        target,
        code: 'EVIDENCE_UNVERIFIED',
        msg: `依据不可核验 ⇒ 本条不免除死键判定:${evidenceProblems.join(' / ')}`,
      })
      continue
    }
    if (!deadKeys.has(key)) {
      violations.push({
        key,
        target,
        code: 'DECLARATION_UNNEEDED',
        msg: '本端代码已能静态引用到该键,声明已多余(留着它就是一句无人复核的豁免)',
      })
      continue
    }
    exempted.push({ key, reason: decl.reason, evidence: decl.evidence })
  }
  return { violations, exempted }
}

/**
 * HEAD 版本读取器(带同文件缓存)。git 调用一律绝对路径 + `-c safe.directory=*` +
 * `windowsHide` + `timeout`(§5b / 守门 52 / 守门 80):读不到就返回 null,由判据如实判红,
 * 绝不"读不到就当通过"。
 */
export function makeHeadReader(root = ROOT) {
  const cache = new Map()
  let bin
  return (rel) => {
    if (cache.has(rel)) return cache.get(rel)
    let content = null
    try {
      if (bin === undefined) bin = process.env.IHUI_GIT_BIN || resolveGitBin() || 'git'
      content = execFileSync(bin, ['-c', 'safe.directory=*', '-C', root, 'show', `HEAD:${rel}`], {
        encoding: 'utf8',
        windowsHide: true,
        timeout: 15_000,
        maxBuffer: 64 * 1024 * 1024,
        stdio: ['ignore', 'pipe', 'ignore'],
      })
    } catch {
      content = null
    }
    cache.set(rel, content)
    return content
  }
}

/**
 * 主流程入口(供 4 端脚本 + web 兼容入口调用)
 *
 * @param {Object} opts
 * @param {string} opts.name - 端名(用于日志/报告,例 'extension')
 * @param {string} opts.messagesPath - 相对 root 的 zh-CN.json 路径
 * @param {string[]} [opts.scanTargets=[]] - 相对 root 的代码扫描目录列表
 * @param {string} opts.outputPattern - 报告输出路径模板,可用 {date} 占位当天日期
 * @param {boolean} [opts.dryRun=false] - 只打印统计,不写报告
 * @param {boolean} [opts.exitOnDead=false] - 发现死 key 时返回 1
 * @param {string|null} [opts.out=null] - 自定义输出路径(覆盖 outputPattern)
 * @param {string} [opts.scriptName] - 日志前缀(默认 scan-{name}-dead-i18n-keys)
 * @param {'head'|'staged'|'worktree'} [opts.face='head'] - 判定面:HEAD blob(缺省全量档)/ 索引 blob(提交链)/ 磁盘(人工逃生舱)
 * @param {string} [opts.root] - 仓库根(缺省 = 模块加载时的 process.cwd(),即既有 CLI 契约;
 *                               提交链与测试请显式传入)
 * @param {unknown} [opts.contractPreload] - 契约文件已解析内容(入口按同一面预读后传入,免二次取材)
 * @param {Object|null} [opts.report] - 判定凭据回填对象(死键计数/旗态/跳过原因;统一入口逐面板结论的唯一数据源)
 * @returns {number} 0 成功;1 = --exit 1 模式发现死 key,或契约声明不成立(后者与 --exit 无关,必红);
 *                  2 = 判定面无法取材(未判定 —— 既不冒红也绝不记绿,不回退磁盘)
 */
export function main(opts) {
  const {
    name,
    messagesPath,
    scanTargets = [],
    outputPattern,
    dryRun = false,
    exitOnDead = false,
    // 存量死键基线(2026-10-31,按 AGENTS §12e):本仓历史死键是"判历史存量"的格子,
    // 存量未归零前挂绝对零容忍 = 恒红门,唯一结局是逼人 --no-verify 连带废掉全部守门。
    // exitOnDead 档只在 deadCount > maxDead 时判红(只拦新增);缺省 0 = 绝对零容忍(提交链口径)。
    maxDead = 0,
    out = null,
    scriptName,
    face = 'head',
    root = ROOT,
    contractPreload,
    // 判定凭据回填对象(2026-11-01 立,可选):main() 在每条返回路径前把 deadCount/maxDead/
    // exitOnDead/contractHardFail/skipped 写进这里,供统一入口拼装逐面板结论(见 panelVerdictOf)。
    // 不传则行为与旧版逐字一致(5 份 thin wrapper 与既有测试不受影响)。
    report = null,
  } = opts

  const TAG = scriptName || `scan-${name}-dead-i18n-keys`
  const TODAY = new Date().toISOString().slice(0, 10)
  const GIT_FACE = face === 'staged' || face === 'head'
  const FACE_TXT = face === 'staged' ? '索引' : 'HEAD'
  const specOf = makeStagedHeadSpecResolver(face)
  const messagesRel = messagesPath.split('\\').join('/')
  const LOCALE_DIR_REL = messagesRel.slice(0, messagesRel.lastIndexOf('/'))
  const ZH_CN_PATH = path.join(root, messagesPath)
  // 语言包 rel 一律 POSIX 风格:索引面拿它拼 `:<rel>` 喂 cat-file(git 只认 `/`,
  // 而 Windows 的 path.join 给反斜杠 ⇒ 索引面全部"取不到",曾把 --staged 整档静默判成"跳过")。
  // 磁盘档拼绝对路径时 path.join 本身也吃正斜杠,两同一面。
  const LOCALE_PATHS = Object.fromEntries(LOCALES.map((l) => [l, `${LOCALE_DIR_REL}/${l}.json`]))
  const SCAN_TARGETS = scanTargets.map((t) => path.join(root, t))

  const dieUndetermined = (msg) => {
    if (report) report.undetermined = true
    console.error(`[${TAG}] 无法判定(exit 2,未判定 ≠ 通过 ≠ 失败): ${msg}`)
    return 2
  }

  // 0b. 跳过条件:无 JS 代码扫描目标(端是纯原生包装,如 desktop)—— 与取材面无关,先判
  if (SCAN_TARGETS.length === 0) {
    if (report) report.skipped = 'scanTargets 为空(端无 JS 代码)'
    console.log(`[${TAG}] 跳过:scanTargets 为空(端无 JS 代码,无法静态扫描)`)
    return 0
  }

  // ── 取材面装配(2026-09-28 立,2026-10-16 收到 §0.4 三面;清单与内容**同面同轮**,
  //    不得"键来自磁盘、引用来自 git"或反之)──
  /** rel -> 内容 | null;null 仅由"面上确实没有/取不到"产生,由调用方定性 */
  let faceTexts = null
  /** git 面枚举出的语料清单 —— **只枚举一次**,与内容同轮(二次枚举可能跨并发写索引或换 HEAD,清单与批读错位) */
  let gitCorpusRels = null
  if (GIT_FACE) {
    const enumLabel = face === 'staged' ? 'git ls-files' : 'git ls-tree -r HEAD'
    try {
      assertRepoRoot(root, `[${TAG}] ${face} 判定面`)
    } catch (e) {
      return dieUndetermined(
        `仓库基准不成立:${e instanceof Undetermined ? e.message : (e?.message ?? String(e))}`,
      )
    }
    const localeRels = LOCALES.map((l) => LOCALE_PATHS[l])
    try {
      gitCorpusRels =
        face === 'staged'
          ? indexScannableRels(root, scanTargets)
          : headScannableRels(root, scanTargets)
    } catch (e) {
      return dieUndetermined(
        `${FACE_TXT}面枚举(${enumLabel})失败,且**不回退磁盘**:${e instanceof Undetermined ? e.message : (e?.message ?? String(e))}`,
      )
    }
    // 枚举到 0 个可扫源码 = 判据失明,不是"这一端干净"(与守门 70/118"空扫不记绿"同口径);
    // 但**排在"基准语言文件不在面上 ⇒ 跳过"之后** —— 端无独立 i18n(如 desktop)是既有的跳过语义,
    // 磁盘档与 git 档必须同序,否则同一份树在两面给出两种结论(2026-10-16:夹具端无 web 词包时,
    // 先判 0 源码会把"跳过"改成"未判定",--target all 的聚合因此被一枚 2 顶掉真正的红)。
    const rels = [...localeRels, CONTRACT_FILE_REL, ...gitCorpusRels]
    const specs = rels.map(specOf)
    console.log(
      `[${TAG}] 判定面: ${FACE_TXT} blob(${enumLabel} + 一次 cat-file --batch 读满 ${specs.length} 个对象;` +
        `盘上未提交的并行改动不参与本次判定 —— 盘上随后改对不算修好,判的仍是${FACE_TXT}这一份)`,
    )
    try {
      const got = catBatch(root, specs, { maxBuffer: 1 << 29, timeout: 120000 })
      faceTexts = new Map()
      for (const r of rels) faceTexts.set(r, got.get(specOf(r)) ?? null)
    } catch (e) {
      return dieUndetermined(
        `${FACE_TXT} blob 一次批量读取失败,且**不回退磁盘**:${e instanceof Undetermined ? e.message : (e?.message ?? String(e))}`,
      )
    }
    // 基准语言文件不在该面 = 与磁盘档"messages 目录缺失(端无独立 i18n)"同一跳过语义
    if (typeof faceTexts.get(LOCALE_PATHS['zh-CN']) !== 'string') {
      if (report) report.skipped = `基准语言文件不在${FACE_TXT}面(端无独立 i18n)`
      console.log(
        `[${TAG}] 跳过:基准语言文件不在${FACE_TXT}面 ${LOCALE_PATHS['zh-CN']}(端无独立 i18n)`,
      )
      return 0
    }
    if (gitCorpusRels.length === 0) {
      return dieUndetermined(
        `${FACE_TXT}面在 [${scanTargets.join(', ')}] 枚举到 0 个可扫源码文件 —— 判据失效不计通过`,
      )
    }
  } else {
    console.log(
      `[${TAG}] 判定面: 工作树磁盘(--worktree 人工逃生舱;缺省全量档判 HEAD blob,提交链门禁判 --staged 索引 blob)`,
    )
    // 0. 跳过条件:messages 不存在(端无独立 i18n,如 desktop)
    if (!fs.existsSync(ZH_CN_PATH)) {
      if (report) report.skipped = '基准语言文件不存在(端无独立 i18n)'
      console.log(
        `[${TAG}] 跳过:基准语言文件不存在 ${path.relative(root, ZH_CN_PATH)}(端无独立 i18n)`,
      )
      return 0
    }
  }

  const parseFaceJson = (rel, text) => {
    try {
      return JSON.parse(text)
    } catch (e) {
      throw new Error(`JSON 解析失败: ${rel} (${e.message})`)
    }
  }

  // 1. 加载 zh-CN.json + 其他 4 语言(按当轮选定的面)
  console.log(`[${TAG}] target=${name} 加载基准: ${messagesRel}`)
  const localeData = {}
  let leafKeys
  if (GIT_FACE) {
    leafKeys = flatten(parseFaceJson(messagesRel, faceTexts.get(LOCALE_PATHS['zh-CN'])))
    localeData['zh-CN'] = { keys: leafKeys }
    for (const l of LOCALES) {
      if (l === 'zh-CN') continue
      const text = faceTexts.get(LOCALE_PATHS[l])
      if (typeof text !== 'string') {
        console.warn(`[${TAG}] 警告:语言文件不在${FACE_TXT}面: ${LOCALE_PATHS[l]}`)
        localeData[l] = { keys: new Set() }
        continue
      }
      localeData[l] = { keys: flatten(parseFaceJson(LOCALE_PATHS[l], text)) }
      console.log(`[${TAG}] 加载: ${LOCALE_PATHS[l]} (${localeData[l].keys.size} keys)`)
    }
  } else {
    leafKeys = flatten(loadJson(ZH_CN_PATH))
    localeData['zh-CN'] = { keys: leafKeys }
    for (const l of LOCALES) {
      if (l === 'zh-CN') continue
      const abs = path.join(root, LOCALE_PATHS[l])
      if (!fs.existsSync(abs)) {
        console.warn(`[${TAG}] 警告:语言文件不存在: ${path.relative(root, abs)}`)
        localeData[l] = { keys: new Set() }
        continue
      }
      localeData[l] = { keys: flatten(loadJson(abs)) }
      console.log(`[${TAG}] 加载: ${path.relative(root, abs)} (${localeData[l].keys.size} keys)`)
    }
  }

  // 2. 扫描代码(同一面的参照语料;清单 = 装配那一轮枚举的那一份,不再二次 ls-files)
  let scan
  if (GIT_FACE) {
    const items = []
    const unreadable = []
    for (const rel of gitCorpusRels) {
      const text = faceTexts.get(rel)
      if (typeof text !== 'string') {
        unreadable.push(rel) // unmerged / 非 blob / 输出错位 ⇒ 面上取不到正文,逐条点名
        continue
      }
      items.push({ rel, text })
    }
    if (unreadable.length > 0) {
      const shown = unreadable.slice(0, 10).join(', ')
      return dieUndetermined(
        `${unreadable.length} 个索引条目取不到 blob 正文(${shown}${unreadable.length > 10 ? ' …' : ''})——` +
          ` --staged 面**不回退磁盘**,未判定`,
      )
    }
    console.log(`[${TAG}] 扫描代码: ${items.length} 个文件`)
    scan = scanTexts(items)
  } else {
    const files = []
    for (const t of SCAN_TARGETS) walkDir(t, files)
    console.log(`[${TAG}] 扫描代码: ${files.length} 个文件`)
    scan = scanCode(files)
  }
  const { staticRefs, usedNamespaces, dynamicHits } = scan
  console.log(`[${TAG}] 静态引用 key: ${staticRefs.size} 个(去重)`)
  console.log(`[${TAG}] useTranslations/getTranslations namespace: ${usedNamespaces.size} 个`)

  // 3. 死 key
  const deadKeys = new Set()
  for (const k of leafKeys) {
    if (!staticRefs.has(k) && !isInUsedNamespace(k, usedNamespaces)) deadKeys.add(k)
  }
  // 3b. 契约键声明:仅把「有依据且依据已在判定面上逐条核验」的键从死键判定里免除(见文件头注释)。
  //     git 面(HEAD / --staged):契约文件与依据文件都取**被审那一面**(与语料同面同轮);
  //     磁盘逃生舱沿用既有语义 —— 契约读磁盘、依据按 HEAD 核验。
  const contractFaceLabel = face === 'staged' ? '索引面' : 'HEAD'
  let contractRaw = null
  if (GIT_FACE) {
    if (contractPreload !== undefined) contractRaw = contractPreload
    else {
      const text = faceTexts.get(CONTRACT_FILE_REL)
      contractRaw = typeof text === 'string' ? parseFaceJson(CONTRACT_FILE_REL, text) : null
    }
  } else {
    contractRaw = contractPreload !== undefined ? contractPreload : loadContractFile(root).raw
  }
  const { entries: contractEntries, issues: contractShapeIssues } = contractEntriesFor(
    contractRaw,
    name,
  )
  const evidenceTexts = new Map()
  if (GIT_FACE && contractEntries.size > 0) {
    const evRels = new Set()
    for (const decl of contractEntries.values()) for (const ev of decl.evidence) evRels.add(ev.file)
    const rels = [...evRels]
    if (rels.length > 0) {
      try {
        const specs = rels.map(specOf)
        const got = catBatch(root, specs, { maxBuffer: 1 << 29, timeout: 120000 })
        for (let i = 0; i < rels.length; i++) evidenceTexts.set(rels[i], got.get(specs[i]) ?? null)
      } catch (e) {
        return dieUndetermined(
          `契约依据文件在${FACE_TXT}面取不到(${rels.length} 个),**不回退磁盘**:${e instanceof Undetermined ? e.message : (e?.message ?? String(e))}`,
        )
      }
    }
  }
  const { violations: contractViolations, exempted: contractExempted } = verifyContractEntries({
    entries: contractEntries,
    leafKeys,
    deadKeys,
    readHead: GIT_FACE ? (rel) => evidenceTexts.get(rel) ?? null : makeHeadReader(root),
    target: name,
    faceLabel: contractFaceLabel,
  })
  for (const e of contractExempted) deadKeys.delete(e.key)
  const contractHardFail = contractShapeIssues.length > 0 || contractViolations.length > 0
  if (contractExempted.length > 0) {
    console.log(
      `[${TAG}] 契约键声明:${contractExempted.length} 枚按声明免除死键判定(依据已在 ${contractFaceLabel} 逐条核验,不影响 parity/翻译完整性)`,
    )
    for (const e of contractExempted) {
      console.log(`  - \`${e.key}\` ← ${e.reason}`)
      for (const ev of e.evidence)
        console.log(`      依据 ${ev.file}:${ev.line}(须含 ${JSON.stringify(ev.contains)})`)
    }
  }
  for (const issue of contractShapeIssues) {
    console.error(
      `[${TAG}] ❌ ${CONTRACT_FILE_REL} 形状不合法 [${issue.key}]:${issue.problems.join('; ')}`,
    )
  }
  for (const v of contractViolations) {
    console.error(`[${TAG}] ❌ ${CONTRACT_FILE_REL} 声明失效 [${v.code}] ${v.key}:${v.msg}`)
  }
  // 4. 翻译不完整
  const incompleteKeys = new Set()
  for (const k of leafKeys) {
    for (const l of LOCALES) {
      if (l !== 'zh-CN' && !localeData[l].keys.has(k)) {
        incompleteKeys.add(k)
        break
      }
    }
  }

  // 5. 统计
  const totalLeaves = leafKeys.size
  const totalRefs = staticRefs.size
  const totalNamespaces = usedNamespaces.size
  const deadCount = deadKeys.size
  const incompleteCount = incompleteKeys.size
  const deadRatio = totalLeaves > 0 ? ((deadCount / totalLeaves) * 100).toFixed(1) : '0.0'
  const summary = {
    scannedAt: new Date().toISOString(),
    totalLeafKeys: totalLeaves,
    totalStaticRefs: totalRefs,
    totalUsedNamespaces: totalNamespaces,
    deadKeyCount: deadCount,
    deadKeyRatio: deadRatio + '%',
    incompleteKeyCount: incompleteCount,
  }

  // 判定凭据一次性回填(dryRun / --staged / 全量 三条返回路径共用同一份终值 ——
  // deadCount、maxDead、contractHardFail 在此已全部落定,后面不会再变)。
  if (report)
    Object.assign(report, {
      deadCount,
      maxDead,
      exitOnDead,
      contractHardFail,
      contractIssueCount: contractShapeIssues.length + contractViolations.length,
      // 合并面归因需要:死键逐枚点名(已扣契约免除),调用方用它减去各父的死键集。
      deadKeys: [...deadKeys],
    })

  console.log('\n=== 总览 ===')
  console.log(`  基准语言 leaf keys: ${totalLeaves}`)
  console.log(`  代码静态引用 key: ${totalRefs}`)
  console.log(`  useTranslations/getTranslations namespace: ${totalNamespaces}`)
  console.log(
    `  死 key: ${deadCount} (${deadRatio}%)${maxDead > 0 ? ` · 存量基线 ${maxDead}(超出 ${Math.max(0, deadCount - maxDead)} 枚)` : ''}`,
  )
  console.log(`  翻译不完整 key: ${incompleteCount}`)
  console.log(`  契约键声明免除: ${contractExempted.length} 枚(仅免死键判定)`)
  console.log(`  动态 t(\`prefix.\${var}\`) 命中: ${dynamicHits.length} 处`)

  if (dryRun) {
    console.log(`\n[${TAG}] --dry-run:跳过报告写入`)
    if (contractHardFail) return 1
    if (exitOnDead && deadCount > maxDead) return 1
    return 0
  }

  // 5b. --staged 档不写报告:提交链审计不得在盘上留新产物(全量档的报告行为逐字保留,
  //     CI / check:all 仍产出 .ihui-agent/tmp/i18n-dead-keys-*.md)。
  if (face === 'staged') {
    console.log(`\n[${TAG}] --staged 档:不写报告文件(结论已在 stdout;需要报告请跑全量档)`)
    if (contractHardFail) return 1
    if (exitOnDead && deadCount > maxDead) {
      console.error(`[${TAG}] --exit 1:发现 ${deadCount} 个死 key(基线 ${maxDead},新增 ${deadCount - maxDead}):`)
      for (const k of deadKeys) console.error(`  - ${k}`)
      return 1
    }
    return 0
  }

  // 6. 生成 markdown 报告
  const lines = []
  const L = (s = '') => lines.push(s)
  L(`# i18n 死 key 审计报告(${TODAY},target=${name})`)
  L()
  L(`> 自动生成 by \`scripts/${TAG}.mjs\`(2026-07-26 公共函数抽象到 _i18n-scan-helpers.mjs)`)
  L(`> target=${name},messagesPath=${messagesPath}`)
  L(
    `> 判定面:**${
      face === 'head'
        ? 'HEAD blob(缺省全量档)'
        : face === 'staged'
          ? '索引 blob'
          : '工作树磁盘(--worktree 人工逃生舱)'
    }** —— 干净检出(CI)上三面同值;共享工作树上只有 HEAD 面等于"提交真正带上的那一份"`,
  )
  L('## 总览')
  L(`- target:**${name}**`)
  L(`- 扫描文件:5 语言(\`${LOCALES.map((l) => LOCALE_PATHS[l]).join('`, `')}\`)`)
  L(`- 递归 leaf key 总数:**${totalLeaves}**`)
  L(`- 代码静态引用 key(全路径 \`t('a.b.c')\` 形式):**${totalRefs}**(去重)`)
  L(
    `- \`useTranslations/getTranslations('namespace')\` 命名空间:**${totalNamespaces}** 个(命名空间下所有 key 视作潜在引用,启发式)`,
  )
  L(`- 死 key 数量:**${deadCount}**(占比 **${deadRatio}%**)`)
  L(`- 翻译不完整 key 数量:**${incompleteCount}**`)
  L(`- 动态 t(\`prefix.\${var}\`) 命中:${dynamicHits.length} 处`)
  L('## 死 key 列表(按 namespace 分组)')
  if (deadCount === 0) {
    L('_无死 key_ ✅')
  } else
    for (const [ns, keys] of groupByNamespace(deadKeys)) {
      L(`### \`${ns}.*\`  (${keys.length} 个)`)
      for (const k of keys) L(`- \`${k}\``)
    }
  L(`## 契约键声明(${CONTRACT_FILE_REL},仅免除"死键"判定)`)
  L(
    '> 这些键在本端无静态引用**不是孤儿**,而是跨端词包契约 / 被测试钉住的形状键。' +
      '每条依据都按 HEAD 内容核验过(文件存在 + 行号在范围内 + 该行含被引用的标识符);' +
      '依据不成立即判红。**parity / 翻译完整性 / 语言纯度一律不受本节影响。**',
  )
  if (contractExempted.length === 0) {
    L('_本端无契约声明命中_')
  } else {
    for (const e of contractExempted) {
      L(`- \`${e.key}\` — ${e.reason}`)
      for (const ev of e.evidence) L(`  - 依据 \`${ev.file}:${ev.line}\`(须含 \`${ev.contains}\`)`)
    }
  }
  if (contractShapeIssues.length + contractViolations.length > 0) {
    L('### ❌ 声明失效清单(必改,不影响退出码的"死键"语义)')
    for (const issue of contractShapeIssues)
      L(`- [SHAPE] \`${issue.key}\`:${issue.problems.join(';')}`)
    for (const v of contractViolations) L(`- [${v.code}] \`${v.key}\`:${v.msg}`)
  }
  L('## 翻译不完整 key 列表(5 语言中任一缺失)')
  if (incompleteCount === 0) {
    L('_翻译完整_ ✅')
  } else
    for (const [ns, keys] of groupByNamespace(incompleteKeys)) {
      L(`### \`${ns}.*\`  (${keys.length} 个)`)
      for (const k of keys) {
        const missingLangs = LOCALES.filter((l) => l !== 'zh-CN' && !localeData[l].keys.has(k))
        L(`- \`${k}\`  (缺: ${missingLangs.join(', ')})`)
      }
    }
  L('## 动态 key 提示(代码中拼接的 key,无法静态扫描)')
  if (dynamicHits.length === 0) {
    L('_未发现动态 t(`prefix.${var}`) 调用_')
  } else {
    L(
      `共 ${dynamicHits.length} 处动态 key 调用,这些 key 即使在 zh-CN.json 中定义也无法通过静态扫描验证,建议人工核对:`,
    )
    const byFile = new Map()
    for (const h of dynamicHits) {
      if (!byFile.has(h.file)) byFile.set(h.file, [])
      byFile.get(h.file).push(h)
    }
    for (const [f, hits] of byFile) {
      L(`- \`${f}\`(${hits.length} 处)`)
      for (const h of hits.slice(0, 3)) L(`  - L${h.line}: \`${h.snippet}\``)
      if (hits.length > 3) L(`  - ... 另 ${hits.length - 3} 处`)
    }
  }
  L('## 排除项')
  L('- 目录:node_modules / .next / dist / __tests__ / tests / __mocks__ / fixtures')
  L('- 文件:`*.test.ts(x)` / `*.spec.ts(x)` / `*.d.ts`')
  L('---')
  L(`_Generated at ${summary.scannedAt}_`)

  const outPath = out
    ? path.resolve(root, out)
    : path.join(root, outputPattern.replace('{date}', TODAY))
  fs.mkdirSync(path.dirname(outPath), { recursive: true })
  fs.writeFileSync(outPath, lines.join('\n') + '\n', 'utf8')
  console.log(`\n[${TAG}] 报告写入: ${path.relative(root, outPath)}`)

  if (contractHardFail) {
    console.error(
      `[${TAG}] ❌ 契约声明不成立:${contractShapeIssues.length} 处形状不合法 + ${contractViolations.length} 处依据失效` +
        ` —— 修 \`scripts/i18n-contract-keys.json\`(补真实依据或删掉过期条目),不要把它改成静默通过`,
    )
    return 1
  }
  if (exitOnDead && deadCount > maxDead) {
    console.error(
      `[${TAG}] --exit 1:发现 ${deadCount} 个死 key(存量基线 ${maxDead},新增 ${deadCount - maxDead})` +
        (maxDead > 0 ? ' —— 只拦新增;清掉存量后请同批下调 scripts/data/i18n-dead-key-baseline.json' : ''),
    )
    return 1
  }
  return 0
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
