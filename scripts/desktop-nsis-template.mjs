#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/* eslint-disable no-console -- 模板生成/校验脚本为 CLI 工具,需 console 输出诊断信息 */
// 桌面端 NSIS 安装器模板:生成 / 漂移校验。
//
// 背景:Tauri v2 的 nsis.installerHooks 只暴露 PREINSTALL/POSTINSTALL/PREUNINSTALL/POSTUNINSTALL
// 四个宏,全部在 Section 内执行 —— 改不了安装向导的页面结构。
// 唯一官方接管方式是 bundle.windows.nsis.template 整体替换模板。因此本仓库维护一份
// "上游模板 + IHUI 补丁集"的副本,并由本脚本保证两者不漂移。
//
// IHUI 补丁集(见下方 PATCHES,依序应用):
//   P0 默认安装目录      .onInit 内,固定盘探测的软件归集目录策略(优先 D:\software,否则首个固定盘上已存在的 \software 目录,兜底 %LOCALAPPDATA%\Programs);末尾 RestorePreviousInstallLocation 保证重装沿用旧位置
//   P1 欢迎页            → Page custom IHUIWelcomePage IHUIWelcomeLeave(品牌深色页)
//   P2 目录页            → Page custom IHUIDirPage IHUIDirLeave(品牌深色页)
//   P3 安装页            → SHOW/LEAVE 回调(深色化 + 进度条品牌重着色)
//   P4 完成页            → Page custom IHUIFinishPage IHUIFinishLeave
//                          (MUI_FINISHPAGE_* 移除;快捷方式/启动逻辑移入 IHUIOnFinish/IHUIOnLaunch)
//   P5 重装/升级确认页    → PageReinstall 内插 IHUI_REINSTALLTHEME 主题宏
//   P6 .onInit 开屏      → 尾部插 IHUI_INITSPLASH(AdvSplash 多帧品牌动画 + 资产预解压)
//   P7 安装页进度埋点   → Install Section 9 个真实步骤插 IHUI_PROGRESS(百分比 + 自绘品牌进度条 + 阶段文案)
//   页面/宏/函数实现全部在 windows/ihui-ui.nsi,经 hooks.nsi include 接线。
//
// 用法:
//   node scripts/desktop-nsis-template.mjs --check   # 校验仓库模板 == 上游模板 + IHUI 补丁(不一致 exit 1)
//   node scripts/desktop-nsis-template.mjs --write   # 从当前 Tauri CLI 重新生成仓库模板
//   node scripts/desktop-nsis-template.mjs --emit-patches # 把仓库文件里未登记的 IHUI 手改导出成侧车补丁(改完 installer.nsi 必跑)
//
// 触发时机:升级 Tauri CLI 后必须跑一次 --check;不一致则看 diff 决定是否 --write。

import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { pathToFileURL } from 'node:url'
import { requireWorktreeFace } from './lib/face-reader.mjs'

// 判面统一入口(守门 312 R1):本脚本在模块顶层就跑判据,所以这里单独判一次直跑;
// 被测试 import 时 argv[1] 是测试文件,整段跳过,不会误 exit。
const __faceDirectRun = Boolean(process.argv[1]) && import.meta.url === pathToFileURL(process.argv[1]).href
if (__faceDirectRun) requireWorktreeFace()


const HERE = dirname(fileURLToPath(import.meta.url))
const ROOT = resolve(HERE, '..')
const TARGET = join(ROOT, 'apps/desktop/src-tauri/windows/installer.nsi')

// 目标模板头部:标注来源与定制范围。--check 时连同上游正文一起参与比对。
const HEADER = [
  '; ⚠️ 本文件是 Tauri v2 NSIS 安装器模板的定制副本,上游版权归 tauri-apps/tauri(MIT / Apache-2.0)。',
  '; 来源:tauri-bundler · crates/tauri-bundler/src/bundle/windows/nsis/installer.nsi(tauri-cli 内置,include_str!)',
  ';',
  '; IHUI 定制范围(补丁集 P0-P7,由 scripts/desktop-nsis-template.mjs 维护,其余与上游逐字节一致):',
  ';   P0 .onInit 默认安装目录:固定盘探测(优先 D:\\software\\${PRODUCTNAME},否则取首个固定盘上已存在的 \\software 目录,再兜底 %LOCALAPPDATA%\\Programs),不写死盘符。',
  ';      上游紧跟其后的 Call RestorePreviousInstallLocation 原样保留,',
  ';      因此"已装过则沿用既有安装位置"(重装不产生第二份安装、/UPDATE 静默升级回原位置)的语义不变。',
  ';      目的是让安装向导"选择安装位置"页的首屏默认值即为该路径。',
  ';   P1-P4,P6 安装向导全面品牌化(无边框深色窗口/每页满幅品牌位图/位图按钮/进度条重着色/',
  ';      AdvSplash 多帧开屏),实现见 windows/ihui-ui.nsi(经 hooks.nsi include 接线)。',
  ';   P5 重装/升级确认页深色主题宏。',
  ';   P7 Install Section 进度埋点:9 个真实步骤各报一次 IHUI_PROGRESS(百分比 + 品牌进度条 + 阶段文案)。',
  ';',
  '; ⚠️ 升级 Tauri CLI 后必须执行:node scripts/desktop-nsis-template.mjs --check',
  ';   禁止手工编辑本文件的非定制段落;要改定制逻辑请改本脚本内的常量后重新 --write。',
  '',
  '',
].join('\n')

