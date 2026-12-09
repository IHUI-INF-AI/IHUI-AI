#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/* eslint-disable no-console -- 守门脚本为 CLI 工具,需 console 输出诊断信息 */
/**
 * check-gate-wiring.mjs — 守门脚本「造好没装车」对账门
 *
 * 病理(本仓已三次实证):守门脚本写好了、文档也写了「已接入 pre-commit 第 NN 项 blocking」,
 * 但**实际没有任何调用点**,门禁形同虚设。已知实例:
 *   - 守门 64 族 check-adapter-style-parity / check-adapter-wiring
 *   - 守门 70 scan-hardcoded-zh(2026-07-20 即存在,从未接入守门链)
 *   - 守门 69 同批 check-declared-shortcuts
 * 本门把「声称已接线」与「实际被接线」做机械对账,让这类撒谎在机制层面不可能存活。
 *
 * 权威接线点五处(缺一即漏判 —— 这是结构事实,不是设计偏好):
 *   1. scripts/guardian-runner.mjs 的所有 `script: '<name>.mjs'` 值
 *   2. scripts/lib/pre-commit-hook.js   ← 2026-09-22 起 pre-commit 的真实逻辑在这里
 *   3. .husky/ 下其余钩子(pre-push / commit-msg / post-commit / …)
 *   4. 根 package.json 的 scripts 字段
 *   5. .github/workflows/*.yml 与 scripts/run-8end-consistency-cert.mjs(弱一档:CI 接线)
 *
 * ⚠ 本门必须知道的坑:`.husky/pre-commit` 自 2026-09-22 起已退化成薄壳(只有一行
 *   `wscript //nologo scripts/hook-run-hidden.vbs pre-commit scripts/lib/pre-commit-hook.js`)。
 *   **任何以 .husky/pre-commit 为判据的核查都会得出相反结论**(把有效接线的门判成红,
 *   典型反例 check-pwsh-version.mjs 实际在 scripts/lib/pre-commit-hook.js:560)。
 *   本门把点 2 独立列出,并把薄壳一并纳入点 3 的采集范围(只多不少,不会造成假绿)。
 *
 * 判据(宁漏不误报 —— 本仓教训原话:「刻意只认肯定形态,避免阻塞他人提交」):
 *   R1 blocking:脚本自身**头部注释**用**肯定式**声称已接线(集成位置 / 接入 pre-commit /
 *              pre-push / guardian-runner 第 N 项 / CI 必跑 / CI / pre-commit),但五处全部零命中。
 *              2026-09-24 收紧:声称窗口含「可选/手动/后续项/待接/已废弃…」等**未来时或
 *              如实否定**措辞时不判红(那是「还没接线」的诚实说明,不是撒谎);逐出现点各判,
 *              任一处为肯定式即成立。
 *   R2 blocking:AGENTS.md / docs/GATEKEEPERS.md(文档面取材 = HEAD∪索引,见下方「取材铁律」的例外条款)
 *              点名 scripts/<name>.mjs 且**同一句**(句界 。；;\n)出现
 *              「接入/blocking/BLOCKING/守门/pre-commit/必跑」,但五处全部零命中。
 *              2026-09-24 收紧:原「同一条款」过粗(条款按空行切,bullet 列表整块算一条,
 *              于是块内他句的「守门」会把顺带提到的脚本一并判成撒谎),现要求同句。
 *   R3 只报数 :脚本存在、五处零命中、且没有任何**肯定式**「已接线」声称 → 仅计数(本仓大量
 *              脚本是 CLI 工具或被分发器派生,判红会满天假红)
 *   R3 台账  :gate-wiring-allowlist.json 的 `r3Register` 区块逐枚登记归属
 *              (CLI-tool / deprecated / should-wire / unknown)+ `reviewBy`;本门只报
 *              「已登记 N / 未登记 M」与过期 warning,并校验字段形态。**不并入 reds,
 *              也不改 R3 的任何计数/判红阈值** —— 未登记者继续只报数,不判红。
 *   R3 登记面(2026-11-05 扩面,治理债②「接」的一半):`filterR3FacePaths` 把**登记/留痕面**从
 *              门形脚本(check-/scan-/guard-)扩到 `scripts/` 直属全部 `.mjs`。扩的只是
 *              「逐枚定性留痕」那一层 ⇒ R3 未登记者**仍只报数、永不进 reds**(§12e:升 blocking
 *              的前置 = 存量归零,而现读存量 = `summarizeR3Register().unregisteredCount` 远大于 0;
 *              一装就把「零调用」变成天天逼人 --no-verify 的恒红门,连带废掉全部守门)。
 *              R1/R2/R4/R5/R7/R8/R9/R13 的候选集**一字未动**(仍取 `filterGatePaths`)。
 *   R3 腐烂  blocking(§0.7「验过才免」):`r3Register` 条目指向的脚本**在被审面(HEAD `scripts/`
 *              直属)已不存在** ⇒ 判红。这一支与上面那条「只报数」是两件事:登记是**声明**,
 *              声明失守必须响,否则台账会替已消失的脚本作保。前置 = 现读腐烂存量 0(2026-11-05
 *              `findR3RegisterRot` 现读 0 枚)才升档;条目存在而已被接线(不再命中未接集)仍是
 *              warning(现读存量 1 枚 check-format-support-parity.mjs ⇒ 升红即恒红,§12e)。
 *   弱接线    :仅点 5 命中 → 不算红,单独计数如实报出
 *   R4 blocking:**反向**差集 —— 已在五处权威点登记的门,AGENTS.md/README.md(文档面取材 =
 *              HEAD∪索引)通篇没点名(文档看不见的门会被重复造或被绕过)。2026-09-24 由"仅报数"升档,前置 =
 *              真仓缺口 48→0 已清零;比对宽松到"出现去后缀同名即算点名",只会漏报不会误拦。
 *   R5 blocking:同一 id 在 guardian-runner 里登记多道门 ⇒ 串 skipEnv 与失败归属(同日实测撞号)。
 *   R8 blocking:某道门的 `stagedTriggers` 一旦让归一层(`lib/guardian-triggers.mjs`)当场抛错,
 *              runner 那个 `for (const check of effectiveChecks)` 循环**没有 catch** ⇒ 整条
 *              pre-commit 中止,后果与崩点相同(实测:同型 TypeError 在钩子日志里出现 3 次 =
 *              3 枚提交崩掉,每枚都被 --no-verify 兜住 ⇒ 152 道门对那 3 枚全废)。红条件
 *              **直接调用那道契约**而不是本门自己写形状规则:裸字符串已由 lib 有意救援
 *              (2026-09-25 起归一成单前缀),本门再判红就是两道门互相矛盾 ⇒ 恒红逼人跳门;
 *              它只计入「已救回」报数。值不是字面量(变量/模板串)⇒ 计入「判不出」如实报出。
 *   R6 只报数 :同一 skipEnv 挂两个以上条目(本仓 id 2/2n-web 是刻意共用,故不判红)。
 *   R10 默认只报数 / `--strict` 判红:**反向**的另一半缺口 —— 文档/登记表以可机械识别形态
 *              点名了某道守门(`scripts/check-x.mjs` 或 `守门 NN`/`guardian id NN`),而实现侧
 *              找不到对应条目。R1–R9 的候选集全部来自"门体在不在被审面上",所以**门被改名或
 *              删掉时它们一起失明**(账面一路绿灯而那条规则根本不存在);R10 从文档侧建候选,
 *              只取那一格没人看的:门体不在面上 + 同行有接线断言 ⇒ 真缺口。三态分开报数不并桶
 *              (真缺口 / 叙述性举例 / 台账已登记),编号维**永不判红**(AGENTS 明令"编号以
 *              runner 现值为准,勿照抄文档")。与 R4 严格互补不重复计债:R4 判"runner 有、文档无"。
 *              判据头注记着 2026-09-28 的现读三态计数与"为什么现读 0 也不开 blocking"。
 *   R11 blocking:CI 面(.github/workflows/)出现任一门的 `--update-baseline` ⇒ 守门基线被
 *              CI 自动刷新,防劣化承诺变成自动追认(票 G-665;现状是巧合而非约束,30 个脚本
 *              暴露该旗标而 workflow 面一行判据都没有)。各门自带该旗标是合法的人工巡检档,
 *              本维不判脚本自身、只判 CI 面;取材 = HEAD ∪ 索引(与 R2/R4 例外同源:同一枚
 *              提交里把旗标写进 workflow 时,pre-commit 阶段还没进 HEAD),索引面走 --cached,
 *              刻意不落无 rev 的 git grep(那搜的是工作区)。grep 异常 = 判红(查不了 ≠ 没有);
 *              CI 面两面皆无 workflow = 判红(判据无对象不是通过,R9 同一条教训)。
 *              双向用例:self-test P41/P41b(解析)+ M5(CI 面注入即红)+ E2 基线恰两红
 *              (现状必绿的反向锁)。

 *   R12 默认只报数 / `--strict` 判红:登记表文档 ↔ 代码注册表的**反向**对账(票 G-776;
 *              首接一处:docs/UI_GUIDELINES.md §3.1 角色↔px ↔ packages/design-tokens/src/radius.js
 *              的 RADIUS_ROLES/RADIUS_STEPS)。R10 管守门**门体**的点名,R12 管数据/角色**注册表**:
 *              文档表列了而代码注册表没有,与门体同名不同命是同一格 blindness。两侧一律**现读**
 *              (索引优先、退回 HEAD,与 R2/R4 文档面例外同源:同一枚提交里"改注册表 + 同步文档行"
 *              不得被自己判红),门内零手抄 —— 在门里抄第二份清单正是本票反对的漂移面。三态分开
 *              报数不并桶:文档列了代码没有 ⇒ 真缺口(默认报数,--strict 判红);代码有文档没列 ⇒
 *              只报数(该方向归 R4 既有行为,本维不并债);同角色不同 px ⇒ 报数(--strict 一并判红,
 *              "照文档写必错"同源);任一侧枚举到 0 行 ⇒ 未判定,不冒绿也不冒红。
 *              双向用例:self-test R12a-R12g(端到端夹具 + 变异还原)+ 镜像测试 T-R12。
 *   R13 blocking:注册表里**两道门挤进同一个对象字面量**(少写一个闭合 `},`)⇒ 后写的 `id:`/`script:`
 *              把先写的整个覆盖掉,被吞的那道门从注册表静默消失。R5 结构上看不见它(合并体里每枚 id
 *              各只出现一次,不撞号),按条目数/id 字面量数对账也看不见(两种形态计数相等)。
 *              2026-10-19 实测:`gate-registry-insert.mjs` 把门 224 的字段插进了并发会话刚立的门 225
 *              对象里 ⇒ 225 从落地到被发现**一条都没跑过**(`grep -c "[225]" .ihui-agent/state/hook-logs/pre-commit.log` = 0),
 *              而这道对账全程 RC=0。插号器只保证"号没被占",不保证"插进去之后条目边界还在"。
 *              取材与 R8/R9 同张注册面(--staged 读索引):造出合并的那枚提交必须当场被拦,而不是等
 *              下一次提交才响 —— 代价是那次提交里被吞的门一条都没跑。`id` 引号与裸数字两形态都认
 *              (本门基线夹具自己就写 `{ id: 1, ... }`,只认引号即对新立门失明)。
 *              双向用例:self-test R13a-R13i(含 R5 失明对照 + 面纪律)+ 镜像测试 T29/T30。

 *   R7 blocking:台账 type=dispatcher 的"依据"文件不存在、或文件里没提被豁免脚本 =
 *              假依据(实测抓到 check-lock.mjs 一条编造的 dispatcher 说明)。
 *   R9 blocking:注册表点名要跑的 `script:` 文件**不在这张面上** ⇒ runner 去 `node scripts/<它>`
 *              必 MODULE_NOT_FOUND ⇒ 该门恒红 ⇒ **每一次提交被逼 --no-verify、链上全部守门作废**。
 *              立因是同一型第二次实录(2026-09-27 门 148:脚本在 HEAD 与远端都在,而索引与磁盘
 *              都没有 —— 外部清理删文件后被一次 `git add -A` 记成暂存删除)。R1/R2/R4 结构上
 *              看不见这一格:它们的候选集按"脚本在不在被审面"枚举,脚本不在就连候选都不生成。
 *              注册面与存在性面**必须同面同轮**(--staged 读索引 ⇒ 存在性也读索引),否则并发
 *              推进的瞬间会产出一把自洽却基准错位的尺子;注册表解析到 0 条 ⇒ 判"尺子失效"而非通过。
 *   ⚠ 收紧判据只能**更准**,不得为消红整体关掉 R1/R2;每一次收紧必须配「这种提法不得判红」
 *     的负向用例**与**「那种提法必须判红」的阳性用例(双向),见 --self-test P15-P20 与 M7、M8。
 *
 * 取材铁律:一律按 **HEAD 提交内容**判,不读工作区(本机是多会话共享工作区,工作区文件
 *   可能滞后/脏,读它会产出相反结论)。**2026-09-26 取材收口(门 118)**:所有 **blob 正文**
 *   改经 `scripts/lib/face-reader.mjs` 的 `catBatch` **一次批量预取**(层兜住 git 绝对路径 /
 *   batch 的 stdio[0]=pipe / fork 风暴 / junction 穿根 / maxBuffer 五件各门自己写必错的事);
 *   只做**路径枚举/存在性/内容检索**的调用(`ls-tree --name-only` / `git grep`)不读整篇 blob、
 *   层无对应出口,**留原样** —— 把它们硬算成"读内容"再重写会把判据换掉(本仓登记过的假阳型)。
 *   子进程一律 execFileSync(<git 绝对路径>,
 *   ['-c','safe.directory=*','-C',root,…],{ windowsHide:true, timeout, maxBuffer })。
 *   取文件内容**不 .trim()**(尾行曾被吃掉,使一道自愈闸静默失效一整天);只有取 sha 才 trim。
 *   **例外(2026-09-24,文档面 R2/R4)**:AGENTS.md / README.md 按 **HEAD ∪ 索引(staged)**判。
 *   成因是本门在 pre-commit 阶段读取,而 HEAD 还是"提交前"——同一枚提交里注册守门又补文档点名行时,
 *   文档行尚未进 HEAD 就会被判 R4 红(结构性时序陷阱);89 是 blocking,唯一出路 --no-verify 会连带
 *   废掉全部约 110 道守门。"正在被这枚提交写进仓库的文档内容"必须参与判定。
 *   边界:**不得退化成读工作区**(他人未提交的编辑不算仓库内容,守门 57/77/83 同取向);
 *   索引取不到(未暂存 / 未合并冲突态 / 非 git 环境)退回 HEAD,HEAD 也取不到退回空串,
 *   实际用的口径由结论行 / --json 的 docSourceModes 如实报出,不得静默。
 *   R1(各门脚本头部声称)与 R7(台账依据文件)**不在此例外内**,仍只判 HEAD。
 *
 * 用法:
 *   node scripts/check-gate-wiring.mjs                 全量对账(人类可读)
 *   node scripts/check-gate-wiring.mjs --json          全量对账(JSON,供其它工具消费)
 *   node scripts/check-gate-wiring.mjs --staged        同全量(见下方 --staged 语义说明)
 *   node scripts/check-gate-wiring.mjs --self-test     独立临时假仓库端到端正反对照
 *   node scripts/check-gate-wiring.mjs --root=<dir>    指定仓库根(自测夹具必须显式注入)
 *
 * --staged 语义(明确定义,二选一里选「仍做全量对账」):
 *   本门是**全量对账型**,与守门 78 check-workspace-dep-links 同族同治。理由:破损与
 *   「本次改了什么」无关 —— 接线点固定在那五处文件里,任何一处被并行会话改回旧基线、
 *   或新脚本被提交而无人登记,都不会体现在暂存集里;按暂存收窄恰好放过整类。
 *   暂存集取不到/为空同样按全量判(防「空暂存恒绿」,守门 70 教训)。
 *
 * 反假绿护栏:被测全集为空 → exit 1(绝不报绿)。
 * 自检:--self-test(独立临时仓库,不依赖真仓内容)+ node --test scripts/tests/check-gate-wiring.test.mjs
 * 紧急跳过:HUSKY_SKIP_GATE_WIRING=1
 */

import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { basename, dirname, join, resolve } from 'node:path'
import { pathToFileURL, fileURLToPath } from 'node:url'
import { mkScratch, rmScratch } from './lib/scratch-dir.mjs'

const __filename = fileURLToPath(import.meta.url)
const __dirname = dirname(__filename)
const DEFAULT_ROOT = resolve(__dirname, '..')

/** 本门自身豁免:创建当期 HEAD 里还没有它(鸡生蛋),接线由登记方补齐 */
const SELF_EXEMPT_SCRIPT = 'check-gate-wiring.mjs'

/**
 * 文档面参与判定的权威文档。预取规格按它生成;docReader.read(...) 的调用点是
 * 字面量(镜像测试 T15 的装车锁)—— 两处若漂移(新增第三份文档忘了进这里),
 * 后果是 blobOf 对未预取规格**当场抛** ⇒ exit 2 大声失败,不会静默错判。
 *
 * 2026-11-05 增列 docs/GATEKEEPERS.md:AGENTS.md 的「守门脚本速查」整节已迁到该文档 §10,
 * R2 只扫 AGENTS.md 时整节接线声明全部脱离射程(实测改前声明只在该文档时 R2 判 0 红)。
 * 该文档**只进 R2**,R4 的文档面仍是 AGENTS.md ∪ README.md(不顺手扩 R4 的判据)。
 */
const DOC_FILES = ['AGENTS.md', 'README.md', 'docs/GATEKEEPERS.md']

/** R2 的被审文档面(句级声称对账);两份互不替代,同一句在两份都出现时按原文去重 */
export const R2_DOC_PATHS = ['AGENTS.md', 'docs/GATEKEEPERS.md']

// R8 的红条件**不自己发明**:直接取 runner 归一层(lib/guardian-triggers.mjs)的契约 ——
// 那道 lib 自 2026-09-25 起负责判定"什么形态会让整批门中止",本门若另写一套形状规则,
// 两边必然漂移(而漂移的方向永远是某道门对合法注册恒红 ⇒ 逼人 --no-verify ⇒ 全部守门作废)。
import { normalizeTriggers } from './lib/guardian-triggers.mjs'
import { catBatch, gitRaw, Undetermined } from './lib/face-reader.mjs'
import { isFlagValueToken } from './lib/flag-value.mjs'
import { makeRegistrar } from './lib/selftest-registrant.mjs'

// ─── git 派生出口(§5b:不得依赖环境) ───────────────────────────────────
//
// 2026-10-08(gitRaw 型 B 收尾批)git 出口收口:本文件自拼派生 `git()`(约 25 个调用面:ls-tree/
// ls-files/rev-parse/getBlob/gitGrep/gitGrepNumbered/各 --self-test 夹具的 init/add/commit)
// 迁取材层 scripts/lib/face-reader.mjs 的 `gitRaw`;`let GIT_BIN = 'git'` + ensureGitBin()
// (动态 import 解析 + 硬编码三候选兜底)与 `await ensureGitBin()` 调用点随之删除 ——
// 二进制解析由层承担。行为面对照:
//  · 二进制:旧 ensureGitBin 链(resolveGitBin() → Program Files 三硬编码,不经 --version 验证)
//    → 层内 `resolveGitBin() || 'git'`(同一 resolveGitBin 主链 + PortableGit 扫描 + 每候选
//    --version 验证;旧硬编码候选也多在层链覆盖面内)⇒ 同规且更稳,无环境依赖面不变。
//  · `-c safe.directory=*` + `-C <root>` 同;stdio 旧两支同形 ['ignore','pipe','pipe'] →
//    层无 input 态同形(opts.quiet 本是 no-op —— 三元两支逐字节相同,随迁省去);
//    timeout 旧 120000 显式保留({timeout:120_000});maxBuffer 旧 64MB → 层 64MB 同值
//    (ja 语言包 1.08MB 的历史教训继续由层承担);windowsHide 由层带;层另带
//    core.quotepath=false 与 EBUSY 兜底(本门 pathspec 全 ASCII,quotepath 无涉)。
//  · env 维度(opts.env):gitRaw 的 opts {input,timeout,maxBuffer,binary} 无 env 形态 ⇒
//    走第五批(f0c95f3567)同款**同步派生窗口**配方 —— 派生阻塞事件循环,窗口内无并发 JS
//    可读 process.env,临时置入 opts.env 键值、finally 逐键还原(含 undefined ⇒ delete)。
//    本文件 opts.env 的唯一调用面是夹具的 `{ ...process.env, GIT_CONFIG_COUNT: '0' }`
//    (纯 process.env 全量展开 + 单键覆写):该形态下窗口子进程 env 与旧 `env: opts.env`
//    全量替换**逐键等值**。⚠️ 边界:若将来出现**缩减式** env(意图剥掉某变量),窗口配方
//    盖不住(残余变量会漏进子进程),届时不得硬套,须另走显式 env 通道(参照 bypass-git
//    git() 不迁的同一判定)。无 opts.env 的调用面:旧 `env: opts.env || process.env` 与层
//    继承 process.env 同面。
//  · 失败折值一字未动:gitGrep/gitGrepNumbered 的 catch 仍判 err.status===1=无匹配、其余
//    {ok:false, err:串};err 文案换源(err.stderr → 层 Undetermined 消息,含 git stderr
//    首行,兜底链 `stderr || message || err` 原样保留自动接住)。rc=0 正常返回 stdout 同。

/** 统一的 git 调用:gitRaw 层派生(绝对路径 git + safe.directory + windowsHide + timeout + maxBuffer)。 */
function git(args, root, opts = {}) {
  const env = opts.env
  if (!env) return gitRaw(args, root, { timeout: 120_000 })
  const saved = []
  for (const [k, v] of Object.entries(env)) {
    saved.push([k, process.env[k]])
    process.env[k] = v
  }
  try {
    return gitRaw(args, root, { timeout: 120_000 })
  } finally {
    for (const [k, v] of saved) {
      if (v === undefined) delete process.env[k]
      else process.env[k] = v
    }
  }
}

/**
 * 多模式 git grep 的分片粒度(**性能常量,不参与任何判定**)。
 * 现读实测 2026-11-10:475 个 -e 字面模式打 scripts/guardian-runner.mjs(497KB) +
 * scripts/git-guardian.mjs(801KB) 一发 19.1s,切成每片 64 个后顺序合计 3.5s;
 * 两轮全路径合计 42.5s → 6.0s。并发反而更慢(15 个 git 进程在 Windows 上争用 10.8s),
 * 故只做顺序分片,不引入任何异步 / 并发层。
 */
export const GREP_PATTERN_SHARD_SIZE = 64

/** 纯函数:按固定大小切模式列表,顺序与并集逐字守恒(空表 ⇒ 0 片)。 */
export function shardPatterns(patterns, size = GREP_PATTERN_SHARD_SIZE) {
  // size=0 / 负数 / 小数会让 for 的步长失效 ⇒ 死循环。宁可当场抛,也不静默挂死一门守门。
  if (!Number.isInteger(size) || size < 1) throw new RangeError(`分片大小必须是正整数,实得 ${size}`)
  const out = []
  for (let i = 0; i < patterns.length; i += size) out.push(patterns.slice(i, i + size))
  return out
}

/**
 * 纯函数:把逐片 git grep 结果按序拼回一份 stdout。任一片 !ok 立即**原样返回该失败**
 * (调用方照旧 return 2),绝不静默吞掉、也绝不只拼成功片。生成器入参保证遇失败即停,
 * 后续分片一次都不派生。
 */
export function mergeGrepShardResults(results) {
  const outs = []
  for (const r of results) {
    if (!r.ok) return r
    outs.push(r.out)
  }
  return { ok: true, out: outs.join('\n') }
}

/** git grep 在无匹配时 exit 1:区分「无匹配」与「git 自身异常」,绝不静默放行 */
function gitGrepOnce(patterns, rev, paths, root) {
  const args = ['grep', '-o', '-I', '-F']
  for (const p of patterns) args.push('-e', p)
  args.push(rev, '--', ...paths)
  try {
    return { ok: true, out: git(args, root, { quiet: true }) }
  } catch (err) {
    const code = err && typeof err.status === 'number' ? err.status : -1
    if (code === 1) return { ok: true, out: '' } // 1 = 无匹配(git grep 语义)
    return { ok: false, out: '', err: String((err && err.stderr) || (err && err.message) || err) }
  }
}

function* grepShardResults(parts, rev, paths, root) {
  for (const part of parts) yield gitGrepOnce(part, rev, paths, root)
}

/**
 * 多模式 git grep:命令、参数、rev、pathspec、取材面**全部不变**,只把过长的 -e 列表
 * 切片顺序跑再把 stdout 拼回。parseGrepHits 按行解析且用 Set 收敛 ⇒ 分片并集与一次性
 * 全模式逐字等价(真仓 7 个权威点 × 2 轮对拍 14/14,2026-11-10)。失败折值原样上抛。
 */
function gitGrep(patterns, rev, paths, root) {
  return mergeGrepShardResults(grepShardResults(shardPatterns(patterns), rev, paths, root))
}

/**
 * 纯函数(§22c):把一次 git grep 的 stdout 按 rev:path:match 里的 path 归属回填各接线点。
 * 归属判据 = 该点在 HEAD 面上展开出的文件清单(pt.files);husky 点仍按 .husky/ 前缀再收一道
 * (这两条与改前的逐点循环逐字同义,只从循环体搬进单份纯函数,不新增第二份口径)。
 */
export function assignGrepHitsToPoints(grepOut, knownNames, points) {
  const byPath = parseGrepHits(grepOut, knownNames)
  const hits = new Map()
  for (const pt of points) {
    const owned = new Set(pt.files)
    const set = new Set()
    for (const [path, names] of byPath) {
      if (!owned.has(path)) continue
      if (pt.id === 'husky' && !path.startsWith('.husky/')) continue
      for (const n of names) set.add(n)
    }
    hits.set(pt.id, set)
  }
  return hits
}

/**
 * 文档面取材口径(R2/R4,2026-09-24 立):HEAD ∪ 索引(staged 内容)。纯函数,供自检与镜像测试钉死。
 *
 * 为什么必须并上索引:本门在 pre-commit 阶段跑,HEAD 还是「提交前」的状态。新会话在**同一枚提交**
 * 里注册守门并补 AGENTS.md 点名行时,文档行还没进 HEAD,旧「仅 HEAD」口径把正在入库的那行判成
 * R4 红(或对应场景的 R2 漏判)。89 是 blocking,恒红的唯一出路是 --no-verify,连带废掉全部守门 ——
 * 「正在被这枚提交写进仓库的文档内容」必须参与判定。
 *
 * 硬边界:**不得读工作区**(readFileSync 不参与文档面取材)。多会话共享工作区里他人未提交的编辑
 * 按定义不是仓库内容,算进来会产出与真实提交相反的结论(守门 57/77/83 同取向)。
 * 索引取不到(未暂存 / 未合并冲突态 / 非 git 环境)→ 退回 HEAD;HEAD 取不到 → 退回空串;
 * mode 字段如实说明用了哪个口径,供结论行输出,不得静默。
 *
 * @param headText  {string|null} `git show HEAD:<path>` 的内容(null = HEAD 里没有该文档)
 * @param indexText {string|null} `git show :<path>`(索引/staged)的内容(null = 索引里没有)
 */
export function combineDocSources({ headText, indexText }) {
  const hasHead = typeof headText === 'string'
  const hasIndex = typeof indexText === 'string'
  if (hasHead && hasIndex) {
    if (headText === indexText) return { text: headText, mode: 'HEAD(索引同内容)' }
    // 并集:两侧内容都参与判定(R2 按条款切、R4 按子串比,拼接顺序不影响结论)
    return { text: `${indexText}\n${headText}`, mode: 'HEAD∪索引(两侧不同内容,取并集)' }
  }
  if (hasIndex) return { text: indexText, mode: '仅索引(HEAD 无该文档)' }
  if (hasHead) return { text: headText, mode: '仅HEAD(索引无该文档/未暂存,已退回)' }
  return { text: '', mode: '取不到(HEAD 与索引均无该文档,按空串)' }
}

/**
 * 按路径读取权威文档:HEAD 与索引各取一份,交给 combineDocSources 归并;
 * modes() 返回每份文档实际使用的口径(结论行如实报出用哪个,绝不静默)。
 *
 * 2026-09-26 取材收口:两侧内容改由**同一批** catBatch 预取的 map 提供(blobOf),
 * 归并判据(HEAD∪索引/退回链/口径如实报出)**一字未动** —— 并集语义是本门的核心防线,
 * 换的只是"内容从哪条管子来",不是"哪些面参与判定"。
 */
function makeDocReader(blobOf) {
  const used = []
  const seen = new Set()
  const read = (rel) => {
    // 规格已随主批预取;取不到(null)= 该面没有这份文档,由 combineDocSources 按退回链处置
    const headText = blobOf(`HEAD:${rel}`)
    const indexText = blobOf(`:${rel}`)
    const r = combineDocSources({ headText, indexText })
    if (!seen.has(rel)) {
      seen.add(rel)
      used.push(`${rel}=${r.mode}`)
    }
    return r.text
  }
  return { read, modes: () => used.slice() }
}

// ─── 接线点清单(纯数据,供 self-test 复用) ─────────────────────────────
export const WIRING_POINTS = {
  strong: [
    { id: 'runner', label: 'scripts/guardian-runner.mjs', paths: ['scripts/guardian-runner.mjs'] },
    {
      id: 'pre-commit-hook',
      label: 'scripts/lib/pre-commit-hook.js(pre-commit 真实逻辑)',
      paths: ['scripts/lib/pre-commit-hook.js'],
    },
    { id: 'husky', label: '.husky/ 其余钩子(含退化薄壳 pre-commit)', paths: ['.husky'] },
    { id: 'package-json', label: '根 package.json scripts', paths: ['package.json'] },
    {
      // 2026-10-01 补的第六处:守护巡检也是**真调度器**(每 2 分钟一轮),不是"没接线"。
      // 立因:`check-disk-root-hygiene.mjs` 由 `git-guardian` 现调度(其 :1516 直接 spawn 该尺子,
      // 取不到还写"不记为已判"),而本门的权威点清单里没有这一处 ⇒ R2 把"已由守护调度"判成
      // "声称已接线而零命中",于是一台 blocking 门对**每一次提交**恒红,唯一出路是各会话
      // `--no-verify` 连带链上全部守门作废(§12f/§12e 同型)。这一条是**加证据**,不是放宽:
      // 它只会把"真在跑"的门从红里摘出去,同时让 R4(已接线而未点名)多管一段真实调度面。
      id: 'git-guardian',
      label: 'scripts/git-guardian.mjs(守护巡检调度器)',
      paths: ['scripts/git-guardian.mjs'],
    },
  ],
  weak: [
    {
      id: 'ci-workflows',
      label: '.github/workflows/*.yml(CI:弱一档)',
      paths: ['.github/workflows'],
    },
    {
      id: 'cert-runner',
      label: 'scripts/run-8end-consistency-cert.mjs(CI 编排:弱一档)',
      paths: ['scripts/run-8end-consistency-cert.mjs'],
    },
  ],
}