// ---- P0:默认安装目录(上游片段 → IHUI 片段) ----
const P0_UPSTREAM = [
  '    ; Set default install location',
  '    !if "${INSTALLMODE}" == "perMachine"',
  '      ${If} ${RunningX64}',
  '        !if "${ARCH}" == "x64"',
  '          StrCpy $INSTDIR "$PROGRAMFILES64\\${PRODUCTNAME}"',
  '        !else if "${ARCH}" == "arm64"',
  '          StrCpy $INSTDIR "$PROGRAMFILES64\\${PRODUCTNAME}"',
  '        !else',
  '          StrCpy $INSTDIR "$PROGRAMFILES\\${PRODUCTNAME}"',
  '        !endif',
  '      ${Else}',
  '        StrCpy $INSTDIR "$PROGRAMFILES\\${PRODUCTNAME}"',
  '      ${EndIf}',
  '    !else if "${INSTALLMODE}" == "currentUser"',
  '      StrCpy $INSTDIR "$LOCALAPPDATA\\${PRODUCTNAME}"',
  '    !endif',
  '',
  '    Call RestorePreviousInstallLocation',
].join('\n')

// 设计原则:只替换「默认目录的推导方式」,其余与上游逐字一致 —— 尤其是末尾那句
// 无条件的 Call RestorePreviousInstallLocation 必须原样保留,它承担两个职责:
//   ① 已安装过 → 沿用既有安装位置(重装不产生第二份安装);
//   ② /UPDATE 静默升级 → 回到原位置。
// 注册表无记录时该函数不改动 $INSTDIR(ReadRegStr 得空串则跳过),故全新机器上走下面的归集目录策略。
// 2026-11-22:不再写死盘符。原实现固定 D:\智汇AI,无 D 盘的机器上(尤其静默安装)会把 $INSTDIR
// 指到不存在的卷,Install Section 的 CreateDirectory 直接失败 —— 盘符是机器事实,不能进安装包。
const P0_IHUI = [
  '    ; ==== IHUI 定制:默认安装目录(向导首屏即生效)====',
  '    ; 上游按 INSTALLMODE 推导(currentUser → %LOCALAPPDATA%,perMachine → %PROGRAMFILES%);',
  '    ; 这里改为「软件归集目录」策略,盘符不写死:',
  '    ;   ① D: 是固定盘 → D:\\software\\${PRODUCTNAME}(与团队既有归集目录一致,不落盘根);',
  '    ;   ② 否则遍历 C:..Z:,取第一个固定盘上已存在的 \\software 目录;',
  '    ;   ③ 都没有 → %LOCALAPPDATA%\\Programs\\${PRODUCTNAME}(上游 currentUser 语义,必可写、无需提权)。',
  '    ; 盘型判定用 kernel32::GetDriveTypeW(3 = DRIVE_FIXED),天然排除光驱 / U 盘 / 网络盘。',
  '    ; 目录存在性用 ${FileExists} "<dir>\\*.*" 判定(NSIS v3.11 真机探针四例实测):非空目录、',
  '    ; 空目录均返回 true —— 用户新建的空归集目录能被正确选中;路径不存在返回 false;同一路径',
  '    ; 被同名普通文件占用时返回 false。与 GetFileAttributesW 按目录属性判定的结论完全一致,',
  '    ; 故不需要为此改判定代码。将来若改用 kernel32::GetFileAttributesW 取属性:无效返回值',
  '    ; 必须用 `!= -1` 排除(本机真机探针实测 `!= 0xFFFFFFFF` 会把不存在路径误判为有效),',
  '    ; 再 IntOp $R3 $R3 & 0x10 判 FILE_ATTRIBUTE_DIRECTORY,同时排除同名普通文件。',
  '    ; 赋值发生在 .onInit,目录页 EDIT 框运行期读 $INSTDIR(windows/ihui-ui.nsi 的 IHUIDirPage),',
  '    ; 所以向导首屏显示的是这条动态路径,不是烧死在位图里的静态文案。',
  '    StrCpy $INSTDIR ""',
  '    System::Call \'kernel32::GetDriveTypeW(w "D:\\") i .R0\'',
  '    ${If} $R0 == 3',
  '      StrCpy $INSTDIR `D:\\software\\${PRODUCTNAME}`',
  '    ${Else}',
  '      StrCpy $1 67',
  '      ${Do}',
  '        ${If} $1 > 90',
  '          ${ExitDo}',
  '        ${EndIf}',
  '        IntFmt $R1 "%c" $1',
  '        System::Call \'kernel32::GetDriveTypeW(w "$R1:\\") i .R2\'',
  '        ${If} $R2 == 3',
  '          ${If} ${FileExists} "$R1:\\software\\*.*"',
  '            StrCpy $INSTDIR `$R1:\\software\\${PRODUCTNAME}`',
  '            ${ExitDo}',
  '          ${EndIf}',
  '        ${EndIf}',
  '        IntOp $1 $1 + 1',
  '      ${Loop}',
  '    ${EndIf}',
  '    ${If} "$INSTDIR" == ""',
  '      StrCpy $INSTDIR "$LOCALAPPDATA\\Programs\\${PRODUCTNAME}"',
  '    ${EndIf}',
  '',
  '    Call RestorePreviousInstallLocation',
  '    ; ==== IHUI 定制结束 ====',
].join('\n')

// ---- P1:欢迎页 → IHUI 自定义品牌页 ----
const P1_UPSTREAM = [
  '; 1. Welcome Page',
  '!define MUI_PAGE_CUSTOMFUNCTION_PRE SkipIfPassive',
  '!insertmacro MUI_PAGE_WELCOME',
].join('\n')
const P1_IHUI = [
  '; 1. Welcome Page(IHUI 自定义品牌页,见 windows/ihui-ui.nsi;passive/静默在页内 Abort 跳过)',
  'Page custom IHUIWelcomePage IHUIWelcomeLeave',
].join('\n')

// ---- P2:目录页 → IHUI 自定义品牌页 ----
const P2_UPSTREAM = [
  '; 5. Choose install directory page',
  '!define MUI_PAGE_CUSTOMFUNCTION_PRE SkipIfPassive',
  '!insertmacro MUI_PAGE_DIRECTORY',
].join('\n')
const P2_IHUI = [
  '; 5. Choose install directory page(IHUI 自定义品牌页,见 windows/ihui-ui.nsi)',
  'Page custom IHUIDirPage IHUIDirLeave',
].join('\n')

// ---- P3:安装页 SHOW/LEAVE 回调(深色化 + 进度条重着色) ----
const P3_UPSTREAM = ['; 7. Installation page', '!insertmacro MUI_PAGE_INSTFILES'].join('\n')
const P3_IHUI = [
  '; 7. Installation page(IHUI 深色化:SHOW/LEAVE 回调见 windows/ihui-ui.nsi)',
  '!define MUI_PAGE_CUSTOMFUNCTION_SHOW IHUIInstShow',
  '!define MUI_PAGE_CUSTOMFUNCTION_LEAVE IHUIInstLeave',
  '!insertmacro MUI_PAGE_INSTFILES',
].join('\n')

// ---- P4:完成页 → IHUI 自定义品牌页 ----
const P4_UPSTREAM = [
  '; 8. Finish page',
  ';',
  "; Don't auto jump to finish page after installation page,",
  '; because the installation page has useful info that can be used debug any issues with the installer.',
  '!define MUI_FINISHPAGE_NOAUTOCLOSE',
  '; Use show readme button in the finish page as a button create a desktop shortcut',
  '!define MUI_FINISHPAGE_SHOWREADME',
  '!define MUI_FINISHPAGE_SHOWREADME_TEXT "$(createDesktop)"',
  '!define MUI_FINISHPAGE_SHOWREADME_FUNCTION CreateOrUpdateDesktopShortcut',
  '; Show run app after installation.',
  '!define MUI_FINISHPAGE_RUN',
  '!define MUI_FINISHPAGE_RUN_FUNCTION RunMainBinary',
  '!define MUI_PAGE_CUSTOMFUNCTION_PRE SkipIfPassive',
  '!insertmacro MUI_PAGE_FINISH',
].join('\n')
const P4_IHUI = [
  '; 8. Finish page(IHUI 自定义品牌页,见 windows/ihui-ui.nsi)',
  '; 上游 MUI_FINISHPAGE_* 已移除:instfiles 完成后自动进入品牌完成页;',
  '; 快捷方式创建/启动应用逻辑移入 IHUIOnFinish/IHUIOnLaunch(Call 模板函数,语义不变)。',
  'Page custom IHUIFinishPage IHUIFinishLeave',
].join('\n')

// ---- P5:重装/升级确认页深色主题 ----
const P5_UPSTREAM = ['    ${NSD_SetFocus} $R2', '    nsDialogs::Show', '  ${EndIf}'].join('\n')
const P5_IHUI = [
  '    ${NSD_SetFocus} $R2',
  '    ; IHUI:重装/升级确认页深色主题(只读 $R1/$R2/$R3/$R4,见 windows/ihui-ui.nsi)',
  '    !insertmacro IHUI_REINSTALLTHEME',
  '    nsDialogs::Show',
  '  ${EndIf}',
].join('\n')

// ---- P6:.onInit 尾部开屏动画(衔接 P0 补丁产物) ----
const P6_UPSTREAM = [
  '    ; ==== IHUI 定制结束 ====',
  '  ${EndIf}',
  '',
  '',
  '  !if "${INSTALLMODE}" == "both"',
].join('\n')
const P6_IHUI = [
  '    ; ==== IHUI 定制结束 ====',
  '  ${EndIf}',
  '',
  '  ; IHUI:多帧品牌开屏动画 + 页面资产预解压(passive/静默/升级模式跳过,见 windows/ihui-ui.nsi)',
  '  !insertmacro IHUI_INITSPLASH',
  '',
  '  !if "${INSTALLMODE}" == "both"',
].join('\n')