// ─── 判据常量 ──────────────────────────────────────────────────────────
/** 被测全集:scripts/ 下的守门脚本名(实测真仓 154 枚) */
export const GATE_FILE_RE = /^(check|scan|guard)[a-z0-9-]*\.mjs$/

/** R1:脚本头部注释里的「已接线」表述 */
export const HEADER_CLAIM_PATTERNS = [
  { re: /集成位置/, tag: '集成位置' },
  { re: /接入\s*pre-commit/, tag: '接入 pre-commit' },
  { re: /pre-push/, tag: 'pre-push' },
  {
    re: /guardian-runner[^\n]{0,40}?第\s*\*{0,2}\s*\d+[a-z]?\s*\*{0,2}\s*项/,
    tag: 'guardian-runner 第 N 项',
  },
  { re: /CI\s*必跑/, tag: 'CI 必跑' },
  { re: /CI\s*\/\s*pre-commit/, tag: 'CI / pre-commit' },
]

/** R2:文档(AGENTS.md / docs/GATEKEEPERS.md)条款内的「已接线」表述 */
export const AGENTS_CLAIM_RE = /接入|blocking|BLOCKING|守门|pre-commit|必跑/

/** R2 句界(2026-09-24 收紧):要求接线表述与被点名脚本**同句**,不再是同一条款 */
export const AGENTS_SENTENCE_SPLIT_RE = /[。；;]|\r?\n/

const ZERO_WIDTH_RE = /[​‌‍⁠]/g

/**
 * R1 反向标记(2026-09-24 加严判据时补,修真假红):
 * 声称窗口里出现这些词,说明这句是**如实**陈述「还没接线 / 按需手动跑」,
 * 而不是「已接入」的谎言 —— R1 只拦**肯定式**声称。
 * 真仓实证的两处假红:
 *   - check-ignore-todos.mjs   「集成位置: 可选挂到 pre-commit(不阻塞)或手动 `pnpm …`」
 *   - check-ui-react-usage.mjs 「集成位置: CI / guardian-runner 后续项(暂 FAIL-blocking + WARN-only)」
 * 同形态的阳性对照(必须仍红)见 --self-test P17 与真仓 guard-push-other-agent-changes.mjs 原文。
 */
export const CLAIM_NEGATION_RE =
  /可选|手动|后续项|待接|未接线|尚未|暂未|暂不|计划中|已废弃|已移除|不再|按需|人工触发/

/**
 * R1/R2 否定判据的**结构层**(2026-10-07 立,修「同义如实陈述被判红」的假红)。
 *
 * 为什么要另起一层而不是往CLAIM_NEGATION_RE 里加词:
 *   那个词表是**整短语枚举**(「未接线」收、「未接入」不收),于是判据的可靠性取决于
 *   **有人恰好把常用否定说法逐个抄进了这张表** —— 实测漏了「未接入 / 未纳入 / 未挂载 /
 *   未登记」这一整族(隔离2:18 个常用否定词里 14 个判红)。抄漏的形态与本仓已修的 40+ 例同型:
 *   尺子锚的是**绝对字面量**而不是**语义关系**,词表每漏一个词,那一族如实陈述就变成谎报。
 *   真仓已有 5 枚门在头注里写「未接入 / 未纳入」,它们今天靠**别的**否定词(手动 / 按需 /
 *   尚未)侥幸没红 —— 侥幸不是判据(见 --self-test N4:删掉救场词即当场翻红)。
 *
 * 这一层锚的是**语义关系**而非词形:某个「接线动词」被一个**否定词紧邻修饰**时,那句是
 * 如实陈述「没接」,不是谎报「接了」。判据因此对**没被枚举过的新说法**一样成立。
 *
 * 为什么必须与词表**并集**而不是替换:词表里那些**整体否定的说法**(可选 / 手动 / 计划中 /
 * 已废弃)不是「动词被否定」型,结构层认不出它们 —— 换掉会把那批已知假红放回来(削判据,§12e)。
 *
 * 收紧方向说明:本层只**多认一种否定**,不新增任何承认。阳性对照(真谎言)照旧判红,
 * 逐条见 --self-test P17/N4/N5 与镜像 T26。
 */
export const WIRING_VERB_RE = /(接入|纳入|挂载|登记|收录|进\s*runner|上\s*钩子|加\s*进|装\s*车)/

/** 否定词:必须**紧邻**接线动词(中间不得隔字),否则「不阻塞 commit」这类会被误读成否定 */
export const NEGATOR_RE = /(?:未|不|没|无|非|尚未|暂未|并未|从未|还没|尚未|未尝|未曾)/

/** 存档语气:「原<日期>接入」「曾接入」「已撤出」—— 讲历史不是讲现状(同族已踩三次) */
export const ARCHIVE_RE =
  /原\s*\d{4}|\d{4}\s*年\s*\d{1,2}\s*月|曾(经)?\s*(?:接入|纳入|挂载|登记)|已(?:撤出|移除|下线|摘除)|(?:此前|原先|早前|过去)(?:已|曾)?\s*(?:接入|纳入|挂载|登记|上线)/

/**
 * 纯函数:这句里的「接入」类动词是否**全部**被否定词紧邻修饰。
 *
 * 为什么要求「全部」而不是「任一」:一句里可以同时出现如实现状与一句谎报
 * (「未纳入 runner,已接入 guardian-runner 第 88 项」)。此时**谎报那半句必须仍然判红** ——
 * 若按「任一否定即放过」,一句谎报只要在同句里加个「未」就能洗白,那等于给 R1 开了免票
 * (与 T12b「正反向遮蔽」同型,那是判据失效而不是对称)。
 *
 * @param sent 句子/窗口文本
 * @returns true = 该句的接线动词全被否定(如实陈述「没接」);false = 有肯定式接线动词,或压根没有
 */
export function isNegatedWiringSentence(sent) {
  const s = String(sent || '')
  if (ARCHIVE_RE.test(s)) return true
  let sawVerb = false
  const scanner = new RegExp(WIRING_VERB_RE.source, 'g')
  let m
  while ((m = scanner.exec(s)) !== null) {
    sawVerb = true
    //动词**前面**紧邻的那一小段里有没有否定词(取前 6 字,覆盖「尚未/从未/并没有」这类多字)
    const before = s.slice(Math.max(0, m.index - 6), m.index)
    if (!NEGATOR_RE.test(before)) return false
  }
  return sawVerb
}

/**
 * 形状锁的单一真相源:R1(`extractHeaderClaims`)与 R2(`findAgentsClaims`)都必须**调用**上面那一枚
 * 结构否定判据,不得各自再写一套否定逻辑。本门自检 N7 与镜像测试 T26 都从这里取这两个形状 ——
 * 两处各写一遍必然漂开(AGENTS §22c:判据只许一份,镜像测试不得复制源判据)。
 */
export const R1_NEGATION_CALL_SHAPE_RE = /isNegatedWiringSentence\(win\)/
export const R2_NEGATION_CALL_SHAPE_RE = /isNegatedWiringSentence\(sent\)/