// ---- P7:Install Section 进度埋点(安装页百分比 + 自绘品牌进度条) ----
// 为什么必须改 Section 正文:安装页是 NSIS 原生 instfiles 页,拿不到任何定时器 ——
//   实测(.ihui-agent/tmp/installer-timer-probe)Section 执行期间 ${NSD_CreateTimer}
//   派发次数为 0;System 插件回调按官方文档判死("a callback can only be called",
//   "while calling another function")。百分比无法轮询原生进度条,唯一可靠通路是
//   Section 跑到哪一步就报到哪一步。宏实现见 windows/ihui-ui.nsi 的 IHUI_PROGRESS:
//   同一份数值同时驱动自绘品牌条宽度 / 百分比大字 / 阶段文案,三者永远一致。
// 锚点数量按"Section 里真实的工作单元"给足(2026-09-23 用户反馈"一跳一跳不像匀速"):
// 结构上补间动画做不到(见上),所以能做的就是把每一段真实步骤都报出来 ——
// 9 个锚点把最大跨步从 25% 压到 ~10%,观感上就是"连续爬"而不是"跳台阶"。
// 每个锚点行在上游正文里各只出现一次(grep -Fc 已校验;故意避开
// `; Copy main executable` / `CheckIfAppIsRunning` 这类**安装与卸载两段都有**的行)。
// ⚠️ 这里的百分比集合必须与 scripts/desktop-installer-assets.mjs 的 PB_TICKS /
//    sceneUninstfiles(meterTrack([...])) 一一对应 —— 轨道刻度就是锚点的位置。
const P7_POINTS = [
  ['  File "${MAINBINARYSRCPATH}"', 12, '正在复制主程序'],
  ['  ; Copy resources', 34, '正在写入运行资源'],
  ['  ; Copy external binaries', 52, '正在写入外部组件'],
  ['  ; Create file associations', 64, '正在登记文件关联'],
  ['  ; Register deep links', 72, '正在登记深度链接'],
  ['  ; Create uninstaller', 80, '正在生成卸载程序'],
  ['  ; Save $INSTDIR in registry for future installations', 88, '正在登记安装位置'],
  ['  ${GetSize} "$INSTDIR" "/M=uninstall.exe /S=0K /G=0" $0 $1 $2', 93, '正在统计占用'],
  ['  ; Create start menu shortcut', 97, '正在创建快捷方式'],
]

// 补丁集:name 用于诊断输出;apply 时严格断言锚点存在。
const PATCHES = [
  { name: 'P0 默认安装目录', upstream: P0_UPSTREAM, ihui: P0_IHUI },
  { name: 'P1 欢迎页', upstream: P1_UPSTREAM, ihui: P1_IHUI },
  { name: 'P2 目录页', upstream: P2_UPSTREAM, ihui: P2_IHUI },
  { name: 'P3 安装页回调', upstream: P3_UPSTREAM, ihui: P3_IHUI },
  { name: 'P4 完成页', upstream: P4_UPSTREAM, ihui: P4_IHUI },
  { name: 'P5 重装页主题', upstream: P5_UPSTREAM, ihui: P5_IHUI },
  { name: 'P6 开屏动画', upstream: P6_UPSTREAM, ihui: P6_IHUI },
]

// P7 拆成多条独立补丁(锚点分散在 Section 正文各处,不能合并成一段)
for (const [upstream, pct, text] of P7_POINTS) {
  PATCHES.push({
    name: `P7 进度埋点 ${pct}%`,
    upstream,
    ihui: `  !insertmacro IHUI_PROGRESS ${pct} "${text}"${'\n'}${upstream}`,
  })
}

// ---- U 系列:卸载器主题化(实现见 windows/ihui-uninstaller.nsi) ----
// U1 把 MUI_UNPAGE_CONFIRM 整页换成自定义品牌页。
// ⚠️ 必须同时 !undef 掉前面对它的三个 SHOW/LEAVE/PRE 回调 define —— MUI 的
// MUI_PAGE_CUSTOMFUNCTION_* 是"被下一个页面宏消费并自动 undef"的语义;页面被
// 拿掉后这三个 define 会**漏给下一个页面**(MUI_UNPAGE_INSTFILES),其中
// un.SkipIfPassive 作为 instfiles 的 PRE 会在 passive 卸载时 Abort 掉卸载页,
// 即"静默/被动卸载直接不跑了"。这是本补丁最容易埋的雷,故在此写明。
const U1_UPSTREAM = [
  '!define MUI_PAGE_CUSTOMFUNCTION_PRE un.SkipIfPassive',
  '!insertmacro MUI_UNPAGE_CONFIRM',
].join('\n')
const U1_IHUI = [
  '!undef MUI_PAGE_CUSTOMFUNCTION_SHOW',
  '!undef MUI_PAGE_CUSTOMFUNCTION_LEAVE',
  '!undef MUI_PAGE_CUSTOMFUNCTION_PRE',
  '; U1 卸载确认页改自定义品牌页(原生向导外观 + 无法主题化的复选框一并弃用)',
  'UninstPage custom un.IHUIConfirmPage un.IHUIConfirmLeave',
].join('\n')

// U2 给卸载进度页挂 SHOW 回调(品牌贴皮 + 百分比控件)
// U4 在同一条补丁里于进度页**之后**追加完成页 —— 两页必须同窗登记。
// 为什么非有完成页不可:上游 Section Uninstall 尾部只在 passive/更新模式 SetAutoClose true,
// 普通交互卸载跑完 instfiles 就原地停住,而出口钮(原生 1)被 IHUI_HIDE_ALL 移屏、
// 原生 2 完成态被核心置 disabled 画成灰底 → 整页零个可点出口,卸载窗永久挂死
// (2026-09-22 真包 UIA + CPU 增量 0 实锤)。
// ⚠️ 为什么用 MUI_UNPAGE_FINISH 而不是裸 `UninstPage custom`:沙箱同槽位对照实验里,
//   裸 custom 页函数开头**无条件**写标记文件,20s 内标记从未出现;MUI_UNPAGE_FINISH 的
//   SHOW 回调 7.6s 就写了标记 —— 卸载侧"instfiles 之后的下一张页"只认 MUI 登记过的链。
// ⚠️ 原生观感是从**源头**消掉的,不是靠抢 Z 序:Finish.nsh:266 用
//   `SetCtlColors $mui.FinishPage "" "${MUI_BGCOLOR}"` 给内层面板上色,所以这里把
//   MUI_BGCOLOR 直接定义成品牌深色 242424、标题/正文置空、按钮文案改成「完成」。
//   第一版反着做(留白底再往下面压一张位图)必然被白面板盖住,已失败过一次。
const U2_UPSTREAM = ['; 2. Uninstalling Page', '!insertmacro MUI_UNPAGE_INSTFILES'].join('\n')
const U2_IHUI = [
  '; 2. Uninstalling Page',
  '!define MUI_PAGE_CUSTOMFUNCTION_SHOW un.IHUIUninstShow',
  '!insertmacro MUI_UNPAGE_INSTFILES',
  '; U4 卸载完成页 —— 终屏 + 唯一可点出口(实现见 windows/ihui-uninstaller.nsi un.IHUIFinishShow)',
  '!define MUI_PAGE_CUSTOMFUNCTION_SHOW un.IHUIFinishShow',
  '!define MUI_PAGE_CUSTOMFUNCTION_LEAVE un.IHUIFinishLeave',
  '!define /redef MUI_BGCOLOR "242424"',
  '!define /redef MUI_TEXTCOLOR "FAFAFA"',
  '!define MUI_FINISHPAGE_TITLE " "',
  '!define MUI_FINISHPAGE_TEXT " "',
  '!define MUI_FINISHPAGE_BUTTON "完成"',
  '!insertmacro MUI_UNPAGE_FINISH',
].join('\n')

for (const [name, upstream, ihui] of [
  ['U1 卸载确认页改自定义品牌页', U1_UPSTREAM, U1_IHUI],
  ['U2 卸载进度页 SHOW 回调', U2_UPSTREAM, U2_IHUI],
]) {
  PATCHES.push({ name, upstream, ihui })
}

// U3 卸载器语言:消掉上游遗留的最后一个原生窗口。
// 上游在 un.onInit 插 MUI_UNGETLANGUAGE,其展开为"读注册表语言值,读空则
// !insertmacro MUI_LANGDLL_DISPLAY"。而本项目 DISPLAYLANGUAGESELECTOR=false,
// 安装侧那段 MUI_LANGDLL_DISPLAY 被 !if 整段编译掉 → 语言值永不写入 →
// 卸载器每次启动都弹原生「Installer Language」选择框。
// 2026-09-22 真包实测复现(292x152 原生框,组合框已预选"中文(简体)"却仍要用户点 OK);
// 此前所有验证都走 /S,而该宏自带 ${unless} ${Silent},故静默路径永远看不到它 ——
// 沙箱同样漏掉,因为 sandbox.nsi 只注册了一种语言(单语言时 NSIS 不弹框)。
// 改法:有登记值则采纳,没有则保持 NSIS 按系统 UI 语言自动选中的结果,任何情况都不弹框。
// 不新增注册表写入:选择器关闭时该值恒等于自动检测结果,重写它只会给"取消安装"留残留。
const U3_UPSTREAM = '  !insertmacro MUI_UNGETLANGUAGE'
const U3_IHUI = [
  '  ; ==== IHUI 定制:卸载器语言只读注册表,绝不弹原生选择框 ====',
  '  !insertmacro MUI_LANGDLL_VARIABLES',
  '  !ifdef MUI_LANGDLL_REGISTRY_ROOT & MUI_LANGDLL_REGISTRY_KEY & MUI_LANGDLL_REGISTRY_VALUENAME',
  '    ReadRegStr $mui.LangDLL.RegistryLanguage "${MUI_LANGDLL_REGISTRY_ROOT}" "${MUI_LANGDLL_REGISTRY_KEY}" "${MUI_LANGDLL_REGISTRY_VALUENAME}"',
  '    ${If} $mui.LangDLL.RegistryLanguage != ""',
  '      StrCpy $LANGUAGE $mui.LangDLL.RegistryLanguage',
  '    ${EndIf}',
  '  !endif',
  '  ; ==== IHUI 定制结束 ====',
].join('\n')

PATCHES.push({ name: 'U3 卸载器语言去原生框', upstream: U3_UPSTREAM, ihui: U3_IHUI })

// 只能 Section 跑到哪报到哪。四个锚点在上游正文里各只出现一次(grep -Fc 已校验)。
// 卸载侧同口径:锚点 = Section 里真实的一段删除/清理工作,8 个锚点最大跨步 ~10%。
// 刻度集合必须与 sceneUninstfiles 的 meterTrack([...]) 一致。
const U_POINTS = [
  ['  ; Delete the app directory and its content from disk', 20, '正在删除程序文件'],
  ['  ; Delete resources', 34, '正在删除运行资源'],
  ['  ; Delete external binaries', 46, '正在删除外部组件'],
  ['  ; Delete app associations', 56, '正在解除文件关联'],
  ['  ; Delete deep links', 66, '正在解除深度链接'],
  ['  ; Delete uninstaller', 76, '正在清理安装目录'],
  ['  ; Remove shortcuts if not updating', 86, '正在移除快捷方式'],
  ['  ; Remove registry information for add/remove programs', 92, '正在清理注册信息'],
]
for (const [upstream, pct, text] of U_POINTS) {
  PATCHES.push({
    name: `U 卸载进度埋点 ${pct}%`,
    upstream,
    ihui: '  !insertmacro IHUI_UNPROGRESS ' + pct + ' "' + text + '"\n' + upstream,
  })
}