/** 从 git ls-tree 输出里挑出被测守门脚本(纯函数,全集口径) */
export function filterGatePaths(lsTreeOut) {
  return (
    String(lsTreeOut)
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean)
      .filter((p) => p.startsWith('scripts/'))
      // 只认顶层 scripts/ 直属文件:scripts/lib/check-*.mjs 是库不是门
      .filter((p) => p.slice('scripts/'.length).indexOf('/') === -1)
      .filter((p) => GATE_FILE_RE.test(basename(p)))
      .map((p) => p.replace(/^scripts\//, ''))
      .sort()
  )
}

/**
 * R3 **登记面**(2026-11-05 扩面):`scripts/` 直属全部 `.mjs`,不再只看门形脚本名。
 *
 * 与 `filterGatePaths` 的唯一差别就是那枚 `GATE_FILE_RE` —— 其余口径逐字相同:
 * 只认 `scripts/` 直属(`scripts/lib/**` 是库不是可调用器物)、绝不读工作区、结果排序。
 * 判据仍只有一份:命中与否由 `collect()` 的五处权威点 `git grep` 决定,本函数**不判接线**。
 */
export function filterR3FacePaths(lsTreeOut) {
  return (
    String(lsTreeOut)
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean)
      .filter((p) => p.startsWith('scripts/'))
      .filter((p) => p.slice('scripts/'.length).indexOf('/') === -1)
      .filter((p) => p.endsWith('.mjs'))
      .map((p) => p.replace(/^scripts\//, ''))
      .sort()
  )
}

/**
 * §0.7「验过才免」的腐烂支(纯函数):台账条目指向的脚本**不在被审面上**。
 * 只认「面上不存在」这一种失守 —— 文件在而状态变了(已被接线)归 warning,由调用方分流。
 * @param entries r3Register.entries
 * @param trackedPaths Set<仓库相对路径>(HEAD `git ls-tree -r --name-only`)
 */
export function findR3RegisterRot(entries, trackedPaths) {
  const out = []
  const tracked = trackedPaths || new Set()
  for (const e of entries || []) {
    if (!e || typeof e.path !== 'string') continue
    if (/^scripts\/[^/]+\.mjs$/.test(e.path) && !tracked.has(e.path)) out.push(e.path)
  }
  return out.sort()
}

/**
 * 抽取脚本头部注释区(纯函数)。
 * 结构事实:真仓守门脚本 = shebang + 3 行水印横幅 + eslint-disable + /** ... *\/
 * 一直读到第一个「非注释、非空」行为止(上限 200 行),不去 trim 原文。
 */
export function extractHeaderRegion(text, maxLines = 200) {
  const lines = String(text).split('\n')
  const out = []
  let inBlock = false
  for (let i = 0; i < lines.length && i < maxLines; i += 1) {
    const raw = lines[i]
    const line = raw.replace(ZERO_WIDTH_RE, '')
    const trimmed = line.trim()
    if (inBlock) {
      out.push(line)
      if (trimmed.includes('*/')) inBlock = false
      continue
    }
    if (trimmed === '') {
      out.push(line)
      continue
    }
    if (trimmed.startsWith('#!') || trimmed.startsWith('//')) {
      out.push(line)
      continue
    }
    if (trimmed.startsWith('/*')) {
      out.push(line)
      if (!trimmed.includes('*/')) inBlock = true
      continue
    }
    break
  }
  return out.join('\n')
}

/** R1 判据(纯函数):头部注释里的**肯定式**「已接线」声称 */
export function extractHeaderClaims(headerText) {
  const t = String(headerText).replace(ZERO_WIDTH_RE, '')
  const lines = t.split('\n')
  const hits = []
  for (const { re, tag } of HEADER_CLAIM_PATTERNS) {
    // 逐个出现点各自判:任一处是肯定式声称即算声称
    // (只看第一处会被前文的「可选挂到」吃掉后文的真实谎言)
    const scanner = new RegExp(re.source, re.flags.includes('g') ? re.flags : `${re.flags}g`)
    let m
    let affirmative = false
    for (;;) {
      m = scanner.exec(t)
      if (!m) break
      const lineNo = t.slice(0, m.index).split('\n').length - 1
      const win = claimWindow(lines, lineNo)
      if (!CLAIM_NEGATION_RE.test(win) && !isNegatedWiringSentence(win)) affirmative = true
    }
    if (affirmative) hits.push(tag)
  }
  return hits
}

/**
 * 声称窗口(纯函数):匹配所在行;若该行只是标签行(冒号后无正文),
 * 再把随后连续非空行(至多 6 行)并入 —— 真仓的谎言常写成
 * 「集成位置:\n  - .husky/pre-commit: …\n  - .husky/pre-push: …」的两行形态。
 */
export function claimWindow(lines, lineNo) {
  const first = String(lines[lineNo] ?? '')
  let win = first
  const bodyAfterLabel = first
    .replace(/^\s*\*+\s*/, '')
    .replace(/^[^:：]*[:：]/, '')
    .trim()
  if (bodyAfterLabel === '') {
    for (let i = lineNo + 1; i < lines.length && i <= lineNo + 6; i += 1) {
      // 注释块里的「*」空行同样算段落结束,否则窗口会一路吞进下一小节
      if (lines[i].replace(/^\s*\*+\s*/, '').trim() === '') break
      win += `\n${lines[i]}`
    }
  }
  return win
}

/**
 * 从接线点原文里提取「模板形态」引用(纯函数)。
 * 真实形态:execSync(`node scripts/scan-${target}-dead-i18n-keys.mjs --exit 1`)
 * 字面文件名不存在,必须把 ${...} 归一成正则通配,否则分发出去的门会全判红。
 * 同时覆盖 join(__dirname,'scripts', …) / path.resolve(…) 拼接后仍带的字面 .mjs 尾巴。
 */
export function buildTemplateMatchers(corpusText) {
  const text = String(corpusText).replace(ZERO_WIDTH_RE, '')
  const tokens = new Set()
  let idx = 0
  // 逐个 .mjs 出现点,向前吞可构成文件名的字符集(含 ${} 与字符串拼接的引号+空白除外)
  for (;;) {
    const at = text.indexOf('.mjs', idx)
    if (at === -1) break
    let start = at
    while (start > 0 && /[A-Za-z0-9_$.\-{}+]/.test(text[start - 1])) start -= 1
    const tok = text.slice(start, at + 4)
    if (tok.includes('${')) tokens.add(tok)
    idx = at + 4
  }
  const matchers = []
  for (const tok of tokens) {
    let re = ''
    let i = 0
    while (i < tok.length) {
      if (tok[i] === '$' && tok[i + 1] === '{') {
        const close = tok.indexOf('}', i)
        if (close === -1) break
        // 插值段:允许跨多个连字符段,如 scan-${target}-dead → [a-z0-9-]*
        re += '[a-z0-9-]*'
        i = close + 1
        continue
      }
      re += /\w/.test(tok[i]) ? tok[i] : `\\${tok[i]}`
      i += 1
    }
    if (re) matchers.push({ source: tok, re: new RegExp(`(?:^|[a-z0-9-])${re}(?:$|[^a-z0-9-])`) })
  }
  return matchers
}

/** 纯函数:gate 名是否被任一模板 matcher 命中 */
export function gateMatchesTemplates(gateName, matchers) {
  for (const m of matchers) if (m.re.test(gateName)) return m.source
  return null
}

/** 把 git grep -o 的 `HEAD:<path>:<match>` 输出解析成 path→Set(name) */
export function parseGrepHits(grepOut, knownNames) {
  const set = new Set(knownNames)
  const byPath = new Map()
  for (const line of String(grepOut).split('\n')) {
    const t = line.trim()
    if (!t) continue
    const i1 = t.indexOf(':')
    if (i1 === -1) continue
    const i2 = t.indexOf(':', i1 + 1)
    if (i2 === -1) continue
    const path = t.slice(i1 + 1, i2)
    const match = t.slice(i2 + 1).trim()
    const name = match.endsWith('.mjs') ? match : null
    if (!name || !set.has(name)) continue
    if (!byPath.has(path)) byPath.set(path, new Set())
    byPath.get(path).add(name)
  }
  return byPath
}

/**
 * R2 判据(纯函数):AGENTS.md 里点名该脚本、且**同一句**(而非同一条款)含「已接线」表述。
 * 返回命中的句子摘要(最多 3 条)。
 *
 * 2026-09-24 粒度收紧(修真假红):原口径「同一条款」过粗 —— 条款是按**空行**切的,
 * 一个 bullet 列表整块算一条,于是列表里任意一句出现「守门」二字,该块内被**顺带提到**
 * 的每个脚本都被判成「AGENTS 声称它已接线」。真仓两处即此:
 *   - check-task-claims.mjs   §1 只在末句写「扫描工具:`node scripts/check-task-claims.mjs`」,
 *                             「守门」来自同一 bullet 里 `- [ ]（进行中）O20d 守门...` 的**示例代码**。
 *   - check-miniapp-taro-design-tokens.mjs  该句原文是「另有 A 与 B(**后者**为 guardian-runner
 *                             第 36 项实际调用项)」—— 明确说接了的是 B 不是 A。
 * 现要求「接线表述与被点名脚本**同句**」(句界 = 。；;\n)。有效面不削:
 *   「守门:`scripts/x.mjs`(blocking,2026-09-24 立并接入)」这类同句声称照旧判红(P19/M7 阳性对照)。
 */
export function findAgentsClaims(clauses, gateName) {
  const hits = []
  for (const clause of clauses) {
    if (!clause.includes(gateName)) continue
    let claimed = null
    for (const sent of String(clause).split(AGENTS_SENTENCE_SPLIT_RE)) {
      if (!sent.includes(gateName)) continue
      if (!AGENTS_CLAIM_RE.test(sent)) continue
      // 与 R1 同一条否定词判据(复用 CLAIM_NEGATION_RE 那一份实现,禁止在此另写词表):
      // AGENTS_CLAIM_RE 含「守门」「blocking」这类词,而在 AGENTS.md 里**描述**一道门几乎
      // 必然撞上它们 —— 于是"刻意不接线"的门只要在文档里被如实记录,R2 就无任何合法措辞可走
      // (实测:一道未接线的门使 89 在**每次**提交上恒红,唯一出路是各会话跳钩子、连带链上
      // 其余全部对账对该提交作废,§12e/§12f 同型)。R1 认这 14 个否定词而 R2 不认,是同一问题
      // 的两把尺子;这里补的是**对称性**,不是放松 —— 肯定式声称照旧判红。
      if (CLAIM_NEGATION_RE.test(sent)) continue
      // 结构层否定(与 R1 同一份实现,禁止在此另写词表或另写一套否定逻辑):
      // 「未接入 / 未纳入 / 未挂载 / 未登记」这一族**整族**不在 CLAIM_NEGATION_RE 的枚举里,
      // 只靠那张词表时,文档里如实写「未接入」的未接线门会被判成谎报 ⇒ 89 对每次提交恒红
      // (实测 e2e:同一夹具仅把「未接线」换成「未接入」,即从无R1 红变成 [RED-R1])。
      if (isNegatedWiringSentence(sent)) continue
      claimed = sent.trim().slice(0, 160)
      break
    }
    if (claimed !== null) hits.push(claimed)
    if (hits.length >= 3) break
  }
  return hits
}

/**
 * 纯函数(R2 扩面,2026-11-05):跨文档收集同一道门的接线声称。
 *
 * 为什么要扩:AGENTS.md 的「守门脚本速查」整节已迁入 docs/GATEKEEPERS.md §10,而 R2 原先
 * 只把 AGENTS.md 的条款喂给 findAgentsClaims ⇒ 迁走的整节声明全部脱离射程(改前实测:
 * 声明只在该文档、五处权威点零命中时 R2 判 0 红,即漏检)。
 *
 * 去重口径:按**声称句原文**去重 —— 同一句在两份文档各出现一次时只计一次(两份都在 =
 * 同一笔债,不重复计数、不双报)。不同措辞的两句仍各计一条(它们都是独立的声称)。
 * 返回 [{ doc, claim }],doc 只用于报告点名,不参与判定。
 */
export function collectR2Claims(docClauses, gateName) {
  const seen = new Set()
  const out = []
  for (const d of docClauses || []) {
    for (const claim of findAgentsClaims(d && d.clauses ? d.clauses : [], gateName)) {
      if (seen.has(claim)) continue
      seen.add(claim)
      out.push({ doc: d.doc, claim })
    }
  }
  return out
}

/** 纯函数:AGENTS.md 切条款(以空行为界;HTML 注释块并入所在条款) */
export function splitAgentClauses(agentsText) {
  return String(agentsText)
    .split(/\r?\n[ \t]*\r?\n/)
    .filter((c) => c.trim().length > 0)
}

/**
 * 纯函数:单个 gate 的最终归类。
 * status: wired | wired-weak | exempt | red-r1 | red-r2 | unwired-unclaimed | self-exempt
 *
 * 顺序即防作弊设计:**台账不得为 R1/R2 开脱**(否则「为消红把撒谎门塞台账」这条
 * 通道一开,本门当场作废)。台账只救 R3 —— 五处零命中且无任何已接线声称时,
 * 用它登记「由 X 分发 / 纯 CLI 工具 / 仅文档」的结构事实。
 */
export function classifyGate({
  name,
  strongPoints,
  weakPoints,
  headerClaims,
  agentsClaims,
  allowEntry,
}) {
  if (name === SELF_EXEMPT_SCRIPT) {
    return { status: 'self-exempt', reason: '本门自身:创建当期 HEAD 内无它,接线由登记方补' }
  }
  if (strongPoints && strongPoints.length > 0)
    return { status: 'wired', reason: strongPoints.join(' + ') }
  if (weakPoints && weakPoints.length > 0)
    return { status: 'wired-weak', reason: weakPoints.join(' + ') }
  if (headerClaims && headerClaims.length > 0) {
    return {
      status: 'red-r1',
      reason: `头部声称[${headerClaims.join(', ')}]但五处权威点全部零命中`,
    }
  }
  if (agentsClaims && agentsClaims.length > 0) {
    return { status: 'red-r2', reason: '文档(AGENTS.md/docs/GATEKEEPERS.md)点名并声称已接线,但五处权威点全部零命中' }
  }
  if (allowEntry) {
    return {
      status: 'exempt',
      reason: `${allowEntry.type}: ${allowEntry.reason || ''}${allowEntry.dispatcher ? `(由 ${allowEntry.dispatcher} 分发)` : ''}`,
    }
  }
  return { status: 'unwired-unclaimed', reason: '五处零命中且无任何已接线声称' }
}

/**
 * 纯函数:台账巡检 —— 登记了但实际已被强接线的条目 = 可撤销豁免。
 * 本仓教训:「幂等守卫只判存在会冻结冗余」。
 */
export function findRevocableExemptions(entries, strongWiredSet) {
  const out = []
  for (const e of entries || []) {
    if (!e || typeof e.script !== 'string') continue
    if (strongWiredSet.has(e.script)) {
      out.push({ script: e.script, type: e.type || '?', reason: e.reason || '' })
    }
  }
  return out
}

/** 纯函数:台账里指向已不存在脚本的僵尸条目 */
export function findStaleExemptions(entries, gateSet) {
  const out = []
  for (const e of entries || []) {
    if (!e || typeof e.script !== 'string') continue
    if (!gateSet.has(e.script)) out.push({ script: e.script, type: e.type || '?' })
  }
  return out
}

/**
 * 纯函数(R5,判红):runner 里出现**两次以上的同一 id**。
 * 成因是结构性的:并发会话都在数组同一位置各加一道门,不查占用必撞号(本仓先例 75/76、79→80,
 * 2026-09-24 实测又撞一次 91 —— 由本维度在撞号当天拦下并改号为 92)。同 id 的两道 blocking 门
 * 会串 skipEnv 与失败归属:跳一次关两道,汇总里也只认第一个匹配项。
 *
 * 判据精确化(2026-10-03,RED-R5 假撞号实证):本仓的注册习惯会在**注释**里写下核号命令的字面量,
 *   `// 编号 186:注册前已核 \`grep -n "id: '186'"\` 为空(未被占用);现值以本文件为准。`
 * 这一行本身没有任何登记含义,但被上方的全文正则读成第二次注册 ⇒ 186/187 两枚新门当天就被判成撞号。
 * 判"登记"必须看**代码面**:先剥行注释(`//…`)与块注释(`/* … *\/`),再匹配。
 * 这不是为消红放宽判据 —— 两道真门若用同一 id,它们的 `id:` 都在代码面,照样双计数照旧判红;
 * 唯一被排除的是"注释里提到某个 id"这一类不构成登记的文本(§12e:修红不得顺手削判据,
 * 这里的削有正向对照:变异取证见 scripts/tests/check-gate-wiring.test.mjs 的 R5 两条用例)。
 */
/**
 * 注册表里全部 `id:` 字面量(单引号与双引号都算,**不限行首也不要求整行只剩 id**)。
 * 立因:`gate-registry-insert.mjs` 原先用行锚定式取号,看不见单行形态的既有条目
 * (`{ id: '212', label: ..., script: ... }`,2026-10-16 实测这样落过一枚撞号 212)⇒
 * 分配器会把已占用的号再发一次。取号与撞号检测必须共用这一份口径,否则两面永远对不上。
 */
export function idsOfRegistry(runnerText) {
  return [...stripJsComments(String(runnerText || '')).matchAll(/\bid:\s*(['"])([^'"]+)\1/g)].map((m) => m[2])
}

/**
 * 纯函数(R13,判红):一个条目对象里出现**两个 `id:`(或两个 `script:`)** ⇒ 两道门被合并进
 * 同一个对象字面量,后写的字段把先写的整个覆盖掉 —— 被吞的那道门**从注册表里静默消失**。
 *
 * 为什么 R5 看不见它:R5 查的是"同一 id 出现两次",而合并型根本不重复(225 与 224 各出现一次),
 * 运行时数组里只剩一个对象,所以 `--help` 的条目数比源里的 `id:` 字面量少 1,而**定级、跳过开关、
 * stagedTriggers 全部按后写的那份生效**。2026-10-19 实测:`gate-registry-insert.mjs` 把门 224 的
 * 字段插进了并发会话刚立的门 225 对象里 ⇒ 225 从落地到被发现**一条都没跑过**
 * (`grep -c "[225]" .ihui-agent/state/hook-logs/pre-commit.log` = 0),而这道对账全程 RC=0。
 * 教训同 R5:插号器只保证"号没被占",不保证"插进去之后条目边界还在" ⇒ 必须在提交口再判一次结构。
 *
 * 判"登记"沿用 R5 的口径:先剥注释再匹配(注释里的示例对象不构成登记)。
 */
export function findMergedEntries(runnerText) {
  const src = stripJsComments(String(runnerText || ''))
  // `id` 的书写形态两种都要认:实盘 267 枚全是引号串,但**数字裸值同样是合法登记**(本门自己的
  // 基线夹具 `makeFixtureRepo` 写的就是 `{ id: 1, script: ... }`)。只匹配引号 ⇒ 数字形态的两道
  // 门合并在一起时这条判据结构上看不见,而"能被抓到的形态才叫有牙"。
  const ID_RE = /\bid:\s*(?:(['"])([^'"]*)\1|(\d+))/g
  const SCRIPT_RE = /\bscript:\s*(['"])([^'"]+)\1/g
  // 逐字符括号栈(2026-10-19 换法):每个对象字面量按**它自己**的范围收集 id/script。
  // 旧写法(从 id 处向前找闭合 `}`、向后找开启 `{`)在内层对象上会认错包围括号:少写一个 `},`
  // 的嵌套形态会被算成"内层那一个 id",于是这一型静默放过 —— 与 R13 同型的"安静的失效",
  // 插号器少一个字符就正好落在这一型上(而那正是 R13 立项时的现场形态)。
  const merged = []
  const emitted = [] // 已报区间(外层已覆盖时不再重复报同一个内层)
  const stack = []
  const emit = (open, close) => {
    for (const [eo, ec] of emitted) if (open > eo && close < ec) return
    const body = src.slice(open + 1, close)
    const ids = [...body.matchAll(ID_RE)].map((x) => x[2] ?? x[3])
    const scripts = [...body.matchAll(SCRIPT_RE)].map((x) => x[2])
    if (ids.length > 1 || scripts.length > 1) {
      merged.push({ ids, scripts })
      emitted.push([open, close])
    }
  }
  for (let i = 0; i < src.length; i++) {
    const c = src[i]
    if (c === '{') stack.push(i)
    else if (c === '}') {
      const open = stack.pop()
      if (open !== undefined) emit(open, i)
    }
  }
  return merged
}

export function findDuplicateIds(runnerText) {
  const ids = idsOfRegistry(runnerText)
  const seen = new Set()
  const dup = new Set()
  for (const id of ids) {
    if (seen.has(id)) dup.add(id)
    else seen.add(id)
  }
  return [...dup].sort()
}

/**
 * 剥掉 JS 的行注释与块注释,只留代码面(字符串字面量里的内容不动 ——
 * 那属于代码,注释剥离对它无副作用,而本仓的注册 `id: '186'` 正是字面量形态)。
 * 逐字符扫描而非正则:正则无法正确跳过字符串里的 `//`(如 'https://…'),那会把真代码整段吃掉。
 */
export function stripJsComments(src) {
  const s = String(src || '')
  let out = ''
  let i = 0
  while (i < s.length) {
    const c = s[i]
    const d = s[i + 1]
    if (c === '/' && d === '/') {
      while (i < s.length && s[i] !== '\n') i++
      continue
    }
    if (c === '/' && d === '*') {
      i += 2
      while (i < s.length && !(s[i] === '*' && s[i + 1] === '/')) {
        // 保留换行:剥注释不改变行数,便于错误信息仍能按行定位。
        if (s[i] === '\n') out += '\n'
        i++
      }
      i += 2
      continue
    }
    if (c === "'" || c === '"' || c === '`') {
      const q = c
      out += c
      i++
      while (i < s.length) {
        if (s[i] === '\\') {
          out += s[i] + (s[i + 1] ?? '')
          i += 2
          continue
        }
        out += s[i]
        if (s[i] === q) {
          i++
          break
        }
        i++
      }
      continue
    }
    out += c
    i++
  }
  return out
}

/** 读一个单/双引号字面量;不配平则返回 null(交给上层判"判不出",绝不猜)。 */
function readQuotedLiteral(s, i) {
  const q = s[i]
  if (q !== "'" && q !== '"') return null
  let out = ''
  i++
  while (i < s.length) {
    if (s[i] === '\\') {
      out += s[i + 1] ?? ''
      i += 2
      continue
    }
    if (s[i] === q) return { value: out, end: i + 1 }
    out += s[i]
    i++
  }
  return null
}

/**
 * 把注册表里 `stagedTriggers:` 后面的**字面量**求成 JS 值。只认两种形态:
 * 字符串字面量、字符串字面量数组(含多行)。其余(变量、模板串拼接、函数调用、数组里混注释)
 * 一律 `{ok:false}` ⇒ **不判红也不判绿**,只计入"判不出"如实报出。
 * 刻意不用 eval/动态 import 去"执行注册表":判据不能靠跑被审对象来知道它是什么。
 */
export function parseTriggersLiteral(text) {
  const s = String(text ?? '').trim().replace(/,\s*$/, '')
  if (!s) return { ok: false }
  if (s[0] === "'" || s[0] === '"') {
    const one = readQuotedLiteral(s, 0)
    return one && one.end === s.length ? { ok: true, value: one.value } : { ok: false }
  }
  if (s[0] !== '[') return { ok: false }
  const items = []
  let i = 1
  for (;;) {
    while (i < s.length && /[\s,]/.test(s[i])) i++
    if (i >= s.length) return { ok: false }
    if (s[i] === ']') return i + 1 >= s.length ? { ok: true, value: items } : { ok: false }
    const q = readQuotedLiteral(s, i)
    if (!q) return { ok: false }
    items.push(q.value)
    i = q.end
  }
}

/**
 * R8:注册形态**会不会让整批门中止**,红条件直接取 `normalizeTriggers` 的契约。
 *
 * 为什么不自己写一套形状规则:归一住在 `lib/guardian-triggers.mjs`(2026-09-25 由并行会话
 * 落地,同一型事故的 runner 侧修复比本门早到一步)。本门若另立"什么叫非法形状",两边必然
 * 漂移 —— 而漂移的代价是固定的:一道对合法注册恒红的 blocking 门 ⇒ 逼人 --no-verify ⇒
 * 链上全部守门作废(§12e 那一型,本仓已记过多次)。所以现在:
 *  · 裸字符串 **不判红** —— lib 把它归一成单前缀数组是**有意设计的救援路径**;它只计入
 *    「已救回」报数,让写的人看得见,而不拦住提交。
 *  · lib 归一后为空(`[]`、`''`、`['']`、含非字符串条目)⇒ **判红**。这类形态在 runner 里
 *    是**未被 catch 的 throw**,落在 `for (const check of effectiveChecks)` 循环体内 ⇒
 *    与 G-178 的 TypeError 崩点**同一后果**:整条 pre-commit 中止、提交被 --no-verify 兜住。
 *    旧写法 `stagedTriggers: []` 更是双重失效(truthy 进判断 ⇒ `[].some()` 恒 false ⇒ 该门
 *    在提交链上隐形失踪)。
 *  · 值不是字面量(变量/模板串/函数)⇒ 计入「判不出」并如实报出,不猜、也不静默算通过。
 */
export function findMalformedTriggers(runnerText) {
  const src = String(runnerText || '')
  const starts = [...src.matchAll(/\n\s*id:\s*'([^']+)'/g)]
  const bad = []
  const rescued = []
  const undetermined = []
  const dead = []
  const brief = (lit) => String(lit).split('\n')[0].trim().slice(0, 60)
  starts.forEach((m, i) => {
    // 条目边界 = 到下一个 id: 之前(与 findSharedSkipEnvs 同一套切法,否则会错配到邻门)
    const body = src.slice(m.index, i + 1 < starts.length ? starts[i + 1].index : src.length)
    const lines = body.split('\n')
    for (let k = 0; k < lines.length; k++) {
      // 只认**属性赋值行**。首版用 /stagedTriggers:\s*(…)/ 不带这道过滤,当场多报两枚:
      // id 93 的 `// 不声明 stagedTriggers:R3 判的是…` 与 id 100 的 `// 不设 stagedTriggers:…`
      // —— 注释里"stagedTriggers:"后紧跟中文,`\s*` 允许零空格就命中了。判红维度多报与
      // 判红失效同罪,同 G-177 那一族(由 P31 反向锁钉死)。
      if (/^\s*(?:\/\/|\*|\/\*)/.test(lines[k])) continue
      const decl = lines[k].match(/^\s*stagedTriggers:\s*(.*)$/)
      if (!decl) continue
      let lit = decl[1]
      let j = k
      while ((lit.match(/\[/g) || []).length > (lit.match(/\]/g) || []).length) {
        j++
        if (j >= lines.length) break
        lit += '\n' + lines[j]
      }
      const parsed = parseTriggersLiteral(lit)
      if (!parsed.ok) {
        undetermined.push({ id: m[1], value: brief(lit) })
        return
      }
      // runner 的守卫是 `if (check.stagedTriggers && …)` ⇒ **falsy 值根本不会走到归一层**,
      // 它是一条"声明了但永不生效"的死注册(该门恒跑),不会中止整批 ⇒ 只报数不判红。
      // 这条区分必须显式做:否则"红条件=lib 抛错"会把 `''` 也判红,而它结构上不可能崩。
      if (!parsed.value) {
        dead.push({ id: m[1], value: brief(lit) })
        return
      }
      try {
        normalizeTriggers(parsed.value)
      } catch (e) {
        bad.push({ id: m[1], value: brief(lit), why: String(e.message).split('\n')[0] })
        return
      }
      if (typeof parsed.value === 'string') rescued.push({ id: m[1], value: brief(lit) })
      return
    }
  })
  return { bad, rescued, undetermined, dead }
}

/**
 * 纯函数(R6,只报数):同一 skipEnv 挂在两个以上条目上。
 * **不判红**:本仓有一处是**刻意**共用(id 2 与 2n-web 同用 HUSKY_SKIP_I18N_PARITY,runner 里
 * 67-70 行写明理由 —— 两者跑的是同一份 parity 判据)。粒度问题该由门的持有人裁,不是"撒谎"。
 */
export function findSharedSkipEnvs(runnerText) {
  const src = String(runnerText || '')
  const starts = [...src.matchAll(/\n\s*id:\s*'([^']+)'/g)]
  const map = new Map()
  starts.forEach((m, i) => {
    // 条目边界 = 到下一个 id: 之前。不这样切会把"无 skipEnv 的条目"与后一条的 skipEnv 错配。
    const body = src.slice(m.index, i + 1 < starts.length ? starts[i + 1].index : src.length)
    const env = (body.match(/\bskipEnv:\s*'([^']+)'/) || [])[1]
    if (!env) return
    const list = map.get(env) || []
    list.push(m[1])
    map.set(env, list)
  })
  return [...map.entries()]
    .filter(([, ids]) => new Set(ids).size > 1)
    .map(([env, ids]) => ({ env, ids: [...new Set(ids)] }))
}

/**
 * R9:注册表里点名要跑的**门体文件必须真在被审面上存在**(2026-09-27 立,同一型第二次实录)。
 *
 * 起因不是假想:2026-09-27 06:4x 这台机上门 148 的 `scripts/check-auth-handler-registration-parity.mjs`
 * 在 HEAD 与远端都在,而**索引与磁盘都没有**(外部清理层删文件后被一次 `git add -A` 记成暂存删除)。
 * runner 照样 `node scripts/<它>` ⇒ MODULE_NOT_FOUND ⇒ 该门必红 ⇒ **每一次提交被逼 --no-verify,
 * 链上全部守门作废**。而本门(R1/R2/R4)看不见这一格:它们的候选集是按"脚本在不在被审面"枚举出来的,
 * 脚本不在就连候选都不生成 —— 判据的存在理由(找撒谎的)恰好漏掉"注册了却没人能跑"这一型。
 * AGENTS 里这条已经记过一次(README 表格门当夜踩过),所以它不是"再来一条判据",而是
 * **同一格第二次靠人记住**才没出事 —— 该由机器说的话不该写在散文里。
 *
 * 口径与 R8 严格同面同文(注册表自身就是被审对象:--staged 读索引 ⇒ 存在性也读索引),
 * 因为"同一枚提交里既补注册块又补脚本"是正确姿势;若注册读索引而存在性读 HEAD,并发会话
 * 推进的那一瞬间会产出一把自洽却基准错位的尺子。
 * 值不是字面量(变量/模板串)⇒ 计入「判不出」如实报出,不猜也不静默算通过。
 */
export function findAbsentGateScripts(runnerText, hasPath) {
  const src = String(runnerText || '')
  // id 两种形态都要认:真仓 runner 全用引号 id,而夹具/旧条目有裸数字 id。只认引号会让
  // registered 数在合法注册表上算成 0,把"尺子失效"的红泼在正常仓库上(首版就是这么被自检
  // 的 E2/M3/M9 五组夹具当场抓住的 —— 假阳比漏报更贵:它指使人去"修"没坏的东西)。
  const starts = [...src.matchAll(/\bid:\s*(?:'([^']+)'|"([^"]+)"|(\d+))/g)]
  const absent = []
  const undetermined = []
  let checked = 0
  let noScript = 0
  starts.forEach((m, i) => {
    const id = m[1] ?? m[2] ?? m[3]
    const body = src.slice(m.index, i + 1 < starts.length ? starts[i + 1].index : src.length)
    const lines = body.split('\n')
    for (let k = 0; k < lines.length; k++) {
      if (/^\s*(?:\/\/|\*|\/\*)/.test(lines[k])) continue
      // 第一条行可能 `id` 与 `script` 同行(单行条目形态),但**必须在属性位置** —— 前缀只允许
      // 行首 / `{` / `,`。写成 `/\bscript:/` 会被 `label: 'a script: 说明'` 这种文案抢走,
      // 于是真注册行再也扫不到:**判据被文案遮蔽 = 假绿**,比误红更贵。
      const decl =
        k === 0
          ? lines[k].match(/(?:^|[,{])\s*script:\s*(.*)$/)
          : lines[k].match(/^\s*script:\s*(.*)$/)
      if (!decl) continue
      // 值取"开头的一个引号串"(后面可能跟 `,` `}` `),` 等条目标点 —— 单行条目形态必须能读出来)
      const asStr = decl[1].trim()
      const q = asStr.match(/^'([^']*)'/) || asStr.match(/^"([^"]*)"/)
      if (!q) {
        // 只对"像变量/模板串"的值记一笔判不出;其余(文案、嵌套对象)不当注册行,继续扫本条目
        if (/^[A-Za-z_$`]/.test(asStr) && !asStr.includes(' ')) undetermined.push({ id, value: asStr.slice(0, 60) })
        else continue
        return
      }
      const name = q[1]
      if (!name) {
        absent.push({ id, script: '(空)', why: 'script 值是空串 ⇒ runner 会去跑裸 `scripts/`' })
        return
      }
      // 只把"看着像脚本文件"的值当门体注册:`label: '…script: 说明…'` 这类文案不该判红,
      // 而真的门体名一定带扩展名。判不出的宁可落「判不出」报数,也不凭形状猜。
      if (!/\.(?:mjs|cjs|js|ts)$/.test(name)) {
        undetermined.push({ id, value: name })
        return
      }
      checked += 1
      // 与 runner 同一套解析:`node scripts/${check.script}`(实测 guardian-runner.mjs:4150)
      // `script:` 有两种合法写法都要认:`'check-x.mjs'`(真仓 195 条)与 `'scripts/check-x.mjs'`
      // (2026-09-29 的 id 165 起出现的第 1 条 —— runner 两种都能跑)。盲拼会把后者读成
      // `scripts/scripts/…`,于是**注册与门体都在 HEAD 里却被判"门体缺席"** = 假阳恒红。
      // 假阳在这一型上尤其贵:89 是 blocking,它一红就每台每次 --no-verify、连带链上全部守门作废(§12f)。
      const rel = name.startsWith('scripts/') ? name : `scripts/${name}`
      if (!hasPath(rel)) absent.push({ id, script: name, rel, why: `${rel} 不在被审面上` })
      return
    }
    // 走到这里 = 该条目没有 script: 行(非门体脚本类条目),不计红也不计入 checked
    noScript += 1
  })
  return { absent, undetermined, checked, registered: starts.length, noScript }
}

/**
 * 纯函数(R7,判红):台账里 `dispatcher` 类型条目的**依据必须可核验**。
 *
 * 为什么要判红:台账是本门唯一的豁免出口,而"豁免依据"是一句人写的自然语言。依据一旦可以是编的,
 * 整套"台账不得为撒谎门开脱"(M0/M2)的设计就塌了 —— 实测抓到一条:
 * `check-lock.mjs` 写"调用点在 apps/web/package.json prebuild/predev",而该处实际调的是
 * `deploy-lock.mjs` 与 `check-stale-stashes.mjs`,全仓除台账自身外**零引用**该脚本。
 *
 * 核验口径(宁漏不误报,只做结构事实):从 dispatcher 字符串里取**第一个像路径的 token**
 * (含 `/` 或带扩展名),① 该路径必须在 HEAD 里存在;② 该文件内容必须真的提到被豁免脚本的名字
 * (去 `.mjs` 后缀,容忍 `check-lock.js` 这类同 stem 引用)。任一条不满足 ⇒ 判红并说明差在哪。
 *
 * @param entries 台账条目
 * @param readAtHead (relPath) => string | null  (null = HEAD 里没有该路径)
 */
/**
 * 纯函数:从 dispatcher 字段里挑「像路径的 token」(唯一一份实现)。
 * 主流程建预取规格与 validateDispatcherClaims 判据**共用**这一支 —— 两处各写一遍
 * 必然漂移,而漂移的形态是"validate 问一个没预取的规格"(当场炸)或"预取了一堆没人问的"。
 */
export function dispatcherToken(d) {
  return (
    String(d || '')
      .split(/[\s,;]+/)
      .find((t) => t.includes('/') || /\.[a-z]{1,6}$/i.test(t)) || null
  )
}

export function validateDispatcherClaims(entries, readAtHead) {
  const problems = []
  for (const e of entries || []) {
    if (!e || typeof e.script !== 'string') continue
    if (e.type !== 'dispatcher' && !e.dispatcher) continue
    const d = String(e.dispatcher || '')
    const token = dispatcherToken(d)
    if (!token) {
      problems.push({
        script: e.script,
        dispatcher: d,
        why: 'dispatcher 字段里没有一个像路径的 token,无法核验',
      })
      continue
    }
    const content = readAtHead(token)
    if (content === null) {
      problems.push({ script: e.script, dispatcher: d, why: `所指文件不在 HEAD 里:${token}` })
      continue
    }
    const stem = e.script.replace(/\.mjs$/, '')
    if (!content.includes(stem)) {
      problems.push({
        script: e.script,
        dispatcher: d,
        why: `${token} 里根本没提到 "${stem}" —— 依据与事实不符`,
      })
    }
  }
  return problems
}

/**
 * 纯函数:反向差集(R4)—— 已在权威点登记的门,但 AGENTS.md / README.md 通篇**没点过它的名**。
 *
 * 为什么需要:文档看不到的门,下一个人只会重复造或干脆绕过(实测三例在 hook.js 生效却零见于速查:
 * `check-staged-files-count` / `check-portal-fixed` / `check-agent-engine-parity`;本仓又新增 85–89 五档)。
 * 这与 R1/R2 是同一枚硬币的两面:R1/R2 拦"声称了却没接线",R4 拦"接线了却没声称"。
 *
 * ⚠️ **2026-09-24 起参与退出码**(升档前置 = 缺口清零,实测真仓 48→0 后才动)。失误方向刻意
 * **宽松**:文档任一处出现去后缀的脚本名即算点名,所以只会漏报、不会误拦 —— 不会因为一次
 * 命名漂移就把整条守门链变成"上线即恒红=各会话 --no-verify"(本仓优先级最高的反面教训)。
 * 比对用**去后缀的脚本名**(文档里 `scripts/foo.mjs` 与裸 `foo` 两种写法都出现过)。
 */
export function findUndocumentedGates(wiredScripts, docText) {
  const doc = String(docText || '')
  const out = []
  for (const s of wiredScripts || []) {
    if (typeof s !== 'string' || !s) continue
    const stem = s.replace(/\.mjs$/, '')
    if (!doc.includes(stem)) out.push(s)
  }
  return out
}

// ────────────────────────────────────────────────────────────────────────
// R10:文档/登记表点名 ↔ 实现侧存在(票 G-409 立的**反向**缺口)
// ────────────────────────────────────────────────────────────────────────
/**
 * 本门此前只会顺着**实现侧**枚举候选:`filterGatePaths(lsTree HEAD scripts/)` ⇒ 文件不在面上
 * 就连候选都不生成。于是"文档点名的一道规则在实现侧被改名或删掉"这一格全链零判据 ——
 * 账面一路绿灯,而那条规则根本不存在(与 R9 是同一枚硬币的两面:R9 管"注册表点名而门体不在面上",
 * R10 管"文档点名而门体不在面上";两者都存在的前提是候选集来自另一侧,而文档侧从来没有候选集)。
 *
 * ⚠ **刻意不与 R1/R2/R3/R4 重复计债**(同一笔债两道门各计一次会让两份基线互相顶掉):
 *   - 文件在面上而 runner 没登记 ⇒ 已由 R1/R2(文档或头部声称已接线)与 R3(无声称只报数)覆盖;
 *   - runner 有门而文档没点名 ⇒ 已由 R4 覆盖;
 *   - 所以 R10 只取那一格 R1–R9 结构上看不见的:**文档点名的门体文件不在被审面上**。
 *
 * 形态判据(机械可识别,不做模糊匹配):
 *   N1 `scripts/<(check|scan|guard)….mjs>` —— 带目录前缀的完整写法才算对本仓门体的点名;
 *      裸词 `check-foo` 在 AGENTS 里大量是叙述与历史案例,拿它判红就是造一台误伤机。
 *   N2 `守门 NN` / `guardian id NN` —— 数字后面**不得**再跟字母或数字(否则「守门 13c」会被
 *      读成「守门 13」而凭空多出一枚"不存在的编号";实测第一版就踩了这一型)。
 *
 * 三态绝不并桶(票面要求,也是本门全部价值所在):
 *   `exempt`   台账已登记该名字 ⇒ 只报数(台账是本门唯一豁免出口,但它救的是"没接线",
 *              不救"文件不存在" —— 后者由 R9/`staleExemptions` 那一路点名,这里不重复判红);
 *   `narrative`该行的**同行没有接线断言词**(接入/已接/接线/blocking/pre-commit/pre-push/必跑/
 *              守门/门禁/guardian/HUSKY_SKIP/紧急跳过/pnpm check:/CI 必跑/exit 1)⇒ 那是散文里的
 *              举例或历史案例,只报数;边界写成一行可判的正则,因此可测(自检 N3/N4 各钉一侧);
 *   `gap`      门体不在面上 + 同行有接线断言 ⇒ **真缺口**。默认档只报数,`--strict` 判红。
 *
 * 定级现读(2026-09-28,`node scripts/check-gate-wiring.mjs` 末段现读,勿照抄本段派单):
 *   脚本名形态 —— 文档点名 **312** 处,其中门体不在被审面上的 **1** 处,而那 1 处
 *   (`AGENTS.md:1205` 的 `scripts/check-commit-scope.mjs`,实名 `check-commit-scope-consistency.mjs`)
 *   同行没有任何接线断言词 ⇒ 落 **叙述性** 桶,**真缺口 0 / 台账 0**;
 *   编号形态 —— `守门 NN` 提到的编号不在注册面 id 集合的 **3** 处(全是「守门 94」,该门后来挪了号;
 *   其中一处本门直接回指"该行点的门体实际登记在 id 153")⇒ 只报数。
 * 计数为 0 也**不开 blocking**:文档面每轮被并发会话改写,"新写一行点一个还没落地的门名"本来就是
 * §1 推荐的登记姿势,把它判红会挡住与它无关的提交(§12e 同型)。所以 R10 走
 * **默认只报数 + `--strict` 判红**的问责档,与门 117/127 的升档路径同一条:先让人看得见,再谈接线。
 */
export const DOC_NAMED_GATE_RE = /scripts\/((?:check|scan|guard)[a-z0-9_-]*)\.mjs/g
export const DOC_NAMED_ID_RE = /(?:守门|guardian id)\s*\*{0,2}(\d{1,3})(?![0-9a-z])/g
/**
 * R10 的"文档在声称它是道被接线的门"词表。
 * 刻意含裸 `守门` / `门禁` / `紧急跳过`:AGENTS 最常见的登记形态就是
 * `- **守门**:`scripts/check-x.mjs`(blocking…)` —— 若要求 `守门` 后面必须跟编号,
 * 这一整族登记行会被读成"散文叙述"而放过,而它们恰好是本判据要守的那一格
 * (判据必须覆盖门自己产出的形态:守门 77 B6 / 门 102 左向箭头同一条教训)。
 */
export const R10_WIRING_ASSERTION_RE =
  /接入|已接|接线|blocking|BLOCKING|pre-commit|pre-push|必跑|守门|门禁|guardian|HUSKY_SKIP|紧急跳过|pnpm check:|CI 必跑|exit 1/
/** ``` 围栏内的一切都是伪代码/示例,不是对本仓门体的点名 */
export const FENCE_RE = /^\s*(?:`{3,}|~{3,})/


/**
 * 纯函数:把文档切成"围栏外"的行(带原行号,便于点名)。
 * 判据必须能区分"文档在说这道门存在"与"文档在演示一段代码" —— 后者遍布 AGENTS §22 那些模板段。
 */
export function splitUnfencedLines(text) {
  const out = []
  let inFence = false
  String(text || '')
    .split(/\r?\n/)
    .forEach((line, i) => {
      if (FENCE_RE.test(line)) {
        inFence = !inFence
        return
      }
      if (inFence) return
      out.push({ no: i + 1, line })
    })
  return out
}

/**
 * 纯函数(R10 主判据):文档点名的门体名字 ↔ 被审面上的存在性。
 * @param docs [{name,text}]  文档面(调用方按 HEAD∪索引给)
 * @param hasPath (rel)=>boolean  面判据(HEAD 树 ∪ 索引)
 * @param allowNames Set<string>  台账里登记过的脚本名
 */
export function findDocNamedAbsentGates({ docs, hasPath, allowNames }) {
  const gap = []
  const narrative = []
  const exempt = []
  const seen = new Set()
  let named = 0
  for (const { name: docName, text } of docs || []) {
    for (const { no, line } of splitUnfencedLines(text)) {
      for (const m of line.matchAll(DOC_NAMED_GATE_RE)) {
        const script = m[1] + '.mjs'
        const key = `${docName}|${script}|${no}`
        if (seen.has(key)) continue
        seen.add(key)
        named += 1
        if (hasPath(`scripts/${script}`)) continue
        const rec = { script, doc: docName, line: no, excerpt: line.trim().slice(0, 120) }
        // 台账优先:它救的是"结构上不该被接线的工具",不是"文件不存在";这里只如实分流,
        // 不拿台账给一个不存在的文件发通行证(那条通道由 staleExemptions 判"清单腐烂")。
        if (allowNames && allowNames.has(script)) exempt.push(rec)
        else if (R10_WIRING_ASSERTION_RE.test(line)) gap.push(rec)
        else narrative.push(rec)
      }
    }
  }
  return { gap, narrative, exempt, named }
}

/**
 * 纯函数(R10 第二维,只报数):`守门 NN` / `guardian id NN` 提到的编号不在 runner 的 id 集合里。
 * **永不判红** —— AGENTS 自己把"编号一律以 runner 现值为准,勿照抄文档"写成了规矩,
 * 拿一条被文档明令禁止照抄的数字做判据就是造恒红机。它的产出是**线索清单**:
 * 同一行若还点了某个门体的名,就把该门体在 runner 里的真实 id 一并报出来(可直接回补)。
 * @param runnerScripts Map<脚本名, id[]>  由 runner 注册面解析(与 R9 共用一份条目切分)
 */
export function findStaleIdMentions({ docs, runnerIds, runnerScripts }) {
  const out = []
  const seen = new Set()
  for (const { name: docName, text } of docs || []) {
    for (const { no, line } of splitUnfencedLines(text)) {
      for (const m of line.matchAll(DOC_NAMED_ID_RE)) {
        const id = m[1]
        if (runnerIds.has(id)) continue
        const key = `${docName}|${id}|${no}`
        if (seen.has(key)) continue
        seen.add(key)
        // 同行点的门体名 ⇒ 查它真正登记在哪个 id 下(报"该改成几",而不是只喊"这编号没有")
        const namedHere = [...line.matchAll(DOC_NAMED_GATE_RE)].map((x) => x[1] + '.mjs')
        const actual = [...new Set(namedHere.flatMap((s) => runnerScripts.get(s) || []))]
        out.push({
          id,
          doc: docName,
          line: no,
          actual: actual.join(',') || '',
          excerpt: line.trim().slice(0, 120),
        })
      }
    }
  }
  return out
}

/**
 * 纯函数:把 runner 注册面解析成 Map<id, {script}> 与 Map<脚本名, id[]>(供 R10 第二维回指)。
 * 条目切分与 R9 同源(同一个 `\bid:` 起点 + 到下一个 id 之前),两处各写一遍必漂移。
 */
export function parseRunnerRegistrations(runnerText) {
  const src = String(runnerText || '')
  const starts = [...src.matchAll(/\bid:\s*(?:'([^']+)'|"([^"]+)"|(\d+))/g)]
  const byScript = new Map()
  const ids = new Set()
  starts.forEach((m, i) => {
    const id = m[1] ?? m[2] ?? m[3]
    if (id !== undefined) ids.add(id)
    const body = src.slice(m.index, i + 1 < starts.length ? starts[i + 1].index : src.length)
    const script = (body.match(/\bscript:\s*'([^']+)'/) || body.match(/\bscript:\s*"([^"]+)"/) || [])[1]
    if (!script) return
    const list = byScript.get(script) || []
    list.push(id)
    byScript.set(script, list)
  })
  return { ids, byScript }
}


/** 纯函数:台账格式校验(缺 reason 视为不合规,须报出而非静默放过) */
export function validateAllowlist(raw) {
  const problems = []
  const ALLOWED_TYPES = new Set(['dispatcher', 'standalone-tool', 'doc-only'])
  const entries = Array.isArray(raw && raw.entries) ? raw.entries : null
  if (!entries) return { entries: [], problems: ['台账缺 entries 数组(按空台账继续)'] }
  entries.forEach((e, i) => {
    if (!e || typeof e.script !== 'string' || !/\.mjs$/.test(e.script)) {
      problems.push(`entries[${i}] 缺 script 字段`)
      return
    }
    if (!ALLOWED_TYPES.has(e.type)) problems.push(`entries[${i}](${e.script}) type 非法:${e.type}`)
    if (!e.reason || String(e.reason).trim().length < 8) {
      problems.push(`entries[${i}](${e.script}) 缺依据说明(reason < 8 字)`)
    }
    if (e.type === 'dispatcher' && !e.dispatcher)
      problems.push(`entries[${i}](${e.script}) dispatcher 类型缺 dispatcher 字段`)
  })
  return { entries, problems }
}

/** R3 归属台账的合法四态(严格枚举:拼错即 warning,防止状态被手滑读丢) */
export const R3_REGISTER_STATES = ['CLI-tool', 'deprecated', 'should-wire', 'unknown']

/**
 * 纯函数:校验 R3 归属台账(gate-wiring-allowlist.json 的 `r3Register` 区块)。
 * 只产出 warning 级问题:本区块**不参与任何判红**,R3 计数口径保持原样。
 */
export function validateR3Register(raw) {
  if (raw === undefined || raw === null) {
    return { entries: [], problems: ['未登记 r3Register 区块(按零登记继续,只报数)'] }
  }
  const entries = Array.isArray(raw && raw.entries) ? raw.entries : null
  if (!entries) return { entries: [], problems: ['r3Register 缺 entries 数组(按零登记继续)'] }
  const problems = []
  entries.forEach((e, i) => {
    if (!e || typeof e.path !== 'string' || !/\.mjs$/.test(e.path)) {
      problems.push(`r3Register.entries[${i}] 缺 path(须为 scripts/*.mjs 相对路径)`)
      return
    }
    if (!R3_REGISTER_STATES.includes(e.state))
      problems.push(`r3Register.entries[${i}](${e.path}) state 非法:${e.state}`)
    if (!e.reason || String(e.reason).trim().length < 8)
      problems.push(`r3Register.entries[${i}](${e.path}) 缺依据说明(reason < 8 字)`)
    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(String(e.reviewBy ?? '')) ||
      Number.isNaN(Date.parse(`${e.reviewBy}T00:00:00Z`))
    )
      problems.push(`r3Register.entries[${i}](${e.path}) reviewBy 非法:${e.reviewBy}`)
    if (e.state === 'should-wire' && (!e.wireTo || String(e.wireTo).trim().length < 4))
      problems.push(`r3Register.entries[${i}](${e.path}) should-wire 缺 wireTo`)
  })
  return { entries, problems }
}

/** 纯函数:本地日期 YYYY-MM-DD(到期按人所在时区判,不用 UTC 偏 8 小时) */
export function localToday(d = new Date()) {
  const p = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

/**
 * 纯函数:R3 台账读数(只报数,绝不进判红集)。
 * registered/unregistered 只对**当前 R3 集合**计数;expired 是 warning 列表;
 * stale 是台账里已经不在 R3 的条目(脚本坏掉/状态变了),同样只报 warning。
 * `universe`(2026-11-05 扩面配套)= 本档台账**射程内**的路径全集;给了就只在这一集里判 stale。
 * 立因:登记面扩到 scripts/ 直属全量后,门形档的读数若仍拿整个台账比,会把每一枚非门形条目
 * 都报成「已不在 R3 集合」(现读 18 行噪音)。门形档传 `gateNames`,扩面档不传(全集口径)。
 */
export function summarizeR3Register(entries, r3Names, today = localToday(), universe = null) {
  const byState = { 'CLI-tool': 0, deprecated: 0, 'should-wire': 0, unknown: 0 }
  const registered = []
  const expired = []
  const stale = []
  const r3 = new Set(r3Names || [])
  // 台账写 `scripts/<名>.mjs`(可点进文件);R3 集合是裸文件名 ⇒ 比此前归一。
  const norm = (p) => String(p ?? '').replace(/^scripts\//, '')
  for (const e of entries || []) {
    if (!e || typeof e.path !== 'string') continue
    const name = norm(e.path)
    if (universe && !universe.has(name)) continue
    if (!r3.has(name)) {
      stale.push(e.path)
      continue
    }
    registered.push(e)
    if (byState[e.state] !== undefined) byState[e.state] += 1
    if (String(e.reviewBy ?? '') < today)
      expired.push({ path: e.path, state: e.state, reviewBy: e.reviewBy })
  }
  const registeredSet = new Set(registered.map((e) => norm(e.path)))
  const unregistered = [...r3].filter((n) => !registeredSet.has(n)).sort()
  return {
    registered: registered.length,
    unregistered,
    unregisteredCount: unregistered.length,
    byState,
    expired,
    stale,
  }
}

// ─── 主流程 ───────────────────────────────────────────────────────────
// ─── R11(票 G-665):CI 永不自动刷新基线 ──────────────────────────────────
/** CI 面目录(workflow 是唯一权威 CI 面:清单可枚举、内容可 grep) */
export const R11_CI_DIR = '.github/workflows'
/** 被禁旗标:任一门的基础旗标出现在 CI 面 = 基线被 CI 自动刷新 */
export const R11_BASELINE_FLAG = '--update-baseline'

/**
 * 解析 `git grep -n -F -e <flag> <rev> -- <dir>` 的输出行:
 *   HEAD 面:`HEAD:.github/workflows/ci.yml:12:      - run: … --update-baseline …`
 *   索引面(--cached,无 rev 前缀):`.github/workflows/ci.yml:12:      - run: …`
 * 返回 [{path, line}]。content 里的冒号不干扰(行号是唯一数字锚);
 * rev 前缀先剥再解析,两次调用(HEAD/索引)的 path 口径一致。逐行如实返回,去重交给 main。
 */
export function parseBaselineUpdateHits(grepOut, rev = '') {
  const hits = []
  for (const raw of String(grepOut ?? '').split('\n')) {
    if (!raw) continue
    // rev 给定时只认本面前缀的行:其它 rev(如 'main:')的输出混进来时,
    // 懒惰 path 正则会把 'main:.github/...' 整段吞成 path —— 那是别的面的行,不是本面的
    if (rev && !raw.startsWith(`${rev}:`)) continue
    const stripped = rev ? raw.slice(rev.length + 1) : raw
    const m = stripped.match(/^([^:]+):(\d+):(.*)$/)
    if (!m) continue
    hits.push({ path: m[1], line: Number(m[2]) })
  }
  return hits
}

/**
 * 带行号的 git grep(本门既有的 gitGrep() 不带 -n,而 R11 的红条目必须点名 file:line)。
 * mode='HEAD' 判 HEAD blob;mode='index' 判 **--cached**(索引)—— 刻意不落无 rev 的
 * `git grep`,那个形态搜的是**工作树**,本门取材铁律明令不读工作区。
 * exit 1 = 无匹配(合法绿);其余异常如实带 err 返回,由 main 判「查不了 ≠ 没有」。
 */
function gitGrepNumbered(pattern, mode, root) {
  const args = ['grep', '-n', '-I', '-F', '-e', pattern]
  args.push(...(mode === 'index' ? ['--cached'] : ['HEAD']))
  args.push('--', R11_CI_DIR)
  try {
    return { ok: true, out: git(args, root, { quiet: true }) }
  } catch (err) {
    const code = err && typeof err.status === 'number' ? err.status : -1
    if (code === 1) return { ok: true, out: '' }
    return {
      ok: false,
      out: '',
      err: String((err && err.stderr) || (err && err.message) || err),
    }
  }
}

// ────────────────────────────────────────────────────────────────────────
// R12:登记表文档 ↔ 代码注册表(票 G-776,2026-10-07 立;首接 §3.1 圆角角色 ↔ RADIUS_ROLES)
// ────────────────────────────────────────────────────────────────────────
/**
 * 「文档列了而实现侧没有」的登记表版。R10 管守门**门体**点名 ↔ 存在;R12 管文档里的
 * **登记表**(角色/端口这类"唯一真相源在代码、文档是它的展开"的表)↔ 代码注册表同值。
 * 病理实锤(docs/UI_GUIDELINES.md §3.1 自记):该表前两行曾与 RADIUS_ROLES 差一档,
 * "照文档写必错" —— 因为没有任何一道门对这两份清单做对账(守门 150 判代码不判文档)。
 *
 * 判据纪律(票面三条硬要求):
 *   ① 文档侧清单**现读**(解析 §3.1 表格),代码侧**现读**(解析 RADIUS_ROLES/RADIUS_STEPS
 *      字面量)—— 门体内**零手抄**:在这里抄第二份清单,正是本票反对的那个漂移面;
 *   ② 三态分开报数不并桶:docOnly(文档列了代码没有 ⇒ 真缺口;默认报数,--strict 判红)/
 *      codeOnly(代码有文档没列 ⇒ 只报数,该方向归 R4 既有行为,本维不并债)/
 *      pxMismatch(同角色不同 px ⇒ 报数,--strict 一并判红 —— "照文档写必错"正是本票立票病理);
 *   ③ 任一侧枚举到 0 行 / 文件取不到 ⇒ status='undetermined',不冒绿也不冒红
 *      (0 行是"判据失明",与 R9 的"0 条注册"同一条教训,绝不读成"两侧一致")。
 *
 * 取材面:两侧都是**索引优先、退回 HEAD**(与 R2/R4 文档面例外同源)——同一枚提交里
 * "改注册表 + 同步文档行"是正确姿势,不能被自己的新判据挡住;实际用的面在结论行如实报出。
 * 解析全部**逐行锚定**:键值行必须整行是 `key: 'value'[, // 注释]` 形态,注释行(`*` 开头)
 * 天然不命中 —— 不引第二套词法器,也就不会造出"第二套遮罩实现"那类漂移。
 */

/** R12 文档侧:登记表文档(首接圆角角色表) */
export const R12_DOC_REL = 'docs/UI_GUIDELINES.md'
/** R12 代码侧:角色→档 唯一注册表(档位→px 也在同文件,用于折 px) */
export const R12_CODE_REL = 'packages/design-tokens/src/radius.js'

/**
 * 纯函数(R12 文档侧):取 `### 3.1 …` 到下一个 2-4 级标题之间的表格行,解析 角色键 + 像素值。
 * 返回 {roles: Map<role,px>, conflicts, pxUnparsable, rows}:
 *   conflicts    同角色两行 px 不同 ⇒ 文档内部自相矛盾,点名不猜(比对以首行为准);
 *   pxUnparsable 有角色键但像素格读不出 `Npx` ⇒ 该行不算数,点名报数(判不出 ≠ 没有);
 *   rows         含角色键的表格行总数(0 ⇒ 上层判"文档侧枚举为空",不得记为"已对账")。
 * 围栏内一律不算(§3.2 的 ``` 围栏演示不得污染登记表;与 R10 的 FENCE_RE 同一份)。
 */
export function parseRadiusRoleDocTable(mdText) {
  const lines = String(mdText ?? '').split(/\r?\n/)
  const roles = new Map()
  const conflicts = []
  const pxUnparsable = []
  let rows = 0
  let inSec = false
  let inFence = false
  for (const line of lines) {
    if (FENCE_RE.test(line)) {
      inFence = !inFence
      continue
    }
    if (inFence) continue
    const h = line.match(/^#{2,4}\s+(.*)$/)
    if (h) {
      if (/^3\.1(\.|\s|$)/.test(h[1].trim())) inSec = true
      else if (inSec) inSec = false
      continue
    }
    if (!inSec || !/^\s*\|/.test(line)) continue
    const cells = line.split('|').map((c) => c.trim())
    if (cells.length < 5) continue
    if (/^[-:]+$/.test(cells[1])) continue // 表头分隔行
    const role = (cells[3] || '').replace(/[*_`]/g, '').trim()
    if (!role || role === '角色键') continue // 表头行
    rows += 1
    const pxRaw = (cells[2] || '').replace(/[*_`]/g, '').trim()
    const pxm = pxRaw.match(/^(\d+(?:\.\d+)?)\s*px$/i)
    if (!pxm) {
      pxUnparsable.push({ role, px: pxRaw })
      continue
    }
    const px = Number(pxm[1])
    if (roles.has(role)) {
      if (roles.get(role) !== px) conflicts.push({ role, px, prev: roles.get(role) })
      continue
    }
    roles.set(role, px)
  }
  return { roles, conflicts, pxUnparsable, rows }
}

/**
 * 纯函数(R12 代码侧):从 radius.js 源码解析 `export const RADIUS_ROLES`(角色→档)与
 * `export const RADIUS_STEPS`(档→px)。ok=false ⇔ RADIUS_ROLES 缺失或 0 条 —— 那是
 * "判据失明",上层必须落未判定,绝不读成"没有角色"(R9 同一条教训)。
 */
export function parseRadiusRoleRegistry(jsText) {
  const src = String(jsText ?? '')
  const grabBlock = (name) => {
    const m = src.match(new RegExp(`export\\s+const\\s+${name}\\s*=\\s*\\{([\\s\\S]*?)\\n\\}`))
    return m ? m[1] : null
  }
  const rolesBlock = grabBlock('RADIUS_ROLES')
  const stepsBlock = grabBlock('RADIUS_STEPS')
  // 逐行锚定:整行 `key: 'value',` / `key: 8,`(允许行尾 // 或 /* */ 注释)。注释行以 `*`/`/*` 开头,天然不命中。
  // 行尾允许注释是**漏读方向**的护栏:键值行尾补一句说明不得让该条目从注册面消失(那会凭空造 docOnly 假红)。
  const KEY = String.raw`(?:'([^'\n]+)'|"([^"\n]+)"|([A-Za-z_$][\w$]*))`
  const TAIL = String.raw`\s*,?\s*(?:\/\/[^\n]*|/\*[\s\S]*?\*/)?`
  const roles = new Map()
  const steps = new Map()
  if (rolesBlock) {
    for (const m of rolesBlock.matchAll(new RegExp(String.raw`^\s*${KEY}\s*:\s*['"]([^'"\n]+)['"]${TAIL}$`, 'gm'))) {
      roles.set(m[1] ?? m[2] ?? m[3], m[4])
    }
  }
  if (stepsBlock) {
    for (const m of stepsBlock.matchAll(new RegExp(String.raw`^\s*${KEY}\s*:\s*(\d+(?:\.\d+)?)${TAIL}$`, 'gm'))) {
      steps.set(m[1] ?? m[2] ?? m[3], Number(m[4]))
    }
  }
  return { roles, steps, ok: rolesBlock !== null && roles.size > 0 }
}

/**
 * 纯函数(R12 判读):两侧现读结果 → 三态差集 + 折不出 px 的余数。绝不并桶:
 *   docOnly     文档列了而 RADIUS_ROLES 没有 ⇒ 真缺口(--strict 判红);
 *   codeOnly    代码有而文档没列 ⇒ 只报数(该方向归 R4 既有行为,本维不并债,永不判红);
 *   pxMismatch  同角色但文档 px ≠ 代码 档→px ⇒ 报数(--strict 判红);
 *   pxUnjudged  代码认得角色但档位折不出 px ⇒ 该格未判定,点名不猜。
 */
export function compareRadiusRoleRegistries({ docRoles, reg }) {
  const docOnly = []
  const codeOnly = []
  const pxMismatch = []
  const pxUnjudged = []
  for (const [role, px] of docRoles || []) {
    const step = reg.roles.get(role)
    if (step === undefined) {
      docOnly.push({ role, px })
      continue
    }
    const codePx = reg.steps.has(step) ? reg.steps.get(step) : null
    if (codePx === null) pxUnjudged.push({ role, step })
    else if (codePx !== px) pxMismatch.push({ role, docPx: px, codePx, step })
  }
  for (const [role, step] of reg.roles || []) {
    if (!(docRoles || []).has(role)) codeOnly.push({ role, step })
  }
  return { docOnly, codeOnly, pxMismatch, pxUnjudged }
}

async function main(argv = process.argv.slice(2)) {
  const opts = {
    root: DEFAULT_ROOT,
    json: false,
    staged: false,
    strict: false,
    selfTest: false,
    help: false,
  }
  for (const a of argv) {
    if (a === '--json') opts.json = true
    else if (a === '--staged') opts.staged = true
    else if (a === '--strict') opts.strict = true
    else if (a === '--self-test') opts.selfTest = true
    else if (a === '--self-test') opts.selfTest = true
    else if (a === '--help' || a === '-h') opts.help = true
    else if (a.startsWith('--root=')) {
      // G-322 等号形态:`--root=` 空值旧写法 resolve('')=cwd,静默按 cwd 当仓库根跑判据。
      const v = a.slice('--root='.length)
      if (!isFlagValueToken(v)) throw new Error(`--root= 需要一个目录值 —— 实得:${JSON.stringify(v)}(不得静默按 cwd 跑)`)
      opts.root = resolve(v)
    } else if (!a.startsWith('--')) {
      throw new Error(`未知的裸位置参数「${a}」—— 指定扫描根请用 --root <目录> 或 --root=<目录>`)
    }
  }
  if (opts.help) {
    console.log(
      '用法: node scripts/check-gate-wiring.mjs [--json|--staged|--strict|--self-test|--root=<dir>]\n' +
        '  --staged 语义:仍做全量对账(全量对账型,同守门 78;按暂存收窄会放过整类破损)\n' +
        '  --strict 语义:把 R10 的"文档点名而门体不在面上"与 R12 的"文档列了而代码注册表没有/px 不符"真缺口计入退出码(默认档只报数)\n' +
        '  紧急跳过: HUSKY_SKIP_GATE_WIRING=1',
    )
    return 0
  }
  if (opts.selfTest) return runSelfTest()

  if (process.env.HUSKY_SKIP_GATE_WIRING === '1') {
    console.log('⚠️  HUSKY_SKIP_GATE_WIRING=1 —— 已跳过守门脚本接线对账门')
    return 0
  }

  // 2026-10-08(型 B 收尾批):ensureGitBin() 随派生迁 gitRaw 层一并删除,二进制由层解析。
  const root = opts.root
  if (!existsSync(join(root, '.git'))) {
    console.error(`❌ 非 git 仓库根: ${root}`)
    return 2
  }

  // 1) 被测全集(HEAD 提交内容,绝不读工作区)
  const lsTree = git(['ls-tree', '-r', '--name-only', 'HEAD', 'scripts/'], root)
  const gateNames = filterGatePaths(lsTree)
  if (gateNames.length === 0) {
    console.error('❌ 未取到任何守门脚本(判据失效或仓库异常),拒绝报绿')
    return 1
  }

  const tracked = new Set(
    git(['ls-tree', '-r', '--name-only', 'HEAD'], root)
      .split('\n')
      .map((l) => l.trim()),
  )
  const pointPathsWithFiles = []
  for (const tier of ['strong', 'weak']) {
    for (const pt of WIRING_POINTS[tier]) {
      const files = [...tracked].filter((p) =>
        pt.paths.some((spec) => p === spec || p.startsWith(`${spec}/`)),
      )
      pointPathsWithFiles.push({ tier, id: pt.id, label: pt.label, files })
    }
  }
  // 一次 grep 的 pathspec 全集 = 各点在 HEAD 面上展开出的文件清单之并集。与改前「每点
  // 单独一次 grep」逐字等价(2026-11-10 真仓 7 点 × 2 轮对拍 14/14):git grep 的目录参数
  // `.husky` 与显式列出其下 9 个 tracked 文件产出同一批 HEAD:path 行,其余点本就是文件清单。
  // 合并只为把 475 / 399 个模式的两轮扫描各压成一次;点归属由 assignGrepHitsToPoints 回填。
  const allPathsForGrep = [...new Set(pointPathsWithFiles.flatMap((pt) => pt.files))]

  // 2) 台账(原步骤 4 整块前移;唯一理由是 dispatcher 依据文件必须进**同一批**预取 —— 判据未动)
  let allowEntries = []
  let allowProblems = []
  let r3RegisterRaw = null
  const allowPath = join(root, 'scripts', 'gate-wiring-allowlist.json')
  if (existsSync(allowPath)) {
    try {
      const allowRaw = JSON.parse(readFileSync(allowPath, 'utf8'))
      const v = validateAllowlist(allowRaw)
      allowEntries = v.entries
      allowProblems = v.problems
      r3RegisterRaw = allowRaw?.r3Register ?? null
    } catch (e) {
      allowProblems = [`台账 JSON 解析失败: ${e.message}`]
      r3RegisterRaw = null
    }
  } else {
    allowProblems = ['缺 scripts/gate-wiring-allowlist.json(按空台账继续)']
  }
  const allowByName = new Map(allowEntries.map((e) => [e.script, e]))

  // 3) 判定面 blob **一次批量预取**(2026-09-26 取材收口,门 118)
  //    旧形态是本文件六处自派生 git 读正文(doc 两面×2 份文档 / 强接线语料 / 台账依据 /
  //    R1 候选头 / R5·R8 的 runner),真仓一轮 ≈ 170 次进程创建,且每处自己抄一份
  //    绝对路径/stdio/timeout —— 抄漏哪件都是"一个环境问题伪装成业务结论"(face-reader 头注)。
  //    规格集在**读之前**一次规划完;此后一律先 prefetch 再 read,未预取的规格直接抛
  //    (Undetermined ⇒ 调用栈顶 exit 2),绝不偷偷补一次派生把退化掩盖成正常。
  //    刻意不预取的两类:ls-tree/grep 只做枚举与内容检索(层无对应出口,不读整篇 blob);
  //    gate 候选的 **索引版** 不读 —— R1/R5/R7 的口径就是 HEAD,只有文档面与 R8 需要索引侧。
  const blobSpecs = new Set()
  for (const doc of DOC_FILES) {
    blobSpecs.add(`HEAD:${doc}`)
    blobSpecs.add(`:${doc}`)
  }
  const RUNNER_REL = 'scripts/guardian-runner.mjs'
  blobSpecs.add(`HEAD:${RUNNER_REL}`)
  blobSpecs.add(`:${RUNNER_REL}`)
  // R12(票 G-776):登记表两侧都要"索引优先、退回 HEAD"可读 —— 四个规格同批预取,
  // 面上没有这份文件 ⇒ catBatch 归 null(不是抛),由 R12 段落判"未判定"并点名。
  blobSpecs.add(`HEAD:${R12_DOC_REL}`)
  blobSpecs.add(`:${R12_DOC_REL}`)
  blobSpecs.add(`HEAD:${R12_CODE_REL}`)
  blobSpecs.add(`:${R12_CODE_REL}`)
  for (const n of gateNames) blobSpecs.add(`HEAD:scripts/${n}`)
  const isCorpusFile = (f) =>
    f.endsWith('.mjs') || f.endsWith('.js') || f === 'package.json' || f.startsWith('.husky/')
  for (const pt of pointPathsWithFiles) {
    if (pt.tier !== 'strong') continue
    for (const f of pt.files) if (isCorpusFile(f)) blobSpecs.add(`HEAD:${f}`)
  }
  for (const e of allowEntries) {
    if (!e || typeof e.script !== 'string') continue
    if (e.type !== 'dispatcher' && !e.dispatcher) continue
    const tok = dispatcherToken(e.dispatcher)
    if (tok) blobSpecs.add(`HEAD:${tok}`)
  }
  let blobs
  try {
    blobs = catBatch(root, [...blobSpecs])
  } catch (e) {
    console.error(
      `❌ 无法判定:判定面 blob 一次批量预取失败(${String(e?.message || e).split('\n')[0].slice(0, 160)})—— 判据未能执行,既不记红也不记绿`,
    )
    return 2
  }
  const blobOf = (spec) => {
    if (!blobs.has(spec))
      throw new Undetermined(`未预取的规格:${spec}(先 prefetch 再 read,禁止补一次派生)`)
    return blobs.get(spec)
  }

  // 4) 五处权威点跑 git grep(-F 全字面,一次覆盖全部门形档)
  //    留在层外是**如实决策**:`git grep` 是内容检索器不是 blob 读取器 —— 它有自己的
  //    -I 二进制过滤/rev:path:line 输出语义,用预取 blob + 手搓匹配重写等于换判据。
  //    2026-11-10 提速:pathspec 取各点文件清单的并集(一次),模式由 gitGrep 内部分片;
  //    点归属改由 assignGrepHitsToPoints 按 path 回填。判据 / 取材面 / 失败折值一字未动,
  //    真仓 7 点 × 2 轮与改前逐点整模式扫描对拍 14/14 逐字同(见当日日志)。
  //
  // 2026-12-10 取面例外(与 R8 同一条理由的同一族):`--staged` 档优先读**索引**。
  //   只读 HEAD 会让"给某道门补注册"这枚提交被自己判红 —— 注册在索引里、HEAD 里没有 ⇒
  //   五处权威点恒判零命中 ⇒ R2 对每次碰 scripts/ 的提交恒红 ⇒ 逼人跳钩子、连带链上
  //   其余全部对账对该提交作废(§12e/§12f 同型),形成「先有蛋还是先有鸡」的闭环:
  //   注册进不了 HEAD,而进 HEAD 必须先过本门。索引里取不到对应文件时退回 HEAD 并如实点名。
  // 取面例外(见上):--staged 档把"索引此刻的样子"固化成树对象再 grep —— 直接 git grep --cached
  //   的输出是 `path:match`(没有 rev 段),与 parseGrepHits 的 `rev:path:match` 解析口径不合,
  //   会把全仓接线点一律判成零命中(实测 97 枚假红)。write-tree 只写一个树对象、不动索引与工作树。
  const r2FaceBlob = opts.staged ? blobOf(`:${RUNNER_REL}`) : null
  let rGatesRev = 'HEAD'
  if (opts.staged && r2FaceBlob !== null) {
    try {
      rGatesRev = git(['write-tree'], root, { quiet: true }).trim()
    } catch (e) {
      console.error(`❌ 无法判定:索引树固化失败(${String(e?.message || e).split('\n')[0].slice(0, 120)})`)
      return 2
    }
  } else if (opts.staged) {
    console.log('   ⚠️ 接线点取不到索引版 guardian-runner(索引 blob 不存在)⇒ 退回 HEAD 面')
  }
  const rGates = gitGrep(gateNames, rGatesRev, allPathsForGrep, root)
  if (!rGates.ok) {
    console.error(`❌ git grep 失败(五处权威点,面=${rGatesRev === '--cached' ? '索引' : 'HEAD'}): ${rGates.err}`)
    return 2
  }
  if (!rGates.ok) {
    console.error(`❌ git grep 失败(五处权威点): ${rGates.err}`)
    return 2
  }
  const hitsByPoint = assignGrepHitsToPoints(rGates.out, gateNames, pointPathsWithFiles)

  // 5) 模板形态(${target} 拼接 / path.join 派生)补判 —— 只补强接线点里未命中的
  //    语料取自步骤 3 的同批预取(isCorpusFile 与预取共用一支,两处不可能漂移)。
  const strongCorpus = []
  for (const pt of pointPathsWithFiles) {
    if (pt.tier !== 'strong') continue
    for (const f of pt.files) {
      if (!isCorpusFile(f)) continue
      const t = blobOf(`HEAD:${f}`)
      if (typeof t === 'string') strongCorpus.push(t)
      /* 取不到(null)即如实不加入 —— 与旧 catch 分支同义 */
    }
  }
  const templateMatchers = buildTemplateMatchers(strongCorpus.join('\n'))
  const templateHit = new Map()
  for (const n of gateNames) {
    if ([...hitsByPoint.values()].some((s) => s.has(n))) continue
    const src = gateMatchesTemplates(n, templateMatchers)
    if (src) templateHit.set(n, src)
  }

  // 台账读取与 allowByName 已前移到步骤 2(见上);这里只留 R7 判据本身。
  // R7:台账的 dispatcher 依据必须可核验(台账是唯一豁免出口,依据能编 = 反滥用设计塌了)
  //    依据文件取自同批预取;规格与 validateDispatcherClaims 共用 dispatcherToken,不会问空。
  const dispatcherProblems = validateDispatcherClaims(allowEntries, (rel) => blobOf(`HEAD:${rel}`))

  // 6) R1 头部声称:候选头 blob 与文档面两侧都取自步骤 3 的同批预取
  //    文档面(R2/R4)自 2026-09-24 起按 HEAD∪索引判 —— 理由与边界见文件头「取材铁律」例外条款;
  //    2026-09-26 只换了"内容从哪条管子来",并集判据(combineDocSources)一字未动。
  const docReader = makeDocReader(blobOf)
  const agentsText = docReader.read('AGENTS.md')
  const readmeText = docReader.read('README.md')
  // R2 扩面(2026-11-05):速查整节住在 docs/GATEKEEPERS.md §10,必须同面同轮读入;
  // 用同一 docReader(HEAD∪索引),不另起一次工作区读取,也不改变 R2/R4 的取材口径。
  const gatekeepersText = docReader.read('docs/GATEKEEPERS.md')
  const agentsClauses = splitAgentClauses(agentsText)
  const r2DocClauses = [
    { doc: 'AGENTS.md', clauses: agentsClauses },
    { doc: 'docs/GATEKEEPERS.md', clauses: splitAgentClauses(gatekeepersText) },
  ]
  const candidates = gateNames.filter(
    (n) => !templateHit.has(n) && ![...hitsByPoint.values()].some((s) => s.has(n)),
  )
  const headerClaimsByName = new Map()
  for (const n of candidates) {
    if (n === SELF_EXEMPT_SCRIPT) continue
    const blob = blobOf(`HEAD:scripts/${n}`)
    if (blob === null) {
      console.error(
        `❌ 无法判定:取不到 scripts/${n} 的 HEAD blob(批量预取结果里没有 ⇒ 枚举与内容不同面,拒绝当作"无声称"继续判)`,
      )
      return 2
    }
    headerClaimsByName.set(n, extractHeaderClaims(extractHeaderRegion(blob)))
  }

  // 6) 归类
  const results = []
  for (const n of gateNames) {
    const strongPoints = []
    const weakPoints = []
    for (const pt of pointPathsWithFiles) {
      if (pt.tier === 'strong' && hitsByPoint.get(pt.id).has(n)) strongPoints.push(pt.id)
    }
    if (templateHit.has(n) && strongPoints.length === 0) strongPoints.push('template')
    for (const pt of pointPathsWithFiles) {
      if (pt.tier === 'weak' && hitsByPoint.get(pt.id).has(n)) weakPoints.push(pt.id)
    }
    const status = classifyGate({
      name: n,
      strongPoints,
      weakPoints,
      headerClaims: headerClaimsByName.get(n) || [],
      agentsClaims:
        n.startsWith('check-') || n.startsWith('scan-') || n.startsWith('guard')
          ? collectR2Claims(r2DocClauses, n)
          : [],
      allowEntry: allowByName.get(n),
    })
    results.push({
      script: n,
      ...status,
      strongPoints,
      weakPoints,
      headerClaims: headerClaimsByName.get(n) || [],
    })
  }

  const by = (s) => results.filter((r) => r.status === s)
  // R3 归属台账:只报数 + 到期 warning。**不并入 reds**,也不改 R3 的计数口径。
  const r3Register = validateR3Register(r3RegisterRaw)
  const r3Summary = summarizeR3Register(
    r3Register.entries,
    by('unwired-unclaimed').map((r) => r.script),
    localToday(),
    new Set(gateNames),
  )
  const revocable = findRevocableExemptions(allowEntries, new Set(by('wired').map((r) => r.script)))
  const staleExempt = findStaleExemptions(allowEntries, new Set(gateNames))
  // BUG-42②:豁免清单腐烂 / 可撤销 / reviewBy 过期此前**只打印不判红**(§0.7「验过才免且会到期」
  // 在唯一有到期机制的清单上没牙)。现逐条进 reds;现读三者皆 0 ⇒ 不会装红即恒红(§12e)。
  // entries 侧也补一道:一旦数据面给豁免挂了 reviewBy,到期即判红(现读无该字段 ⇒ 空集不恒红)。
  // 位置刻意放在「R3 登记面扩面」之前,且只用展开式而非 reds.push ⇒ 不落进镜像测试 T34 的 upToR5 形状锁。
  const reds = [
    ...by('red-r1'),
    ...by('red-r2'),
    ...revocable.map((e) => ({
      status: 'red-exempt-rot',
      script: e.script,
      reason: `豁免腐烂:登记了但实际已接线(${e.type})—— 幂等守卫不得只判存在`,
    })),
    ...staleExempt.map((e) => ({
      status: 'red-stale-exempt',
      script: e.script,
      reason: `僵尸台账条目:脚本已不在 HEAD(${e.type})`,
    })),
    ...r3Summary.expired.map((e) => ({
      status: 'red-review-expired',
      script: String(e.path).replace(/^scripts\//, ''),
      reason: `R3 归属台账 reviewBy ${e.reviewBy} 已过期 ⇒ 豁免到期未复裁(§0.7 会到期)`,
    })),
    ...allowEntries
      .filter(
        (e) =>
          e &&
          typeof e.reviewBy === 'string' &&
          /^\d{4}-\d{2}-\d{2}$/.test(e.reviewBy) &&
          e.reviewBy < localToday(),
      )
      .map((e) => ({
        status: 'red-exempt-expired',
        script: e.script,
        reason: `台账豁免 reviewBy ${e.reviewBy} 已过期 ⇒ 未复裁(§0.7 会到期)`,
      })),
  ]

  // ── R3 登记面扩面(2026-11-05,治理债②「接」的那一半)────────────────────
  // 面从「门形脚本名」扩到 `scripts/` 直属全部 .mjs。命中口径**沿用上面那一支**
  // (gitGrep -o -I -F + parseGrepHits + 同五个权威点),只对门形档没覆盖到的额外名字补跑一轮
  // grep ⇒ 零第二份判据(§0.6)。档位不变:未登记只报数、不进 reds(§12e,现读存量见
  // r3FaceSummary.unregisteredCount,远大于 0,装红即恒红门)。
  // 唯一升红的是 §0.7「验过才免」那一支:条目指向的脚本在被审面已不存在 ⇒ 清单腐烂判红
  // (前置 = findR3RegisterRot 现读存量 0,2026-11-05 实测)。
  const r3FaceNames = filterR3FacePaths(lsTree)
  const gateNameSet = new Set(gateNames)
  const extraFaceNames = r3FaceNames.filter((n) => !gateNameSet.has(n))
  const faceAnyHit = new Set(
    gateNames.filter((n) => templateHit.has(n) || [...hitsByPoint.values()].some((s) => s.has(n))),
  )
  if (extraFaceNames.length) {
    // 同一支 gitGrep / 同一批权威点 / 同一个 pathspec 全集:只换模式清单,零第二份判据(§0.6)。
    const rFace = gitGrep(extraFaceNames, 'HEAD', allPathsForGrep, root)
    if (!rFace.ok) {
      console.error(`❌ git grep 失败(R3 扩面): ${rFace.err}`)
      return 2
    }
    for (const names of assignGrepHitsToPoints(
      rFace.out,
      extraFaceNames,
      pointPathsWithFiles,
    ).values()) {
      for (const n of names) faceAnyHit.add(n)
    }
  }
  const r3FaceUnwired = r3FaceNames.filter(
    (n) => n !== SELF_EXEMPT_SCRIPT && !faceAnyHit.has(n),
  )
  const r3FaceSummary = summarizeR3Register(r3Register.entries, r3FaceUnwired)
  const r3FaceRot = findR3RegisterRot(r3Register.entries, tracked)
  if (r3FaceRot.length) {
    reds.push(
      ...r3FaceRot.map((p) => ({
        script: `(r3Register ${p})`,
        status: 'red-r3-rot',
        reason:
          '登记条目指向的脚本已不在被审面(HEAD scripts/ 直属)⇒ §0.7「验过才免」失守、清单腐烂;删条目或把脚本补回同一枚提交',
      })),
    )
  }
  // R5 重复 id(判红)/ R6 共用 skipEnv(只报数):都是"接线层的结构性自撞",不是内容判据。
  const runnerHead = blobOf(`HEAD:${RUNNER_REL}`)
  if (runnerHead === null) {
    console.error(
      `❌ 读不到 HEAD:scripts/guardian-runner.mjs ⇒ R5/R6 无法判定(拒绝当作已通过):blob 预取结果里没有这份(HEAD 无该文件,或枚举与内容不同面)`,
    )
    return 2
  }
  // R5 撞号取材面(2026-11-14 收口自锁):撞号是"注册表自身的结构性自撞",而"同一枚提交里
  // 既修撞号、又新立判据"是正确姿势 —— 只读 HEAD 会让这枚修复提交被自己刚上线的判据看着
  // HEAD 旧面判红 ⇒ 逼人 --no-verify ⇒ 全部守门作废(与 R8/R13 在下方为同一症结开的"索引
  // 优先"条例逐字同源)。故 --staged 档优先读索引(= 本枚提交将要带走的内容):索引里仍有
  // 撞号 ⇒ 修复没落地,照红;索引已无撞号而 HEAD 有 ⇒ 本次正是修复提交,放行。非 --staged
  // 档仍读 HEAD,行为不变。
  let r5Text = runnerHead
  if (opts.staged) {
    const idxRunner = blobOf(`:${RUNNER_REL}`)
    if (idxRunner === null) {
      console.log('   ⚠️ R5 取不到索引版 guardian-runner(索引 blob 不存在)⇒ 退回 HEAD 面')
    } else {
      r5Text = idxRunner
    }
  }
  const runnerText = runnerHead
  const dupIds = findDuplicateIds(r5Text)
  // R13 两道门被合并进同一个对象 ⇒ 被吞的那道**从注册表静默消失**(R5 看不见,因为 id 不重复)。
  // 判序放在下面 R8 之后:它必须与 R8/R9 吃**同一张注册面**(--staged 读索引),否则"造出合并的那枚
  // 提交"反而能过关,红要等下一次提交才响 —— 而注册表被吞的代价正是那枚提交里的门从没跑过。
  const sharedEnvs = findSharedSkipEnvs(runnerText)
  if (dispatcherProblems.length) {
    reds.push(
      ...dispatcherProblems.map((p) => ({
        script: p.script,
        status: 'red-r7',
        reason: `台账依据不可核验:${p.why}(dispatcher="${p.dispatcher}")`,
      })),
    )
  }
  if (dupIds.length) {
    reds.push(
      ...dupIds.map((id) => ({
        script: `(runner id '${id}')`,
        status: 'red-r5',
        reason: '同一 id 在 guardian-runner 里登记了多道门 ⇒ 串 skipEnv 与失败归属;后来者必须改号',
      })),
    )
  }
  // R8 注册形态非法(判红):裸字符串会让整批门在该条目处抛 TypeError 中止,空数组会让该门
  // 在 --staged 下恒不执行。两类都是"一条书写形态决定整条提交链"的缺陷,兜底不能代替判据。
  //
  // 取材面刻意与 R5/R6 不同:注册表**自身**就是被审对象,而"同一枚提交里既修注册形态、又新立
  // 判据"是正确姿势 —— 只读 HEAD 会让这枚修复提交被自己刚上线的判据判红 ⇒ 逼人 --no-verify ⇒
  // 全部守门作废(与 R2/R4 在 2026-09-24 为文档面开同一条例外的理由逐字同源)。所以 --staged
  // 档优先读**索引**(= 本枚提交将要带走的内容),取不到才退回 HEAD 并如实点名。
  let r8Text = runnerText
  let r8Face = 'HEAD'
  if (opts.staged) {
    // 索引版与 HEAD 版同批预取(`:path` 规格);null = 索引里没有(未暂存/未跟踪)⇒ 退回 HEAD 面
    const idxRunner = blobOf(`:${RUNNER_REL}`)
    if (idxRunner === null) {
      console.log('   ⚠️ R8 取不到索引版 guardian-runner(索引 blob 不存在)⇒ 退回 HEAD 面')
    } else {
      r8Text = idxRunner
      r8Face = '索引'
    }
  }
  const mergedEntries = findMergedEntries(r8Text)
  if (mergedEntries.length) {
    reds.push(
      ...mergedEntries.map((e) => ({
        script: (e.scripts || []).join(' + ') || '(未知脚本)',
        status: 'red-r13',
        reason: `注册条目被合并(${r8Face}面):同一对象里有 ${e.ids.length} 个 id(${e.ids.join(',')})⇒ 后写字段覆盖前者,被吞的那道门一条都不会跑(§0.3:这不是"少一道门",是"账面全绿而规则不存在")`,
      })),
    )
  }
  const r8 = findMalformedTriggers(r8Text)
  const badTriggers = r8.bad
  if (badTriggers.length) {
    reds.push(
      ...badTriggers.map((b) => ({
        script: `(runner id '${b.id}')`,
        status: 'red-r8',
        reason: `stagedTriggers=${b.value} ⇒ 归一层当场抛错 ⇒ 整批守门中止(${b.why})`,
      })),
    )
  }
  // R9(同一注册面):点名要跑的门体文件必须真在这张面上。见函数头注的第二次实录。
  const facePaths =
    r8Face === '索引'
      ? new Set(
          git(['ls-files'], root)
            .split('\n')
            .map((l) => l.trim()),
        )
      : tracked
  const r9 = findAbsentGateScripts(r8Text, (p) => facePaths.has(p))
  // 注册表解析到 0 条 = 尺子失效(面取错/格式漂了),不得把"0 枚缺席"当通过。
  // 这一条是本仓最高频失效型的通用要求:"扫到 0"必须先怀疑判据。
  if (r9.registered === 0) {
    reds.push({
      script: `(runner ${RUNNER_REL} @${r8Face})`,
      status: 'red-r9',
      reason:
        '注册表里一条 `id:` 都没解析到 ⇒ R9 无对象可判;要么取材面错,要么 runner 注册格式漂了(判据失明不是通过)',
    })
  }
  for (const a of r9.absent) {
    reds.push({
      script: `(runner id '${a.id}' → ${a.rel || `scripts/${a.script}`})`,
      status: 'red-r9',
      reason:
        a.why ||
        `注册表点名要跑它,但它不在${r8Face}面上 ⇒ runner 会 MODULE_NOT_FOUND、该门恒红、每次提交被逼 --no-verify(链上全部守门作废)`,
    })
  }
  // R4 反向差集:已接线但文档通篇没点名 ⇒ 文档看不见的门会被重复造或被绕过。
  // 文档面口径 = HEAD∪索引(同 R2,见「取材铁律」例外):AGENTS.md 直接复用上面已读的并集文本,
  // 不再单独 HEAD-only 读一次;README.md 同口径。实际用的口径由 docReader.modes() 如实报出。
  const docText = agentsText + '\n' + readmeText
  const undocumented = findUndocumentedGates(
    [...by('wired'), ...by('wired-weak')].map((r) => r.script),
    docText,
  )
  // R4 自 2026-09-24 起**参与退出码**(此前只报数)。升档的两个前置都已实证成立:
  // ① 真仓缺口已归零(48→0,AGENTS.md 速查同批补登 46 条);② 判据失误方向是**宽松**的 ——
  // 文档里出现去后缀同名即算点名,所以只会漏报、不会误拦,不会变成"上线即恒红=各会话 --no-verify"。
  // 双向证明钉在自检 M8a/M8b(唯一变量=文档点没点名)。
  // 放在 json 分支之前,保证两种口径下 reds 内容一致(否则 CI 用 --json 会看不见 R4)。
  for (const n of undocumented) {
    reds.push({
      script: n,
      status: 'red-r4',
      reason: '已接线但 AGENTS 文档与 README 文档通篇未点名(文档看不见的门会被重复造或绕过)',
    })
  }

  // ── R10(票 G-409):文档/登记表点名 ↔ 实现侧存在 ──────────────────────
  // 反向的那一半缺口:R1/R2/R3/R4/R9 的候选集全部来自"门体在不在面上",所以
  // **门体被改名或删掉时它们一起失明**;R10 从文档侧建候选,专判那一格(判据头注有分工表)。
  // 存在性面 = **HEAD 全树 ∪ 索引**,与文档面(HEAD∪索引)同口径:同一枚提交里"新立门 +
  // 补 AGENTS 点名行"是 §1 推荐的正确姿势,不能被自己的新判据挡住(与 R2/R4 的例外同源)。
  // 索引枚举取不到 ⇒ 退回 HEAD 单面并在结论行点名,绝不静默换面。
  let r10IndexPaths = null
  try {
    r10IndexPaths = new Set(
      git(['ls-files'], root)
        .split('\n')
        .map((l) => l.trim()),
    )
  } catch {
    r10IndexPaths = null
  }
  const r10FaceLabel = r10IndexPaths ? 'HEAD∪索引' : '仅 HEAD(索引枚举取不到)'
  const r10Face = r10IndexPaths
    ? new Set([...tracked, ...r10IndexPaths])
    : new Set(tracked)
  const r10Docs = [
    { name: 'AGENTS.md', text: agentsText },
    { name: 'README.md', text: readmeText },
  ]
  const r10 = findDocNamedAbsentGates({
    docs: r10Docs,
    hasPath: (p) => r10Face.has(p),
    allowNames: new Set(allowEntries.map((e) => e.script)),
  })

  // 第二维(编号形态)只报数:AGENTS 自己规定"编号一律以 runner 现值为准,勿照抄文档",
  // 拿被文档明令禁止照抄的数字判红就是造恒红机。它的产出是**回补线索**——同一行若点了某个
  // 门体的名,就把该门体在注册面上的真实 id 一并报出来。
  const r10Reg = parseRunnerRegistrations(r8Text)
  const r10StaleIds = findStaleIdMentions({
    docs: r10Docs,
    runnerIds: r10Reg.ids,
    runnerScripts: r10Reg.byScript,
  })
  // 定级:默认档**只报数**,`--strict` 才把真缺口计入 reds(现读真缺口 0,但不开 blocking 的理由
  // 写在判据头注:文档面每轮被并发会话改写,"点一个还没落地的门名"是常态动作)。
  if (opts.strict) {
    for (const g of r10.gap) {
      reds.push({
        script: g.script,
        status: 'red-r10',
        reason: `${g.doc}:${g.line} 以接线断言点名了这道门,而门体不在被审面上(改名或删除)—— 那条规则现在不存在`,
      })
    }
  }

  // ── R11(票 G-665):CI 永不自动刷新基线 ──────────────────────────────
  // CI 面(.github/workflows/)出现任一门的 `--update-baseline` ⇒ 守门的棘轮/防劣化
  // 语义被 CI 自动追认:每次 CI 都把基线改成「当前现状」,守门从此只报新账、旧账永远洗白
  // (现状是巧合而非约束:30 个脚本暴露该旗标,workflow 面一行判据都没有)。各门自带该
  // 旗标是合法的人工巡检档,本维不判脚本自身、只判 CI 面。取材 = HEAD ∪ 索引(与 R2/R4
  // 例外同源:同一枚提交里把该旗写进 workflow,pre-commit 阶段还没进 HEAD,只判 HEAD
  // 就是结构性漏判);索引面走 --cached,刻意不落无 rev 的 git grep(那搜的是工作树)。
  const r11 = { hits: [], face: 'HEAD∪索引', grepOk: true, emptyFace: false }
  const headSide = gitGrepNumbered(R11_BASELINE_FLAG, 'HEAD', root)
  const indexSide = gitGrepNumbered(R11_BASELINE_FLAG, 'index', root)
  if (!headSide.ok || !indexSide.ok) {
    r11.grepOk = false
    reds.push({
      script: `(CI ${R11_CI_DIR})`,
      status: 'red-r11',
      reason: `git grep 取材失败(${(headSide.err || indexSide.err || '').trim().slice(0, 200)})—— 查不了不等于没有,不得静默放行`,
    })
  } else {
    const seen = new Set()
    for (const h of [
      ...parseBaselineUpdateHits(headSide.out, 'HEAD'),
      ...parseBaselineUpdateHits(indexSide.out, ''),
    ]) {
      const key = `${h.path}:${h.line}`
      if (seen.has(key)) continue
      seen.add(key)
      r11.hits.push(h)
      reds.push({
        script: `(CI ${h.path}:${h.line})`,
        status: 'red-r11',
        reason: `CI 面出现 ${R11_BASELINE_FLAG} ⇒ 守门基线被 CI 自动刷新,防劣化承诺变成自动追认(票 G-665;人工巡检请走本地档,CI 只许判不许写基线)`,
      })
    }
    // 空面 = 判据无对象(R9 同一条教训:「0 对象」先怀疑尺子,不得读成通过)。
    // HEAD 侧看 tracked 全树前缀,索引侧看 ls-files;两面都没有 workflow ⇒ 判红。
    const headHasCI = [...tracked].some((p) => p.startsWith(`${R11_CI_DIR}/`))
    let indexHasCI = false
    try {
      indexHasCI = git(['ls-files', R11_CI_DIR], root).split('\n').some((l) => l.trim() !== '')
    } catch {
      indexHasCI = false
    }
    if (!headHasCI && !indexHasCI) {
      r11.emptyFace = true
      reds.push({
        script: `(CI ${R11_CI_DIR})`,
        status: 'red-r11',
        reason: 'CI 面不存在(HEAD 与索引都无 workflow 文件)⇒ R11 无对象可判,尺子失效不是通过',
      })
    }
  }

  const docModes = docReader.modes()

  // ── R12(票 G-776,2026-10-07):登记表文档 ↔ 代码注册表 ────────────────
  // 首接 §3.1 角色↔px ↔ RADIUS_ROLES。两侧现读(索引优先退 HEAD,判据头注有取材说明),
  // 三态分开报数不并桶;未判定不冒绿也不冒红,只把"未构成对账合格证"喊出来。
  const r12 = {
    status: 'undetermined',
    docFace: '',
    codeFace: '',
    docRoles: 0,
    codeRoles: 0,
    why: '',
    docOnly: [],
    codeOnly: [],
    pxMismatch: [],
    pxUnjudged: [],
    docConflicts: [],
    pxUnparsable: [],
  }
  {
    // 索引优先、退回 HEAD:索引条目存在 ⇒ 它就是"这一枚提交将带走的内容"(与 HEAD 同内容时
    // 如实标注,不冒充读过另一个面);索引取不到(未跟踪/被暂存删除)退回 HEAD;两面皆无 ⇒ null。
    const pickR12 = (rel) => {
      const idx = blobOf(`:${rel}`)
      const head = blobOf(`HEAD:${rel}`)
      if (idx !== null && idx !== undefined) {
        return { text: idx, face: head !== null && head !== undefined && idx === head ? 'HEAD(索引同内容)' : '索引(本枚提交将带走)' }
      }
      if (head !== null && head !== undefined) return { text: head, face: 'HEAD(索引取不到)' }
      return { text: null, face: '取不到' }
    }
    const doc = pickR12(R12_DOC_REL)
    const code = pickR12(R12_CODE_REL)
    r12.docFace = doc.face
    r12.codeFace = code.face
    const parsedDoc = parseRadiusRoleDocTable(doc.text)
    const parsedReg = parseRadiusRoleRegistry(code.text)
    r12.docRoles = parsedDoc.roles.size
    r12.codeRoles = parsedReg.roles.size
    r12.docConflicts = parsedDoc.conflicts
    r12.pxUnparsable = parsedDoc.pxUnparsable
    if (doc.text === null) {
      r12.why = `${R12_DOC_REL} 在被审面取不到(该面没有这份登记表文档)`
    } else if (parsedDoc.roles.size === 0) {
      r12.why = `${R12_DOC_REL} §3.1 枚举到 0 行可判角色登记(小节不在/表格为空/形态漂了 ⇒ 判据看不见文档侧,不得记为"已对账")`
    } else if (code.text === null) {
      r12.why = `${R12_CODE_REL} 在被审面取不到(该面没有这份注册表)`
    } else if (!parsedReg.ok) {
      r12.why = `${R12_CODE_REL} 解析不到 RADIUS_ROLES(0 条注册 ⇒ 判据失明,不是"没有角色")`
    } else {
      r12.status = 'judged'
      Object.assign(r12, compareRadiusRoleRegistries({ docRoles: parsedDoc.roles, reg: parsedReg }))
    }
  }
  // 定级与 R10 同一条升档路径:默认档只报数,--strict 才把真缺口计入退出码。
  if (opts.strict && r12.status === 'judged') {
    for (const g of r12.docOnly) {
      reds.push({
        script: `(§3.1 角色 '${g.role}')`,
        status: 'red-r12',
        reason: `登记表文档列了而代码注册表没有:${R12_DOC_REL} §3.1 写了 ${g.role}(${g.px}px),${R12_CODE_REL} 的 RADIUS_ROLES 没有这个角色 —— 照文档写必错`,
      })
    }
    for (const g of r12.pxMismatch) {
      reds.push({
        script: `(§3.1 角色 '${g.role}')`,
        status: 'red-r12',
        reason: `登记表文档与代码注册表同角色不同值:§3.1 写 ${g.px}px,代码 ${g.role}→'${g.step}'=${g.codePx}px —— 两份清单漂了,照文档写必错`,
      })
    }
  }

  if (opts.json) {
    console.log(
      JSON.stringify(
        {
          root,
          totalGates: gateNames.length,
          docSourceModes: docModes,
          counts: {
            wired: by('wired').length,
            wiredWeak: by('wired-weak').length,
            exempt: by('exempt').length,
            redR1: by('red-r1').length,
            redR2: by('red-r2').length,
            unwiredUnclaimed: by('unwired-unclaimed').length,
            selfExempt: by('self-exempt').length,
            undocumentedR4: undocumented.length,
            docNamedGateMentionsR10: r10.named,
            docNamedFaceR10: r10FaceLabel,
            docNamedAbsentGapR10: r10.gap.length,
            docNamedAbsentNarrativeR10: r10.narrative.length,
            docNamedAbsentExemptR10: r10.exempt.length,
            staleIdMentionsR10: r10StaleIds.length,
            strict: opts.strict,
            duplicateIds: dupIds.length,
            malformedTriggers: badTriggers.length,
            sharedSkipEnvs: sharedEnvs.length,
            dispatcherProblems: dispatcherProblems.length,
            baselineUpdateHitsR11: r11.hits.length,
            radiusStatusR12: r12.status,
            radiusDocRolesR12: r12.docRoles,
            radiusCodeRolesR12: r12.codeRoles,
            radiusDocOnlyR12: r12.docOnly.length,
            radiusCodeOnlyR12: r12.codeOnly.length,
            radiusPxMismatchR12: r12.pxMismatch.length,
            r3Registered: r3Summary.registered,
            r3Unregistered: r3Summary.unregisteredCount,
            r3RegisterExpired: r3Summary.expired.length,
            r3FaceTotal: r3FaceNames.length,
            r3FaceUnwired: r3FaceUnwired.length,
            r3FaceRegistered: r3FaceSummary.registered,
            r3FaceUnregistered: r3FaceSummary.unregisteredCount,
            r3FaceRot: r3FaceRot.length,
          },
          dispatcherProblems,
          // R11(票 G-665)明细:CI 面的 --update-baseline 命中(file:line),供复核
          baselineUpdatesR11: r11,
          duplicateIds: dupIds,
          malformedTriggers: badTriggers,
          sharedSkipEnvs: sharedEnvs,
          reds,
          undocumented: undocumented,
          unwiredUnclaimed: by('unwired-unclaimed').map((r) => r.script),
          wired: by('wired').map((r) => ({ script: r.script, where: r.strongPoints })),
          wiredWeak: by('wired-weak').map((r) => ({ script: r.script, where: r.weakPoints })),
          exempt: by('exempt').map((r) => ({ script: r.script, reason: r.reason })),
          revocableExemptions: revocable,
          staleExemptions: staleExempt,
          allowlistProblems: allowProblems,
          // R3 归属台账读数:**只报数**,不进 reds/不改 R3 口径;expired 是到期 warning 列表
          r3Register: {
            registered: r3Summary.registered,
            unregistered: r3Summary.unregisteredCount,
            unregisteredList: r3Summary.unregistered,
            byState: r3Summary.byState,
            expired: r3Summary.expired,
            stale: r3Summary.stale,
            problems: r3Register.problems,
            note: '只报数:不参与任何判红,也不改变 R3 计数口径',
          },
          // R3 扩面读数(2026-11-05):登记面 = scripts/ 直属全部 .mjs。
          // 未登记**只报数**(§12e:存量非 0 时装红 = 恒红门);唯一进 reds 的是 rot(§0.7 验过才免)。
          r3Face: {
            faceTotal: r3FaceNames.length,
            unwired: r3FaceUnwired.length,
            registered: r3FaceSummary.registered,
            unregistered: r3FaceSummary.unregisteredCount,
            unregisteredList: r3FaceSummary.unregistered,
            byState: r3FaceSummary.byState,
            expired: r3FaceSummary.expired,
            rot: r3FaceRot,
            red: r3FaceRot.length > 0,
            note: '只报数:未登记不进 reds;rot 支按 §0.7 判红(前置 = 现读存量 0)',
          },
          // R10 三态**各给一份明细**(只给计数的报告无法复核,报名是它的判据的一部分)
          docNamedAbsentR10: {
            face: r10FaceLabel,
            named: r10.named,
            gap: r10.gap,
            narrative: r10.narrative,
            exempt: r10.exempt,
            staleIdMentions: r10StaleIds,
            strictRed: opts.strict,
          },
          // R12(票 G-776/G-381)明细:文档表 ↔ 代码注册表双向对账,三态各一份,未判定带 why
          radiusParityR12: r12,
        },
        null,
        2,
      ),
    )
  } else {
    console.log(
      '🧷 守门脚本接线对账(权威接线点 5 处 · 接线/脚本侧按 HEAD 判,文档面 R2/R4 按 HEAD∪索引判)',
    )
    console.log(`   文档面实际取材口径(绝不读工作区): ${docModes.join(' | ')}`)
    console.log(
      `   被测 ${gateNames.length} 枚 | 已接线 ${by('wired').length} | 仅 CI 接线 ${by('wired-weak').length}` +
        ` | 台账豁免 ${by('exempt').length} | 本门自身豁免 ${by('self-exempt').length}`,
    )
    console.log(`   R3(五处零命中且无任何已接线声称,仅报数): ${by('unwired-unclaimed').length} 枚`)
    console.log(
      `   R3 台账(只报数,不判红): 已登记 ${r3Summary.registered} / 未登记 ${r3Summary.unregisteredCount}` +
        `(CLI-tool ${r3Summary.byState['CLI-tool']} · should-wire ${r3Summary.byState['should-wire']}` +
        ` · deprecated ${r3Summary.byState.deprecated} · unknown ${r3Summary.byState.unknown})`,
    )
    for (const x of r3Summary.expired)
      console.log(
        `     ⚠ 已过 reviewBy(仅 warning,不判红): ${x.path}(${x.state}, reviewBy ${x.reviewBy}) —— 需重裁`,
      )
    for (const p of r3Register.problems) console.log(`     ⚠ R3 台账:${p}`)
    for (const p of r3Summary.stale)
      console.log(`     ⚠ R3 台账条目已不在 R3 集合(仅 warning): ${p}`)
    if (r3Summary.unregisteredCount)
      console.log(`     ⚠ 未登记 R3 脚本(仅报数,下一单再裁): ${r3Summary.unregistered.join(' ')}`)
    console.log(
      `   R3 扩面(scripts/ 直属全部 .mjs · 只报数,不判红): 面 ${r3FaceNames.length} 枚` +
        ` | 五处零命中 ${r3FaceUnwired.length} | 已登记 ${r3FaceSummary.registered}` +
        ` / 未登记 ${r3FaceSummary.unregisteredCount}` +
        ` | 台账腐烂(判红) ${r3FaceRot.length} 枚`,
    )
    console.log(
      `     ↳ 为何不升 blocking(§12e):未登记存量现读 ${r3FaceSummary.unregisteredCount} 枚 ≠ 0,` +
        `装红即恒红门、天天逼人 --no-verify 连带废掉全部守门;升档前置 = 该存量归零,本票不做。`,
    )
    for (const x of r3FaceSummary.expired)
      console.log(`     ⚠ R3 扩面条目已过 reviewBy(仅 warning): ${x.path}(${x.state} · ${x.reviewBy})`)
    console.log(
      `   R4(已接线但 AGENTS 文档与 README 文档通篇未点名,判红): ${undocumented.length ? `${undocumented.length} 枚` : '0 枚'}`,
    )
    console.log(`   R5(重复 id,判红): ${dupIds.length ? dupIds.join(' / ') : '0 枚'}`)
    console.log(
      `   R8(注册形态会让整批门中止,判红;取材=${r8Face}): ${badTriggers.length ? badTriggers.map((b) => `${b.id}=${b.value}`).join(' / ') : '0 枚'}` +
        ` | 已救回的裸字符串 ${r8.rescued.length} 枚` +
        ` | 值非字面量·判不出 ${r8.undetermined.length} 枚`,
    )
    console.log(
      `   R7(台账 dispatcher 依据不可核验,判红): ${dispatcherProblems.length ? `${dispatcherProblems.length} 条` : '0 条'}`,
      `   R9(注册点名要跑的门体不在面上,判红;取材=${r8Face}): ${
        r9.absent.length ? r9.absent.map((a) => `${a.id}=scripts/${a.script}`).join(' / ') : '0 枚'
      }` +
        ` —— 核了 ${r9.checked}/${r9.registered} 条注册` +
        (r9.undetermined.length ? `;判不出 ${r9.undetermined.length} 条(值非字面量,不猜)` : '') +
        (r9.noScript ? `;无 script 字段 ${r9.noScript} 条(非门体条目)` : ''),
    )
    for (const p of dispatcherProblems) console.log(`     ✗ ${p.script} —— ${p.why}`)
    console.log(
      `   R6(同一 skipEnv 挂多个条目,只报数): ${sharedEnvs.length ? sharedEnvs.map((s) => `${s.env}[${s.ids.join(',')}]`).join(' ') : '0 组'}`,
    )
    // R10 三态**分开报数**,绝不并桶(把"没判"写成"判过了"是本仓最高频失效型,反过来把
    // "叙述性举例"并进真缺口则会在每一次散文引用上造出假红)。
    console.log(
      `   R10(文档点名 ↔ 门体存在;取材=${r10FaceLabel};${opts.strict ? '--strict:真缺口判红' : '默认档:真缺口只报数'}): ` +
        `文档点名 ${r10.named} 处 | 门体不在面上 = 真缺口 ${r10.gap.length} / 叙述性 ${r10.narrative.length} / 台账已登记 ${r10.exempt.length}`,
    )
    for (const g of [...r10.gap, ...r10.narrative, ...r10.exempt]) {
      console.log(
        `     ${r10.gap.includes(g) ? '✗ 缺口' : r10.narrative.includes(g) ? '· 叙述' : '○ 台账'} ${g.script} @ ${g.doc}:${g.line} —— ${g.excerpt}`,
      )
    }
    console.log(
      `   R10 编号维(只报数,永不判红):「守门 NN / guardian id NN」不在注册面 id 集合的 ${r10StaleIds.length} 处` +
        (r10StaleIds.length ? `(AGENTS 明令"编号以 runner 现值为准,勿照抄文档",判红=恒红机)` : ''),
    )
    for (const s of r10StaleIds) {
      console.log(
        `     · 守门 ${s.id} @ ${s.doc}:${s.line}${s.actual ? ` [该行点的门体实际登记在 id ${s.actual}]` : ''} —— ${s.excerpt}`,
      )
    }

    console.log(
      `   R11(CI 面出现 --update-baseline ⇒ 基线被 CI 自动刷新,判红;取材=${r11.face},不读工作区): ` +
        (r11.grepOk
          ? r11.hits.length
            ? r11.hits.map((h) => `${h.path}:${h.line}`).join(' / ')
            : '0 处'
          : '取材失败(已判红)') +
        (r11.emptyFace ? ' | ⚠️ CI 面不存在,判据无对象(已判红)' : ''),
    )

    // R12(票 G-776/G-381):文档表 ↔ 代码注册表双向对账 —— 三态分开报数,绝不并桶
    if (r12.status === 'judged') {
      console.log(
        `   R12(文档表 ↔ 代码注册表双向对账;文档=${r12.docFace},代码=${r12.codeFace};默认档:真缺口只报数): ` +
          `docOnly ${r12.docOnly.length} / codeOnly ${r12.codeOnly.length} / pxMismatch ${r12.pxMismatch.length}` +
          (r12.pxUnjudged.length ? ` / pxUnjudged ${r12.pxUnjudged.length}` : ''),
      )
      for (const d of r12.docOnly)
        console.log(`     · 文档列了代码没有: §3.1 角色 '${d.role}'(${d.px})`)
      for (const c of r12.codeOnly)
        console.log(`     · 代码有文档没列: 角色 '${c.role}'(档 '${c.step}')—— 走 R4 语义,不并入本维红`)
      for (const m of r12.pxMismatch)
        console.log(`     · px 不符: §3.1 '${m.role}'=${m.docPx}px vs RADIUS '${m.role}'→'${m.step}'=${m.codePx}px`)
      for (const u of r12.pxUnjudged)
        console.log(`     · 未判定(px 折不出): 角色 '${u.role}' 档 '${u.step}' 在 RADIUS_STEPS 无值`)
    } else {
      console.log(
        `   R12(文档表 ↔ 代码注册表双向对账): 未判定(${r12.why};不构成"登记表已对账"的合格证,不冒绿也不判红)`,
      )
    }

    if (undocumented.length) {
      console.log(
        '     ' +
          undocumented.slice(0, 14).join(' ') +
          (undocumented.length > 14 ? ` …等 ${undocumented.length} 枚` : ''),
      )
    }
    if (by('unwired-unclaimed').length) {
      console.log(
        '     ' +
          by('unwired-unclaimed')
            .map((r) => r.script)
            .join(' '),
      )
    }
    if (by('wired-weak').length) {
      console.log('   仅 CI 接线(弱一档,不判红):')
      for (const r of by('wired-weak'))
        console.log(`     - ${r.script}  ← ${r.weakPoints.join(', ')}`)
    }
    if (allowProblems.length) {
      console.log('   ⚠ 台账问题:')
      for (const p of allowProblems) console.log(`     - ${p}`)
    }
    if (revocable.length) {
      console.log('   ♻ 可撤销豁免(登记了但实际已接线 —— 幂等守卫不得只判存在):')
      for (const e of revocable) console.log(`     - ${e.script}(${e.type})`)
    }
    if (staleExempt.length) {
      console.log('   ✗ 僵尸台账条目(脚本已不在 HEAD):')
      for (const e of staleExempt) console.log(`     - ${e.script}(${e.type})`)
    }
  }

  if (reds.length > 0) {
    if (!opts.json) {
      console.error(
        `\n❌ 接线层结构性缺陷共 ${reds.length} 枚(R1/R2 撒谎 · R4 文档隐形 · R5 撞号 · R7 假依据 · R8 注册形态非法 · R9 注册的门体不在面上 · R13 注册条目被合并${opts.strict ? ' · R10 文档点名的门体不在面上 · R12 文档列了而代码注册表没有/px 不符' : ''})—— 禁止为消红塞台账:`,
      )
      for (const r of reds)
        console.error(
          `   [${r.status.toUpperCase()}] ${r.script.startsWith('(') ? r.script : `scripts/${r.script}`} —— ${r.reason}`,
        )
      for (const r of reds) {
        if (r.status === 'red-r2') {
          const clauses = collectR2Claims(r2DocClauses, r.script)
          for (const c of clauses) console.error(`        ${c.doc}: ${c.claim}`)
        }
      }
      console.error(
        '   修复:R1/R2 → 在 scripts/guardian-runner.mjs 注册(或 .husky/、package.json 接线),',
      )
      console.error('         或改正脚本头部/AGENTS.md 里那句撒谎的表述;')
      console.error(
        '         R4 → 在 AGENTS.md「守门脚本速查」或 README 补一行点名(写清判据/自检/跳过变量);',
      )
      console.error('         R5 → 后来者改用空闲编号。')
      console.error('         R8 → stagedTriggers 必须是字符串数组(裸字符串会中止整批门,空数组则该门恒不跑)。')
      console.error(
        '         R13 → 两道门的字段挤在同一个对象里:补回缺失的 `},` 让每条注册各占一个对象(被吞的那道从落地起一条都没跑过,R5/条目计数都看不见它)。',
      )
      console.error(
        '         R9 → 把门体文件补进同一枚提交(`git add scripts/<名>`),或删掉这条注册;两条都是**注册与脚本必须同枚入库**。',
      )
      console.error(
        '              若文件在 HEAD 里而只是索引/磁盘被清掉(旁路孤儿),走 `node scripts/heal-worktree-tracked.mjs --align-drift` 对齐,不得手工从别处抄。',
      )
      console.error(
        '         R10 → 那条规则已经不存在了:要么把门体文件补回同一枚提交(改名后必须连文档一起改),',
      )
      console.error(
        '              要么删掉/改写文档里那句接线断言。禁止为了变绿去放宽 R10 的接线词表。',
      )
      console.error(
        '         R12 → 文档列了而代码没有:要么补进 RADIUS_ROLES/RADIUS_STEPS,要么删掉/改写 §3.1 那行;',
      )
      console.error(
        '              px 不符的以 radius.js 的注册表为唯一真相源对齐。禁止为变绿去手抄第二份清单。',
      )
      console.error('         紧急跳过 HUSKY_SKIP_GATE_WIRING=1')
    }
    return 1
  }
  if (!opts.json)
    console.log(
      `✅ R1/R2/R4 零红(已接线 ${by('wired').length} / 台账豁免 ${by('exempt').length} / 文档未点名 0)` +
        ` —— R10 真缺口 ${r10.gap.length} 枚${opts.strict ? '(已按 --strict 判红)' : '(默认档只报数,问责跑 --strict)'}` +
        ` —— R12 ${
          r12.status === 'judged'
            ? `真缺口 ${r12.docOnly.length + r12.pxMismatch.length} 枚${opts.strict ? '(已按 --strict 判红)' : '(默认档只报数,问责跑 --strict)'}`
            : `未判定(${r12.why};不构成对账合格证)`
        }`,
    )
  return 0
}

// ─── self-test:独立临时假仓库端到端(绝不依赖真仓内容) ───────────────
function makeFixtureRepo(baseDir, extra = {}) {
  const dir = mkdtempSync(join(baseDir, 'gate-wiring-fixture-'))
  const files = {
    'scripts/guardian-runner.mjs':
      "#!/usr/bin/env node\nconst GATES = [\n  { id: 1, script: 'check-wired.mjs' },\n]\n",
    'scripts/lib/pre-commit-hook.js':
      '#!/usr/bin/env node\nexecSync(`node scripts/scan-${target}-dead-i18n-keys.mjs --exit 1`)\n' +
      "execFileSync(node, [join(__dirname, 'scripts', 'check-joined.mjs')])\n",
    '.husky/pre-push': '#!/bin/sh\nnode scripts/check-prepush.mjs\n',
    '.husky/pre-commit':
      '#!/bin/sh\nwscript //nologo scripts/hook-run-hidden.vbs pre-commit scripts/lib/pre-commit-hook.js\n',
    'package.json': '{ "name":"x", "scripts": { "check:pkg": "node scripts/check-pkg.mjs" } }\n',
    '.github/workflows/ci.yml':
      'name: ci\njobs:\n  a:\n    steps:\n      - run: node scripts/check-ci-only.mjs\n',
    'scripts/run-8end-consistency-cert.mjs': "#!/usr/bin/env node\nconst L = ['check-cert.mjs']\n",
    'scripts/check-wired.mjs': '#!/usr/bin/env node\n/**\n * check-wired.mjs — 已接线\n */\n',
    'scripts/check-joined.mjs': '#!/usr/bin/env node\n/**\n * 由 path.join 派生\n */\n',
    'scripts/check-prepush.mjs': '#!/usr/bin/env node\n',
    'scripts/check-pkg.mjs': '#!/usr/bin/env node\n',
    'scripts/check-ci-only.mjs': '#!/usr/bin/env node\n/**\n * 只在 CI 跑\n */\n',
    'scripts/check-cert.mjs': '#!/usr/bin/env node\n',
    'scripts/scan-web-dead-i18n-keys.mjs': '#!/usr/bin/env node\n',
    'scripts/scan-desktop-dead-i18n-keys.mjs': '#!/usr/bin/env node\n',
    'scripts/check-lying-r1.mjs':
      '#!/usr/bin/env node\n/**\n * check-lying-r1.mjs — 撒谎门\n *\n * 集成位置: scripts/guardian-runner.mjs 第 999 项(blocking)\n */\n',
    'scripts/check-tool-only.mjs': '#!/usr/bin/env node\n/**\n * 纯 CLI 工具,手动跑\n */\n',
    'scripts/check-lying-r2.mjs': '#!/usr/bin/env node\n/**\n * 头部什么都没声称\n */\n',
    'AGENTS.md':
      '# 假 AGENTS\n\n## 某规则\n\n- 守门:`scripts/check-lying-r2.mjs`(blocking,2026-09-24 立并接入)\n\n' +
      '## 守门脚本速查(R4 要求"已接线的门必须在文档点名"，夹具因此要写全)\n\n' +
      '- 已接线:`scripts/check-wired.mjs`(blocking)\n' +
      '- 已接线:`scripts/check-joined.mjs`(blocking)\n' +
      '- 已接线:`scripts/check-prepush.mjs`(blocking)\n' +
      '- 已接线:`scripts/check-pkg.mjs`(blocking)\n' +
      '- 已接线:`scripts/check-ci-only.mjs`(仅 CI)\n' +
      '- 已接线:`scripts/check-cert.mjs`(仅 CI)\n' +
      '- 已接线:`scripts/scan-web-dead-i18n-keys.mjs`(仅 CI)\n' +
      '- 已接线:`scripts/scan-desktop-dead-i18n-keys.mjs`(仅 CI)\n' +
      // 变异夹具(repo2/repo4/repo7)会把下面两枚转为"已接线",R4 判红后它们必须在基线里点名,
      // 否则 M1/M3/M6 会把 R4 红误读成"接线仍未被识别"。
      '- 已接线:`scripts/check-lying-r1.mjs`(blocking)\n' +
      '- 已接线:`scripts/check-pwsh-form.mjs`(blocking)\n\n' +
      '## 无关条款\n\n- 这里只讲别的,scripts/some-doc.mjs 不参与对账。\n',
    ...(extra.files || {}),
  }
  for (const [rel, content] of Object.entries(files)) {
    const abs = join(dir, rel)
    mkdirSync(dirname(abs), { recursive: true })
    writeFileSync(abs, content, 'utf8')
  }
  const env = { ...process.env, GIT_CONFIG_COUNT: '0' }
  git(['init', '-q'], dir, { env, quiet: true })
  git(['add', '-A'], dir, { env, quiet: true })
  git(
    ['-c', 'user.name=t', '-c', 'user.email=t@e', 'commit', '-q', '--no-verify', '-m', 'fixture'],
    dir,
    { env, quiet: true },
  )
  return dir
}

function runGateCli(args) {
  try {
    const out = execFileSync(
      process.execPath,
      [join(__dirname, 'check-gate-wiring.mjs'), ...args],
      {
        encoding: 'utf8',
        windowsHide: true,
        maxBuffer: 32 * 1024 * 1024,
        timeout: 180000,
        // 2026-10-04:不吃的子进程必须给 stdio,否则本机报 spawnSync EBUSY
        stdio: ['ignore', 'pipe', 'pipe'],
      },
    )
    return { code: 0, out }
  } catch (e) {
    return {
      code: typeof e.status === 'number' ? e.status : 2,
      out: `${e.stdout || ''}${e.stderr || ''}`,
    }
  }
}

function runSelfTest() {
  // 登记侧走全仓唯一共用出口 scripts/lib/selftest-registrant.mjs(thunk 族,消费循环求值)。
  // 旧本地写法 `cases.push({ name, ok: !!cond })` 布尔强制(函数恒真)—— 已由共用出口结构封死。
  const { t: assert, report } = makeRegistrar()

  // 纯函数层
  assert(
    'P1 filterGatePaths 只认 basename 锚定 + 顶层 scripts/ 直属',
    JSON.stringify(
      filterGatePaths(
        'scripts/check-a.mjs\nscripts/_i18n-scan-helpers.mjs\nscripts/lib/check-b.mjs\nscripts/check-c.test.mjs\nscripts/check-d.ts',
      ),
    ) === '["check-a.mjs"]',
  )
  assert(
    'P2 模板 ${target} → 通配命中分发出去的子门',
    !!gateMatchesTemplates(
      'scan-miniapp-taro-dead-i18n-keys.mjs',
      buildTemplateMatchers('scripts/scan-${target}-dead-i18n-keys.mjs'),
    ),
  )
  assert(
    'P3 模板不误伤无关名',
    !gateMatchesTemplates(
      'check-other.mjs',
      buildTemplateMatchers('scripts/scan-${target}-dead-i18n-keys.mjs'),
    ),
  )
  assert(
    'P4 头部区在第一个非注释行前截断',
    (() => {
      const h = extractHeaderRegion(
        '/**\n * 头\n */\nconst claimsWiring = "集成位置: pre-commit 第 3 项"\n',
      )
      return !h.includes('claimsWiring')
    })(),
  )
  assert(
    'P5 代码里的字符串常量不得被当作 R1 声称',
    extractHeaderClaims(
      extractHeaderRegion('/**\n * 正常头\n */\nconst x = "guardian-runner 第 5 项"'),
    ).length === 0,
  )
  assert(
    'P6 R1 声称识别(guardian-runner 第 N 项 + 集成位置)',
    extractHeaderClaims('集成位置: scripts/guardian-runner.mjs 第 **77** 项,blocking').length >= 2,
  )
  assert(
    'P7 classifyGate:仅弱接线不判红',
    classifyGate({
      name: 'check-x.mjs',
      strongPoints: [],
      weakPoints: ['ci-workflows'],
      headerClaims: ['集成位置'],
      agentsClaims: [],
      allowEntry: null,
    }).status === 'wired-weak',
  )
  assert(
    'P8 classifyGate:零接线 + 头部声称 = R1',
    classifyGate({
      name: 'check-x.mjs',
      strongPoints: [],
      weakPoints: [],
      headerClaims: ['pre-push'],
      agentsClaims: [],
      allowEntry: null,
    }).status === 'red-r1',
  )
  assert(
    'P9 classifyGate:零接线 + 无声称 = R3 只报数',
    classifyGate({
      name: 'check-x.mjs',
      strongPoints: [],
      weakPoints: [],
      headerClaims: [],
      agentsClaims: [],
      allowEntry: null,
    }).status === 'unwired-unclaimed',
  )
  assert(
    'P10 classifyGate:本门自身豁免',
    classifyGate({
      name: SELF_EXEMPT_SCRIPT,
      strongPoints: [],
      weakPoints: [],
      headerClaims: ['集成位置'],
      agentsClaims: ['x'],
      allowEntry: null,
    }).status === 'self-exempt',
  )
  assert(
    'P11 台账可撤销豁免识别(幂等守卫只判存在会冻结冗余)',
    findRevocableExemptions(
      [{ script: 'check-wired.mjs', type: 'standalone-tool', reason: 'x x x x x x x x' }],
      new Set(['check-wired.mjs']),
    ).length === 1,
  )
  assert(
    'P12 台账缺依据说明被报出',
    validateAllowlist({ entries: [{ script: 'check-a.mjs', type: 'dispatcher' }] }).problems
      .length === 2,
  )
  assert(
    'P13 parseGrepHits 解析 HEAD:<path>:<match>',
    parseGrepHits('HEAD:scripts/guardian-runner.mjs:check-a.mjs\nHEAD:package.json:check-b.mjs', [
      'check-a.mjs',
      'check-b.mjs',
      'check-z.mjs',
    ])
      .get('package.json')
      .has('check-b.mjs'),
  )
  assert(
    'P14 AGENTS 条款含 blocking+点名才构成 R2 声称',
    findAgentsClaims(['守门:`scripts/check-q.mjs`(blocking)'], 'check-q.mjs').length === 1 &&
      findAgentsClaims(['只是提到 scripts/check-q.mjs 的历史'], 'check-q.mjs').length === 0,
  )

  // ── 2026-09-24 判据收紧的**双向**用例(负向:这种提法不得判红 / 正向:那种提法必须判红) ──
  // R1 负向 1:真仓 check-ignore-todos.mjs 原文形态 —— 「可选挂到 / 手动」是如实陈述
  assert(
    'P15 R1 负向:「集成位置: 可选挂到 pre-commit…或手动 pnpm …」不得判红',
    extractHeaderClaims('集成位置: 可选挂到 pre-commit(不阻塞)或手动 `pnpm check:routes:ignore`')
      .length === 0,
  )
  // R1 负向 2:真仓 check-ui-react-usage.mjs 原文形态 —— 「后续项」= 还没接
  assert(
    'P16 R1 负向:「集成位置: CI / guardian-runner 后续项」不得判红',
    extractHeaderClaims('集成位置: CI / guardian-runner 后续项(暂 FAIL-blocking + WARN-only)')
      .length === 0,
  )
  // R1 正向:标签行换行后的**肯定式**两行子弹必须判红(真仓 guard-push 原文形态)
  assert(
    'P17 R1 正向:「集成位置:」换行 + 肯定式 .husky/pre-commit、pre-push 子弹必须判红',
    JSON.stringify(
      extractHeaderClaims(
        '集成位置:\n *   - .husky/pre-commit: 集成 whitelist 模式,在 commit 前检测\n *   - .husky/pre-push: 集成 baseline 模式,在 push 前检测\n *\n * 设计权衡:\n',
      ),
    ) === '["集成位置","pre-push"]',
  )
  // R1 正向:同一 header 内「先如实、后撒谎」不得被第一处的否定吞掉
  assert(
    'P18 R1 正向:同文件前句「可选」后句肯定式声称,仍须判红(逐出现点各判)',
    extractHeaderClaims(
      '集成位置: 可选手动跑\n\n另一段\n\n集成位置: .husky/pre-push 已集成',
    ).includes('集成位置'),
  )

  // ── 2026-10-07 否定判据结构层(同族第 4 次:「同义否定/记录历史」被读成谎报) ──
  // N4 负向:「未接入 / 未纳入 / 未挂载 / 未登记」这一族**整族**不在 CLAIM_NEGATION_RE 的枚举里。
  // 立据(为什么必须结构判据而不是再往词表抄词):抄词那张表的可靠性取决于「有人恰好把常用否定
  // 说法逐个抄进去」,抄漏的形态与本仓已修的 40+ 例同型。改前实测:同一夹具仅把头注的「未接线」
  // 换成「未接入」,即从「无 R1 红」变成「[RED-R1]」—— 如实陈述被判谎报。真仓已有 5 枚门在头注
  // 写「未接入 / 未纳入」,改前它们靠**别的**否定词(手动/按需/尚未)侥幸没红;侥幸不是判据,
  // 所以本组用例**不带任何救场词**。
  assert(
    'N4 R1 负向:「未接入/未纳入/未挂载/未登记」整族(无救场词)不得判声称',
    extractHeaderClaims('集成位置: 未接入 runner。').length === 0 &&
      extractHeaderClaims('集成位置: 未纳入 runner。').length === 0 &&
      extractHeaderClaims('集成位置: 未挂载到任何钩子。').length === 0 &&
      extractHeaderClaims('集成位置: 未登记进 runner。').length === 0,
  )
  // N5 正向(遮蔽反向):同句里「如实否定」与「肯定式谎报」并存时,谎报那半句必须**仍**判红。
  // 没有这一条,一句谎报只要在同句里加个「未」就能洗白 —— 那是判据失效不是对称(同 T12b)。
  assert(
    'N5 R1 正向:「未纳入 runner,已接入 guardian-runner 第 88 项」谎报半句必须仍判红',
    extractHeaderClaims('集成位置: 未纳入 runner,已接入 guardian-runner 第 88 项。').length >= 1 &&
      extractHeaderClaims('集成位置: 当前未接入 runner(另:已接入 pre-commit 第 3 步)。').length >= 1,
  )
  // N6 存档语气:「原<日期>接入…撤出」是**如实记录历史**而非谎报现状(本仓同族已踩三次)。
  assert(
    'N6 R1/R2 负向:「原<日期>接入…已撤出」记录历史不得判红',
    extractHeaderClaims('集成位置: 原 2026-08-01 接入 runner 第 89 项,2026-09-01 撤出。')
      .length === 0 &&
      findAgentsClaims(
        [
          '- `scripts/check-x.mjs`:当前未接入 runner。\n- 历史:原 2026-08-01 接入 runner 第 89 项,2026-09-01 撤出。',
        ],
        'check-x.mjs',
      ).length === 0,
  )
  // N7 R2 负向 + 形状锁:R1/R2 必须共用**同一份**结构判据(禁止另写一套否定逻辑),
  // 且否定词必须**紧邻**动词 —— 「不阻塞 commit」这类普通「不」不得被当成否定。
  assert(
    'N7 R2 与 R1 共用结构否定判据,且否定词必须紧邻动词',
    findAgentsClaims(['- `scripts/check-y.mjs`:未接入 runner,仅手动跑'], 'check-y.mjs')
      .length === 0 &&
      R2_NEGATION_CALL_SHAPE_RE.test(findAgentsClaims.toString()) &&
      R1_NEGATION_CALL_SHAPE_RE.test(extractHeaderClaims.toString()) &&
      isNegatedWiringSentence('不阻塞 commit') === false &&
      isNegatedWiringSentence('集成位置: .husky/pre-commit 已接入') === false &&
      isNegatedWiringSentence('集成位置: 未接入 runner') === true,
  )

  // R2 负向:真仓 §1 原文形态 —— 同一条款他句(示例代码里的「守门」)不得算到本脚本头上
  assert(
    'P19 R2 负向:「…O20d 守门…」示例 + 末句「扫描工具:node scripts/check-task-claims.mjs」不得判红',
    findAgentsClaims(
      [
        '- **任务认领**:在 `- [ ]` 后追加 `（进行中）`,例 `- [ ]（进行中）O20d 守门...`;完成后改 `[x] ✅(日期)`。派单前先扫进行中项。扫描工具:`node scripts/check-task-claims.mjs`。',
      ],
      'check-task-claims.mjs',
    ).length === 0 &&
      findAgentsClaims(
        [
          '- 另有 `scripts/check-a.mjs` 与 `scripts/check-b.mjs`(后者为 guardian-runner 第 36 项实际调用项)校验同步一致性。',
        ],
        'check-a.mjs',
      ).length === 0,
  )
  // R2 正向:接线表述与被点名脚本**同句**照旧判红(收窄没削掉有效面)
  assert(
    'P20 R2 正向:同句含守门/blocking 的点名必须判红(含 bullet 列表内)',
    findAgentsClaims(
      [
        '- 另有 `scripts/check-a.mjs`(守门,blocking)与 `scripts/check-b.mjs`。',
        '- **守门**:`scripts/check-c.mjs`(接入 pre-commit 第 87 项)',
      ],
      'check-a.mjs',
    ).length === 1 &&
      findAgentsClaims(['- 别的说明。另见 `scripts/check-d.mjs`,该门 blocking。'], 'check-d.mjs')
        .length === 1,
  )

  // ── 2026-11-05 R2 扩面:被审文档面 AGENTS.md ∪ docs/GATEKEEPERS.md(只加射程,不动判据) ──
  // 立据:AGENTS.md 的「守门脚本速查」整节已迁入 docs/GATEKEEPERS.md §10。改前同一夹具(声明只在该
  // 文档、五处权威点零命中)实测 redR2=0 且该门落 unwired-unclaimed = 整节声明脱离射程,不是"照旧命中"。
  const r2Docs = (agentsClauses, gkClauses) => [
    { doc: 'AGENTS.md', clauses: agentsClauses },
    { doc: 'docs/GATEKEEPERS.md', clauses: gkClauses },
  ]
  // ① 声明只在 docs/GATEKEEPERS.md + 该门已接线 ⇒ 不得判红(扩面不是恒红机)
  assert(
    'P22 R2 扩面①:声明只在 docs/GATEKEEPERS.md 且已接线,不得判红',
    R2_DOC_PATHS.length === 2 &&
      R2_DOC_PATHS.includes('docs/GATEKEEPERS.md') &&
      classifyGate({
        name: 'check-gk-wired.mjs',
        strongPoints: ['runner'],
        weakPoints: [],
        headerClaims: [],
        agentsClaims: collectR2Claims(
          r2Docs([], ['- **守门**:`scripts/check-gk-wired.mjs`(blocking,接入 runner 第 1 项)']),
          'check-gk-wired.mjs',
        ),
        allowEntry: null,
      }).status === 'wired',
  )
  // ② 声明只在 docs/GATEKEEPERS.md 且五处权威点零命中 ⇒ 必须判红(这才是扩面补回的那截射程;
  //    改前 AGENTS.md 一份没有 ⇒ 该门落 unwired-unclaimed,R2 判 0 红 = 漏检)
  const r2GkOnly = collectR2Claims(
    r2Docs([], ['- **守门**:`scripts/check-gk-lying.mjs`(blocking,已接入 pre-commit 第 9 项)']),
    'check-gk-lying.mjs',
  )
  assert(
    'P23 R2 扩面②:声明只在 docs/GATEKEEPERS.md、AGENTS.md 零声明且五处零命中,必须判红',
    r2GkOnly.length === 1 &&
      classifyGate({
        name: 'check-gk-lying.mjs',
        strongPoints: [],
        weakPoints: [],
        headerClaims: [],
        agentsClaims: r2GkOnly,
        allowEntry: null,
      }).status === 'red-r2',
  )
  // ③ 两份都在 ⇒ 同一句按原文去重只计 1 条,且每门只出一枚 red-r2(不重复计数、不双报)
  const dupClaim = '- **守门**:`scripts/check-gk-dup.mjs`(blocking,已接入 pre-commit 第 10 项)'
  const r2Dup = collectR2Claims(r2Docs([dupClaim], [dupClaim]), 'check-gk-dup.mjs')
  assert(
    'P24 R2 扩面③:两份同句只计 1 条声称,red-r2 只报 1 枚',
    r2Dup.length === 1 &&
      new Set(r2Dup.map((c) => c.claim)).size === 1 &&
      classifyGate({
        name: 'check-gk-dup.mjs',
        strongPoints: [],
        weakPoints: [],
        headerClaims: [],
        agentsClaims: r2Dup,
        allowEntry: null,
      }).status === 'red-r2',
  )

  assert(
    'P21 R4 负向:文档点过名的已接线门不得进"未覆盖"名单(含裸名与 scripts/ 前缀两种写法)',
    findUndocumentedGates(
      ['check-named.mjs', 'check-also-named.mjs'],
      '本仓守门:`scripts/check-named.mjs`(blocking)。另见 check-also-named.mjs 的说明。',
    ).length === 0,
  )
  assert(
    'P22 R4 正向:接线了但两份文档通篇没点名的门必须进名单(名单由 M8 端到端证明参与退出码)',
    findUndocumentedGates(
      ['check-silent.mjs', 'check-named.mjs'],
      '只有 `scripts/check-named.mjs` 被写到。',
    ).join(',') === 'check-silent.mjs',
  )

  assert(
    'P23 R5 重复 id 必判红(2026-09-24 实测撞号:两会话同日各加一道 91)',
    findDuplicateIds(
      [
        { id: '91', s: 'a' },
        { id: '91', s: 'b' },
        { id: '92', s: 'c' },
      ]
        .map((x) => `\n  {\n    id: '${x.id}',\n    script: '${x.s}.mjs',`)
        .join('\n'),
    ).join(',') === '91',
  )
  // R8 六条:崩批形态必红;lib 已救援的、结构上崩不了的不是红而是如实分类报数;外加一条
  // **本门首版自己多报**的负向锁(注释行)与一条"不猜变量值"的判不出锁。
  const reg = (id, trigLine) => `\n  {\n    id: '${id}',\n    script: 'a.mjs',\n    ${trigLine}`
  const r8 = (text) => findMalformedTriggers(text)
  const r8Bad = (text) => r8(text).bad.map((b) => b.id).join(',')
  const r8Of = (text, k) =>
    r8(text)[k]
      .map((b) => b.id)
      .join(',')
  assert(
    'P28 R8 空数组必判红(truthy ⇒ 守卫放行 ⇒ 归一层抛错 ⇒ 无 catch 的循环整批中止)',
    r8Bad(reg('121', 'stagedTriggers: [],')) === '121',
  )
  assert(
    'P29 R8 归一后为空的数组必判红 —— 光看形状是"合法数组",只有把红条件委托给 lib 才判得出(本条即该设计的价值证明)',
    r8Bad(reg('122', "stagedTriggers: [''],")) === '122',
  )
  assert(
    'P30 R8 裸字符串不得判红(lib 已把它归一成单前缀数组,再判红就是两道门互相矛盾);必须计入「已救回」',
    r8Bad(reg('118', "stagedTriggers: 'scripts/',")) === '' &&
      r8Of(reg('118', "stagedTriggers: 'scripts/',"), 'rescued') === '118',
  )
  assert(
    "P31 R8 falsy 字面量('')不得判红:runner 的守卫根本走不到归一层 ⇒ 是死注册不是崩点;计入 dead",
    r8Bad(reg('123', "stagedTriggers: '',")) === '' &&
      r8Of(reg('123', "stagedTriggers: '',"), 'dead') === '123',
  )
  assert(
    'P32 R8 负向:单行数组与多行数组都是合法注册形态,不得判红(判红维度多报=逼人跳门)',
    r8Bad(
      reg('1', "stagedTriggers: ['apps/web/'],") +
        reg('2', "stagedTriggers: [\n      'packages/app/',\n    ],"),
    ) === '',
  )
  assert(
    'P33 R8 值不是字面量(变量引用)⇒ 计入「判不出」,既不判红也不判绿(不猜、不静默算通过)',
    r8Bad(reg('24', 'stagedTriggers: SHARED_PREFIXES,')) === '' &&
      r8Of(reg('24', 'stagedTriggers: SHARED_PREFIXES,'), 'undetermined') === '24',
  )
  assert(
    'P34 R8 负向:注释里"不声明 stagedTriggers:…"不得当成注册行(首版当场多报 id 93/100)',
    r8Bad(
      reg('93', '// 不声明 stagedTriggers:R3 判的是"这次提交会带走的悬空引用",可能出现在任何端内文件') +
        reg('100', '// 不设 stagedTriggers:前缀语义表达不出"任意 */package.json",而漏挂等于没有这道门'),
    ) === '',
  )
  // ── R9(注册的门体必须真在面上)四例成对 ──
  const hasA = (p) => p === 'scripts/a.mjs'
  const regS = (id, scriptLine) => `\n  {\n    id: '${id}',\n    ${scriptLine}`
  assert(
    'P35 R9 正向:注册点名 scripts/ghost.mjs 而面上没有 ⇒ 必判红并点名 id 与路径(本仓 2026-09-27 门 148 那一型)',
    JSON.stringify(findAbsentGateScripts(regS('148', "script: 'ghost.mjs',"), hasA).absent) ===
      '[{"id":"148","script":"ghost.mjs","rel":"scripts/ghost.mjs","why":"scripts/ghost.mjs 不在被审面上"}]',
  )
  // P35b/P35c 成对:注册把路径写全(`script: 'scripts/a.mjs'`)是 runner 也认的第二种形态。
  // 只测其中一条等于没测 —— 少"真缺席仍须红"那条,归一化就可能被写成无条件放过。
  assert(
    'P35b R9 全路径写法且面上有 ⇒ 不得判红(假阳恒红会把每台每次逼成 --no-verify)',
    findAbsentGateScripts(regS('165', "script: 'scripts/a.mjs',"), hasA).absent.length === 0,
  )
  assert(
    'P35c R9 全路径写法而面上真没有 ⇒ 仍必红,且点名的是解析后的路径、不是 scripts/scripts/…',
    JSON.stringify(findAbsentGateScripts(regS('165', "script: 'scripts/deep/x.mjs',"), hasA).absent) ===
      '[{"id":"165","script":"scripts/deep/x.mjs","rel":"scripts/deep/x.mjs","why":"scripts/deep/x.mjs 不在被审面上"}]',
  )
  assert(
    'P36 R9 负向:面上有 ⇒ 不判红,且 checked 计到这一条(不得把"没解析到"当"都好了")',
    findAbsentGateScripts(regS('148', "script: 'a.mjs',"), hasA).absent.length === 0 &&
      findAbsentGateScripts(regS('148', "script: 'a.mjs',"), hasA).checked === 1,
  )
  assert(
    'P37 R9 值不是字面量 ⇒ 计入「判不出」不判红;空串 script ⇒ 判红(runner 会去跑裸 `scripts/`)',
    findAbsentGateScripts(regS('24', 'script: GATE_FILE,'), hasA).absent.length === 0 &&
      findAbsentGateScripts(regS('24', 'script: GATE_FILE,'), hasA).undetermined.length === 1 &&
      findAbsentGateScripts(regS('25', "script: '',"), hasA).absent.length === 1,
  )
  assert(
    'P38 R9 条目边界与形状:注释里的 script: 行不算注册(落 noScript);单行条目(id 与 script 同行)必须认;错配只点本门的名',
    findAbsentGateScripts(
      regS('70', "// script: 由本门自行推导,不在此声明") + regS('71', "script: 'a.mjs',"),
      hasA,
    ).absent.length === 0 &&
      findAbsentGateScripts(regS('70', "// script: 由本门自行推导,不在此声明"), hasA).noScript === 1 &&
      // 真仓 runner 现行形态就是单行 `{ id: 1, script: 'x.mjs' }`(夹具同形)⇒ 必须认得
      findAbsentGateScripts("\n  { id: 7, script: 'ghost.mjs' },\n", hasA).absent.length === 1 &&
      JSON.stringify(
        findAbsentGateScripts(regS('70', "script: 'a.mjs',") + regS('71', "script: 'b.mjs',"), hasA)
          .absent,
      ) === '[{"id":"71","script":"b.mjs","rel":"scripts/b.mjs","why":"scripts/b.mjs 不在被审面上"}]',
  )
  assert(
    'P40 R9 label 里的 "script: 文案" 不得抢走真注册(被文案遮蔽=假绿,比误红贵);非文件名的值落「判不出」不判红',
    findAbsentGateScripts(regS('77', 'label: \'a script: 说明\',\n    script: \'a.mjs\','), hasA)
      .absent.length === 0 &&
      findAbsentGateScripts(regS('77', 'label: \'a script: 说明\',\n    script: \'a.mjs\','), hasA)
        .checked === 1 &&
      // 同一个"被文案污染"的条目,把真注册换成不存在的文件必须仍然点名(证明没被静默跳过)
      findAbsentGateScripts(regS('77', 'label: \'a script: 说明\',\n    script: \'ghost.mjs\','), hasA)
        .absent.length === 1 &&
      findAbsentGateScripts(regS('77', "script: 'not-a-file',"), hasA).undetermined.length === 1,
  )
  assert(
    'P39 R9 空注册表 ⇒ registered=0 且 absent=0 —— 由 main 判"尺子失效"而非报绿(本条锁住的是这个读数形状)',
    findAbsentGateScripts('const GATES = []\n', hasA).registered === 0 &&
      findAbsentGateScripts('const GATES = []\n', hasA).absent.length === 0,
  )
  // ── R11(G-665)解析层三例成对:两种面形态都认、content 冒号不干扰、无关行不算 ──
  assert(
    'P41 R11 解析:HEAD 前缀行与索引行(--cached 无 rev)都解析出 path+line;content 里的冒号不干扰',
    JSON.stringify([
      ...parseBaselineUpdateHits(
        'HEAD:.github/workflows/ci.yml:12:  - run: node scripts/check-x.mjs --update-baseline --json\n',
        'HEAD',
      ),
      ...parseBaselineUpdateHits(
        '.github/workflows/release.yml:3:  - run: node scripts/scan-y.mjs --update-baseline --root=G:/x:y\n',
        '',
      ),
    ]) ===
      JSON.stringify([
        { path: '.github/workflows/ci.yml', line: 12 },
        { path: '.github/workflows/release.yml', line: 3 },
      ]),
  )
  assert(
    'P41b R11 解析负向:空输出、无行号锚的杂行、另一 rev 前缀都不得算命中(把"没判到"当"没命中"是假绿)',
    parseBaselineUpdateHits('', 'HEAD').length === 0 &&
      parseBaselineUpdateHits('HEAD:.github/workflows/ci.yml:没有数字:文字', 'HEAD').length === 0 &&
      parseBaselineUpdateHits('main:.github/workflows/ci.yml:5:x --update-baseline', 'HEAD').length ===
        0 &&
      parseBaselineUpdateHits(
        'HEAD:.github/workflows/ci.yml:5:x --update-baseline',
        'HEAD',
      ).length === 1,
  )
  assert(
    'P24 R5 负向 + R6 语义:编号唯一不得报红;共用 skipEnv 只计数不判红',
    findDuplicateIds(
      "\n  {\n    id: '91',\n    script: 'a.mjs',\n  },\n  {\n    id: '92',\n    script: 'b.mjs',\n  },",
    ).length === 0 &&
      // 两处共用同一 skipEnv ⇒ R6 报 1 组,但 R5 仍为 0(本仓 id 2 / 2n-web 是**刻意**共用,runner 里写明理由)
      findSharedSkipEnvs(
        "\n  {\n    id: '2',\n    script: 'a.mjs',\n    skipEnv: 'HUSKY_SKIP_X',\n  },\n  {\n    id: '2n-web',\n    script: 'a.mjs',\n    skipEnv: 'HUSKY_SKIP_X',\n  },",
      ).length === 1 &&
      findDuplicateIds(
        "\n  {\n    id: '2',\n    skipEnv: 'HUSKY_SKIP_X',\n  },\n  {\n    id: '2n-web',\n    skipEnv: 'HUSKY_SKIP_X',\n  },",
      ).length === 0,
  )

  assert(
    'P25 R7 负向:依据可核验的 dispatcher 不得报问题(文件存在且真提到被豁免脚本)',
    validateDispatcherClaims(
      [
        {
          script: 'check-tool.mjs',
          type: 'dispatcher',
          dispatcher: 'scripts/host.ps1 prebuild',
          reason: 'x x x x x x x x',
        },
      ],
      (rel) => (rel === 'scripts/host.ps1' ? 'node scripts/check-tool.mjs --check\n' : null),
    ).length === 0,
  )
  assert(
    'P26 R7 正向:文件不存在 / 文件里没提该脚本 两种假依据都必须报(实测抓到 check-lock 那条)',
    validateDispatcherClaims(
      [
        {
          script: 'check-a.mjs',
          type: 'dispatcher',
          dispatcher: 'scripts/ghost.ps1',
          reason: 'y y y y y y y y',
        },
        {
          script: 'check-b.mjs',
          type: 'dispatcher',
          dispatcher: 'apps/web/package.json prebuild',
          reason: 'z z z z z z z z',
        },
      ],
      (rel) =>
        rel === 'apps/web/package.json' ? 'node ../../scripts/deploy-lock.mjs acquire\n' : null,
    ).length === 2,
  )

  assert(
    'P27 文档面口径:两侧一致取单份 / 不一致取并集 / 索引缺退 HEAD / HEAD 缺取索引 / 双缺空串,且口径必须如实报出',
    (() => {
      const same = combineDocSources({ headText: 'A\n', indexText: 'A\n' })
      const both = combineDocSources({ headText: 'H\n', indexText: 'I\n' })
      const headOnly = combineDocSources({ headText: 'H\n', indexText: null })
      const indexOnly = combineDocSources({ headText: null, indexText: 'I\n' })
      const none = combineDocSources({ headText: null, indexText: null })
      return (
        same.text === 'A\n' &&
        both.text.includes('H\n') &&
        both.text.includes('I\n') &&
        headOnly.text === 'H\n' &&
        indexOnly.text === 'I\n' &&
        none.text === '' &&
        [same, both, headOnly, indexOnly, none].every(
          (x) => typeof x.mode === 'string' && x.mode.length > 0,
        )
      )
    })(),
  )

  // 端到端层(独立临时假仓库 + 显式 --root 注入:自测只改 cwd 会静默扫真仓)
  // 落点 = scripts/lib/scratch-dir.mjs 的 mkScratch(AGENTS §26 临时夹具唯一落点):
  // os.tmpdir() 在活进程里可能仍钉在 C 盘,且仓库树内会让 git rev-parse 向上逃逸到真仓。
  const base = mkScratch('ihui-gate-wiring-selftest-')
  try {
    const repo = makeFixtureRepo(base)
    const r1 = runGateCli([`--root=${repo}`, '--json'])
    const j1 = JSON.parse(r1.out.slice(r1.out.indexOf('{')))
    const reds1 = j1.reds.map((x) => x.script).sort()
    assert(`E1 基线假仓 exit 1(实得 ${r1.code})`, r1.code === 1)
    assert(
      `E2 基线红点恰为两枚撒谎门(实得 ${reds1.join('|')})`,
      JSON.stringify(reds1) === JSON.stringify(['check-lying-r1.mjs', 'check-lying-r2.mjs']),
    )
    assert(
      'E3 强接线四形态全部识别(runner/husky/package.json/path.join)',
      j1.counts.wired >= 5,
      JSON.stringify(j1.counts),
    )
    assert(
      'E4 模板分发子门算强接线',
      j1.counts.wired >= 5 && !j1.reds.some((x) => x.script.startsWith('scan-')),
    )
    assert(
      'E5 仅 CI 算弱接线不判红',
      j1.wiredWeak.some((x) => x.script === 'check-ci-only.mjs'),
    )
    assert(
      'E6 R3 只报数不判红',
      j1.counts.unwiredUnclaimed >= 1 && !j1.reds.some((x) => x.script === 'check-tool-only.mjs'),
    )

    // 变异 0:台账只救 R3(五处零命中且无声称),绝不救 R1/R2
    const repoA = makeFixtureRepo(base, {
      files: {
        'scripts/gate-wiring-allowlist.json': JSON.stringify(
          {
            entries: [
              {
                script: 'check-tool-only.mjs',
                type: 'standalone-tool',
                reason: '纯 CLI 工具,人工按需跑',
              },
            ],
          },
          null,
          2,
        ),
      },
    })
    const rA = runGateCli([`--root=${repoA}`, '--json'])
    const jA = JSON.parse(rA.out.slice(rA.out.indexOf('{')))
    assert(
      'M0 台账把 R3 转 exempt 且仍不掩盖两枚撒谎红点',
      jA.exempt.some((x) => x.script === 'check-tool-only.mjs') &&
        jA.counts.unwiredUnclaimed === j1.counts.unwiredUnclaimed - 1 &&
        jA.reds.length === j1.reds.length &&
        rA.code === 1,
    )

    // 变异 1:给 check-lying-r1 造假接线(guardian-runner 注册)→ 该红点必须消失
    const repo2 = makeFixtureRepo(base, {
      files: {
        'scripts/guardian-runner.mjs':
          "#!/usr/bin/env node\nconst GATES = [\n  { id: 1, script: 'check-wired.mjs' },\n  { id: 2, script: 'check-lying-r1.mjs' },\n]\n",
      },
    })
    const r2 = runGateCli([`--root=${repo2}`, '--json'])
    const j2 = JSON.parse(r2.out.slice(r2.out.indexOf('{')))
    assert('M1 补上真实接线后该红点消失', !j2.reds.some((x) => x.script === 'check-lying-r1.mjs'))

    // 变异 2:给 check-lying-r1 塞台账(dispatcher)→ 门必须仍红(禁止为消红塞台账)
    const repo3 = makeFixtureRepo(base)
    writeFileSync(
      join(repo3, 'scripts', 'gate-wiring-allowlist.json'),
      JSON.stringify(
        {
          entries: [
            {
              script: 'check-lying-r1.mjs',
              type: 'dispatcher',
              dispatcher: 'guardian-runner.mjs',
              reason: '为消红而登记',
            },
          ],
        },
        null,
        2,
      ),
      'utf8',
    )
    git(['add', '-A'], repo3, { quiet: true })
    git(
      ['-c', 'user.name=t', '-c', 'user.email=t@e', 'commit', '-q', '--no-verify', '-m', 'allow'],
      repo3,
      { quiet: true },
    )
    const r3 = runGateCli([`--root=${repo3}`, '--json'])
    const j3 = JSON.parse(r3.out.slice(r3.out.indexOf('{')))
    assert(
      `M2 dispatcher 台账不得为撒谎门开脱(实得 status=${(j3.reds.find((x) => x.script === 'check-lying-r1.mjs') || {}).status || 'exempt'})`,
      j3.exempt.some((x) => x.script === 'check-lying-r1.mjs') === false,
    )

    // 变异 3:红点全部真接线 → 必须变绿
    const repo4 = makeFixtureRepo(base, {
      files: {
        'scripts/guardian-runner.mjs':
          "#!/usr/bin/env node\nconst GATES = [\n  { id: 1, script: 'check-wired.mjs' },\n  { id: 2, script: 'check-lying-r1.mjs' },\n  { id: 3, script: 'check-lying-r2.mjs' },\n]\n",
      },
    })
    const r4 = runGateCli([`--root=${repo4}`, '--json'])
    const j4 = JSON.parse(r4.out.slice(r4.out.indexOf('{')))
    assert(`M3 全部真接线后 exit 0(实得 ${r4.code})`, r4.code === 0 && j4.reds.length === 0)

    // 变异 5(R11/G-665):CI 面注入 --update-baseline ⇒ 必判红且点名 file:line。
    // E2(基线假仓 ci.yml 无该旗标恰两红)同时是「现状必绿」的反向锁:R11 不得在干净 CI 面上喊红。
    const repoCI = makeFixtureRepo(base, {
      files: {
        '.github/workflows/ci.yml':
          'name: ci\njobs:\n  a:\n    steps:\n      - run: node scripts/check-ci-only.mjs --update-baseline\n',
      },
    })
    const rCI = runGateCli([`--root=${repoCI}`, '--json'])
    const jCI = JSON.parse(rCI.out.slice(rCI.out.indexOf('{')))
    const r11Red = jCI.reds.find((x) => x.status === 'red-r11')
    assert(
      `M5 R11 CI 面写进 --update-baseline ⇒ 判红并点名 file:line(实得 ${
        r11Red ? r11Red.script : '无 red-r11'
      })`,
      rCI.code === 1 &&
        !!r11Red &&
        r11Red.script.includes('.github/workflows/ci.yml') &&
        r11Red.script.endsWith(':5)') &&
        !jCI.reds.some((x) => x.status === 'red-r11' && x.script !== r11Red.script),
    )

    // 变异 4:台账登记了实际已接线的门 → 必须报「可撤销豁免」
    writeFileSync(
      join(repo4, 'scripts', 'gate-wiring-allowlist.json'),
      JSON.stringify(
        {
          entries: [
            { script: 'check-wired.mjs', type: 'standalone-tool', reason: '已接线却仍挂着豁免' },
          ],
        },
        null,
        2,
      ),
      'utf8',
    )
    git(['add', '-A'], repo4, { quiet: true })
    git(
      ['-c', 'user.name=t', '-c', 'user.email=t@e', 'commit', '-q', '--no-verify', '-m', 'allow2'],
      repo4,
      { quiet: true },
    )
    const r5 = runGateCli([`--root=${repo4}`, '--json'])
    const j5 = JSON.parse(r5.out.slice(r5.out.indexOf('{')))
    assert(
      'M4 已接线条目仍挂台账 → 报可撤销豁免',
      (j5.revocableExemptions || []).some((x) => x.script === 'check-wired.mjs'),
    )

    // 变异 5:以 .husky/pre-commit 薄壳为判据的反例 —— check-pwsh-version 形态
    const repo6 = makeFixtureRepo(base, {
      files: {
        'scripts/check-pwsh-form.mjs':
          '#!/usr/bin/env node\n/**\n * 集成位置: .husky/pre-commit(blocking)\n */\n',
      },
    })
    const r6 = runGateCli([`--root=${repo6}`, '--json'])
    const j6 = JSON.parse(r6.out.slice(r6.out.indexOf('{')))
    assert(
      'M5 薄壳未含门名 → 仍判 R1 红(证明薄壳不是判据)',
      j6.reds.some((x) => x.script === 'check-pwsh-form.mjs'),
    )
    const repo7 = makeFixtureRepo(base, {
      files: {
        'scripts/check-pwsh-form.mjs':
          '#!/usr/bin/env node\n/**\n * 集成位置: scripts/lib/pre-commit-hook.js 直接调用\n */\n',
        'scripts/lib/pre-commit-hook.js':
          "#!/usr/bin/env node\nrun('x', 'node scripts/check-pwsh-form.mjs --staged')\n" +
          'execSync(`node scripts/scan-${target}-dead-i18n-keys.mjs --exit 1`)\n',
      },
    })
    const r7 = runGateCli([`--root=${repo7}`, '--json'])
    const j7 = JSON.parse(r7.out.slice(r7.out.indexOf('{')))
    assert(
      'M6 真实逻辑在 pre-commit-hook.js → 必须判已接线(反例 check-pwsh-version)',
      !j7.reds.some((x) => x.script === 'check-pwsh-form.mjs'),
    )

    // 变异 7:2026-09-24 判据收紧的端到端**双向**对照 —— 同一 bullet 块里「他句」的守门
    // 不得算到被顺带提到的脚本头上(负向:三枚都不得红);**同句**声称照旧必须红(正向)。
    const repoM7 = makeFixtureRepo(base, {
      files: {
        'AGENTS.md':
          '# 假 AGENTS\n\n## §1 任务计划\n\n' +
          '- **任务认领**:例 `- [ ]（进行中）O20d 守门...`;完成后改 `[x]`。派单前先扫进行中项。扫描工具:`node scripts/check-claim-tool.mjs`。\n' +
          '- 另有 `scripts/check-dup-a.mjs` 与 `scripts/check-dup-b.mjs`(后者为 guardian-runner 第 36 项实际调用项)校验同步一致性。\n' +
          '- **守门**:`scripts/check-dup-c.mjs`(blocking,同日立)\n\n' +
          '## 撒谎门\n\n- 守门:`scripts/check-lying-r2.mjs`(blocking,2026-09-24 立并接入)\n',
        'scripts/check-claim-tool.mjs': '#!/usr/bin/env node\n',
        'scripts/check-dup-a.mjs': '#!/usr/bin/env node\n',
        'scripts/check-dup-b.mjs': '#!/usr/bin/env node\n',
        'scripts/check-dup-c.mjs': '#!/usr/bin/env node\n',
      },
    })
    const rM7 = runGateCli([`--root=${repoM7}`, '--json'])
    const jM7 = JSON.parse(rM7.out.slice(rM7.out.indexOf('{')))
    const redsM7 = jM7.reds.map((x) => x.script)
    assert(
      `M7 同块他句「守门」不算声称(负向 3 枚不红)+ 同句 blocking 必红(正向)(实得 ${redsM7.join('|')})`,
      !redsM7.includes('check-claim-tool.mjs') &&
        !redsM7.includes('check-dup-a.mjs') &&
        !redsM7.includes('check-dup-b.mjs') &&
        redsM7.includes('check-dup-c.mjs') &&
        redsM7.includes('check-lying-r1.mjs') &&
        redsM7.includes('check-lying-r2.mjs'),
    )

    // 变异 8:R4 升 blocking 的**双向端到端**证明 —— 唯一变量是"文档点没点名"。
    // 该夹具里所有门都已真接线(两枚撒谎门也补进了 runner),所以基线零红;
    // 只把 AGENTS.md 里 check-joined 那一行删掉 ⇒ 必须单独因 R4 变红(exit 1),
    // 补回那一行并入库 ⇒ 必须回到 exit 0。缺一半都不算证明(只证"会红"不证"红是因为它")。
    const m8Doc = (withJoined, withLieR2 = true) =>
      '# 假 AGENTS\n\n## 某规则\n\n' +
      (withLieR2 ? '- 守门:`scripts/check-lying-r2.mjs`(blocking,2026-09-24 立并接入)\n\n' : '') +
      '## 守门脚本速查\n\n' +
      '- 已接线:`scripts/check-wired.mjs`(blocking)\n' +
      (withJoined ? '- 已接线:`scripts/check-joined.mjs`(blocking)\n' : '') +
      '- 已接线:`scripts/check-prepush.mjs`(blocking)\n' +
      '- 已接线:`scripts/check-pkg.mjs`(blocking)\n' +
      '- 已接线:`scripts/check-lying-r1.mjs`(blocking)\n' +
      '- 已接线:`scripts/check-ci-only.mjs`(仅 CI)\n' +
      '- 已接线:`scripts/check-cert.mjs`(仅 CI)\n' +
      '- 已接线:`scripts/scan-web-dead-i18n-keys.mjs`(仅 CI)\n' +
      '- 已接线:`scripts/scan-desktop-dead-i18n-keys.mjs`(仅 CI)\n\n'
    const repoM8 = makeFixtureRepo(base, {
      files: {
        'scripts/guardian-runner.mjs':
          "#!/usr/bin/env node\nconst GATES = [\n  { id: 1, script: 'check-wired.mjs' },\n  { id: 2, script: 'check-lying-r1.mjs' },\n  { id: 3, script: 'check-lying-r2.mjs' },\n]\n",
        'AGENTS.md': m8Doc(false),
      },
    })
    const rM8a = runGateCli([`--root=${repoM8}`, '--json'])
    const jM8a = JSON.parse(rM8a.out.slice(rM8a.out.indexOf('{')))
    const r4a = (jM8a.reds || []).filter((x) => x.status === 'red-r4')
    assert(
      `M8a 已接线但文档未点名 → 单独因 R4 变红(实得 code=${rM8a.code} reds=${jM8a.reds.map((x) => x.script).join('|')})`,
      rM8a.code === 1 &&
        r4a.length === 1 &&
        r4a[0].script === 'check-joined.mjs' &&
        jM8a.reds.length === 1,
    )
    writeFileSync(join(repoM8, 'AGENTS.md'), m8Doc(true), 'utf8')
    git(['add', '-A'], repoM8, { quiet: true })
    git(
      ['-c', 'user.name=t', '-c', 'user.email=t@e', 'commit', '-q', '--no-verify', '-m', 'doc-m8'],
      repoM8,
      {
        quiet: true,
      },
    )
    const rM8b = runGateCli([`--root=${repoM8}`, '--json'])
    const jM8b = JSON.parse(rM8b.out.slice(rM8b.out.indexOf('{')))
    assert(
      `M8b 补上文档点名(同 HEAD 侧)后必须回到 exit 0(实得 ${rM8b.code})`,
      rM8b.code === 0 && jM8b.reds.length === 0,
    )

    // 变异 9:2026-09-24 文档面取材从「仅 HEAD」改为「HEAD∪索引」的**四态双向**端到端对照。
    // 同一组门 + 同一份 AGENTS.md,唯一变量 = "点名行在哪一侧":
    //   ① HEAD 与索引都没有 ⇒ 必须判 R4 红(对照组,证明"红"不是因为换了口径);
    //   ② 只在索引(已 add 未 commit)⇒ 必须**不**判红 —— 这正是旧口径误判红、逼 --no-verify 的时序陷阱;
    //   ③ 已在 HEAD ⇒ 必须不判红(与 ② 唯一差别只是 commit 与否);
    //   ④ **只改工作区(不 add)** ⇒ 仍必须判红 —— 本条钉死"口径没有退化成读工作区"。
    const m9Runner =
      "#!/usr/bin/env node\nconst GATES = [\n  { id: 1, script: 'check-wired.mjs' },\n  { id: 2, script: 'check-lying-r1.mjs' },\n  { id: 3, script: 'check-lying-r2.mjs' },\n]\n"
    const runM9 = (dir) => {
      const r = runGateCli([`--root=${dir}`, '--json'])
      const j = JSON.parse(r.out.slice(r.out.indexOf('{')))
      return { code: r.code, reds: (j.reds || []).map((x) => `${x.script}:${x.status}`) }
    }
    const stageDoc = (dir) => git(['add', 'AGENTS.md'], dir, { quiet: true })
    const commitDoc = (dir, msg) =>
      git(
        ['-c', 'user.name=t', '-c', 'user.email=t@e', 'commit', '-q', '--no-verify', '-m', msg],
        dir,
        { quiet: true },
      )

    const repoM9 = makeFixtureRepo(base, {
      files: { 'scripts/guardian-runner.mjs': m9Runner, 'AGENTS.md': m8Doc(false) },
    })
    // ① 两侧都没有
    const s9a = runM9(repoM9)
    assert(
      `M9a 点名行 HEAD 与索引都没有 → R4 必须红(实得 code=${s9a.code} reds=${s9a.reds.join('|')})`,
      s9a.code === 1 && s9a.reds.length === 1 && s9a.reds[0] === 'check-joined.mjs:red-r4',
    )
    // ② 只进索引(add 而未 commit)
    writeFileSync(join(repoM9, 'AGENTS.md'), m8Doc(true), 'utf8')
    stageDoc(repoM9)
    const s9b = runM9(repoM9)
    assert(
      `M9b 点名行只在索引(正在被这枚提交写进仓库)→ 不得判 R4 红(实得 code=${s9b.code} reds=${s9b.reds.join('|')})`,
      s9b.code === 0 && s9b.reds.length === 0,
    )
    // ③ 落进 HEAD(同一内容,唯一变量只剩"是否已提交")
    commitDoc(repoM9, 'doc-m9-index-to-head')
    const s9c = runM9(repoM9)
    assert(
      `M9c 点名行已在 HEAD → 不得判 R4 红(实得 code=${s9c.code})`,
      s9c.code === 0 && s9c.reds.length === 0,
    )
    // ④ 只改工作区、不 add → 必须仍红(防"顺手读磁盘"的退化);再 add 即翻绿构成可逆对照
    const repoM9w = makeFixtureRepo(base, {
      files: { 'scripts/guardian-runner.mjs': m9Runner, 'AGENTS.md': m8Doc(false) },
    })
    writeFileSync(join(repoM9w, 'AGENTS.md'), m8Doc(true), 'utf8')
    const s9d = runM9(repoM9w)
    assert(
      `M9d 点名行只在工作区(未 add)→ 必须仍按 HEAD∪索引判红(证明未退化读工作区;实得 code=${s9d.code} reds=${s9d.reds.join('|')})`,
      s9d.code === 1 && s9d.reds.length === 1 && s9d.reds[0] === 'check-joined.mjs:red-r4',
    )
    stageDoc(repoM9w)
    const s9e = runM9(repoM9w)
    assert(
      `M9e 同一内容 add 进索引后即翻绿(可逆对照,证明 M9d 的红确由"未入索引"造成;实得 code=${s9e.code})`,
      s9e.code === 0 && s9e.reds.length === 0,
    )

    // 变异 10:并集口径是**双向生效**,不只是放宽 R4 —— 「撒谎点名行」只出现在索引里时,
    // R2 也必须立刻看得见(否则新登记的撒谎门在入库前那一枚提交永远判不到)。
    const repoM10 = makeFixtureRepo(base, { files: { 'AGENTS.md': m8Doc(true, false) } })
    const jM10a = runM9(repoM10)
    assert(
      `M10a 无撒谎行时 check-lying-r2 只落 R3 报数不判红(基线 reds=${jM10a.reds.join('|')})`,
      !jM10a.reds.some((x) => x.startsWith('check-lying-r2.mjs')) &&
        jM10a.reds.some((x) => x.startsWith('check-lying-r1.mjs')),
    )
    writeFileSync(join(repoM10, 'AGENTS.md'), m8Doc(true, true), 'utf8')
    stageDoc(repoM10)
    const jM10b = runM9(repoM10)
    assert(
      `M10b 撒谎点名行只在索引 → R2 必须同样判红(并集双向生效;实得 reds=${jM10b.reds.join('|')})`,
      jM10b.reds.includes('check-lying-r2.mjs:red-r2'),
    )

    // ── 2026-09-26 取材收口(门 118)的构造面证明 ──
    // R8 是本门唯一「--staged 档优先读**索引**」的读取点,拿它证明批量预取兑现了面口径:
    //   F1 索引内容 ≠ HEAD ⇒ --staged 档必须跟索引走(修复版进索引后坏形态不再判红);
    //   F2 反向对照 —— 同一输入在 HEAD 档必须给出 HEAD 的结论(缺了它,"跟索引走"可能只是恒真式);
    //   F3 只改磁盘不 add ⇒ --staged 仍按索引里的坏版判红(两面都不见工作区,防"顺手读磁盘"退化);
    //   F4 形状锁:层读取入口必须在位,旧的逐文件派生读正文不得复活。
    //  条目形态:`id:` 必须**独立成行**才会被 findMalformedTriggers 的 `/\n\s*id:'…'/` 认到
    //  (与 P28–P29 的 reg() 同形;第一版写成 `{ id: 'ff1', script: … }` 一行式,F2 直接 0 红 ——
    //   那正是"判据看不见夹具"型假绿,写在这里免得下一个人重踩)。
    const badR8Runner =
      "#!/usr/bin/env node\nconst GATES = [\n  { id: 1, script: 'check-wired.mjs' },\n  {\n    id: 'ff1',\n    script: 'check-lying-r1.mjs',\n    stagedTriggers: [],\n  },\n]\n"
    const goodR8Runner =
      "#!/usr/bin/env node\nconst GATES = [\n  { id: 1, script: 'check-wired.mjs' },\n  {\n    id: 'ff1',\n    script: 'check-lying-r1.mjs',\n  },\n]\n"
    const repoR8f = makeFixtureRepo(base, {
      files: { 'scripts/guardian-runner.mjs': badR8Runner },
    })
    const r8Count = (args) => {
      const r = runGateCli(args)
      const j = JSON.parse(r.out.slice(r.out.indexOf('{')))
      return (j.reds || []).filter((x) => x.status === 'red-r8').length
    }
    const fHead = r8Count([`--root=${repoR8f}`, '--json'])
    assert(
      `F2 取材反向对照:坏 stagedTriggers 已在 HEAD ⇒ HEAD 档必须给 HEAD 的结论(red-r8 应为 1,实得 ${fHead})`,
      fHead === 1,
    )
    writeFileSync(join(repoR8f, 'scripts', 'guardian-runner.mjs'), goodR8Runner, 'utf8')
    const fDiskOnly = r8Count([`--root=${repoR8f}`, '--staged', '--json'])
    assert(
      `F3 只改工作区(未 add)⇒ --staged 仍按索引里的坏版判红(取材没退化读磁盘;red-r8 应为 1,实得 ${fDiskOnly})`,
      fDiskOnly === 1,
    )
    git(['add', 'scripts/guardian-runner.mjs'], repoR8f, { quiet: true })
    const fStaged = r8Count([`--root=${repoR8f}`, '--staged', '--json'])
    assert(
      `F1 取材:索引内容 ≠ HEAD ⇒ --staged 档的 R8 必须跟索引走(修复版进索引后 red-r8 应为 0,实得 ${fStaged})`,
      fStaged === 0,
    )
    const selfSrc = readFileSync(join(__dirname, 'check-gate-wiring.mjs'), 'utf8')
    assert(
      'F4 形状锁:判定面 blob 经共用层一次 catBatch;旧的逐文件派生读正文形态不得复活(复活=fork 风暴+PATH 依赖)',
      /catBatch\(/.test(selfSrc) && !/git\(\['show'/.test(selfSrc),
    )

    // ── R10(票 G-409):文档点名 ↔ 实现侧存在 ────────────────────────────
    // 基线用 M8/M9 那套"全部真接线 + 全部已点名"的夹具(exit 0 且 reds=0),
    // 唯一变量 = 文档里那一行点的是谁、怎么点 —— 否则任何一支红都可能来自别的判据。
    const r10Read = (dir, extraArgs = []) => {
      const r = runGateCli([`--root=${dir}`, '--json', ...extraArgs])
      const j = JSON.parse(r.out.slice(r.out.indexOf('{')))
      return { code: r.code, j, d: j.docNamedAbsentR10 || {}, reds: (j.reds || []).map((x) => `${x.script}:${x.status}`) }
    }
    const ghostLine = '\n- 守门:`scripts/check-ghost-r10.mjs`(blocking,guardian 第 899 项)\n'
    const repoR10 = makeFixtureRepo(base, {
      files: { 'scripts/guardian-runner.mjs': m9Runner, 'AGENTS.md': m8Doc(true) + ghostLine },
    })
    const s10a = r10Read(repoR10)
    assert(
      `R10a 默认档:文档点名一道不存在的门 ⇒ 只报数(exit 0)且必须报名字与行号(实得 code=${s10a.code} gap=${JSON.stringify(s10a.d.gap || [])})`,
      s10a.code === 0 &&
        s10a.reds.length === 0 &&
        (s10a.d.gap || []).length === 1 &&
        s10a.d.gap[0].script === 'check-ghost-r10.mjs' &&
        s10a.d.gap[0].line > 0 &&
        s10a.d.gap[0].doc === 'AGENTS.md',
    )
    const s10b = r10Read(repoR10, ['--strict'])
    assert(
      `R10b 同一缺口在 --strict 档必须进退出码并点名 status(实得 code=${s10b.code} reds=${s10b.reds.join('|')})`,
      s10b.code === 1 && s10b.reds.length === 1 && s10b.reds[0] === 'check-ghost-r10.mjs:red-r10',
    )
    // 可逆对照:同一行改指**真实存在的门** ⇒ 两档都必须绿。
    // 少了这一支,R10a/R10b 的红就可能只是"文档多了一行"造成的别的判据在响。
    writeFileSync(join(repoR10, 'AGENTS.md'), m8Doc(true) + '\n- 已接线:`scripts/check-wired.mjs`(blocking)\n', 'utf8')
    git(['add', '-A'], repoR10, { quiet: true })
    git(
      ['-c', 'user.name=t', '-c', 'user.email=t@e', 'commit', '-q', '--no-verify', '-m', 'r10-real-name'],
      repoR10,
      { quiet: true },
    )
    const s10c = r10Read(repoR10, ['--strict'])
    assert(
      `R10c 同行改指真实存在的门 ⇒ 真缺口归零、strict 也绿(实得 gap=${JSON.stringify(s10c.d.gap || [])} code=${s10c.code})`,
      (s10c.d.gap || []).length === 0 && s10c.code === 0 && s10c.reds.length === 0,
    )
    // 叙述性边界(票面要求"判据边界要写清并可测"):同一个不存在的名字,同行没有接线断言词
    // ⇒ 落 narrative 而不是 gap;strict 也不得因此变红。
    const repoR10n = makeFixtureRepo(base, {
      files: {
        'scripts/guardian-runner.mjs': m9Runner,
        'AGENTS.md': m8Doc(true) + '\n可复用到:任何场景(如 `scripts/check-ghost-r10.mjs` 等)。\n',
      },
    })
    const s10d = r10Read(repoR10n, ['--strict'])
    assert(
      `R10d 叙述性提到(同行无接线断言)⇒ 落 narrative 不落 gap,strict 仍绿(实得 gap=${(s10d.d.gap || []).length} narr=${(s10d.d.narrative || []).length})`,
      (s10d.d.gap || []).length === 0 &&
        (s10d.d.narrative || []).length === 1 &&
        s10d.code === 0,
    )
    // 不重复计债:runner 有门而文档没点名 ⇒ 只归 R4;R10 的三态里**不得**出现同一枚门体
    // (它文件在面上)—— 这正是 R10 与 R4 的分工线。
    const repoR10r4 = makeFixtureRepo(base, {
      files: { 'scripts/guardian-runner.mjs': m9Runner, 'AGENTS.md': m8Doc(false) },
    })
    const s10e = r10Read(repoR10r4, ['--strict'])
    assert(
      `R10e "runner 有门而文档没点名"仍只归 R4:R10 三态不得含它(实得 reds=${s10e.reds.join('|')} gap=${JSON.stringify((s10e.d.gap || []).map((g) => g.script))})`,
      s10e.reds.includes('check-joined.mjs:red-r4') &&
        ![...(s10e.d.gap || []), ...(s10e.d.narrative || []), ...(s10e.d.exempt || [])].some(
          (g) => g.script === 'check-joined.mjs',
        ),
    )
    // 时序例外(与 R2/R4 的文档面例外同源):同一枚提交里"新立门 + 补点名行",门体在索引而不在 HEAD
    // ⇒ 不得判红;而**只写在工作树(未 add)**时仍必须判红 —— 那才是"注册与脚本必须同枚入库"那一型。
    const repoR10t = makeFixtureRepo(base, {
      files: { 'scripts/guardian-runner.mjs': m9Runner, 'AGENTS.md': m8Doc(true) + ghostLine },
    })
    writeFileSync(join(repoR10t, 'scripts', 'check-ghost-r10.mjs'), '#!/usr/bin/env node\n', 'utf8')
    const s10fDisk = r10Read(repoR10t, ['--strict'])
    assert(
      `R10f 门体只在工作树(未 git add)⇒ 仍判红:不得退化读磁盘(实得 code=${s10fDisk.code} reds=${s10fDisk.reds.join('|')})`,
      s10fDisk.code === 1 && s10fDisk.reds.includes('check-ghost-r10.mjs:red-r10'),
    )
    git(['add', 'scripts/check-ghost-r10.mjs'], repoR10t, { quiet: true })
    const s10g = r10Read(repoR10t, ['--strict'])
    assert(
      `R10g 门体进索引(与文档点名同一枚提交)⇒ 必须翻绿(时序例外;实得 code=${s10g.code} reds=${s10g.reds.join('|')})`,
      s10g.code === 0 && s10g.reds.length === 0 && (s10g.d.gap || []).length === 0,
    )
    // 编号维:只报数、永不判红;同一行若点了某个门体的名,必须回指它的真实 id。
    const repoR10i = makeFixtureRepo(base, {
      files: {
        'scripts/guardian-runner.mjs': m9Runner,
        'AGENTS.md':
          m8Doc(true) +
          // 三种"不该红"的编号写法必须一起放过:带字母后缀的 id(守门 13c)与围栏内的示例;
          // 而真·失踪编号若同一行点了门体的名,必须回指它在注册面上的真实 id(回指的前缀
          // 必须是 `scripts/` —— 裸词不算点名,见 N2)。
          '\n守门 13c 与本条无关。\n\n守门 777 说的其实是 `scripts/check-wired.mjs`(它挪过号了)。\n\n```\n守门 888\n```\n',
      },
    })
    const s10h = r10Read(repoR10i, ['--strict'])
    const staleIds = (s10h.d.staleIdMentions || []).map((x) => x.id)
    assert(
      `R10h 编号维只报数:899/777 类不在注册面的编号被点名但不进退出码;「守门 13c」不得被读成 13;围栏内不计数(实得 stale=${staleIds.join(',')} code=${s10h.code})`,
      s10h.code === 0 &&
        s10h.reds.length === 0 &&
        staleIds.includes('777') &&
        !staleIds.includes('13') &&
        !staleIds.includes('888') &&
        (s10h.d.staleIdMentions || []).find((x) => x.id === '777')?.actual === '1',
    )
    // 纯函数级反向锁(构造面,不依赖真仓瞬时状态):
    //   N1 台账分流(台账救"没接线",这里只按票面要求单列一组报数,不并桶)
    //   N2 无 `scripts/` 前缀的裸词不构成点名
    //   N3 双引号 id 必须与单引号同认(守门 134 的"双引号 id 对按单引号解析的判据隐身")
    const onlyGhost = [{ name: 'AGENTS.md', text: '- 守门:`scripts/check-gone.mjs`(blocking)\n' }]
    const withAllow = findDocNamedAbsentGates({
      docs: onlyGhost,
      hasPath: () => false,
      allowNames: new Set(['check-gone.mjs']),
    })
    assert(
      `N1 台账分流:同名同线,登记过 ⇒ 落 exempt,不并进 gap(实得 exempt=${withAllow.exempt.length} gap=${withAllow.gap.length})`,
      withAllow.exempt.length === 1 && withAllow.gap.length === 0 && withAllow.narrative.length === 0,
    )
    const bareWord = findDocNamedAbsentGates({
      docs: [{ name: 'AGENTS.md', text: '守门 check-gone.mjs 以前存在过\n' }],
      hasPath: () => false,
      allowNames: new Set(),
    })
    assert(
      `N2 裸词(无 scripts/ 前缀)不算点名,否则散文里的历史案例会满天假红(实得 named=${bareWord.named})`,
      bareWord.named === 0 && bareWord.gap.length === 0,
    )
    const dualQuote = parseRunnerRegistrations("const G = [\n  { id: '1', script: 'a.mjs' },\n  { id: \"42\", script: 'b.mjs' },\n]\n")
    assert(
      `N3 注册面解析必须同认单/双引号 id(实得 ids=${[...dualQuote.ids].join(',')} b 的 id=${(dualQuote.byScript.get('b.mjs') || []).join(',')})`,
      dualQuote.ids.has('42') && dualQuote.ids.has('1') && (dualQuote.byScript.get('b.mjs') || []).join('') === '42',
    )
    const fencedText =
      'a\n```\n- 守门:`scripts/check-x.mjs`(blocking)\n```\nb\n~~~\n- 守门:`scripts/check-y.mjs`(blocking)\n~~~\n- 守门:`scripts/check-z.mjs`(blocking)\n'
    const fenced = splitUnfencedLines(fencedText)
    const fencedGap = findDocNamedAbsentGates({
      docs: [{ name: 'AGENTS.md', text: fencedText }],
      hasPath: () => false,
      allowNames: new Set(),
    })
    assert(
      `N4 遮围栏:两种围栏标记(三反引号与波浪号)内的点名一律不算,而围栏外那道必须被点名并**保留原行号**(报名是判据的一部分;实得 gap=${JSON.stringify((fencedGap.gap || []).map((g) => `${g.script}@${g.line}`))} 行号在位=${fenced.some((l) => l.no === 9)})`,
      (fencedGap.gap || []).length === 1 &&
        fencedGap.gap[0].script === 'check-z.mjs' &&
        fencedGap.gap[0].line === 9 &&
        fencedGap.named === 1,
    )

    // ── R12(票 G-776/G-381):文档表 ↔ 代码注册表双向对账 ──
    // 端到端四件套:judged 全 0 / docOnly 默认报数+strict 红 / 变异还原复绿 / codeOnly 不并债 / 双侧失明不冒绿。
    // 夹具沿用 M9 的零红基线(runner 注册 + 文档点名全量),保证红只可能来自 R12 本维。
    const r12DocMd = (rows) =>
      '# UI 指南\n\n### 3.1 圆角角色表\n\n| 元素 | 圆角 | 角色键 | 场景 |\n| --- | --- | --- | --- |\n' +
      rows.join('\n') +
      '\n\n### 3.2 其他\n\n围栏内不算登记表:\n\n```\n| 假行 | 99px | `fence-only` | 演示 |\n```\n'
    const r12CodeJs = (roles, steps) =>
      'export const RADIUS_ROLES = {\n' +
      Object.entries(roles)
        .map(([k, v]) => `  '${k}': '${v}',`)
        .join('\n') +
      '\n}\n\nexport const RADIUS_STEPS = {\n' +
      Object.entries(steps)
        .map(([k, v]) => `  '${k}': ${v},`)
        .join('\n') +
      '\n}\n'
    const r12Read = (dir, extraArgs = []) => {
      const r = runGateCli([`--root=${dir}`, '--json', ...extraArgs])
      const j = JSON.parse(r.out.slice(r.out.indexOf('{')))
      return {
        code: r.code,
        j,
        d: j.radiusParityR12 || {},
        reds: (j.reds || []).map((x) => `${x.script}:${x.status}`),
      }
    }
    const r12Rows = ['| 控件 | 4px | `control` | 按钮 |', '| 卡片 | 8px | `card` | 列表 |']
    const r12Files = {
      'docs/UI_GUIDELINES.md': r12DocMd(r12Rows),
      'packages/design-tokens/src/radius.js': r12CodeJs({ control: 'sm', card: 'lg' }, { sm: 4, lg: 8 }),
    }
    const repoR12a = makeFixtureRepo(base, {
      files: { 'scripts/guardian-runner.mjs': m9Runner, 'AGENTS.md': m8Doc(true), ...r12Files },
    })
    const s12a = r12Read(repoR12a)
    assert(
      `R12a 两侧同值 ⇒ judged 且三态全 0、exit 0、取材面如实报、围栏行不吃(实得 code=${s12a.code} status=${s12a.d.status} docRoles=${s12a.d.docRoles} face=${s12a.d.docFace}/${s12a.d.codeFace} do=${(s12a.d.docOnly || []).length} co=${(s12a.d.codeOnly || []).length} px=${(s12a.d.pxMismatch || []).length})`,
      s12a.code === 0 &&
        s12a.d.status === 'judged' &&
        s12a.d.docRoles === 2 &&
        (s12a.d.docOnly || []).length === 0 &&
        (s12a.d.codeOnly || []).length === 0 &&
        (s12a.d.pxMismatch || []).length === 0 &&
        s12a.d.docFace === 'HEAD(索引同内容)' &&
        s12a.d.codeFace === 'HEAD(索引同内容)',
    )
    const repoR12b = makeFixtureRepo(base, {
      files: {
        'scripts/guardian-runner.mjs': m9Runner,
        'AGENTS.md': m8Doc(true),
        ...r12Files,
        'docs/UI_GUIDELINES.md': r12DocMd([...r12Rows, '| 弹层 | 6px | `ghost-role` | 浮层 |']),
      },
    })
    const s12b = r12Read(repoR12b)
    assert(
      `R12b 默认档:文档多列一个 ghost-role ⇒ 只报数不判红,docOnly 恰 1(实得 code=${s12b.code} docOnly=${JSON.stringify(s12b.d.docOnly)})`,
      s12b.code === 0 &&
        s12b.reds.length === 0 &&
        (s12b.d.docOnly || []).length === 1 &&
        (s12b.d.docOnly || [])[0]?.role === 'ghost-role' &&
        (s12b.d.docOnly || [])[0]?.px === 6,
    )
    const s12bS = r12Read(repoR12b, ['--strict'])
    assert(
      `R12bS strict:同一缺口 ⇒ red-r12 进退出码(实得 code=${s12bS.code} reds=${s12bS.reds.join('|')})`,
      s12bS.code === 1 && s12bS.reds.includes("(§3.1 角色 'ghost-role'):red-r12"),
    )
    // 变异自证(与 M8 同型):改回原文 + git add ⇒ strict 必须复绿。只证"会红"不证"红是因为它"不算数。
    writeFileSync(join(repoR12b, 'docs', 'UI_GUIDELINES.md'), r12DocMd(r12Rows), 'utf8')
    git(['add', 'docs/UI_GUIDELINES.md'], repoR12b, { quiet: true })
    const s12c = r12Read(repoR12b, ['--strict'])
    assert(
      `R12c 变异还原(改回+git add)⇒ strict 复绿(实得 code=${s12c.code} reds=${s12c.reds.join('|')} docOnly=${(s12c.d.docOnly || []).length})`,
      s12c.code === 0 && s12c.reds.length === 0 && (s12c.d.docOnly || []).length === 0,
    )
    const repoR12d = makeFixtureRepo(base, {
      files: {
        'scripts/guardian-runner.mjs': m9Runner,
        'AGENTS.md': m8Doc(true),
        ...r12Files,
        // 文档 control=4px,代码 sm=2 ⇒ 同角色不同值(px 不符是独立于 docOnly 的桶)
        'packages/design-tokens/src/radius.js': r12CodeJs({ control: 'sm', card: 'lg' }, { sm: 2, lg: 8 }),
      },
    })
    const s12dS = r12Read(repoR12d, ['--strict'])
    assert(
      `R12d px 不符 ⇒ strict 判红且不并入 docOnly 桶(实得 code=${s12dS.code} reds=${s12dS.reds.join('|')} px=${JSON.stringify(s12dS.d.pxMismatch)})`,
      s12dS.code === 1 &&
        s12dS.reds.includes("(§3.1 角色 'control'):red-r12") &&
        (s12dS.d.pxMismatch || []).length === 1 &&
        (s12dS.d.pxMismatch || [])[0]?.docPx === 4 &&
        (s12dS.d.pxMismatch || [])[0]?.codePx === 2 &&
        (s12dS.d.pxMismatch || [])[0]?.step === 'sm' &&
        (s12dS.d.docOnly || []).length === 0,
    )
    const repoR12e = makeFixtureRepo(base, {
      files: {
        'scripts/guardian-runner.mjs': m9Runner,
        'AGENTS.md': m8Doc(true),
        ...r12Files,
        // 代码多一个文档没列的 panel ⇒ 只落 codeOnly 报数,strict 仍绿(该方向归 R4 语义,本维不并债)
        'packages/design-tokens/src/radius.js': r12CodeJs(
          { control: 'sm', card: 'lg', panel: 'xl' },
          { sm: 4, lg: 8, xl: 12 },
        ),
      },
    })
    const s12eS = r12Read(repoR12e, ['--strict'])
    assert(
      `R12e 代码有文档没列 ⇒ 只落 codeOnly 报数,strict 仍绿(实得 code=${s12eS.code} reds=${s12eS.reds.join('|')} codeOnly=${JSON.stringify(s12eS.d.codeOnly)})`,
      s12eS.code === 0 &&
        s12eS.reds.length === 0 &&
        (s12eS.d.codeOnly || []).length === 1 &&
        (s12eS.d.codeOnly || [])[0]?.role === 'panel',
    )
    const repoR12f = makeFixtureRepo(base, {
      files: {
        'scripts/guardian-runner.mjs': m9Runner,
        'AGENTS.md': m8Doc(true),
        ...r12Files,
        'docs/UI_GUIDELINES.md': '# UI 指南\n\n正文,没有 3.1 小节。\n',
      },
    })
    const s12f = r12Read(repoR12f)
    assert(
      `R12f 文档侧枚举为空 ⇒ 未判定不冒绿不冒红(实得 code=${s12f.code} status=${s12f.d.status} why=${s12f.d.why})`,
      s12f.code === 0 && s12f.d.status === 'undetermined' && String(s12f.d.why || '').includes('0 行'),
    )
    const repoR12g = makeFixtureRepo(base, {
      files: {
        'scripts/guardian-runner.mjs': m9Runner,
        'AGENTS.md': m8Doc(true),
        ...r12Files,
        'packages/design-tokens/src/radius.js': 'export const OTHER = 1\n',
      },
    })
    const s12g = r12Read(repoR12g)
    assert(
      `R12g 代码侧解析不到 RADIUS_ROLES ⇒ 未判定不冒绿不冒红(实得 code=${s12g.code} status=${s12g.d.status} why=${s12g.d.why})`,
      s12g.code === 0 &&
        s12g.d.status === 'undetermined' &&
        String(s12g.d.why || '').includes('RADIUS_ROLES'),
    )

    // ── R13(注册条目被合并):2026-10-19 实测自造事故的门 —— 插号器把门 224 的字段插进了
    // 并发会话刚立的门 225 对象里 ⇒ 225 从落地到被发现一条都没跑过,而这道对账全程 RC=0。
    // 双向用例:真坏状态必须抓到(有牙),修好后的形态必须为 0(否则就是新造的恒红门)。
    const r13Clean =
      "#!/usr/bin/env node\nconst GATES = [\n  { id: '225', script: 'check-a.mjs', mode: 'warn' },\n  { id: '224', script: 'check-b.mjs', mode: 'blocking' },\n]\n"
    const r13Merged =
      "#!/usr/bin/env node\nconst GATES = [\n  { id: '225', script: 'check-a.mjs', mode: 'warn', id: '224', script: 'check-b.mjs', mode: 'blocking' },\n]\n"
    assert(
      'R13a 两条独立条目 ⇒ 0 命中(修好后的形态不许误报)',
      JSON.stringify(findMergedEntries(r13Clean)) === '[]',
    )
    const r13m = findMergedEntries(r13Merged)
    assert(
      `R13b 一条对象里两个 id + 两个 script ⇒ 恰 1 命中且点名两枚 id(实得 ${JSON.stringify(r13m)})`,
      r13m.length === 1 &&
        [...r13m[0].ids].sort().join(',') === '224,225' &&
        r13m[0].scripts.join(',') === 'check-a.mjs,check-b.mjs',
    )
    assert(
      'R13c R5 对这一型全盲(撞号判据看不见合并)⇒ 两维不可互替(实得 dupIds=' +
        JSON.stringify(findDuplicateIds(r13Merged)) +
        ` merged=${r13m.length})`,
      findDuplicateIds(r13Merged).length === 0 && r13m.length === 1,
    )
    assert(
      'R13d id 字面量计数在两形态下完全相等 ⇒ 按"条目数/id 数"对账的尺子结构上抓不到(实得 ' +
        `${idsOfRegistry(r13Clean).length}=${idsOfRegistry(r13Merged).length})`,
      idsOfRegistry(r13Clean).length === idsOfRegistry(r13Merged).length &&
        idsOfRegistry(r13Merged).length === 2,
    )
    assert(
      'R13e 注释里的示例对象不算登记(剥注释口径与 R5 同源)',
      findMergedEntries(
        "// { id: '1', script: 'x' },\n// { id: '2', script: 'y' },\nconst G = [{ id: '3', script: 'z' }]\n",
      ).length === 0,
    )
    assert(
      'R13f 变异还原:合并体里删掉第二个 id ⇒ 只剩"两个 script"仍须抓到(不靠单维)',
      findMergedEntries(
        r13Merged.replace(/id: '224', /, ''),
      ).length === 1,
    )
    assert(
      'R13i 数字裸值 id 同样是登记形态 ⇒ 不得只认引号(本门基线夹具就是这个形态)',
      findMergedEntries(
        "#!/usr/bin/env node\nconst GATES = [\n  { id: 1, script: 'check-a.mjs', id: 2, script: 'check-b.mjs' },\n]\n",
      ).length === 1,
    )
    // 变体(同型):插号器少写一个闭合 `},` ⇒ 内层对象整个嵌进外层。旧扫描法在这里会把包围括号
    // 认成内层那个,于是"外层两个 id"被算成"内层一个 id"而静默放过。两种形态都必须抓到。
    const r13Nested =
      "#!/usr/bin/env node\nconst GATES = [\n  { id: '225', script: 'a.mjs', {\n    id: '224', script: 'b.mjs',\n  } },\n  { id: '1', script: 'c.mjs' },\n]\n"
    assert(
      `R13j 嵌套合并(缺一个闭合)⇒ 同样恰 1 命中且点名两枚 id(实得 ${JSON.stringify(findMergedEntries(r13Nested))})`,
      (() => {
        const m = findMergedEntries(r13Nested)
        return m.length === 1 && [...m[0].ids].sort().join(',') === '224,225'
      })(),
    )
    assert(
      'R13k 内层对象被外层已报区间覆盖时不得重复报同一处(否则一枚合并报成两红,而真源只认一处)',
      (() => {
        const flat = findMergedEntries(r13Merged)
        const nested = findMergedEntries(r13Nested)
        return flat.length === 1 && nested.length === 1
      })(),
    )
    // 端到端:坏注册表进真判定链必须落 red-r13 并翻退出码;把索引改成两条独立条目后必须复绿
    // (--staged 吃索引面 = 造出合并的那枚提交当场就被拦,而不是等下一次提交才响)。
    const repoR13 = makeFixtureRepo(base, {
      files: {
        'scripts/guardian-runner.mjs':
          "#!/usr/bin/env node\nconst GATES = [\n  { id: 1, script: 'check-wired.mjs', id: 2, script: 'check-ci-only.mjs' },\n]\n",
      },
    })
    const r13cli = runGateCli([`--root=${repoR13}`, '--json'])
    const r13e2e = JSON.parse(r13cli.out.slice(r13cli.out.indexOf('{')))
    const r13Reds = r13e2e.reds.filter((x) => x.status === 'red-r13')
    assert(
      `R13g 端到端:HEAD 面合并条目 ⇒ red-r13 进判红集且带面名(实得 code=${r13cli.code} reds=${JSON.stringify(r13Reds.map((x) => x.script))})`,
      r13cli.code === 1 &&
        r13Reds.length === 1 &&
        r13Reds[0].script === 'check-wired.mjs + check-ci-only.mjs' &&
        r13Reds[0].reason.includes('HEAD面'),
    )
    writeFileSync(
      join(repoR13, 'scripts', 'guardian-runner.mjs'),
      "#!/usr/bin/env node\nconst GATES = [\n  { id: 1, script: 'check-wired.mjs' },\n  { id: 2, script: 'check-ci-only.mjs' },\n]\n",
      'utf8',
    )
    git(['add', 'scripts/guardian-runner.mjs'], repoR13, { quiet: true })
    const r13Staged = runGateCli([`--root=${repoR13}`, '--staged', '--json'])
    const j13Staged = JSON.parse(r13Staged.out.slice(r13Staged.out.indexOf('{')))
    assert(
      `R13h 取材面纪律:--staged 读索引 ⇒ 修复本枚自己不会被自己刚上线的判据挡住(实得 red-r13=${j13Staged.reds.filter((x) => x.status === 'red-r13').length})`,
      j13Staged.reds.filter((x) => x.status === 'red-r13').length === 0,
    )


  } catch (e) {
    assert(`EX 端到端异常: ${e && e.message}`, false)
  } finally {
    try {
      rmScratch(base)
    } catch {
      /* Windows 偶发句柄占用:临时目录自清 */
    }
  }

  // 消费点:求值只发生在这里(共用出口的报告函数,仍处 finally 清理之后但结论已全部登记)。
  const { fail, cases } = report()
  for (const c of cases)
    console.log(`${c.pass ? '  ok' : '  FAIL'} ${c.name}${!c.pass && c.got !== 'false' ? ` — ${c.got}` : ''}`)
  console.log(
    `\n自检 ${cases.length} 例:${cases.length - fail} 通过 / ${fail} 失败`,
  )
  return fail === 0 ? 0 : 1
}

const isDirectRun = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href

if (isDirectRun) {
  main()
    .then((code) => {
      // 必须显式传播退出码:异步 main() 自然返回时 Node 一律按 0 收工(自检 E1 抓出的真缺陷)
      process.exitCode = typeof code === 'number' ? code : 0
    })
    .catch((e) => {
      console.error(`❌ ${e?.message ?? e}\n${e?.stack ?? ''}`)
      process.exit(2)
    })
}

export const __test__ = {
  WIRING_POINTS,
  GATE_FILE_RE,
  // 2026-11-10 多模式分片:镜像测试直接 import 判据,不得另抄一份切分/合并/归属口径(§22c)
  GREP_PATTERN_SHARD_SIZE,
  shardPatterns,
  mergeGrepShardResults,
  assignGrepHitsToPoints,
  idsOfRegistry,
  HEADER_CLAIM_PATTERNS,
  CLAIM_NEGATION_RE,
  isNegatedWiringSentence,
  // §22c:R1/R2 共用否定判据的**形状锁**只许一份(自检 N7 与镜像测试 T26 同取这两个出口)
  R1_NEGATION_CALL_SHAPE_RE,
  R2_NEGATION_CALL_SHAPE_RE,
  WIRING_VERB_RE,
  NEGATOR_RE,
  ARCHIVE_RE,
  AGENTS_CLAIM_RE,
  AGENTS_SENTENCE_SPLIT_RE,
  SELF_EXEMPT_SCRIPT,
  stripJsComments,
  findDuplicateIds,
  filterGatePaths,
  // R3 扩面(2026-11-05):登记面枚举与 §0.7 腐烂支都是纯函数,镜像测试按 §22c 直接 import,
  // 不得在测试里再抄一份 ls-tree 过滤/路径正则。
  filterR3FacePaths,
  findR3RegisterRot,
  summarizeR3Register,
  validateR3Register,
  localToday,
  extractHeaderRegion,
  extractHeaderClaims,
  claimWindow,
  buildTemplateMatchers,
  gateMatchesTemplates,
  parseGrepHits,
  combineDocSources,
  splitAgentClauses,
  findAgentsClaims,
  // R2 扩面(2026-11-05):跨文档声称收集 + 被审文档面常量;自检/镜像测试直接 import 同一出口
  collectR2Claims,
  R2_DOC_PATHS,
  classifyGate,
  findRevocableExemptions,
  findStaleExemptions,
  validateAllowlist,
  makeFixtureRepo,
  // 2026-09-26 取材收口:token 提取与批量预取共用这一支,镜像测试要能直接拿到(§22c)
  dispatcherToken,
  // R8:红条件委托给 lib,镜像测试要能直接拿到这三个出口构造正反例(§22c)
  findMalformedTriggers,
  findAbsentGateScripts,
  // R13(注册条目被合并):判据是纯函数,镜像测试按 §22c 直接 import,不得另写一份扫描
  findMergedEntries,
  // R11(G-665):解析与旗标/目录常量,镜像测试直接 import 判据(§22c,不另写一份)
  parseBaselineUpdateHits,
  R11_BASELINE_FLAG,
  R11_CI_DIR,
  parseTriggersLiteral,
  normalizeTriggers,
  // R4 与 R10 的互补性由镜像测试在同一份夹具上双向判(§22c:测试必须 import 判据,不得另写一份)
  findUndocumentedGates,
  // R10(票 G-409):三态分流与编号回指都由纯函数承担,镜像测试按 §22c 直接 import 判据,
  // **不得**在测试里再抄一份词表/正则(那正是"镜像常量漂移"的老病)。
  DOC_NAMED_GATE_RE,
  DOC_NAMED_ID_RE,
  R10_WIRING_ASSERTION_RE,
  FENCE_RE,
  splitUnfencedLines,
  findDocNamedAbsentGates,
  findStaleIdMentions,
  parseRunnerRegistrations,
  R12_DOC_REL,
  R12_CODE_REL,
  parseRadiusRoleDocTable,
  parseRadiusRoleRegistry,
  compareRadiusRoleRegistries,
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