// ---- 残留定制侧车:历史上直接手改 installer.nsi、未登记进上方 PATCHES 的 IHUI 定制 ----
// 2026-09-22 实锤的坑:installer.nsi 里累积了多处"绕过本脚本"的直接修改
//   (GetOptions 前缀误匹配根治 / 覆盖升级尊重桌面快捷方式现状 / 真实卸载清理安装位置键 /
//    RestorePreviousInstallLocation 防残留劫持 等)。这些定制不在 PATCHES 里,
//   于是 --check 恒绿、--write 却会把它们整体抹掉 —— 门禁形同虚设,且已造成一次真实回退。
// 解法:把"仓库文件 vs 上游+P0-P7"的差量用 --emit-patches 逐字节导出成侧车 JSON,
//   运行时并入 PATCHES。此后 --write 幂等且不丢任何定制;再直接手改 installer.nsi
//   会被 --check 判红,必须重跑 --emit-patches 登记。
const RESIDUAL = join(ROOT, 'scripts/desktop-nsis-ihui-patches.json')

function loadResidualPatches() {
  if (!existsSync(RESIDUAL)) return
  const list = JSON.parse(readFileSync(RESIDUAL, 'utf8'))
  list.forEach((r, i) =>
    PATCHES.push({ name: `R${i + 1} 历史手工定制`, upstream: r.upstream, ihui: r.ihui }),
  )
}

// 行级 LCS diff → 带上下文的补丁窗口(仅 --emit-patches 使用)。
// 输出每对 {upstream, ihui} 都是逐字节切片,不做任何规范化,保证可精确回放。
function diffToPatches(oldText, newText, ctx) {
  const a = oldText.split('\n')
  const b = newText.split('\n')
  const n = a.length
  const m = b.length
  const dp = []
  for (let i = 0; i <= n; i++) dp.push(new Uint32Array(m + 1))
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1])
    }
  }
  const ops = []
  let i = 0
  let j = 0
  while (i < n && j < m) {
    if (a[i] === b[j]) {
      ops.push([' ', a[i]])
      i++
      j++
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      ops.push(['-', a[i]])
      i++
    } else {
      ops.push(['+', b[j]])
      j++
    }
  }
  while (i < n) ops.push(['-', a[i++]])
  while (j < m) ops.push(['+', b[j++]])

  const wins = []
  for (let x = 0; x < ops.length; x++) {
    if (ops[x][0] === ' ') continue
    let lo = x
    let c = 0
    while (lo > 0 && ops[lo - 1][0] === ' ' && c < ctx) {
      lo--
      c++
    }
    let hi = x
    c = 0
    while (hi + 1 < ops.length && ops[hi + 1][0] === ' ' && c < ctx) {
      hi++
      c++
    }
    const prev = wins[wins.length - 1]
    if (prev && lo <= prev.hi + 1) prev.hi = hi
    else wins.push({ lo, hi })
  }
  return wins.map(({ lo, hi }) => {
    const oldL = []
    const newL = []
    for (let y = lo; y <= hi; y++) {
      if (ops[y][0] !== '+') oldL.push(ops[y][1])
      if (ops[y][0] !== '-') newL.push(ops[y][1])
    }
    return { upstream: oldL.join('\n'), ihui: newL.join('\n') }
  })
}

// 定位 Tauri CLI 本地平台原生模块(模板以 include_str! 明文嵌入其中)
function findCliBinary() {
  const bases = new Set([
    join(ROOT, 'node_modules/@tauri-apps'),
    join(ROOT, 'apps/desktop/node_modules/@tauri-apps'),
  ])
  // pnpm 把平台原生包放在 @tauri-apps/cli 真实路径的同级;用 require.resolve 取真实位置
  try {
    const require = createRequire(join(ROOT, 'apps/desktop/package.json'))
    bases.add(dirname(dirname(require.resolve('@tauri-apps/cli/package.json'))))
  } catch {
    /* 忽略:下面按目录扫描兜底 */
  }
  for (const base of bases) {
    if (!existsSync(base)) continue
    let entries
    try {
      entries = readdirSync(base)
    } catch {
      continue
    }
    for (const entry of entries) {
      if (!entry.startsWith('cli-')) continue
      const dir = join(base, entry)
      let names
      try {
        names = readdirSync(dir)
      } catch {
        continue
      }
      for (const name of names) {
        if (/^cli\..*\.node$/.test(name)) return join(dir, name)
      }
    }
  }
  return null
}

// 从二进制中抽取模板:锚点 + 连续可打印字符区(include_str! 明文,未被压缩)
function extractTemplate(binPath) {
  const text = readFileSync(binPath).toString('latin1')
  const anchor = text.indexOf('!insertmacro MULTIUSER_INIT')
  if (anchor < 0) throw new Error('未在 Tauri CLI 二进制中定位到 NSIS 模板锚点')
  const printable = (c) => {
    const n = c.charCodeAt(0)
    return n === 9 || n === 10 || n === 13 || (n >= 32 && n <= 126)
  }
  let l = anchor
  let r = anchor
  while (l > 0 && printable(text[l - 1])) l--
  while (r < text.length - 1 && printable(text[r + 1])) r++
  const body = text.slice(l, r + 1).replaceAll('\r\n', '\n')
  if (!body.includes('Section Uninstall') || !body.includes('{{#each languages}}')) {
    throw new Error('抽取到的片段不像完整 installer.nsi 模板,请检查 Tauri CLI 版本')
  }
  return body
}

const mode = process.argv.includes('--write')
  ? 'write'
  : process.argv.includes('--emit-patches')
    ? 'emit'
    : 'check'

// 模板比对的取材面是本机 Tauri CLI 原生模块：Linux 上拿到的是 cli-linux-x64-gnu，与仓库
// Windows NSIS 模板天然不同形。非 win32 只做 check 档未判定，不把平台差异判成漂移。
if (process.platform !== 'win32') {
  if (mode === 'check') {
    console.error('[desktop-nsis-template] 未判定(非 win32 平台,NSIS 模板比对仅在 Windows 有意义)')
    process.exit(0)
  }
  console.error('[desktop-nsis-template] 非 win32 平台不支持 --write/--emit-patches')
  process.exit(1)
}

const bin = findCliBinary()
if (!bin) {
  if (mode === 'write') {
    console.error(
      '[desktop-nsis-template] 未找到 @tauri-apps/cli 原生模块,无法生成模板(请在已安装依赖的工作区执行)',
    )
    process.exit(1)
  }
  console.error(
    '[desktop-nsis-template] 未找到 @tauri-apps/cli 原生模块,跳过校验(模板无法离线比对)',
  )
  process.exit(0)
}

let upstream
try {
  upstream = extractTemplate(bin)
} catch (error) {
  console.error(`[desktop-nsis-template] 抽取模板失败:${error.message}`)
  process.exit(1)
}

// emit 模式要导出的正是"仓库文件 − 上游+P0-P7",故此时不得并入侧车。
if (mode !== 'emit') loadResidualPatches()

// 依序应用补丁;任一锚点失配立即报错(IHUI 补丁需人工复核后同步)。
// HEADER 必须先拼上再打补丁:侧车 R* 的锚点窗口可能覆盖文件头(--emit-patches 比对的是
// 含头的完整仓库文件),若 HEADER 在循环后才拼,任何落在头部的残留定制都永远匹配不上。
let expected = HEADER + upstream
for (const patch of PATCHES) {
  const hits = patch.upstream === '' ? 0 : expected.split(patch.upstream).length - 1
  if (hits !== 1) {
    console.error(
      `[desktop-nsis-template] 上游模板已变化:${patch.name} 的锚点片段命中 ${hits} 次(需要恰好 1 次),IHUI 补丁需人工复核后同步。`,
    )
    console.error(`  上游模板:${bin}`)
    process.exit(1)
  }
  // 替换值用函数形式:直接传字符串会让 "$'"/"$&"/"$1" 被当作特殊替换模式,
  // 而 NSIS 正文里满是 $变量 与 $"转义,极易被静默改写。
  expected = expected.replace(patch.upstream, () => patch.ihui)
}

if (mode === 'emit') {
  const actual = readFileSync(TARGET, 'utf8').replaceAll('\r\n', '\n')
  const list = diffToPatches(expected, actual, 3)
  writeFileSync(RESIDUAL, JSON.stringify(list, null, 2) + '\n', 'utf8')
  console.log(`[desktop-nsis-template] 已导出 ${list.length} 段残留 IHUI 定制 → ${RESIDUAL}`)
  process.exit(0)
}

if (mode === 'write') {
  writeFileSync(TARGET, expected, 'utf8')
  console.log(
    `[desktop-nsis-template] 已写入 ${TARGET}(${expected.length} 字节,应用 ${PATCHES.length} 处 IHUI 补丁)`,
  )
  process.exit(0)
}

if (!existsSync(TARGET)) {
  console.error(`[desktop-nsis-template] 缺少 ${TARGET},请执行 --write 生成`)
  process.exit(1)
}

const current = readFileSync(TARGET, 'utf8').replaceAll('\r\n', '\n')

// 2026-11-24 真实事故回归门禁：旧更新链的 /UPDATE 曾在终端用户桌面弹出 MessageBox，
// 还把静默安装器永久挂住。这里把"该路径零 UI + 双路径识别 + 退出码 2"钉死；
// 以后任何人往这段加回 MessageBox/Abort，--check 直接判红。
function assertSilentUpdateGuard(text) {
  const start = text.indexOf('  ; IHUI 2026-11-24: v2 更新链拥有')
  const end = text.indexOf('  ; IHUI:是否已有旧安装', start)
  if (start < 0 || end < 0 || end <= start) {
    console.error('[desktop-nsis-template] UPDATE-GUARD:找不到 /UPDATE 硬闸代码块，拒绝放行')
    process.exit(1)
  }
  const block = text.slice(start, end)
  const failures = []
  if (block.includes('MessageBox')) failures.push('仍有 MessageBox（终端用户会看到弹窗）')
  if (/\bAbort\b/.test(block)) failures.push('仍有 Abort（带字符串时会弹系统错误框）')
  if (!block.includes('SetErrorLevel 2')) failures.push('缺少 SetErrorLevel 2')
  if (!block.includes('Quit')) failures.push('缺少无 UI 的 Quit')
  if (!block.includes('"$INSTDIR\\state.json"')) failures.push('未检查 /D 目标目录的 state.json')
  if (!block.includes('"$INSTDIR\\state.json.bak"')) failures.push('未检查 /D 目标目录的 state.json.bak')
  if (!block.includes('"$INSTDIR\\state.json.tmp"')) failures.push('未检查 /D 目标目录的 state.json.tmp')
  if (!block.includes('"$INSTDIR\\launcher-version.txt"')) failures.push('未检查 /D 目标目录的 launcher-version.txt')
  if (!block.includes('"$R1\\state.json"')) failures.push('未检查注册表安装目录的 state.json')
  if (!block.includes('"$R1\\state.json.bak"')) failures.push('未检查注册表安装目录的 state.json.bak')
  if (!block.includes('"$R1\\state.json.tmp"')) failures.push('未检查注册表安装目录的 state.json.tmp')
  if (!block.includes('"$R1\\launcher-version.txt"')) failures.push('未检查注册表安装目录的 launcher-version.txt')
  if (failures.length) {
    console.error(`[desktop-nsis-template] UPDATE-GUARD 回归:${failures.join('；')}`)
    process.exit(1)
  }
}
assertSilentUpdateGuard(current)

/**
 * 安装器绝不替用户结束进程：上游 CheckIfAppIsRunning 在静默模式会 KillProcess，
 * 交互模式给“终止”按钮。用户可能正在编辑草稿，安装/卸载只能提示后退出。
 */
function assertNoKillProcess(text) {
  const failures = []
  if (text.includes('nsis_tauri_utils::KillProcess')) failures.push('仍有 KillProcess 调用')
  if (text.includes('!insertmacro CheckIfAppIsRunning')) {
    failures.push('仍有上游 CheckIfAppIsRunning 调用')
  }
  if (!text.includes('!macro IHUI_CHECK_APP_NOT_RUNNING')) {
    failures.push('缺少 IHUI_CHECK_APP_NOT_RUNNING 宏')
  }
  const calls = (text.match(/!insertmacro IHUI_CHECK_APP_NOT_RUNNING/g) || []).length
  if (calls < 6) failures.push(`IHUI_CHECK_APP_NOT_RUNNING 调用不足（${calls}/6）`)
  if (!text.includes('SetErrorLevel 5')) failures.push('缺少“进程在跑”退出码 5')
  if (failures.length) {
    console.error(`[desktop-nsis-template] NO-KILL-GUARD 回归:${failures.join('；')}`)
    process.exit(1)
  }
}
assertNoKillProcess(current)

/**
 * WebView2 的三条失败路径不能把静默安装挂成模态框：
 * 上游会 `Abort "..."` 或 `MB_ABORTRETRYIGNORE`，静默模式同样弹窗。
 */
function assertWebView2NoUI(text) {
  const failures = []
  if (text.includes('Abort "$(webview2AbortError)"')) failures.push('仍有 WebView2 Abort 弹窗')
  if (text.includes('MB_ABORTRETRYIGNORE')) failures.push('仍有 WebView2 重试模态框')
  const calls = (text.match(/!insertmacro IHUI_WEBVIEW2_FAIL/g) || []).length
  if (calls < 3) failures.push(`IHUI_WEBVIEW2_FAIL 调用不足（${calls}/3）`)
  if (!text.includes('SetErrorLevel 6')) failures.push('缺少 WebView2 失败退出码 6')
  if (failures.length) {
    console.error(`[desktop-nsis-template] WEBVIEW2-GUARD 回归:${failures.join('；')}`)
    process.exit(1)
  }
}
assertWebView2NoUI(current)

/**
 * 桌面快捷方式不能因「旧安装存在且桌面没有图标」被永久跳过（2026-12-16 实报）：
 * 完成页开关默认开，用户点完成即应落到桌面；/NS 才是静默跳过的唯一开关。
 */
function assertDesktopShortcutNoSuppression(text) {
  const failures = []
  if (text.includes('DesktopIconExisted')) failures.push('仍残留 DesktopIconExisted 跳过逻辑')
  if (!text.includes('Call CreateOrUpdateDesktopShortcut')) failures.push('缺少创建桌面快捷方式调用')
  if (!text.includes('${GetOptions} $R9 "/NS" $NoShortcutMode')) failures.push('缺少 /NS 显式跳过开关')
  if (failures.length) {
    console.error(`[desktop-nsis-template] DESKTOP-SHORTCUT-GUARD 回归:${failures.join('；')}`)
    process.exit(1)
  }
}
assertDesktopShortcutNoSuppression(current)

if (current === expected) {
  // ⚠️ 这里**不能**写成 `console.log(…)` 之后紧跟 `process.exit(0)`(2026-10-12 实测):
  // stdout 是 pipe 时(守门并行派发 stdio: ['ignore','pipe','pipe']),本机 Node v24 上
  // 该写法以 3/6~5/6 的概率打完 OK 文案后永不退出 ⇒ 子进程不死 ⇒ 守门链无界挂起。
  // 改为「stdout 写完成回调里再退出」:退出发生在 libuv 写完成之后,不再与在途写竞争。
  // 同法对照(各 6 次):E0 console.log+exit(0) 挂 3;本写法 0 挂。串行档 inherit 不受影响。
  process.stdout.write(
    `[desktop-nsis-template] OK:仓库模板 == 当前 Tauri CLI 内置模板 + ${PATCHES.length} 处 IHUI 补丁\n`,
    () => process.exit(0),
  )
} else {
  console.error(
    '[desktop-nsis-template] DRIFT:仓库模板与当前 Tauri CLI 内置模板不一致,请 diff 后执行 --write',
  )
  console.error(`  仓库:${TARGET}`)
  console.error(`  上游:${bin}`)
  process.exit(1)
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
