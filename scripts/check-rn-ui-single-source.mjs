#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 守门:RN 端 UI 单源(差值棘轮,只拦新增)
 *
 * 立因(2026-12-10 实测现读):
 *   本端 706 个源文件里,基础控件几乎是手写的 —— @ihui/ui-native 的 Button 被 import 0 次、
 *   Sheet 0 次、Dialog 0 次、Avatar 0 次,而屏里散着 168 处裸 ActivityIndicator(61 文件)、
 *   65 处裸 <Modal>(47 文件)、341 处 activeOpacity(85 文件)、24 处裸 TextInput。
 *   根因不是"没人愿意复用",而是共享件的导出出口缺了组件本体(见 packages/app/src/components/index.ts),
 *   出口一打通,存量就该逐批迁走;但**不设闸的话,迁一批的同时会长出两批**。
 *
 * 判据(二十五档,每档都是"同一件事应当只有一个出口"):
 *   R1 <ActivityIndicator      → 区块级用 components/common/Loading;行内用 @ihui/ui-native 的 Loading
 *   R2 <Modal                  → 弹层走 BottomPops(端内事实标准,130 处引用)或 @ihui/ui-native 的 Sheet
 *   R3 activeOpacity=          → 按压反馈走 @ihui/ui-native 的 Tappable;卡片用共享 PressableCard
 *   R4 <TextInput              → 输入框用共享 TextField(49 处使用);行内极简用 ui-native 的 Input
 *   R5 屏内 empty* 样式块       → 空态用共享 EmptyState / 端内薄壳 Empty
 *   R6 可替代的裸 <Pressable>   → 同 R3 的唯一出口;函数 children 与手势类属合法形态,判据豁免
 *   R7 语义色字面量             → 颜色取 design-tokens(屏内写 #262626 是端内另开一条色源)
 *   R8 <RefreshControl         → 下拉刷新走 @ihui/ui-native 的 Refreshable(颜色随主题)
 *   R9 <Image source={{uri}}   → 远程图走 AppImage(失败自动换同尺寸占位块)
 *   R10 <KeyboardAvoidingView  → 键盘避让走 KeyboardAware(iOS padding / 安卓交给 adjustResize)
 *   R11 console.*              → 日志走 log(变参签名一致,开发全开 / 生产只留 warn·error)
 *   R12 Dimensions.get         → 弹层高度走 useDialogMaxHeightStyle + DIALOG_HEIGHT_RATIOS
 *   R13 时间字符串本地手拼     → 走 @ihui/shared 的 formatDateByTemplate(固定 Asia/Shanghai)
 *   R14 文件体积本地手算       → 走 @ihui/shared 的 formatFileSize(空值口径留调用点)
 *   R15 分转元本地手算         → 走 @ihui/shared 的 formatPrice / formatPriceGrouped
 *   R16 RN 原生 <Switch>       → 走 @ihui/ui-native 的 Switch(自绘,几何取 switch-spec)
 *   R17 useColorScheme() 直取  → 走 @ihui/ui-native 的 useAppColorScheme()(尊重用户主题偏好)
 *   R18 Linking.openURL 直取   → 走 @ihui/ui-native 的 openExternal()(返回 boolean,失败有兜底)
 *   R19 Share.share 直取       → 走 @ihui/ui-native 的 shareContent()(返 shared/dismissed/failed,安卓只认 message)
 *   R20 TouchableOpacity 直取  → 按压一律走 @ihui/ui-native 的 Tappable(Pressable 自绘)
 *   R21 Clipboard.setString    → 写剪贴板走 mobile-rn/lib/clipboard-copy 的 copyText(空串判失败)
 *   R22 相册权限直取            → 走 mobile-rn/lib/album-permission 的 ensureAlbumPermission(返回 boolean)
 *   R23 自建分页状态机          → 分页列表走 @ihui/shared 的 usePaginatedList(过期响应丢弃 / 上拉连点锁 / 抛错必收尾)
 *   R24 Linking.openSettings    → 跳系统设置页走 @ihui/ui-native 的 openAppSettings(onFail)
 *   R25 Alert.alert / .prompt   → 确认提示走 BottomPops 的 appAlert(title, message?, buttons?)
 *   R26 手写按钮外观块          → 按钮容器展开 @ihui/ui-native 的 buttonAppearance(tk, variant, size)
 *   R34 <Button> 叠旧外观        → Button 外观走 variant/size 属性,不再挂 buttonAppearance 样式块
 *   R35 <Button> 手写视觉覆盖    → 底色/描边/圆角/字号一律走 variant/size,样式键只留布局
 *   R36 头像描边零容忍          → 头像框一律无描边(禁止 borderWidth/borderColor/伪环)
 *   R37 头像禁圆禁胶囊          → 头像不得取圆形/胶囊(圆角必须小于短边一半,禁 full/半边/2xl 压小盒)
 *   R38 手写选择片              → 可选/分页/开关标签一律走 @ihui/ui-native 的 OptionChip,不得再用 Tappable 自绘 chip
 *   R46 手写页内错误提示条      → 错误呈现三分类:ErrorToast(顶部滑下)/ ScreenStates.ErrorState(整块+重试)/ 表单字段旁;禁自绘 errorBar + 重试按钮
 *   R47 弹层底栏/表单取消键描边 → 固定底栏 footer 禁用 outline;取消/次操作走 tertiary(灰底无框)或 ghost,主操作走 default/destructive;禁再给取消键加描边
 *   R48 PressScale 双层样式回潮 → PressScale 只允许单节点单 style(AnimatedPressable 同节点);禁 containerStyle、禁外层 Animated.View 再包 Pressable;宫格图标和文字必须同节点 alignItems:center + gap
 *   R49 TextField 输入壳重复样式/聚焦样式回潮 → 输入框边框/圆角/底色/内边距/单行高度全部归共享 TextField;调用方只允许字档与多行最小高,禁 focusedStyle;组合壳内部布局用 input-exempt: 原因 留痕
 *   R50 复合输入壳未接 InputShellProvider → 外层容器画输入壳(描边+底色+圆角+行/高特征)时,必须用 InputShellProvider 包住内部输入组件,由外层壳独占描边与聚焦;禁双层壳回潮
 *
 * 棘轮口径(§12e:与本次提交无关的红门不得 blocking):
 *   - 基线 = HEAD 面逐文件计数,落 scripts/data/rn-ui-single-source-baseline.json
 *   - 判定:当前某文件计数 > 基线该文件计数 ⇒ 红;**只拦新增,存量一律只报数**
 *   - 干净 HEAD 上必然 exit 0(基线就是从那上面算的)
 *   - 存量下降时不自动改基线(会把"别人还没提交的删除"记成新基线),只在提示里点名可下移
 *
 * 取材纪律(§0 规则 4):四面一律经 scripts/lib/face-reader.mjs —— 全量判 HEAD blob、
 * --staged 判索引 blob、--worktree 仅人工逃生舱;取不到一律 exit 2 显式未判定,不冒绿。
 * (2026-12-10 首版曾自己 git archive|tar 导 HEAD 面,既违取材纪律,又因把二进制当 utf8
 *  读坏了 tar 头、生成出"全 0 基线";现改为 catBatch 批量取 blob,同面同词法。)
 *
 * 用法:
 *   node scripts/check-rn-ui-single-source.mjs                 判 **HEAD 面**(全量档/CI 默认)
 *   node scripts/check-rn-ui-single-source.mjs --staged         判索引面(提交链用)
 *   node scripts/check-rn-ui-single-source.mjs --worktree       判工作区(人工逃生舱,含他人改动)
 *   node scripts/check-rn-ui-single-source.mjs --report         只报数,不判红(面同上,默认 HEAD)
 *   node scripts/check-rn-ui-single-source.mjs --update-baseline 从 HEAD 重算基线
 *   node scripts/check-rn-ui-single-source.mjs --self-test       跑内置判据用例
 *
 * 面语义(2026-12-12 对齐全仓约定 `gate-face-declarations.json` 的 face:"auto"):
 *   `--staged` ⇒ 索引面;`--worktree` ⇒ 工作区;否则 ⇒ HEAD 面。
 *   旧实现无旗时落到工作区、且只有显式面旗才判红 ⇒ guardian/CI 全量腿(不传 --staged)
 *   既不判提交面也不判红,等于这道门从未进过流水线;此处修正。
 *
 * 退出码:0 通过(或只报数) / 1 有新增 / 2 未判定(取不到输入,绝不冒绿)
 * 应急:HUSKY_SKIP_RN_UI_SINGLE_SOURCE=1(判据确有误报时用,须在提交信息里写定向说明)
 */
import { escapeRegExp as escRe } from './lib/escape-regex.mjs'
import { makeFaceRelPaths } from './lib/face-rel-paths.mjs'
import { judgeForRules, readBaselineJson } from './lib/single-source-ratchet.mjs'
import { readFileSync, writeFileSync } from 'node:fs'
import { lineOf } from './lib/scan-utils.mjs'
import { join, posix } from 'node:path'
import { pathToFileURL } from 'node:url'
import ts from 'typescript'
import { Undetermined, catBatch, gitRaw, readWorktreeFile, selectFace } from './lib/face-reader.mjs'
import { repoRoot } from './lib/repo-root.mjs'

const BASELINE_PATH = 'scripts/data/rn-ui-single-source-baseline.json'
// 扫描面 2026-12-11 从单根扩为三根:共享屏 @ihui/rn-app 与 @ihui/ui-native 被
// web / RN 三方同时渲染,它们里的裸控件与端内是同一病灶;只盯端内会让"在共享包里
// 再写一处"完全无人拦。三根合起来才是完整的 RN 侧单源面。
const SCAN_ROOTS = ['apps/mobile-rn/src', 'packages/app/src', 'packages/ui-native/src']
const CODE_RE = /\.(ts|tsx)$/

/** 四档判据:同一件事的"唯一出口"写死在 fix 里,不让后来人再猜 */
const RULES = [
  {
    id: 'R1',
    label: '裸 ActivityIndicator',
    // 2026-12-11:唯一出口是 @ihui/ui-native 的 Loading(支持像素档,收编时传 20/36 与
    // RN 原 size 零变化);组件本体自身用块注释 `/* spinner-exempt: 原因 *\/` 留痕放行。
    count: countBareSpinner,
    fix: '区块级加载用 components/common/Loading;行内小转圈用 @ihui/ui-native 的 Loading(size 传像素档,20=原 small / 36=原 large)',
  },
  {
    id: 'R2',
    label: '裸 <Modal>',
    // 2026-12-10 修正:原文案写「一律用 BottomPops」是条跑不通的出路 —— 端内 48 个文件
    // 66 处 Modal 里,多数是居中确认、全屏覆盖(图片预览)、定制版式这三种语义,塞进
    // BottomPops 的 chrome(标题栏/关闭钮/内容 padding)会叠版式。按形态给三条真出口。
    // 2026-12-11:立了唯一底座 components/common/AppModal(只收敛平台语义:transparent /
    // animationType / statusBarTranslucent / onRequestClose 四属性,不接管内容与遮罩),
    // 新弹层必须走它;底座自身用块注释留痕豁免。存量按棘轮逐批迁移。
    count: countBareModal,
    fix: '弹层用 components/common/AppModal(variant: fade 居中 / slide 底部面板 / full 全屏 / none 自绘动画);存量逐批迁移',
  },
  {
    id: 'R3',
    label: 'activeOpacity 手写按压反馈',
    re: /activeOpacity=/g,
    fix: '按压反馈用 @ihui/ui-native 的 Tappable;可点卡片用共享 PressableCard',
  },
  {
    id: 'R4',
    label: '裸 <TextInput>',
    // 2026-12-10 定档:本机关"空态文案"这一维实测判不了 —— 端内空态文案多数已进 i18n 词表
    // (`'favorite.empty': '暂无收藏'`),`>暂无` 形态全仓 0 命中,留着就是一条永不触发的死规则。
    // 换成同族里能真判的一条:输入框已有共享 TextField(49 处使用),裸 TextInput 就是第二条出口。
    // 2026-12-11:裸 TextInput 里有一批**不能**换(换了会坏),给它们一条正式的留痕通道,
    // 而不是让注释成为空转说明 —— 标签上方 8 行内写 `{/* input-exempt: 原因 */}` 即放行。
    count: countBareTextInput,
    fix: '输入框用共享 TextField(带清除/密码/聚焦态);行内极简输入用 @ihui/ui-native 的 Input',
  },
  {
    id: 'R5',
    label: '屏内自建空态样式块',
    // 2026-12-10 定档:空态是"同一语义必须长同一样"的典型格。此前全端 18 个文件各自
    // StyleSheet 里定义 empty/emptyText 再手拼 <View><Text>,与 shared EmptyState 并存
    // ⇒ 同一句"没数据"在多个屏长多个样。
    // 只认「样式表里定义 empty 族键」这一形态:调用方传外部 style 不算,文案来源不限。
    // 2026-12-11:经逐处核验,有一批**不能**并进共享档(字号/留白唯一源在跨端 spec、
    // 卡片内嵌表单、56 圆底图标形态),给它们一条正式留痕通道而不是逼人改坏形态 ——
    // 键上方 8 行内写 `/* empty-exempt: 原因 *\/` 即放行(样式表里只能用块注释)。
    count: countOwnEmptyStyles,
    fix: '空态用共享 EmptyState(整屏)或 EmptyState bare(列表内 dense);不要在屏内自建 empty 样式块',
  },
  {
    id: 'R6',
    label: '可替代却手写的裸 <Pressable>',
    // 2026-12-10 定档:按压反馈的唯一出口是 @ihui/ui-native 的 Tappable
    // (PRESSED_OPACITY=0.6,颜色/形状都由外层 style 决定)。存量 154 处里有一批是
    // **不能**换的,判据必须把它们排除,否则会逼人为了过门去改合法形态:
    //   ① 函数 children —— {({ pressed }) => ...} 靠 pressed 值自绘内层样式;
    //      Tappable 内部把 children 透传给 Pressable 并叠加自身 0.6 不透明度 ⇒ 双档淡出。
    //   ② 手势类 —— onResponder*/onPointer*/android_ripple/onLongPress,按压语义不同。
    //   ③ style 取函数 / 引用了 pressed 的写法,同上。
    //   ④ 事件吞噬容器 —— onPress={(e) => e.stopPropagation()}:内容区吞掉冒泡,不是按钮,
    //      换成 Tappable 会给"点内容区"加上 0.6 淡出,语义直接错(2026-12-11 逐处取证:
    //      ChatScreen 弹层内容、NotesPanel/VoicePanel/SlashCommandPalette 列表体、PlazaScreen 身份卡)。
    //   ⑤ 遮罩关闭层 —— style={StyleSheet.absoluteFill} / 全屏 overlay:点空白关闭,
    //      视觉上不该有按压缩放;换 Tappable 会整屏闪一下(2026-12-11 取证 8 处)。
    //   ⑥ className 自带按压反馈 —— active:opacity-*:nativewind 已画出反馈,
    //      再套 Tappable 是双档淡出(2026-12-11 取证 Drawer 的 active:opacity-60 一族)。
    // 剩下的"纯点击"才是该收编的;本判据只拦新增,存量按棘轮报数。
    re: /<(Pressable|TouchableOpacity)\b/g,
    count: countBarePressable,
    fix: '按压反馈用 @ihui/ui-native 的 Tappable;函数 children / 手势类 / 自定义 pressed 样式属合法形态,保持原样',
  },
  {
    id: 'R7',
    label: '语义色字面量(端内另开一条色源)',
    // 2026-12-11 立:颜色只有一个源头(design-tokens 的 rn-tokens / tokens.css)。屏里直接写
    // `#262626` 等于端内另开一条色源 —— 换主题它不跟着动(暗色档一块亮斑),三端对账永远对不齐。
    // 不算的四种:中性叠加(rgba 白/黑、#fff/#000)、白名单文件(token 本体 / 玻璃材质 / 第三方品牌)、
    // 插值形态(rgba(${X}, 0.24))、行内留痕 `color-literal-exempt: 原因`。
    count: countSemanticColor,
    fix: '颜色取 @ihui/design-tokens(rnLightTokens/rnDarkTokens)或 tk.* 语义档;材质色收进 theme/glass-bar-surface.ts;第三方品牌色进 oauth-colors / provider-colors',
  },
  {
    id: 'R8',
    label: '裸 <RefreshControl>(颜色各写一套)',
    // 2026-12-11 立:下拉刷新的唯一出口是 @ihui/ui-native 的 Refreshable。
    // 立档依据是逐处取证:三根面 143 处里 104 处一个颜色都没给 —— iOS 落系统灰、
    // Android 落系统主题色,暗色主题下要么转圈淡到看不见,要么顶一块系统白圆盘;
    // 给了颜色的 39 处众数是 tk.text.secondary(37),Android 圆盘底则 0 处写过
    // progressBackgroundColor(白圆盘因此谁都没治)。
    // 不算的两种:插值/组件本体(refreshable.tsx 自身)、行内留痕 `refresh-exempt: 原因`
    // (品牌色转圈这种产品特例:与页面主色一致,换主题也该跟着主色走,不是第二色源)。
    re: /<RefreshControl\b/g,
    count: countBareRefresh,
    fix: '下拉刷新用 @ihui/ui-native 的 Refreshable(refreshing / onRefresh 即可,颜色随主题);品牌色特例写行内留痕 refresh-exempt',
  },
  {
    id: 'R9',
    label: '远程图无失败兜底(<Image source={{uri}})',
    // 2026-12-11 立:三根面 <Image> 186 处,其中 129 处是远程图且**一处 onError 都没写** ——
    // 弱网/图床 404 时这些位置全是白洞(头像空白、封面空白、聊天图空白),用户分不清
    // "没图"和"网断了";已有兜底的 3 处各写各的,同一个"图挂了"三种表现。
    // 唯一出口 @ihui/ui-native 的 AppImage:失败换同尺寸 surface.muted 占位块,不跳布局。
    // 不算的三种:本地 require(不会失败)、已经写 onError 的调用方(自己要画失败态)、
    // 行内留痕 `image-exempt: 原因`(组件本体 app-image.tsx 自带 onError,不在射程内)。
    count: countBareRemoteImage,
    fix: '远程图用 @ihui/ui-native 的 AppImage(与 <Image> 用法一致,失败自动换同尺寸占位块);本地资源与自带 onError 的保持原样',
  },
  {
    id: 'R10',
    label: '裸 <KeyboardAvoidingView>(behavior 各写一套)',
    // 2026-12-11 立:三根面 21 处里 19 处是逐字相同的
    // `behavior={Platform.OS === 'ios' ? 'padding' : undefined}` —— 哪天要把安卓也接进来
    // 得改 21 个文件,漏一个就是"这张屏键盘遮输入框、那张屏不遮"。唯一出口是
    // @ihui/ui-native 的 KeyboardAware(iOS padding / 安卓交给 adjustResize),
    // 特殊档位(如底部面板要 height)仍可显式传 behavior 覆盖。
    // 不算的两种:组件本体(keyboard-aware.tsx)、行内留痕 `keyboard-exempt: 原因`。
    count: countBareKeyboardAvoiding,
    fix: '用 @ihui/ui-native 的 KeyboardAware(不写 behavior,默认值已按端定好);特殊档位显式传 behavior 覆盖',
  },
  {
    id: 'R11',
    label: '直接调 console.*(日志无唯一出口、按环境调不了档)',
    // 2026-12-11 立:三根面 41 个文件 118 处直接写 console.warn / console.error / console.info,
    // 生产包里这些全都会打进 adb logcat —— 每屏那条"接口失败但已兜底"照样叫一次;
    // 而且没有任何一处能按环境调档:排查线上时想开细一点不行,想静一点只能逐个文件改。
    // 唯一出口 @ihui/ui-native 的 log(变参签名与 console 完全一致,迁移只换接收者):
    // 开发全开(debug)、生产只留 warn / error,需要临时开细调 setLogLevel('debug')。
    // 不算的三种:测试文件里的断言字符串、日志基础设施本体(见 CONSOLE_WHITELIST)、
    // 行内留痕 `log-exempt: 原因`(块注释/行注释都认 —— 豁免判定读原始文本)。
    count: countBareConsole,
    fix: '日志走 @ihui/ui-native 的 log.warn / log.error / log.info(签名与 console 一致,生产只留 warn/error)',
  },
  {
    id: 'R12',
    label: 'Dimensions.get 静态取屏高(分屏/折叠屏后不跟着变)',
    // 2026-12-11 立:弹层高度早就有了唯一出口(lib/dialog-geometry 的比例表 + hook),
    // 但三处弹层仍在 StyleSheet 里写 `Dimensions.get('window').height * 0.8/0.88` ——
    // 模块级只取一次:分屏、折叠屏展开、小窗化之后可视高度变了,弹层高度不跟;
    // 而且 0.88 这个比例在档位表里根本查不到(0.8 有 tall 档、0.85 有 extraTall 档)。
    // 唯一出口 useDialogMaxHeightStyle(DIALOG_HEIGHT_RATIOS.*)(已在 @ihui/ui-native 共享底座)。
    // 不算的三种:设备指纹(要静态 screen 尺寸)、锁横屏端内的矮屏判定(TabBar.styles)、
    // 行内留痕 `dimension-exempt: 原因`(如列表项卡片限高,不是弹层)。
    count: countBareDimensions,
    fix: '弹层/限高容器用 @ihui/ui-native 的 useDialogMaxHeightStyle(DIALOG_HEIGHT_RATIOS.*),比例只在该表定义',
  },
  {
    id: 'R13',
    label: '时间字符串本地手拼(各写一份 pad/模板,locale 与时区各端不一致)',
    // 2026-12-11 立:三根面 23 处各写一份 `const pad = (n) => String(n).padStart(2,'0')` 再拼
    // `${y}-${pad(m)}-${pad(d)}`,另有 5 处直接 `toLocaleString()` —— 后者跟设备语言走,
    // 同一个时间在 iOS/Android/Web 上能出现三种写法(2026/12/11 vs 12/11/2026 vs 12月11日)。
    // 唯一出口 @ihui/shared/utils/date-utils 的 formatDateByTemplate(input, 'YYYY-MM-DD HH:mm'),
    // 内部 Intl + formatToParts + 固定时区(Asia/Shanghai),同一时刻全端同形。
    // 不算的四类:测试文件、时长族(mm:ss,不含年份)、时钟族(只有 HH:mm,不含年份)、
    // 行内留痕 `datetime-exempt: 原因`(表单本地时区 / UTC 业务日期键 / M-D 窄列形态)。
    count: countLocalDateBuild,
    fix: "时间字符串走 @ihui/shared/utils/date-utils 的 formatDateByTemplate(值, 'YYYY-MM-DD HH:mm')",
  },
  {
    id: 'R14',
    label: '文件体积本地手算(各写一份 1024 进制,单位与小数位各自决定)',
    // 2026-12-11 立:三根面 8 处各写一份 `bytes / 1024` + 'KB'/'MB' 字面量 ——
    // 同一份 1.5MB 文件,有的显示 "1.5 MB"、有的 "1.5MB"、有的 "1536.0 MB"、
    // 有的直接溢出到 GB 档还在打 MB。共享层早有唯一出口
    // packages/shared/src/utils/format.ts 的 formatFileSize(bytes)(B/KB/MB/GB/TB,一位小数)。
    // 不算的三类:字节常量(50 * 1024 * 1024 这种阈值,不是展示)、测试文件、
    // 行内留痕 `filesize-exempt: 原因`(单位串走 i18n 的形态)。
    count: countLocalFileSize,
    fix: '体积显示走 @ihui/shared/utils/format 的 formatFileSize(bytes),空值口径留在调用点自己判',
  },
  {
    id: 'R15',
    label: '分转元本地手算((x / 100).toFixed(2) 或 (x / 100).toLocaleString() 各写一份)',
    // 2026-12-11 立:三根面 22 处各写一份 `(x / 100).toFixed(2)` ——
    // 后端金额统一是「分」,前端要「元」,于是同一件事写了 22 遍:
    // 哪天要改成"分→元+千分位"或"负数带括号",得逐处找。金额是用户最敏感的数字,
    // 更要单一真相源。共享层早有 packages/shared/src/utils/format.ts 的 formatPrice(cents)。
    // 2026-12-11 补漏:`(x / 100).toLocaleString()` 是同一件事的第二种写法,初版正则只抓
    // `.toFixed(2)`,这条后门能整块绕过本档。它多出千分位,所以出口是 formatPriceGrouped(cents)
    // (不是 formatPrice —— 并进去会丢千分位);同时它随设备 locale 变(德语 1.234,56),
    // 收进固定格式也顺手修掉了"同一笔金额在不同手机上长得不一样"。
    // 不算的三类:测试文件、单位本来就是元的换算(如 x / 10 折扣)、
    // 行内留痕 `money-exempt: 原因`。
    count: countLocalCents,
    fix: '分转元走 @ihui/shared/utils/format 的 formatPrice(cents)(要千分位用 formatPriceGrouped(cents));货币符号与文案留在调用点',
  },
  {
    id: 'R16',
    label: 'RN 原生 <Switch> 直取(共享自绘开关零消费)',
    // 2026-12-11 立:共享层 packages/ui-native/src/switch.tsx 早在 2026-10-27 就改成了自绘
    // Neo-Brutalist(几何取 @ihui/shared/ui/switch-spec,与 web 的 ui-react Switch 逐像素对齐:
    // 3px 硬投影 + 1.5px 前景框 + brand-accent-deep ON 底色),但三根面 **0 个文件用它** ——
    // 15 处仍 `import { Switch } from 'react-native'`。原生开关是系统外观(iOS 绿胶囊 /
    // 安卓 Material 滑块),web 是硬投影;三端两张脸。更实际的是 trackColor / thumbColor
    // 各写各的色(9 处),换主题不跟着动 —— 与 R7 是同一个病根。
    // 判据只抓 import 面:拿了 react-native 的 Switch,用的就一定是原生件;
    // 不逐标签看 props —— 15 处 value/onValueChange/trackColor/thumbColor 顺序各异,
    // 按 JSX 判会把合法写法当违规。
    count: countNativeSwitch,
    fix: '开关统一走 @ihui/ui-native 的 Switch(checked / onCheckedChange,几何取 switch-spec);trackColor / thumbColor / ios_backgroundColor 一律删(配色由 spec 定)',
  },
  // R17:色档(2026-12-11 立)。`useColorScheme()` 直问系统 = 无视用户在设置里选的主题。
  // 用户把 App 设「亮色」而手机是暗色模式时,页面正文按亮色画、页头/页壳/基件按暗色画 ——
  // 同一屏上下两层不同色,反过来也一样。权威解析只在 ThemeContext(resolvedTheme)一处;
  // 共享层通过 AppColorSchemeProvider 把结果递进来,消费方一律 useAppColorScheme()。
  {
    id: 'R17',
    label: 'useColorScheme 直取(绕过用户主题偏好,色档第二条出口)',
    count: countDirectColorScheme,
    fix: '色档一律取 @ihui/ui-native 的 useAppColorScheme()(端注入的 resolvedTheme 优先,无 Provider 才回落系统);只有 ThemeContext 与 color-scheme 本体可以直接读系统',
  },
  // R18:外链打开(2026-12-11 立)。`Linking.openURL` 被直接调了 17 处,三种形态:
  // 12 处裸调无 catch ⇒ 设备上打不开时用户点了**毫无反应**;5 处各写各的 catch,
  // 同一件事五种文案;1 处写成 canOpenURL + catch 的完整形态却没被提取出来。
  // 关键:canOpenURL 不是可用判据 —— iOS 对 tel:/mailto: 要 Info.plist 白名单,
  // 本仓只登记了微信系 ⇒ 前置探测会把能拨号的 tel: 判成打不开。
  {
    id: 'R18',
    label: 'Linking.openURL 直取(外链打开无统一失败出口)',
    count: countDirectOpenUrl,
    fix: '外链一律走 @ihui/ui-native 的 openExternal(url, onFail)(返回 boolean、从不抛,失败提示文案由调用方按语境选 i18n key)',
  },
  // R19:系统分享(2026-12-11 立)。`Share.share` 被直接调了 23 处,结果处理三种写法:
  // 3 处判 SharedAction(正确形态,但只有 3 处);12 处 `catch{/*ignore*/}` 把"真失败"和
  // "用户取消"一起吞掉(面板没起来时屏上什么都不说);9 处连 Promise 都不接。
  // 另一条硬事实:**Android 的系统分享忽略 url,只认 message** ——
  // 本仓两处屏各自在自己注释里记过这句话,却没沉淀到公共出口。
  {
    id: 'R19',
    label: 'Share.share 直取(系统分享无统一结果语义)',
    count: countDirectShare,
    fix: "分享一律走 @ihui/ui-native 的 shareContent({title?,message?,url?}, onFail?)(返回 'shared'|'dismissed'|'failed'、从不抛;Android 只认 message)",
  },
  // R20:原生 TouchableOpacity(2026-12-11 立)。R3/R6 只判了 `activeOpacity=` 与裸 `<Pressable>`,
  // `TouchableOpacity` 这个**第三条按压实现**从缝里漏了过去 —— 本轮在共享屏
  // `master-screen-memory-sheet.tsx` 抓到 1 处(该文件自己已经 import 了 Tappable,
  // 遮罩层却用原生件),按门口径它是"同一语义的第三种实现",不是合理分支。
  {
    id: 'R20',
    label: 'TouchableOpacity 直取(按压第三种实现)',
    count: countTouchableOpacity,
    fix: '按压一律走 @ihui/ui-native 的 Tappable(Pressable 自绘,pressed 态在组件内部持有)',
  },
  // R21:写剪贴板(2026-12-11 立)。`Clipboard.setString` 被直接调了 27 处 / 24 文件,
  // 只有 6 处自己接 try/catch,其余 21 处抛错就静默 —— 用户点"复制"照样看到"已复制",
  // 粘出来却是上一次的内容。另有 use-clipboard hook 自己实现了一套(第三个实现)。
  // 两条 API 事实:setString 返回 void(不告诉你成没成)、空串复制是无意义动作不是成功。
  {
    id: 'R21',
    label: 'Clipboard.setString 直取(写剪贴板无统一失败出口)',
    count: countDirectClipboard,
    fix: '写剪贴板一律走 apps/mobile-rn/src/lib/clipboard-copy 的 copyText(text)(空串判失败、抛错 log.warn 并返 false、从不抛)',
  },
  // R22:相册写权限(2026-12-11 立)。`MediaLibrary.requestPermissionsAsync()` 被直接调了 7 处,
  // 判断分成两支:6 处判 `perm.granted`,1 处(经 @/platform/media-library)判 `status !== 'granted'`。
  // 两个字段在当前版本同时存在所以两支都能跑,但下一个人抄哪一支全看 import 来源 ——
  // 某天丢一个字段,抄错的那一支就静默失效:点了"保存到相册",没权限也没提示。
  {
    id: 'R22',
    label: 'MediaLibrary.requestPermissionsAsync 直取(相册权限两种返回形态)',
    count: countDirectAlbumPermission,
    fix: '相册权限一律走 apps/mobile-rn/src/lib/album-permission 的 ensureAlbumPermission()(返回 boolean;提示文案按语境留在调用点)',
  },
  // R23:手写分页状态机(2026-12-11 立)。同一套 `page`/`loadingMore`/`hasMore`/`onEndReached`
  // 在 RN 三根面 23 个屏里各写一遍,而 `usePaginatedList` 里 2026-10-29 立的三道防护
  // 手写版普遍没有:过期响应丢弃(requestSeq)、上拉连点锁、取数抛错时必收尾。
  {
    id: 'R23',
    label: '自建分页状态机(分页列表多实现)',
    count: countHandRolledPaging,
    fix: '分页列表一律走 @ihui/shared/hooks/use-paginated-list 的 usePaginatedList(fetcher, pageSize, { dedupeBy }):无限滚动用 loadMore,页码翻页型用 goToPage;后端不给 total 时 fetcher 必须回数组形态,回 total:0 会让 hasMore 恒 false',
  },
  // R24:跳系统设置页(2026-12-11 立)。`Linking.openSettings()` 被直接调了 9 处,形态只有一种 ——
  // 裸 `await` 或 `void` 丢弃。Android 上部分 ROM 没有能响应设置 Intent 的 Activity 时它会 reject,
  // 用户点了"去设置"什么都没发生、屏上也不报错;而"去设置"恰恰是权限被拒之后唯一的自救路径,
  // 静默失败等于把用户卡死在门外。
  {
    id: 'R24',
    label: 'Linking.openSettings 直取(跳设置页无失败兜底)',
    count: countDirectOpenSettings,
    fix: '跳系统设置页一律走 @ihui/ui-native 的 openAppSettings(onFail)(返回 boolean、从不抛;失败文案按语境走 onFail,不传则由端注册的全局兜底接管)',
  },
  // R25:原生提示窗直取(2026-12-13 立)。`Alert.alert` 在 react-native-web 上是 **no-op** ——
  // 同一句"失败提示"在原生机上弹得出来、在 web 预览上静默什么都不发生;而 AGENTS §4 已明令禁
  // 原生提示窗(web 侧由 check-no-native-dialog 守,RN 侧此前二十四档里没有这一档)。
  // 端内事实标准是 BottomPops 的 appAlert(签名同形,130 处引用)。实测剥注释后存量 **0 处**
  // (4 个文件那 5 处全在注释里自述"已替代 Alert.alert")⇒ 本档零容忍,基线即为 0。
  {
    id: 'R25',
    label: 'Alert.alert / Alert.prompt 直取(原生提示窗第二条出口)',
    count: countDirectAlert,
    fix: '确认/提示一律走 apps/mobile-rn/src/components/BottomPops.tsx 的 appAlert(title, message?, buttons?);按钮档 style 只有 default / cancel / destructive 三种',
  },
  // R26:手写按钮外观块(2026-12-14 立)。同一张脸的第二条出口 = 每屏自己写
  // "底色 + 高度 + 圆角"三件套;实测 569 个按钮样式键、214 种键名、高度出现过 32/34/36/38/40/42/46/48/50 九个数。
  // 唯一出口 = packages/ui-native/src/button-appearance.ts 的 buttonAppearance(tk, variant, size)。
  // 存量按 HEAD 逐文件差值棘轮只拦新增(收编前约 400 块在本档基线里),新文件一律从 0 起判。
  {
    id: 'R26',
    label: '手写按钮外观块(底色 + 圆角 + 高度或上下内边距,未经 buttonAppearance)',
    count: countHandRolledButtonBlocks,
    fix: '<Button> 一律用 variant / size 属性;其余自绘按钮容器展开 @ihui/ui-native 的 buttonAppearance(tk, variant, size):变体只有 primary / secondary / tertiary / ghost / outline / danger,尺寸取 rnControlHeight 的 mini / compact / regular / medium / touch;方形图标钮与状态叠加(Pressed/Disabled/Active/Hover/Face)不在此档,原文件行内留痕 button-exempt: 原因',
  },
  // R27:手搓搜索框(2026-12-15 立)。同一件"搜索"在端内有第二套外壳:44 高 + stroke.strong 描边 +
  // 自己绝对定位放大镜,与 SearchInput(40 高 / stroke.default / 内置放大镜清除语音)不同形不同档。
  // 存量 15 文件按 HEAD 逐文件差值棘轮只拦新增,新文件一律从 0 起判。
  {
    id: 'R27',
    label: '手搓搜索框(TextField/TextInput + 搜索语义 placeholder,未经 SearchInput)',
    count: countHandRolledSearchField,
    fix: '搜索框一律用 @ihui/rn-app 的 SearchInput(value / onChangeText / placeholder / onSubmit / colorScheme);需要额外尾随入口时给 SearchInput 加能力 prop,不要在屏内自建第二套搜索井',
  },
  // R28:SearchInput 漏传 colorScheme(2026-12-15 立)。该组件默认 colorScheme='light',
  // 暗档屏上不传就渲染成一块白底搜索井 —— 收编 45 个调用点时实测 1 处漏传(GenericListScreen)。
  // 新档从 0 起判,基线无存量。
  {
    id: 'R28',
    label: 'SearchInput 未传 colorScheme(暗档会糊一块亮档白底搜索井)',
    count: countSearchInputWithoutScheme,
    fix: '所有 <SearchInput> 一律传 colorScheme={...}(共享屏取 props.colorScheme,端内屏取 resolvedTheme);组件按注入的明暗档取 token,不传即默认 light',
  },
  // R29:手搓字号(2026-12-15 立)。字号档唯一源 = @ihui/design-tokens 的 rnType
  // (badge 10 / caption 11 / label 12 / bodySm 13 / body 14 / strong 15 / title 16 …)。
  // 收编 21 处 fontSize: 12/13/14/20 字面量到对应档:同值优先,行高 ≤2px 收敛到档位值。
  // 新档从 0 起判,基线无存量。
  {
    id: 'R29',
    label: '手搓字号(fontSize 数值字面量,未经 rnType 档位)',
    count: countBareFontSize,
    fix: '字号一律取 rnType 档位(@ihui/design-tokens):徽标 badge / 辅助 caption / 说明 label / 小正 bodySm / 正文 body / 强调 strong / 标题 title;需要整块形态时直接展开 ...rnType.bodySm(自带 fontSize/lineHeight/weight)',
  },
  // R30:按钮文字色丢失(2026-12-15 立)。RN 的 View 无 CSS 继承,写在 Pressable 上的
  // `text-cta-foreground` 传不到子 Text ⇒ default 档黑底配默认黑字,真机上就是一枚无字黑方块。
  // 本档只守一件事:ui-native 的 renderButtonLabel 必须在 Text 上按变体显式上色。
  {
    id: 'R30',
    label: 'Button 的 label 未按变体上文字色(黑底黑字,整块读成无字按钮)',
    count: countButtonLabelWithoutTone,
    fix: 'packages/ui-native/src/button.tsx 的 renderButtonLabel 必须用 BUTTON_LABEL_TONE 按变体给 Text 上色(default→text-cta-foreground / destructive→text-destructive-foreground / outline·ghost→text-foreground);改 buttonVariants 的字色档时两处同改',
  },
  // R31:手搓空态(2026-12-15 立)。空态唯一出口 = ScreenStates.EmptyState ——
  // 整屏用完整档(图标砖 64+2xl / 标题 16·500 / 描述 14 / 动作间距 8,几何见 empty-state-spec),
  // 列表与表格行内紧凑文案用 `bare` 档(可配 bareSize/bareTone/barePadding)。
  // 本档只认"自绘空态"的指纹:样式键里另起一套 emptyText / emptyWrap / emptyItem / emptyBox /
  // emptyTip / emptyContainer。文件已消费 EmptyState 的不算(端内 Empty 适配壳内部即转共享实现)。
  // 存量按棘轮只报数(见 scripts/data/rn-ui-single-source-baseline.json),只拦本次新增。
  {
    id: 'R31',
    label:
      '手搓空态(本地 emptyText/emptyWrap/emptyTitle/emptyDesc/emptyBlock/emptyCard 等样式自绘,未走 ScreenStates.EmptyState)',
    count: countHandRolledEmpty,
    fix: '空态一律走共享层 ScreenStates.EmptyState:整屏用完整档(icon/title/desc/actionLabel+onAction),列表行内紧凑文案用 bare 档(bareSize 取 caption|bodySm|body|label,barePadding 按外层留白选 none|lg|xl|2xl…);禁在屏内自绘 emptyWrap/emptyText/emptyItem 一套',
  },
  // R32:手搓徽标几何(2026-12-16 立)。徽标盒/徽标文字唯一出口 =
  // packages/ui-native/src/badge-appearance.ts 的 badgeBox / badgeTextStyle。
  // 本档只认"标签徽标":盒带 backgroundColor + paddingHorizontal/Vertical + borderRadius 且未带 ...badgeBox;
  // 方形计数角标/圆形数字泡(带 width/height/minWidth/minHeight 或 absolute)与纯色覆写不在射程。
  // 文字档认 fontSize/lineHeight 却未展开 badgeTextStyle 的 *Badge*Text。
  // 新档从 0 起判(存量已在本轮收编归零);行内留痕 badge-exempt: 原因 放行。
  {
    id: 'R32',
    label: '手搓徽标几何(未走 badgeBox / badgeTextStyle)',
    count: countHandRolledBadge,
    fix: '只读徽标盒一律展开 @ihui/ui-native 的 badgeBox(横向 8 / 纵向 2 / chip 圆角),徽标文字一律展开 badgeTextStyle(caption 11 / medium),颜色由调用点按语义叠加;方形计数角标/图标圆徽与纯色叠加不在此档,特殊场景行内留痕 badge-exempt: 原因',
  },
  // R33:本地同名组件影子实现(2026-12-16 立)。共享组件已经在 @ihui/ui-native /
  // ScreenStates 里有一份,消费方却再声明一个同名 function/const —— 同名不同实现,
  // 调用方以为用的是共享件,实际拿到的是本地壳(如 ModelList.EmptyState、ChatRoomScreen.Avatar)。
  // 判据只看「消费面里是否又声明了共享组件同名标识」,不要求它长得像组件(同名声明即拦)。
  {
    id: 'R33',
    label: '本地同名组件影子实现(与共享组件同名却另写一份)',
    count: countLocalShadowComponent,
    fix: '共享组件一律直接 import(@ihui/ui-native 的 Avatar / Badge / Button / Card 等,ScreenStates 的 EmptyState/ErrorState/ScreenSkeleton,RatingStars 的评分星星、LabeledField 的带标签字段、OptionChip 的可选标签);确需封装就另起语义名(如 ToneBadge),不得与共享组件同名',
  },
  // R34:<Button> 叠旧外观(2026-12-16 立)。Button 与 buttonAppearance 曾并行两套外观,
  // 共用样式键把 ...buttonAppearance(...) 挂在 <Button> 上时,className 固定高度会压过
  // minHeight,真实按钮尺寸与 token 不一致。新档从 0 起判,Button 只允许 variant/size。
  {
    id: 'R34',
    label: 'Button 仍叠 buttonAppearance 外观块(两套按钮外观打架)',
    count: countButtonWithLegacyAppearance,
    fix: 'Button 外观只走 variant(default/secondary/tertiary/ghost/outline/destructive)与 size(mini/sm/regular/md/lg/touch),样式键只留布局;只有 Tappable/PressScale 等遗留容器才展开 buttonAppearance',
  },
  // R35:<Button> 手写视觉覆盖(2026-12-16 立)。R34 只拦 buttonAppearance 旧外观块,
  // 各屏仍散落 backgroundColor / borderColor / borderRadius / borderWidth / fontSize /
  // fontWeight 直接改 Button 外观 —— 等于同一颗按钮在基座外又维护第二套视觉。
  // 正路:外观走 Button 的 variant/size;样式键只留布局。真正不能套档位的品类身份色
  // (VIP 金、微信绿、上传占位框等)在样式键或标签上方留 `button-exempt: 原因`。
  {
    id: 'R35',
    label: 'Button 仍叠手写视觉覆盖(底色/描边/圆角/字号)',
    count: countButtonWithVisualOverride,
    fix: 'Button 外观只走 variant/size,样式键只留定位/尺寸/间距/flex/gap;品类身份色等确需例外时在样式键或标签上方写 `button-exempt: 原因`',
  },
  // R36:头像框描边零容忍(2026-12-17 李总定档:「头像框就不允许有描边」)。
  // 上一版只把 2dp/名次色收成 1px + stroke 角色,仍不符合口径 —— 头像框根本不该有任何描边。
  // 判据:样式键名含 avatar(输入框 avatarUrlInput 等除外)的样式块与头像命名文件/内联行,
  //   只要出现 borderWidth / borderColor(含各边)非零宽度或任何颜色 ⇒ 判红;
  //   padding + backgroundColor 铺「伪描边环」同样判红。允许 borderWidth: 0(显式清零)。
  // 新档从 0 起判:收口当日全仓即 0,不进基线。
  {
    id: 'R36',
    label: '头像框带描边(任何 borderWidth/borderColor/伪描边环)',
    count: countAvatarBorder,
    fix: '头像框一律不画描边:删除 avatar 样式块与头像组件上的 borderWidth/borderColor(含各边)与 padding+backgroundColor 伪环;需要区分层次靠底色/间距,状态改右下角小圆角方点,名称/名次色只进徽章',
  },
  // R37:头像禁圆禁胶囊(2026-12-17 李总定档:「头像不能是圆形」)。
  // 旧圆角守门的几何定性把「正方盒 + 半径取到短边一半」当归档的真圆装饰件放行,
  // 而 RN 这边头像又惯用 rnRadiusFor.full / rnRadius['2xl'](16) 压 32px 盒 / AVATAR_SIZE/2,
  // 结果头像全是正圆。本档按盒形算账:头像边框圆角必须严格小于短边一半;显式 full 直接判红。
  {
    id: 'R37',
    label: '头像成圆/胶囊(full、半径≥短边一半、rounded-full)',
    count: countAvatarShape,
    fix: "头像圆角取小于短边一半的档位:12~16px 取 control(6) 或 tiny(2),22~32px 取 card(8) 或 panel(12),≥48px 取 hero(16);禁止 rnRadiusFor.full / RADIUS_FULL / rnRadius['2xl'] 压 32px 及以下小盒、禁止 AVATAR_SIZE / 2、禁止 rounded-full",
  },
  // R38:手写选择片(2026-12-17 立)。可选标签/分页/开关片曾散落在数十个屏里用
  // Tappable + 本地 *Chip / *ChipActive 样式自绘,选中态与底色各写一套。唯一出口 =
  // @ihui/ui-native 的 OptionChip(variant/palette 承接语义色,role 承接单选/多选/页签)。
  // 判据只看消费面(排除 ui-native 基座与测试)的 Tappable 块:
  //   a) 角色 radio/checkbox 且块内没有共享 Radio/Checkbox/Button —— 纯度自绘选择件即红;
  //   b) Tappable 样式引用了 *ChipActive/*PillActive 等选中态样式键,或 *Chip/*Pill + 选中状态。
  {
    id: 'R38',
    label: '手写选择片(Tappable/Button + 本地样式或 className 自绘)',
    count: countHandRolledOptionChip,
    fix: '可选/分页/开关标签一律改用 @ihui/ui-native 的 OptionChip:选中走 selected,单选/多选/页签走 role="radio|checkbox|tab|button",颜色/字重走 variant 或 palette,几何/圆角/描边由共享基座兜底;禁止用 Tappable/Button 配 bg-cta/bg-muted 或 brand.cta 内联样式自绘紧凑选择片;仅整行列表项/卡片(内含共享 Checkbox/Radio)保留行级 Tappable',
  },
  // R39:头像重复手绘(2026-12-17 立,李总「所有组件统一走共享实现」)。
  // 身份头像曾散落在几十个屏里各自拼 AppImage/Image + View 兜底 + Text 首字,
  // 圆角/底色/失败兜底/首字规则各不相同。唯一出口 = @ihui/ui-native 的 Avatar。
  // 判据:消费面(排除 ui-native 基座与测试)里:
  //   a) <AppImage>/<Image> 的 style 表达式引用 *avatar* 样式键;
  //   b) <Text> 引用 *avatar*Fallback/Text/Placeholder/Initials 样式键;
  //   c) 直接调用 avatarInitial( 自算首字。
  // 静态宣传图/骨架等非身份头像用非 avatar 命名样式键,不靠豁免放行。
  {
    id: 'R39',
    label: '头像重复手绘(本地 AppImage/Image + 兜底 Text + avatarInitial)',
    count: countHandRolledAvatar,
    fix: '身份头像一律改用 @ihui/ui-native 的 Avatar:传 size/name/source,圆角、底色、图片覆盖、失败与首字兜底由共享基座统一;禁止在页面里用 AppImage/Image + Text 自拼头像或自调 avatarInitial',
  },
  // R40:非 Button 路径直取 buttonAppearance(2026-12-17 立,李总「所有按钮都得统一」)。
  // 按钮外观基座只在 @ihui/ui-native 的 button.tsx 内部使用;消费面仍散落
  // `...buttonAppearance(tk, ...)` 手拼 View/Tappable 按钮,导致禁用态、按压反馈、
  // 主题翻面、高度档位各自为政。所有消费面按钮统一走共享 Button(variant/size)。
  {
    id: 'R40',
    label: '非 Button 路径直取 buttonAppearance 自绘按钮外观',
    count: countDirectButtonAppearance,
    fix: '删掉消费面对 buttonAppearance 的直接调用,按钮改用 @ihui/ui-native 的 Button(variant/size);不可点占位用 Button disabled;样式只留布局/宽度/外边距',
  },
  // R41:Button 仍用 className 手写底色/圆角/内边距等视觉覆盖(2026-12-17 立)。
  // R35 只盯 style 覆盖,className 里的 `bg-cta/bg-warning/rounded-md/px-4/py-2.5`
  // 会绕过基座 variant/size,造成同一粒按钮各屏各长一张脸。视觉档一律回到
  // buttonVariants 的 variant/size;className/style 只留外边距、宽高、对齐等布局。
  {
    id: 'R41',
    label: 'Button 用 className 手写底色/圆角/内边距等视觉覆盖',
    count: countButtonClassNameVisualOverride,
    fix: '删掉 Button className 上的 bg-*/rounded*/px-*/py-*/p-*/border-* 视觉类,改用共享 Button 的 variant/size;确认态请用共享语义变体(如 warning / warning-soft);className 只留外边距、宽高、对齐等布局类',
  },
  // R42:手写复选框盒(2026-12-17 立,李总「所有组件统一走共享实现」)。
  // 复选框曾散落各屏自绘 16–20px 带描边小盒 + Check 图标,选中色、圆角、描边、
  // 勾号各自为政;绑定行内交互的还容易与共享 Checkbox 行为分叉。唯一出口 =
  // @ihui/ui-native 的 Checkbox(整行可点留空 onCheckedChange,独立勾选传回调)。
  // 判据:
  //   a) StyleSheet 键名含 check / SwitchBox 且同时定义 width+height+borderRadius+
  //      (borderWidth|borderColor|backgroundColor) 的本地勾选框盒;
  //   b) 行内 <View className="... h-4/w-4 ... rounded/border/bg-*"> 紧包 <Check 图标>。
  {
    id: 'R42',
    label: '手写复选框盒(本地 check/checkBox 样式或 className 自绘 + Check 图标)',
    count: countHandRolledCheckbox,
    fix: '复选框一律改用 @ihui/ui-native 的 Checkbox:整行可点时留空 onCheckedChange 渲染纯视觉勾选框,由外层行响应按压;独立勾选传 onCheckedChange;禁止自绘带描边小盒或 h-4 w-4 bg-*/border-* 选中块 + Check 图标',
  },
  // R43:手写关闭按钮(2026-12-17 立,李总「所有按钮统一走共享实现」)。
  // 关闭钮曾散落各屏用 Tappable/Pressable 包一个 X/CloseIcon 自绘,命中区、图标尺寸、
  // 按压态、无障碍角色各屏一套。唯一出口 = @ihui/rn-app 的 CloseButton(尺寸取
  // ICON_BUTTON_SIZES 五档、颜色走 muted/primary/onDark、交互继承共享 Button)。
  // 判据:
  //   a) <Tappable|Pressable ...> 的 accessibilityLabel 为关闭/close/dismiss/收起类文案
  //      (含 t('common.close')/closeLabel/关闭),且标签体内直接渲染 <X|CloseIcon>;
  //   b) 带三元切换的搜索开关(如 t('common.close') : t('common.search'))、纯文字「收起」、
  //      删除/移除角标(accessibilityLabel 非关闭类)与遮罩层不在此档。
  {
    id: 'R43',
    label: '手写关闭按钮(Tappable/Pressable + X/CloseIcon 自绘)',
    count: countHandRolledCloseButton,
    fix: '关闭按钮一律改用 @ihui/ui-native 的 CloseButton:尺寸取 3xs/2xs/sm/lg/xl 五档,色调取 muted/primary/onDark,无障碍文案经 accessibilityLabel 传入;禁止再自绘 Tappable/Pressable 包 X/CloseIcon',
  },
  // R44:手写纯图标按钮(2026-12-17 立,李总「所有按钮都得统一 整个项目不允许乱七八糟」)。
  // 纯图标钮曾散落 91 处 <Tappable> 包单个 lucide 图标自绘,命中区/按压态/禁用态/图标尺寸
  // 各屏一套。唯一出口 = @ihui/ui-native 的 Button(variant="icon-muted|secondary|tertiary|
  // destructive|overlay...", size="icon-3xs..icon-xl")。
  // 判据:非测试文件的 <Tappable> 标签体只含一个自闭合图标元素,且不是图片手势类——
  // accessibilityRole 为 image/imagebutton 等非 button 角色、或只挂 onLongPress 不挂 onPress
  // 的长按手势(二维码/图片保存)不在此档。
  {
    id: 'R44',
    label: '手写纯图标按钮(Tappable 包单个图标自绘)',
    count: countHandRolledIconButton,
    fix: '纯图标按钮一律改用 @ihui/ui-native 的 Button:variant="icon-muted|secondary|tertiary|destructive|overlay...",size="xs|sm|default|lg|icon-xs|icon|icon-lg|icon-xl";样式只留布局,禁止再写 Tappable 包单个图标自绘',
  },
  // R45:手写骨架屏(2026-12-17 立,李总「所有组件统一整合共用一个」)。
  // 各屏曾自建 skeletonTitle / skeletonRow / skeletonLine 等样式块,肤色/圆角/高度/呼吸动画各屏一套,
  // 且多数是静态灰块(暗档还是浅灰底,加载时一片白斑)。
  // 唯一出口 = packages/app/src/components/ScreenStates.tsx 的 ScreenSkeleton(list/card/grid 三档,
  // 底色 surface.muted + 呼吸动画),RN 端 Loading variant="skeleton" 只是它的薄壳。
  // 判据:非测试文件、且不在两个共享出口文件里的 `(skeleton|shimmer)*` 样式键,其样式体含
  // height/width/backgroundColor/borderRadius 任一视觉属性即计 1;仅布局包裹(如 skeletonRoot 只给
  // padding)不算手写骨架块。
  {
    id: 'R45',
    label: '手写骨架屏(skeleton*/shimmer* 自绘样式块)',
    count: countHandRolledSkeleton,
    fix: '骨架加载态一律改用 components/ScreenStates 的 ScreenSkeleton(variant="list|card|grid", count, colorScheme 显式传主题)或 Loading variant="skeleton";禁止再写本地 skeleton*/shimmer* 骨架块样式',
  },
  // R46:手写页内错误提示条(2026-12-18 立,李总「请求超时这类报错怎么能在这显示?为啥没统一到
  // 全项目唯一的从上往下滑出的错误弹窗?」)。
  // 病根:2026-12-09 的「临时错误统一走 ErrorToast」只写在 ErrorToast.tsx 注释里,没有任何机器判据,
  // 约定还留了「阻断态保留页内 retry 区」的模糊口子;结果各屏各自在页面流里画红条 + 重试按钮
  // (errorBar/errorRow/errorBox/errorWrap/errorAlert…),同一件事几十条出口,补丁一路绿灯。
  //
  // 错误呈现三分类(唯一决策表):
  //   ① 非阻断/可重试失败(页面已有内容)→ ErrorToast(顶部滑下,唯一出口)
  //   ② 整屏/整块无内容可展示(必须重试才能继续)→ ScreenStates.ErrorState(共享件自带重试)
  //   ③ 表单字段校验错误 → 留在字段/提交按钮附近(统一用 FieldError 组件)
  // 取消第四形态「页内错误提示条 + 重试按钮」;恢复入口走 ErrorState 或内容区本身可点重试。
  //
  // 判据(非测试、非统一出口白名单文件):
  //   a) 样式键定义命中所有错误提示族样式键(error/err/fail/failed 前缀的 camelCase 键,
  //      如 error/errorText/errorLine/errorBar/errorAlert/errLine/failedTag/failedText);
  //   b) JSX 里引用 styles.<上述错误键>(含 styles['errorText']);
  //   c) accessibilityRole="alert"(非白名单组件内自绘 alert 容器)。
  // 行内留痕 `error-presentation-exempt: 原因`(命中行上方 8 行内)放行;`button-exempt` 不能代免。
  // 存量按棘轮只拦新增(基线=HEAD 面逐文件计数),逐批迁移到 ErrorToast / ErrorState。
  {
    id: 'R46',
    label:
      '手写页内错误呈现(本地 error*/err*/fail* 样式键、样式引用或 alert 容器,未走 ErrorToast/ErrorState/FieldError)',
    count: countHandRolledErrorBar,
    fix: '错误提示只走三分类唯一出口:非阻断加载失败用 ErrorToast(顶部滑下);整屏/整块无内容可展示用 ScreenStates.ErrorState(自带重试);表单字段校验错误用 FieldError 留在字段旁。删掉本地 error/errorText/errorLine/errorBar/err*/failed* 样式与自绘 alert 条;确需例外(非错误文案的状态映射键等)在命中行上方写 `error-presentation-exempt: 原因`',
  },
  // R47:弹层/表单取消键描边回潮(2026-12-19 李总「取消按钮是谁要求的要有描边」立规)。
  // 病根:取消键的按钮档位此前没有唯一决策表——工具条风格的 outline(透明底+1px 描边)被顺手
  // 用在编辑资料弹层底栏、模型配置弹层、银行卡表单、团队知识表单等成对动作行里,主次倒挂
  // (描边抢眼、取消比保存还像主操作),各屏各写各的。
  // 唯一设计决策:
  //   · 弹层固定底栏(footer)内禁止出现 outline(不论文案);
  //   · 表单成对动作行的取消键(取消/取消编辑/common.cancel/...cancelBtn)禁止 outline,统一
  //     `variant="tertiary"`(灰底无框,次操作)或 ghost;主操作统一默认档或 destructive;
  //   · outline 只留给工具条/独立控件的描边按钮,不得表示「取消/关闭」。
  // 判据(AST):显式 variant="outline" 的 Button/ActionButton/MoneyCtaButton,命中任一即计 1:
  //   a) 祖先 JSX 属性名为 footer(弹层动作区);或
  //   b) 所在动作行(最近非 Fragment 容器,排除 ScrollView/FlatList/SectionList)里有主操作
  //      兄弟按钮(非 outline/ghost/tertiary 且文案为 保存/确认/提交/删除/完成/导入 族),
  //      且本按钮文案命中取消族。
  // 误报逃生舱:命中行上方 8 行内写 `cancel-outline-exempt: <非空理由>` 放行(一处只认领一条)。
  {
    id: 'R47',
    label: '弹层底栏/表单取消键误用 outline 描边',
    count: countMisusedOutlineCancel,
    fix: '弹层固定底栏 footer 内改掉 outline;表单成对动作行的取消/次操作统一用 <Button variant="tertiary">(灰底无框)或 variant="ghost",主操作保持默认档/destructive;outline 只用于工具条和独立控件。确属工具条特例在命中行上方写 `cancel-outline-exempt: 原因`',
  },
  // R48:PressScale 双层样式/containerStyle 回潮(2026-12-19 李总「根治并定死整个项目唯一要求」)。
  // 病根:PressScale 曾是外层 Animated.View(containerStyle)+ 内层 Pressable(style) 的双层结构。
  // 外层只有内层一个子节点,alignItems/justifyContent/gap/flexDirection 放在外层等于失效;
  // 「我的」页快捷宫格把 quickItem 传给了 containerStyle,内层 Pressable 被 4 字标签撑宽后,
  // 固定 64 的图标盒贴左偏斜 10dp(2 字标签比 64 窄所以恰好正常,问题长期被掩盖)。
  // 唯一规范:PressScale 必须单节点单 style(Animated.createAnimatedComponent(Pressable)),
  // 布局与外观全在同一个 style 上;禁止 containerStyle、禁止再在 PressScale 外层包容器。
  // 判据(a):任意 TSX 的 <PressScale> 上出现 containerStyle 属性 → 计 1/处;
  // 判据(b):press-scale.tsx 代码面重新出现 containerStyle 标识符,或再次出现
  //          <Animated.View> 内包 <Pressable> 的双节点结构 → 各计 1。
  {
    id: 'R48',
    label: 'PressScale 双层样式/containerStyle 回潮(必须单节点单 style)',
    count: countPressScaleDualStyle,
    fix: 'PressScale 只能是单节点(Animated.createAnimatedComponent(Pressable)),布局与外观一律写唯一 style;禁止 containerStyle、禁止外层 Animated.View 再包 Pressable;宫格图标+文字必须在同一 alignItems:center + gap 的容器里,不得靠 Text textAlign 掩盖图标偏斜',
  },
  // R49:输入框重复手写外壳样式/focusedStyle 回潮(2026-12-23 李总「所有组件必须统一,整个项目不允许乱七八糟」)。
  // 病根:共享 TextField 已统一提供 1px 描边、圆角、输入底、正文排版与聚焦墨档,但 89 个调用文件
  // 仍在各处手写 border/backgroundColor/padding/minHeight/focusedStyle,导致同一输入框在不同页面
  // 底色、圆角、高度、聚焦反馈互相冲突。唯一规范:外壳全部归 TextField,调用方只保留字档
  // (fontSize/lineHeight/color/fontFamily/letterSpacing/textAlign 等)与多行 minHeight/maxHeight;
  // 组合输入壳(外层壳独占边框与聚焦)内部布局确需内边距时,在样式块或调用点上方写
  // input-exempt: <非空理由> 留痕放行。
  {
    id: 'R49',
    label: 'TextField 重复输入壳样式/focusedStyle 回潮(外壳必须归共享 TextField)',
    count: countTextFieldChromeOverride,
    fix: '删掉 TextField/LabeledField/PasswordField 调用方的边框/圆角/底色/内边距/单行高度与 focusedStyle,只保留字号/行高/字色/字距/对齐与多行 minHeight/maxHeight;组合输入壳内部布局用 input-exempt: 原因 留痕',
  },
  // R50:复合输入壳缺 InputShellProvider 回潮(2026-12-23 李总「彻底根治,杜绝再发生」)。
  // 病根:共享 TextField 默认自画 1px line.container 描边 + inputBg 底色 + 圆角;若外层
  // View/PasswordField/LabeledField 容器也画一层描边/底色/圆角(如手机号区号行、¥ 价格行、
  // 聊天输入卡),两层壳会同时可见成双圈/双底色。唯一规范:外层壳独占描边与聚焦时,必须用
  // InputShellProvider 包住内部输入组件,让共享 TextField 经 provider 清零内层边框与底色;
  // 非输入壳卡片(无行/高特征或底色/描边透明)不要套 provider。确属特例写 input-exempt: 原因。
  {
    id: 'R50',
    label: '复合输入壳未接 InputShellProvider(外层壳与 TextField 默认壳叠成双圈回潮)',
    count: countCompositeInputShellWithoutProvider,
    fix: '外层容器画输入壳(描边+底色+圆角+flexDirection row / alignItems center / height / minHeight 特征)时,用 <InputShellProvider> 包住内部 TextField/LabeledField/PasswordField,由外层壳独占描边与聚焦、内层清零边框底色;或删掉外层壳改由共享输入框自画;非输入壳卡片勿套 provider;特例写 input-exempt: 原因 留痕',
  },
  // R51:对话输入框底栏 / 画布工具栏跨端漂移回潮(2026-12-24 李总「底部的按钮跟 Web 一致吗/彻底根治」)。
  // 病根:Web 早已把语音笔记收进「+ → 更多工具」、底栏右簇固定为实时语音(AudioLines 32)→模型
  // (上限 160)→发送;画布缩放簇固定在顶栏右簇(- → 100% → + → 适配),底部只悬浮回到最新。RN 各写
  // 一套导致真机底栏多出波形/Mic 偏大、画布底部多出 + - 两个缩放钮。唯一规范:与 Web 同架构同序,
  // 复用共享组件,禁止再为底栏加 voiceNoteNode 插槽或在画布底部另起缩放条。
  {
    id: 'R51',
    label: '对话底栏 / 画布工具栏与 Web 基准漂移回潮',
    count: countComposerToolbarDrift,
    fix: 'RN 底栏只保留「+ … 实时语音(AudioLines 32×32、icon) → 模型(maxWidth 160) → 发送」,语音笔记从 + 面板进入,禁止 voiceNoteNode / 40px Mic 回退;画布顶栏右簇按 Web 顺序 缩小→100%→放大→适配,底部只留居中悬浮的回到最新,禁止 bottomBar/zoomControls;对照 apps/mobile-rn/tests/composer-toolbar-web-parity.test.ts',
  },
]

/**
 * R25 专用计数:`Alert.alert(...)` / `Alert.prompt(...)` 直取 —— 原生提示窗的第二条出口。
 *
 * 唯一出口 = apps/mobile-rn/src/components/BottomPops.tsx 的 `appAlert(title, message?, buttons?)`,
 * 签名与 RN `Alert.alert` 同形、端内自绘引导层,两端同一张脸。
 *
 * 只判"直取调用":先赋给局部变量再调(`const A = Alert; A.alert(x)`)不是本档指纹 ——
 * 那种写法要绕过 lint 与 code review 两道,不在射程内。排除测试文件与出口文件自身。
 *
 * 行内留痕写在该调用上方 8 行内即可,块注释与行注释都认 —— 第三参 raw 是未剥注释的原文,
 * 豁免判定走原文,不走上游 stripComments 之后的 clean 文本。
 */
function countDirectAlert(text, rel, raw) {
  if (/\/__tests__\/|\/tests\//.test(rel || '')) return 0
  const ALLOW_FILES = [/\/mobile-rn\/src\/components\/BottomPops\.tsx$/]
  if (rel && ALLOW_FILES.some((re) => re.test(rel))) return 0
  const mask = stripAllCommentsKeepLen(text)
  const rawLines = (raw ?? text).split('\n')
  const lineStarts = [0]
  for (let k = 0; k < mask.length; k++) if (mask[k] === '\n') lineStarts.push(k + 1)
  const used = new Set()
  /** 该行往上 8 行内写 `alert-exempt: 原因` 即放行;一条只认领一处 */
  const exempted = (idx) => {
    const ln = lineOf(idx, lineStarts)
    for (let j = ln; j >= Math.max(0, ln - 8); j--) {
      if (/alert-exempt:/.test(rawLines[j]) && !used.has(j)) {
        used.add(j)
        return true
      }
    }
    return false
  }
  let n = 0
  const re = /\bAlert\s*\.\s*(?:alert|prompt)\s*\(/g
  let m
  while ((m = re.exec(mask))) {
    if (exempted(m.index)) continue
    n += 1
  }
  return n
}

/**
 * R26 专用计数:手写按钮外观块 —— 样式块同时带「底色(或描边) + 圆角 + 高度(或上下内边距)」,
 * 却没有展开 buttonAppearance 的,就是"每屏自己搓一套按钮"。
 *
 * 2026-12-16 补词缝:此前只认显式 height/minHeight,大量用 paddingVertical 撑高的按钮
 * (如 6/8/10/12 的 py 档)逃出判据;补认 paddingVertical 后与显式高度同尺。
 * 2026-12-16 再补两处词缝:① 按钮键名不只 *Btn/*Button,`submit`/`retry`/`cta`/`action`/
 * `trigger`/`ghost` 等语义键同样是按钮(大小写不敏感,含 Small/Large/Mini 变体);
 * ② 纯描边按钮(只有 borderWidth + borderColor,没有 backgroundColor)同样计入。
 *
 * 判据边界(与 scripts 里的收编口径一致):
 * - 键名必须是按钮族(*Btn / *Button / *Submit / *Retry / *Cta / *Action / *Trigger / *Ghost /
 *   *Confirm / *Cancel / *Withdraw / *Upgrade / *Purchase / *Complete / *Follow / *Logout / *Go),
 *   `submitBtnText` 这类文字键、`answerEntry`/`masterEntry` 这类入口卡片不算;
 * - 状态叠加键(*Pressed / *Disabled / *Active / *Hover / *Face)不算按钮本体;
 * - 方形图标钮(显式 width + height 两个数)不在此档 —— 图标钮的几何归 ICON_BUTTON_SIZES,
 *   收进来会把 130 处图标按钮误判成"按钮乱写";
 * - `width: '100%'` / auto / flex 仍算按钮(全宽 CTA 是常态);
 * - 行内留痕 `button-exempt: 原因`(写在该样式键上方 6 行内)放行,一处只认领一块;
 * - 先剥注释再判,注释里的示例不算;测试文件与 button-appearance.ts 本体免判。
 */
const R26_BTN_KEY =
  /(?:(?:Btn|Button)(?:Outline|Solid|Fill|Primary|Secondary|Ghost|Danger|Small|Large|Mini)?|Submit|Retry|Cta|Action|Trigger|Ghost|Confirm|Cancel|Withdraw|Upgrade|Purchase|Complete|Follow|Logout|Go)(?:Small|Large|Mini)?$|^(?:btn|button)(?:Outline|Solid|Fill|Primary|Secondary|Ghost|Danger|Text|Small|Large|Mini)?$/i
const R26_STATE_KEY = /(?:Pressed|Disabled|Active|Hover|Face)$/i

function countHandRolledButtonBlocks(text, rel, original) {
  if (/\/__tests__\/|\/tests\//.test(rel || '')) return 0
  if (/\/packages\/ui-native\/src\/button-appearance\.ts$/.test(rel || '')) return 0
  const mask = stripAllCommentsKeepLen(text)
  const raw = (original || text).split('\n')
  const lines = mask.split('\n')
  let key = null
  let start = 0
  let body = []
  let n = 0
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]
    const km = line.match(/^\s{2,4}(?:'([^']+)'|"([^"]+)"|([A-Za-z0-9_$]+))\s*:\s*{\s*$/)
    if (km) {
      key = km[1] || km[2] || km[3]
      start = i
      body = []
      continue
    }
    // 2026-12-16 补词缝:块尾可带类型断言 `} as ViewStyle,` / `} as const,`(原正则只认裸 `},`),
    // 否则 21 块手写按钮借此逃出 R26 判据;断言不是豁免,仍按同一把尺计数。
    if (key && /^\s{2,4}\}\s*(?:(?:as|satisfies)\s+[A-Za-z0-9_$.<>[\]]+\s*)?,?\s*$/.test(line)) {
      if (R26_BTN_KEY.test(key) && !R26_STATE_KEY.test(key)) {
        const b = body.join('\n')
        const exempt = raw
          .slice(Math.max(0, start - 6), start + 1)
          .some((l) => /button-exempt:/.test(l))
        const hasBg = /backgroundColor\s*:/.test(b)
        const hasBorder = /borderWidth\s*:/.test(b) && /borderColor\s*:/.test(b)
        const hasHeight = /(?:^|\n)\s*(?:minHeight|height)\s*:/.test(b)
        const hasPaddingV = /(?:^|\n)\s*paddingVertical\s*:/.test(b)
        // 2026-12-17 补词缝:按钮高度不一定写 height/paddingVertical —— 简写 padding 与
        // paddingTop/paddingBottom 撑高的手写按钮(如 Help 相邻文章卡、选文件钮)此前全漏判。
        const hasPaddingShorthand = /(?:^|\n)\s*padding(?:Top|Bottom)?\s*:/.test(b)
        const hasRadius = /borderRadius\s*:/.test(b)
        const migrated = /buttonAppearance\s*\(/.test(b)
        const width = (b.match(/^\s*width\s*:\s*([^,\n]+)/m) || [])[1]
        const fullWidth = width ? /100%|auto|flex/.test(width) : false
        const squareIcon = width && !fullWidth
        if (
          !exempt &&
          !migrated &&
          (hasBg || hasBorder) &&
          (hasHeight || hasPaddingV || hasPaddingShorthand) &&
          hasRadius &&
          !squareIcon
        )
          n += 1
      }
      key = null
    }
    if (key) body.push(line)
  }
  return n
}

/**
 * R32 专用计数:手搓徽标几何 —— 徽标盒未展开 badgeBox、徽标文字未展开 badgeTextStyle。
 *
 * 判据边界:
 * - 盒档只认标签徽标:带 backgroundColor + (paddingHorizontal|paddingVertical) + borderRadius,
 *   且未展开 ...badgeBox;带 width/height/minWidth/minHeight 或 position:absolute 的方形计数角标/
 *   图标圆徽不走本档(它们归 BADGE_* 方形档与图标几何);
 * - 文字档只认带 fontSize/lineHeight 的 *Badge*Text,纯颜色叠加(如 badgeReadyText: { color })不算;
 * - 行内留痕 `badge-exempt: 原因`(样式键上方 6 行内)放行;测试文件与 badge-appearance.ts 本体免判。
 */
function countHandRolledBadge(text, rel, original) {
  if (/\/__tests__\/|\/tests\//.test(rel || '')) return 0
  if (/\/packages\/ui-native\/src\/badge-appearance\.ts$/.test(rel || '')) return 0
  const mask = stripAllCommentsKeepLen(text)
  const raw = (original || text).split('\n')
  const lines = mask.split('\n')
  let n = 0
  for (let i = 0; i < lines.length; i++) {
    const km = lines[i].match(/^\s{2,6}(?:'([^']+)'|"([^"]+)"|([A-Za-z0-9_$]+))\s*:\s*\{/)
    if (!km) continue
    const key = km[1] || km[2] || km[3]
    const isBox = /badge$/i.test(key)
    const isText = /badge.*text$/i.test(key)
    if (!isBox && !isText) continue
    const start = i
    const openIdx = lines[i].indexOf('{')
    const after = lines[i].slice(openIdx + 1)
    let depth = 1
    for (const ch of after) {
      if (ch === '{') depth += 1
      else if (ch === '}') depth -= 1
    }
    let body = ''
    let end = i
    if (depth <= 0) {
      body = after.slice(0, after.lastIndexOf('}'))
    } else {
      const parts = [after]
      for (let j = i + 1; j < lines.length; j++) {
        const l = lines[j]
        for (const ch of l) {
          if (ch === '{') depth += 1
          else if (ch === '}') depth -= 1
        }
        if (depth <= 0) {
          parts.push(l.slice(0, l.lastIndexOf('}')))
          end = j
          break
        }
        parts.push(l)
      }
      body = parts.join('\n')
    }
    i = end
    const exempt = raw.slice(Math.max(0, start - 6), start + 1).some((l) => /badge-exempt:/.test(l))
    if (exempt) continue
    if (isBox) {
      const hasGeometry =
        /backgroundColor\s*:/.test(body) &&
        /(?:^|\n)\s*(?:paddingHorizontal|paddingVertical)\s*:/.test(body) &&
        /(?:^|\n)\s*borderRadius\s*:/.test(body)
      const migrated = /\.\.\.badgeBox\b/.test(body)
      const special =
        /(?:^|\n)\s*(?:width|height|minWidth|minHeight)\s*:/.test(body) ||
        /(?:^|\n)\s*position\s*:\s*['"]absolute['"]/.test(body)
      if (hasGeometry && !migrated && !special) n += 1
    }
    if (isText) {
      const hasGeometry = /(?:^|\n)\s*(?:fontSize|lineHeight)\s*:/.test(body)
      const migrated = /badgeTextStyle/.test(body)
      if (hasGeometry && !migrated) n += 1
    }
  }
  return n
}

/**
 * R27 专用计数:手搓搜索框 —— 「搜索」这件事的第二套外壳。
 *
 * 唯一出口 = packages/app/src/components/SearchInput.tsx(40 高 / control 圆角 / stroke.default 描边 /
 * 内置放大镜与清除 / 聚焦品牌色 / 可选语音切换)。实测端内有 15 个文件仍用
 * `TextField`+`placeholder` 手搓搜索框,形态各异:44 高 + stroke.strong 描边 + 绝对定位图标、
 * 或自带清除按钮却与 SearchInput 不同色(2026-12-15 全部功能页收编时逐屏核对)。
 *
 * 判据只认"搜索语义的 placeholder":值里含`搜索`或`search`/`Search`,且同文件出现
 * `TextField`/`TextInput` 组件、又没走 `SearchInput`。**不认**普通输入框(placeholder 是
 * "请输入名称"之类) —— 那些属 R4 裸 TextInput 档,不是本档。
 *
 * 整体放行:已 import `SearchInput` 的文件(说明搜索框已走出口,残留的 TextField 是别的输入)、
 * SearchInput/SearchBar 本体、测试文件。
 *
 * 行内豁免 `search-exempt: <原因>`:紧邻(同段,前后 3 行内)的 placeholder 不计。只给
 * "语义上不是搜索框、但 placeholder 文案恰好带 search 字样"的场景(例:深度研究的研究命题
 * 输入区,3 行高的 textarea,换成 40 高搜索井会把多行输入压成一行)。
 * 存量按 HEAD 逐文件差值棘轮只拦新增(首版基线 15 处)。
 */
const R27_PLACEHOLDER = /\bplaceholder\s*=\s*(\{[^}]*\}|"[^"]*"|'[^']*'|`[^`]*`)/g
const R27_SEARCH_WORD = /搜索|[Ss]earch/
const R27_EXEMPT = /search-exempt:\s*\S/
const R27_EXEMPT_RADIUS = 10

/**
 * R28 专用计数:`<SearchInput>` 没传 colorScheme。
 *
 * 该组件签名是 `colorScheme = 'light'`,漏传不会报错、编译也过,但暗档屏上它按亮档取 token
 * ⇒ 一块白底搜索井糊在深色页面上(亮档 #F5F5F5 页底 + 白卡 + 白搜索井,暗档 #242424 页底
 * 突然出现纯白 40 高圆角块)。收编 45 个调用点时实测命中 1 处(GenericListScreen,壳组件
 * 自己的 colorScheme prop 没往下传)。基线无存量,新增即红。
 */
const R28_TAG = /<SearchInput\b([\s\S]*?)\/>/g

function countSearchInputWithoutScheme(text, rel) {
  if (/\/__tests__\/|\/tests\/|\.test\./.test(rel || '')) return 0
  if (/\/SearchInput\.(tsx|ts)$/i.test(rel || '')) return 0
  const mask = stripAllCommentsKeepLen(text)
  let n = 0
  let m
  R28_TAG.lastIndex = 0
  while ((m = R28_TAG.exec(mask))) {
    if (!/colorScheme/.test(m[1])) n += 1
  }
  return n
}

/**
 * R29 专用计数:fontSize 数值字面量。
 *
 * 字号档唯一源 = @ihui/design-tokens 的 typography(badge 10 / caption 11 / label 12 /
 * bodySm 13 / body 14 / strong 15 / title 16 / …)。三根面里 `fontSize: 13` 这种裸数字
 * 是"同一档字号在每屏各写一遍"——统一批把 21 处收编后基线归零,新增即红。
 *
 * 注释里的示例不算(掩码按长度抹掉注释内容,只留代码)。
 */
const R29_BARE_FONT_SIZE = /\bfontSize:\s*\d/g

function countBareFontSize(text, rel) {
  if (/\/__tests__\/|\/tests\/|\.test\./.test(rel || '')) return 0
  const mask = stripAllCommentsKeepLen(text)
  const m = mask.match(R29_BARE_FONT_SIZE)
  return m ? m.length : 0
}

/**
 * R30 专用计数:Button 的 label 文字色通道是否还在。
 *
 * 只对 packages/ui-native/src/button.tsx 生效:该文件里出现 renderButtonLabel 就必须
 * 同时存在 BUTTON_LABEL_TONE 表。判据刻意写得宽(tone 表怎么组织不管),只保证
 * "按变体上色"这件事没有被当成冗余删掉。
 */
function countButtonLabelWithoutTone(text, rel) {
  if (!/packages\/ui-native\/src\/button\.(tsx|ts)$/.test(rel || '')) return 0
  const mask = stripAllCommentsKeepLen(text)
  if (!/function renderButtonLabel/.test(mask)) return 0
  return /BUTTON_LABEL_TONE/.test(mask) ? 0 : 1
}

/**
 * R31 专用计数:自绘空态的样式键指纹。
 *
 * 空态唯一出口 = ScreenStates.EmptyState(2026-12-15 立,几何见 empty-state-spec)。
 * 屏内另起一套 `emptyText` / `emptyWrap` / `emptyItem` / `emptyBox` / `emptyTip` /
 * `emptyContainer` 样式键,就是「同一件事的第二条出口」——字号、色调、内边距各写一遍,
 * 真机上同一屏的空态与别处不同高、不同灰。
 *
 * 计数口径:命中任一键即该文件记 1 处(空态一组样式是成套的,不按行累加);
 * 已消费共享 `EmptyState` 的文件不计(历史 props 适配壳已删除)。
 * 行内豁免:样式键所在行或上方 6 行写 `empty-exempt: 原因` 即整文件放行(用于确实不是空态的
 * 同名键,如"空草稿"占位)。
 */
const R31_EMPTY_KEYS =
  /\b(?:emptyText|emptyWrap|emptyItem|emptyBox|emptyTip|emptyContainer|emptyStateText|emptyStateWrap)\s*:\s*\{/
// 2026-12-24 扩面:空态标题/描述/块/卡也是自绘空态指纹,即便同文件已引 EmptyState 仍要拦
const R31_EMPTY_LAYOUT_KEYS = /\b(?:emptyTitle|emptyDesc|emptyBlock|emptyCard)\s*:\s*\{/
const R31_EXEMPT = /empty-exempt:\s*\S/
function countHandRolledEmpty(text, rel, raw) {
  if (/\/__tests__\/|\/tests\/|\.test\./.test(rel || '')) return 0
  const mask = stripAllCommentsKeepLen(text)
  const legacyHit = R31_EMPTY_KEYS.test(mask)
  const layoutHit = R31_EMPTY_LAYOUT_KEYS.test(mask)
  if (!legacyHit && !layoutHit) return 0
  // 2026-12-16 补词缝:原判据只要出现 EmptyState 字样就整文件放行,屏内自建
  // function EmptyState() 反而成了免检牌。现只认「真的消费了共享出口」:从 ScreenStates /
  // 或从 @ihui/rn-app(ScreenStates 同源转出)引入 EmptyState。
  const sharedEmpty =
    /import\s+[^;\n]*\bEmptyState\b[^;\n]*from\s+['"](?:@ihui\/rn-app|[^'"]*ScreenStates)['"]/.test(
      mask,
    )
  // 旧键族可吃 sharedEmpty 豁免;新空态版式键(标题/描述/块/卡)必须真正改用 EmptyState 组件
  if (sharedEmpty && !layoutHit) return 0
  const rawLines = (raw ?? text).split('\n')
  for (let i = 0; i < rawLines.length; i++) {
    if (R31_EXEMPT.test(rawLines[i])) return 0
  }
  return 1
}

/**
 * R33 专用计数:本地同名组件影子实现。
 * 共享组件标识(ui-native + ScreenStates 的唯一实现)在消费面里被再次 function/const 声明 ⇒ 计 1。
 * 唯一实现自身文件(ui-native 源码、ScreenStates/SearchInput)与测试文件免判;
 * 端内 common/Loading 属于适配壳/区块级包装,不在此档。
 */
const R33_SHADOW_NAMES =
  /^(?:Avatar|Badge|Button|Card|CardHeader|CardTitle|CardDescription|CardContent|CardFooter|EmptyState|ErrorState|ScreenSkeleton|AppImage|Tappable|Switch|Checkbox|Radio|ProgressBar|AppModal|PressScale|FadeSlideIn|Tooltip|Sheet|Dialog|Collapsible|VipBadge|RatingStars|LabeledField|OptionChip)$/
/**
 * R34 专用计数:<Button> 的 style 引用了含 ...buttonAppearance(...) 的样式块,
 * 或 style 内联直接展开 buttonAppearance —— Button 与旧外观基座两套实现打架。
 * 只判 <Button>(Tappable/PressScale 走 buttonAppearance 是合法遗留形态);
 * 测试与 ui-native Button 本体免判。
 */
function styleBlockUsesButtonAppearance(mask, key) {
  const re = new RegExp(`(?:^|\\n)[ \\t]*${key}\\s*:\\s*\\{`, 'g')
  let m
  while ((m = re.exec(mask))) {
    const open = mask.indexOf('{', m.index + m[0].length - 1)
    if (open < 0) continue
    let depth = 0
    let quote = null
    for (let i = open; i < mask.length; i++) {
      const c = mask[i]
      if (quote) {
        if (c === '\\') i++
        else if (c === quote) quote = null
        continue
      }
      if (c === "'" || c === '"' || c === '`') {
        quote = c
        continue
      }
      if (c === '{') depth++
      else if (c === '}') {
        depth--
        if (depth === 0) {
          if (/buttonAppearance\s*\(/.test(mask.slice(open + 1, i))) return true
          break
        }
      }
    }
  }
  return false
}

function countButtonWithLegacyAppearance(text, rel) {
  if (/\/__tests__\/|\/tests\/|\.test\./.test(rel || '')) return 0
  if (/(?:^|\/)packages\/ui-native\/src\/button\.tsx$/.test(rel || '')) return 0
  const mask = stripAllCommentsKeepLen(text)
  let n = 0
  const cache = new Map()
  const re = /<Button(?![A-Za-z0-9_$])/g
  let m
  while ((m = re.exec(mask))) {
    const start = m.index
    let i = start + m[0].length
    let depth = 0
    let quote = null
    let end = -1
    for (; i < mask.length; i++) {
      const c = mask[i]
      if (quote) {
        if (c === '\\') i++
        else if (c === quote) quote = null
        continue
      }
      if (c === "'" || c === '"') {
        quote = c
        continue
      }
      if (c === '{') depth++
      else if (c === '}') depth--
      else if (c === '>' && depth === 0) {
        end = i
        break
      }
    }
    if (end < 0) continue
    const tag = mask.slice(start, end + 1)
    const sm = /\bstyle=\{/.exec(tag)
    if (!sm) continue
    const open = tag.indexOf('{', sm.index)
    if (open < 0) continue
    let d = 0
    let q = null
    let close = -1
    for (let k = open; k < tag.length; k++) {
      const c = tag[k]
      if (q) {
        if (c === '\\') k++
        else if (c === q) q = null
        continue
      }
      if (c === "'" || c === '"' || c === '`') {
        q = c
        continue
      }
      if (c === '{') d++
      else if (c === '}') {
        d--
        if (d === 0) {
          close = k
          break
        }
      }
    }
    if (close < 0) continue
    const expr = tag.slice(open + 1, close)
    if (/\bbuttonAppearance\s*\(/.test(expr)) {
      n += 1
      continue
    }
    const keys = [...new Set([...expr.matchAll(/styles\.([A-Za-z0-9_]+)/g)].map((x) => x[1]))]
    let legacy = false
    for (const key of keys) {
      if (!cache.has(key)) cache.set(key, styleBlockUsesButtonAppearance(mask, key))
      if (cache.get(key)) {
        legacy = true
        break
      }
    }
    if (legacy) n += 1
  }
  return n
}

const R35_VISUAL_PROP_RE =
  /\b(?:backgroundColor|borderColor|borderRadius|borderWidth|fontSize|fontWeight)\s*:/

/** R35 专用:同文件样式块是否给 Button 叠了视觉属性;块上方 240 字符内留 button-exempt: 的块放行。 */
function styleBlockHasButtonVisualOverride(mask, raw, key) {
  const re = new RegExp(`(?:^|\\n)[ \\t]*${key}\\s*:\\s*\\{`, 'g')
  let m
  while ((m = re.exec(mask))) {
    const blockStart = m.index
    if (raw.slice(Math.max(0, blockStart - 240), blockStart).includes('button-exempt:')) continue
    const open = mask.indexOf('{', blockStart)
    if (open < 0) continue
    let depth = 0
    let quote = null
    for (let i = open; i < mask.length; i++) {
      const c = mask[i]
      if (quote) {
        if (c === '\\') i++
        else if (c === quote) quote = null
        continue
      }
      if (c === "'" || c === '"' || c === '`') {
        quote = c
        continue
      }
      if (c === '{') depth++
      else if (c === '}') {
        depth--
        if (depth === 0) {
          if (R35_VISUAL_PROP_RE.test(mask.slice(open + 1, i))) return true
          break
        }
      }
    }
  }
  return false
}

/** R35 扩面(2026-12-18):样式键是否在当前文件定义(存在即不再向跨文件回落)。 */
function styleBlockExistsIn(mask, key) {
  return new RegExp(`(?:^|\\n)[ \\t]*${key}\\s*:\\s*\\{`).test(mask)
}

/**
 * R35 扩面(2026-12-18):解析样式对象绑定 —— 原来只认字面 `styles.X`,
 * 跨文件 `*-styles.ts`、`useMemo(() => createXxxStyles(tk))` 工厂、任意别名(`s.`/`newStyles.`/
 * `UPDATE_CARD_STYLES.`)全部漏判。返回 `{ [对象名]: 相对模块路径 }`。
 */
function buildStyleModuleBindings(source, rel) {
  const bindings = {}
  const imports = [...source.matchAll(/import\s*\{([^}]*)\}\s*from\s*['"](\.[^'"]+)['"]/g)]
  for (const [, namesRaw, spec] of imports) {
    const base = posix.normalize(posix.join(posix.dirname(rel), spec)).replace(/\.(?:ts|tsx)$/, '')
    for (const item of namesRaw.split(',')) {
      const parts = item.trim().split(/\s+as\s+/)
      const imported = parts[0]?.trim()
      const local = (parts[1] || parts[0])?.trim()
      if (!imported || !local || imported === 'type') continue
      // 1) 直接导入样式对象(import { UPDATE_CARD_STYLES })
      bindings[local] = base
      // 2) 导入工厂函数,本地 const styles = useMemo(() => createXxxStyles(tk), [tk]) / = createXxxStyles(tk)
      const callRe = new RegExp(
        `(?:const|let|var)\\s+([A-Za-z_$][\\w$]*)\\s*(?::[^=]+)?=\\s*(?:[\\s\\S]{0,160}?=>\\s*)?${escRe(imported)}\\s*\\(`,
      )
      for (const cm of source.matchAll(new RegExp(callRe.source, 'g'))) bindings[cm[1]] = base
    }
  }
  return bindings
}

function resolveTextModule(allTexts, base) {
  if (!allTexts) return null
  for (const cand of [`${base}.ts`, `${base}.tsx`, `${base}/index.ts`, `${base}/index.tsx`, base]) {
    if (typeof allTexts[cand] === 'string') return allTexts[cand]
  }
  return null
}

function countButtonWithVisualOverride(text, rel, raw, allTexts) {
  if (/\/__tests__\/|\/tests\/|\.test\./.test(rel || '')) return 0
  if (/(?:^|\/)packages\/ui-native\/src\/button\.tsx$/.test(rel || '')) return 0
  const source = raw ?? text
  const mask = stripAllCommentsKeepLen(source)
  const bindings = buildStyleModuleBindings(source, rel || '')
  const moduleCache = new Map()
  let n = 0
  const cache = new Map()
  const re = /<Button(?![A-Za-z0-9_$])/g
  let m
  while ((m = re.exec(mask))) {
    const start = m.index
    let i = start + m[0].length
    let depth = 0
    let quote = null
    let end = -1
    for (; i < mask.length; i++) {
      const c = mask[i]
      if (quote) {
        if (c === '\\') i++
        else if (c === quote) quote = null
        continue
      }
      if (c === "'" || c === '"') {
        quote = c
        continue
      }
      if (c === '{') depth++
      else if (c === '}') depth--
      else if (c === '>' && depth === 0) {
        end = i
        break
      }
    }
    if (end < 0) continue
    const tag = mask.slice(start, end + 1)
    const sm = /\bstyle=\{/.exec(tag)
    if (!sm) continue
    if (source.slice(Math.max(0, start - 240), end + 1).includes('button-exempt:')) continue
    const open = tag.indexOf('{', sm.index)
    if (open < 0) continue
    let d = 0
    let q = null
    let close = -1
    for (let k = open; k < tag.length; k++) {
      const c = tag[k]
      if (q) {
        if (c === '\\') k++
        else if (c === q) q = null
        continue
      }
      if (c === "'" || c === '"' || c === '`') {
        q = c
        continue
      }
      if (c === '{') d++
      else if (c === '}') {
        d--
        if (d === 0) {
          close = k
          break
        }
      }
    }
    if (close < 0) continue
    const expr = tag.slice(open + 1, close)
    if (R35_VISUAL_PROP_RE.test(expr)) {
      n += 1
      continue
    }
    const pairs = [
      ...new Set(
        [...expr.matchAll(/\b([A-Za-z_$][\w$]*)\s*\.\s*([A-Za-z_$][\w$]*)/g)].map(
          (x) => `${x[1]}.${x[2]}`,
        ),
      ),
    ]
    let hit = false
    for (const pair of pairs) {
      const [obj, key] = pair.split('.')
      if (styleBlockExistsIn(mask, key)) {
        const ck = `same:${key}`
        if (!cache.has(ck)) cache.set(ck, styleBlockHasButtonVisualOverride(mask, source, key))
        if (cache.get(ck)) {
          hit = true
          break
        }
        continue
      }
      const modBase = bindings[obj]
      if (!modBase) continue
      let mod = moduleCache.get(modBase)
      if (!mod) {
        const modText = resolveTextModule(allTexts, modBase)
        if (!modText) continue
        mod = { raw: modText, mask: stripAllCommentsKeepLen(modText) }
        moduleCache.set(modBase, mod)
      }
      if (!styleBlockExistsIn(mod.mask, key)) continue
      const ck = `${modBase}:${key}`
      if (!cache.has(ck)) cache.set(ck, styleBlockHasButtonVisualOverride(mod.mask, mod.raw, key))
      if (cache.get(ck)) {
        hit = true
        break
      }
    }
    if (hit) n += 1
  }
  return n
}

function countLocalShadowComponent(text, rel) {
  if (/\/__tests__\/|\/tests\/|\.test\./.test(rel || '')) return 0
  if (/(?:^|\/)packages\/ui-native\/src\//.test(rel || '')) return 0
  if (
    /(?:^|\/)packages\/app\/src\/components\/(?:ScreenStates|SearchInput|RatingStars|LabeledField)\.tsx$/.test(
      rel || '',
    )
  )
    return 0
  const mask = stripAllCommentsKeepLen(text)
  let n = 0
  const re =
    /^\s*(?:export\s+)?(?:default\s+)?(?:function\s+([A-Z][A-Za-z0-9_]*)\s*\(|(?:const|let|var)\s+([A-Z][A-Za-z0-9_]*)\s*(?::[^=]+)?=)/gm
  let m
  while ((m = re.exec(mask))) {
    const name = m[1] || m[2]
    if (name && R33_SHADOW_NAMES.test(name)) n += 1
  }
  return n
}

function countHandRolledSearchField(text, rel, raw) {
  if (/\/__tests__\/|\/tests\/|\.test\./.test(rel || '')) return 0
  if (/\/(SearchInput|SearchBar|search-input)\.(tsx|ts)$/i.test(rel || '')) return 0
  const mask = stripAllCommentsKeepLen(text)
  if (/SearchInput/.test(mask)) return 0
  if (!/\b(?:TextField|TextInput)\b/.test(mask)) return 0
  // 行内豁免:注释位写 `search-exempt: 原因`(countInText 会先剥注释,原始文本走第三参),
  // 其前后 R27_EXEMPT_RADIUS 行内的 placeholder 不计
  const rawLines = (raw ?? text).split('\n')
  const exempt = new Set()
  for (let i = 0; i < rawLines.length; i++) {
    if (!R27_EXEMPT.test(rawLines[i])) continue
    for (
      let k = Math.max(0, i - R27_EXEMPT_RADIUS);
      k <= Math.min(rawLines.length - 1, i + R27_EXEMPT_RADIUS);
      k++
    ) {
      exempt.add(k)
    }
  }
  const maskLines = mask.split('\n')
  let n = 0
  let m
  for (let i = 0; i < maskLines.length; i++) {
    if (exempt.has(i)) continue
    R27_PLACEHOLDER.lastIndex = 0
    while ((m = R27_PLACEHOLDER.exec(maskLines[i]))) {
      if (R27_SEARCH_WORD.test(m[1])) n += 1
    }
  }
  return n
}

/**
 * R23 专用计数:`setLoadingMore()` / `setHasMore()` 直取 —— 手写分页状态机的指纹。
 *
 * 只认"自己 set 分页 state":这两个 setter 是手写版的必需件(翻页要 `setLoadingMore`,
 * 判到底要 `setHasMore`),而统一出口 `usePaginatedList` 内部本就持有同名 state ⇒
 * 用了 hook 的文件整体免判(若它又冒出来,说明在 hook 之外又搓了一套)。
 *
 * 刻意**不认**的三样:
 * - `onEndReached=` / `loadingMore` 变量名本身 —— 共享层展示屏
 *   (`packages/app/src/features/*`)按 props 收 `onEndReached/loadingMore/hasMore` 是正确的分层
 *   (状态由端提供、渲染由共享屏负责),把它们算进来是假阳性;
 * - `setPage(` —— 纯页码状态(use-pagination)本身合法,且页码翻页屏也在射程内要单独看;
 * - 注释里的字样(先剥注释再判)。
 */
function countHandRolledPaging(text, rel) {
  if (/\/__tests__\/|\/tests\//.test(rel || '')) return 0
  const mask = stripAllCommentsKeepLen(text)
  if (/\busePaginatedList\b/.test(mask)) return 0
  return (
    (mask.match(/\bsetLoadingMore\s*\(/g) || []).length +
    (mask.match(/\bsetHasMore\s*\(/g) || []).length
  )
}

/**
 * R24 专用计数:`Linking.openSettings()` 直取 —— 跳系统设置页的第二条出口。
 *
 * 唯一出口 = packages/ui-native/src/open-external.ts 的 openAppSettings(onFail)。
 * 为什么需要它:9 处全是裸 `await` / `void` 丢弃。Android 上部分 ROM 没有能响应设置
 * Intent 的 Activity 时它会 reject,用户点了"去设置"**什么都没发生**、屏上也不报错;
 * 而"去设置"恰恰是权限被拒之后唯一的自救路径,静默失败等于把用户卡死在门外。
 *
 * 只认 openSettings:同族的 `openURL` 归 R18,`addEventListener('url')` / `getInitialURL()`
 * 是深链监听,三件事不在此档射程。
 */
function countDirectOpenSettings(text, rel) {
  if (/\/__tests__\/|\/tests\//.test(rel || '')) return 0
  const ALLOW_FILES = [
    /\/ui-native\/src\/open-external\.ts$/, // 出口本体
    /\/ui-native\/src\/rn\.ts$/, // RN 门面(兜底定义)
  ]
  if (rel && ALLOW_FILES.some((re) => re.test(rel))) return 0
  return (stripAllCommentsKeepLen(text).match(/\bLinking\s*\.\s*openSettings\s*\(/g) || []).length
}

/**
 * R18 专用计数:`Linking.openURL()` 直取 —— 外链打开的第二条出口。
 *
 * 唯一出口 = packages/ui-native/src/open-external.ts 的 openExternal(url, onFail)。
 * 只认 openURL:`Linking.addEventListener('url')` / `getInitialURL()` 是深链监听,
 * 与"打开外链"不是同一件事,不在此档射程。
 * 只用 openURL 的 rejection 作失败判据,不认 canOpenURL 前置(iOS 白名单事实见 open-external 头注)。
 */
function countDirectOpenUrl(text, rel, raw) {
  if (/\/__tests__\/|\/tests\//.test(rel || '')) return 0
  const ALLOW_FILES = [
    /\/ui-native\/src\/open-external\.ts$/, // 出口本体
    /\/ui-native\/src\/rn\.ts$/, // RN 门面(兜底定义)
  ]
  if (rel && ALLOW_FILES.some((re) => re.test(rel))) return 0
  const mask = stripAllCommentsKeepLen(text)
  const rawLines = (raw ?? text).split('\n')
  const lineStarts = [0]
  for (let k = 0; k < mask.length; k++) if (mask[k] === '\n') lineStarts.push(k + 1)
  const used = new Set()
  /** 该行往上 8 行内写 `open-url-exempt: 原因` 即放行;一条只认领一处 */
  const exempted = (idx) => {
    const ln = lineOf(idx, lineStarts)
    for (let j = ln; j >= Math.max(0, ln - 8); j--) {
      if (/open-url-exempt:/.test(rawLines[j]) && !used.has(j)) {
        used.add(j)
        return true
      }
    }
    return false
  }
  let n = 0
  const re = /\bLinking\s*\.\s*openURL\s*\(/g
  let m
  while ((m = re.exec(mask))) {
    if (exempted(m.index)) continue
    n += 1
  }
  return n
}

/**
 * R19 专用计数:`Share.share()` 直取 —— 系统分享的重复出口。
 *
 * 唯一出口 = packages/ui-native/src/share.ts 的 shareContent(content, onFail)。
 * 只认 `Share.share(`:`Share.sharedAction` / `dismissedAction` 是结果常量,
 * 出口本体内部就该用,不在射程。
 */
function countDirectShare(text, rel, raw) {
  if (/\/__tests__\/|\/tests\//.test(rel || '')) return 0
  const ALLOW_FILES = [
    /\/ui-native\/src\/share\.ts$/, // 出口本体
  ]
  if (rel && ALLOW_FILES.some((re) => re.test(rel))) return 0
  const mask = stripAllCommentsKeepLen(text)
  const rawLines = (raw ?? text).split('\n')
  const lineStarts = [0]
  for (let k = 0; k < mask.length; k++) if (mask[k] === '\n') lineStarts.push(k + 1)
  const used = new Set()
  /** 该行往上 8 行内写 `share-exempt: 原因` 即放行(如必须自己判 SharedAction 的场景);一条只认领一处 */
  const exempted = (idx) => {
    const ln = lineOf(idx, lineStarts)
    for (let j = ln; j >= Math.max(0, ln - 8); j--) {
      if (/share-exempt:/.test(rawLines[j]) && !used.has(j)) {
        used.add(j)
        return true
      }
    }
    return false
  }
  let n = 0
  const re = /\bShare\s*\.\s*share\s*\(/g
  let m
  while ((m = re.exec(mask))) {
    if (exempted(m.index)) continue
    n += 1
  }
  return n
}

/**
 * R20 专用计数:`TouchableOpacity` 直取 —— 按压的第三种实现。
 *
 * 唯一出口 = packages/ui-native/src/tappable.tsx 的 Tappable(Pressable 自绘)。
 * 连 import 一起判:`import { TouchableOpacity } from 'react-native'` 本身就是
 * "这个文件打算自己搓一套按压反馈"的证据(注释里提到名字不算,剥注释后不计)。
 */
function countTouchableOpacity(text, rel, raw) {
  if (/\/__tests__\/|\/tests\//.test(rel || '')) return 0
  const mask = stripAllCommentsKeepLen(text)
  const rawLines = (raw ?? text).split('\n')
  const lineStarts = [0]
  for (let k = 0; k < mask.length; k++) if (mask[k] === '\n') lineStarts.push(k + 1)
  const used = new Set()
  /** 该行往上 8 行内写 `touchable-exempt: 原因` 即放行;一条只认领一处 */
  const exempted = (idx) => {
    const ln = lineOf(idx, lineStarts)
    for (let j = ln; j >= Math.max(0, ln - 8); j--) {
      if (/touchable-exempt:/.test(rawLines[j]) && !used.has(j)) {
        used.add(j)
        return true
      }
    }
    return false
  }
  let n = 0
  const re = /\bTouchableOpacity\b/g
  let m
  while ((m = re.exec(mask))) {
    if (exempted(m.index)) continue
    n += 1
  }
  return n
}

/**
 * R21 专用计数:`Clipboard.setString*()` 直取 —— 写剪贴板的重复出口。
 *
 * 唯一出口 = apps/mobile-rn/src/lib/clipboard-copy.ts 的 copyText(text)。
 * 只判"写":`Clipboard.getString` / `hasString` 是读,没有第二条实现,不在射程。
 */
function countDirectClipboard(text, rel, raw) {
  if (/\/__tests__\/|\/tests\//.test(rel || '')) return 0
  const ALLOW_FILES = [/\/mobile-rn\/src\/lib\/clipboard-copy\.ts$/]
  if (rel && ALLOW_FILES.some((re) => re.test(rel))) return 0
  const mask = stripAllCommentsKeepLen(text)
  const rawLines = (raw ?? text).split('\n')
  const lineStarts = [0]
  for (let k = 0; k < mask.length; k++) if (mask[k] === '\n') lineStarts.push(k + 1)
  const used = new Set()
  /** 该行往上 8 行内写 `clipboard-exempt: 原因` 即放行;一条只认领一处 */
  const exempted = (idx) => {
    const ln = lineOf(idx, lineStarts)
    for (let j = ln; j >= Math.max(0, ln - 8); j--) {
      if (/clipboard-exempt:/.test(rawLines[j]) && !used.has(j)) {
        used.add(j)
        return true
      }
    }
    return false
  }
  let n = 0
  const re = /\bClipboard\s*\.\s*setString\w*\s*\(/g
  let m
  while ((m = re.exec(mask))) {
    if (exempted(m.index)) continue
    n += 1
  }
  return n
}

/**
 * R22 专用计数:`MediaLibrary.requestPermissionsAsync()` 直取 —— 相册权限的第二条出口。
 *
 * 唯一出口 = apps/mobile-rn/src/lib/album-permission.ts 的 ensureAlbumPermission()。
 * 只判"请求相册权限":`Notifications.requestPermissionsAsync` 是通知权限、
 * `ImagePicker.requestCameraPermissionsAsync` 是相机权限,语义不同不在射程;
 * `saveToLibraryAsync` / `createAssetAsync` 是保存动作本身,也不是本档。
 */
function countDirectAlbumPermission(text, rel, raw) {
  if (/\/__tests__\/|\/tests\//.test(rel || '')) return 0
  const ALLOW_FILES = [
    /\/mobile-rn\/src\/lib\/album-permission\.ts$/,
    /\/mobile-rn\/src\/platform\/media-library\.ts$/, // platform 层转出,不是判断
  ]
  if (rel && ALLOW_FILES.some((re) => re.test(rel))) return 0
  const mask = stripAllCommentsKeepLen(text)
  const rawLines = (raw ?? text).split('\n')
  const lineStarts = [0]
  for (let k = 0; k < mask.length; k++) if (mask[k] === '\n') lineStarts.push(k + 1)
  const used = new Set()
  /** 该行往上 8 行内写 `album-perm-exempt: 原因` 即放行;一条只认领一处 */
  const exempted = (idx) => {
    const ln = lineOf(idx, lineStarts)
    for (let j = ln; j >= Math.max(0, ln - 8); j--) {
      if (/album-perm-exempt:/.test(rawLines[j]) && !used.has(j)) {
        used.add(j)
        return true
      }
    }
    return false
  }
  let n = 0
  const re = /\bMediaLibrary\s*\.\s*requestPermissionsAsync\s*\(/g
  let m
  while ((m = re.exec(mask))) {
    if (exempted(m.index)) continue
    n += 1
  }
  return n
}

/**
 * R17 专用计数:`useColorScheme()` 直取 —— 色档的第二条出口。
 *
 * 权威解析只在 apps/mobile-rn/src/context/ThemeContext.tsx 一处
 * (themeMode === 'system' ? systemScheme : themeMode),其余消费方一律
 * `useAppColorScheme()`(端经 AppColorSchemeProvider 注入 resolvedTheme)。
 * `useAppColorScheme(` 不含子串 `useColorScheme`(前面是 `App`),天然不会误判。
 */
function countDirectColorScheme(text, rel, raw) {
  if (/\/__tests__\/|\/tests\//.test(rel || '')) return 0
  const ALLOW_FILES = [
    /\/context\/ThemeContext\.tsx$/, // 权威解析本体
    /\/ui-native\/src\/color-scheme\.tsx$/, // Context 与本体的定义处
  ]
  if (rel && ALLOW_FILES.some((re) => re.test(rel))) return 0
  const mask = stripAllCommentsKeepLen(text)
  const rawLines = (raw ?? text).split('\n')
  const lineStarts = [0]
  for (let k = 0; k < mask.length; k++) if (mask[k] === '\n') lineStarts.push(k + 1)
  const used = new Set()
  /** 该行往上 8 行内写 `color-scheme-exempt: 原因` 即放行;一条只认领一处 */
  const exempted = (idx) => {
    const ln = lineOf(idx, lineStarts)
    for (let j = ln; j >= Math.max(0, ln - 8); j--) {
      if (/color-scheme-exempt:/.test(rawLines[j]) && !used.has(j)) {
        used.add(j)
        return true
      }
    }
    return false
  }
  let n = 0
  const re = /\buseColorScheme\s*\(/g
  let m
  while ((m = re.exec(mask))) {
    if (exempted(m.index)) continue
    n += 1
  }
  return n
}

/**
 * R15 专用计数:手写分转元。留痕 `money-exempt: 原因`(块注释)。
 */
function countLocalCents(text, rel, raw) {
  if (/\/__tests__\/|\/tests\//.test(rel || '')) return 0
  const mask = stripAllCommentsKeepLen(text)
  const rawLines = (raw ?? text).split('\n')
  const used = new Set()
  let n = 0
  const re = /\/\s*100\s*\)\s*\.(?:toFixed\(\s*2\s*\)|toLocaleString\(\s*\))/g
  let m
  while ((m = re.exec(mask))) {
    const lineIdx = mask.slice(0, m.index).split('\n').length - 1
    let mark = -1
    for (let j = lineIdx; j >= Math.max(0, lineIdx - 8); j--) {
      if (/money-exempt:/.test(rawLines[j]) && !used.has(j)) {
        mark = j
        break
      }
    }
    if (mark >= 0) {
      used.add(mark)
      continue
    }
    n += 1
  }
  return n
}

/**
 * R16 专用计数:从 react-native 直取 `Switch`(共享自绘开关零消费)。
 *
 * 只判 import 面 —— 拿了 react-native 的 Switch,用的就一定是原生件,不必再看 JSX
 * (15 处 props 形态各异,按标签判会把合法 props 顺序当违规)。
 * 认三种写法:`{ Switch }` / 多行花括号 / `{ Switch as RNSwitch }`(换个名字也是原生件);
 * `{ SwitchProps }` 之类只是类型位,不算。留痕 `switch-exempt: 原因`(块注释)。
 */
function countNativeSwitch(text, rel, raw) {
  if (/\/__tests__\/|\/tests\//.test(rel || '')) return 0
  const mask = stripAllCommentsKeepLen(text)
  const rawLines = (raw ?? text).split('\n')
  const isSwitchItem = (s) =>
    s
      .replace(/^type\s+/, '')
      .split(/\s+as\s+/)[0]
      .trim() === 'Switch'
  let n = 0
  const re = /import\s*(?:type\s*)?\{([^}]*)\}\s*from\s*'react-native'/g
  let m
  while ((m = re.exec(mask))) {
    const items = m[1]
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
    if (!items.some(isSwitchItem)) continue
    const lineIdx = mask.slice(0, m.index).split('\n').length - 1
    let exempted = false
    for (let j = lineIdx; j >= Math.max(0, lineIdx - 8); j--) {
      if (/switch-exempt:/.test(rawLines[j])) {
        exempted = true
        break
      }
    }
    if (exempted) continue
    n += 1
  }
  return n
}

/**
 * R14 专用计数:`/ 1024` 与 'KB' / 'MB' 字面量同时出现的展示换算。
 * 阈值常量(50 * 1024 * 1024)不带单位字面量,不会被误判。留痕 `filesize-exempt: 原因`。
 */
function countLocalFileSize(text, rel, raw) {
  if (/\/__tests__\/|\/tests\//.test(rel || '')) return 0
  const mask = stripAllCommentsKeepLen(text)
  const rawLines = (raw ?? text).split('\n')
  const maskedLines = mask.split('\n')
  const claimed = new Set()
  let n = 0
  const re = /\bKB\b|\bMB\b/g
  let m
  while ((m = re.exec(mask))) {
    const lineIdx = mask.slice(0, m.index).split('\n').length - 1
    if ([...claimed].some((i) => Math.abs(i - lineIdx) <= 10)) continue
    const lo = Math.max(0, lineIdx - 6)
    const hi = Math.min(rawLines.length - 1, lineIdx + 6)
    const win = maskedLines.slice(lo, hi + 1).join('\n')
    if (!/\/\s*1024|1048576/.test(win)) continue
    let marked = false
    for (let j = lineIdx; j >= Math.max(0, lineIdx - 8); j--) {
      if (/filesize-exempt:/.test(rawLines[j])) {
        marked = true
        break
      }
    }
    if (marked) continue
    claimed.add(lineIdx)
    n += 1
  }
  return n
}

/**
 * R12 文件级白名单:这两处取静态尺寸是对的,换掉反而错。
 * - device-fingerprint.ts:设备指纹要的就是"当前屏幕客观尺寸",响应式变化不是它的事
 * - TabBar.styles.ts:App 锁横屏,矮屏判定在横屏下即短边,注释已写明无需订阅旋转
 */
const DIMENSION_WHITELIST = new Set([
  'apps/mobile-rn/src/lib/device-fingerprint.ts',
  'apps/mobile-rn/src/components/TabBar.styles.ts',
])

/**
 * R12 专用计数:`Dimensions.get(` 静态取尺寸。
 * 调用上方 8 行内写 `dimension-exempt: 原因` 留痕放行;注释里的说明文字不算。
 */
function countBareDimensions(text, rel, raw) {
  if (/\/__tests__\/|\/tests\//.test(rel || '')) return 0
  if (DIMENSION_WHITELIST.has(rel)) return 0
  const mask = stripAllCommentsKeepLen(text)
  const rawLines = (raw ?? text).split('\n')
  const used = new Set()
  const re = /\bDimensions\.get\s*\(/g
  let n = 0
  let m
  while ((m = re.exec(mask))) {
    const lineIdx = mask.slice(0, m.index).split('\n').length - 1
    let mark = -1
    for (let j = lineIdx; j >= Math.max(0, lineIdx - 8); j--) {
      if (/dimension-exempt:/.test(rawLines[j]) && !used.has(j)) {
        mark = j
        break
      }
    }
    if (mark >= 0) {
      used.add(mark)
      continue
    }
    n += 1
  }
  return n
}

/**
 * R13 文件级白名单:这两份是"给用户看相对时间/日期键"的转换器本身,已各自处理时区口径,
 * 再套一层模板只会把语义搅混(格式化字符串不是它们的产物)。
 */
const DATETIME_WHITELIST = new Set([
  'packages/shared/src/utils/date-utils.ts',
  'apps/mobile-rn/src/lib/format-date.ts',
])

/**
 * R13 专用计数:带年份的本地日期拼装(手写 pad + 模板串),且没走共享出口。
 * 判据只看"同一函数体窗口内同时出现 getFullYear() 与 padStart(",时长族(mm:ss)与时钟族(HH:mm)
 * 天然不含年份,不会被误判。调用上方 8 行内写 `datetime-exempt: 原因` 留痕放行。
 */
function countLocalDateBuild(text, rel, raw) {
  if (/\/__tests__\/|\/tests\//.test(rel || '')) return 0
  if (DATETIME_WHITELIST.has(rel)) return 0
  const mask = stripAllCommentsKeepLen(text)
  const rawLines = (raw ?? text).split('\n')
  const maskedLines = mask.split('\n')
  const claimed = new Set()
  let n = 0
  const re = /\b(?:getFullYear|getUTCFullYear)\s*\(\s*\)/g
  let m
  while ((m = re.exec(mask))) {
    const lineIdx = mask.slice(0, m.index).split('\n').length - 1
    // 同一函数里可能重复出现(年月日各一次),按行距归并
    if ([...claimed].some((i) => Math.abs(i - lineIdx) <= 12)) continue
    // 本行必须真的在拼字符串:只有 getFullYear() !== y 这种比大小不带 ${} / padStart,
    // 不算格式化(折行的续行由上一行的 ${ 认领)
    if (!/\$\{|padStart\s*\(/.test(maskedLines[lineIdx] || '')) continue
    const lo = Math.max(0, lineIdx - 8)
    const hi = Math.min(rawLines.length - 1, lineIdx + 8)
    const win = maskedLines.slice(lo, hi + 1).join('\n')
    if (!/padStart\s*\(/.test(win)) continue
    if (/formatDateByTemplate/.test(win)) continue
    let marked = false
    for (let j = lineIdx; j >= Math.max(0, lineIdx - 8); j--) {
      if (/datetime-exempt:/.test(rawLines[j])) {
        marked = true
        break
      }
    }
    if (marked) continue
    claimed.add(lineIdx)
    n += 1
  }
  return n
}

/**
 * R11 文件级白名单:它们本身就是 console 的基础设施,换成 log 会把这条链路掐断。
 * - log.ts:分级封装层,必须直接调 console
 * - DevErrorToast.tsx:劫持 console.error 做错误收集(安置早于组件挂载),换掉就收不到错
 */
const CONSOLE_WHITELIST = new Set([
  'packages/ui-native/src/log.ts',
  'apps/mobile-rn/src/components/DevErrorToast.tsx',
])

/**
 * R11 专用计数:裸 console.* 调用。
 * 测试文件里的字符串断言不算;`.bind(console)` 是在取原函数不是打日志,不算;
 * 调用上方 8 行内写 `log-exempt: 原因` 留痕放行;块注释里的示例写法不算(等长剥注释后定位)。
 */
function countBareConsole(text, rel, raw) {
  if (/\/__tests__\/|\/tests\//.test(rel || '')) return 0
  if (CONSOLE_WHITELIST.has(rel)) return 0
  const mask = stripAllCommentsKeepLen(text)
  const rawLines = (raw ?? text).split('\n')
  const used = new Set()
  const re = /\bconsole\.(?:log|info|warn|error|debug)\s*\(/g
  let n = 0
  let m
  while ((m = re.exec(mask))) {
    if (/\.bind\(\s*$/.test(mask.slice(Math.max(0, m.index - 40), m.index))) continue
    const lineIdx = mask.slice(0, m.index).split('\n').length - 1
    let mark = -1
    for (let j = lineIdx; j >= Math.max(0, lineIdx - 8); j--) {
      if (/log-exempt:/.test(rawLines[j]) && !used.has(j)) {
        mark = j
        break
      }
    }
    if (mark >= 0) {
      used.add(mark)
      continue
    }
    n += 1
  }
  return n
}

/**
 * R6 专用计数:只数「纯点击、能被 Tappable 零风险替代」的 <Pressable> / <TouchableOpacity>,
 * 豁免函数 children、手势类、引用 pressed 的写法(见 R6 注释里的三条)。
 * TouchableOpacity 是同一件事的第三条手写通道(自带 activeOpacity 默认 0.2),同样该收编。
 */
function countBarePressable(text) {
  const src = stripComments(text)
  const lines = src.split('\n')
  // 行起始偏移表(留痕按"标签所在行往上 8 行"找,行号要从字符偏移反推)
  const lineStarts = [0]
  for (let k = 0; k < src.length; k++) if (src[k] === '\n') lineStarts.push(k + 1)
  /** 标签上方 8 行内写 `{/* pressable-exempt: 原因 *\/}` 即放行;一条只认领一处 */
  const exempted = (idx) => {
    const ln = lineOf(idx, lineStarts)
    for (let j = ln; j >= Math.max(0, ln - 8); j--) {
      if (/pressable-exempt:/.test(lines[j]) && !used.has(j)) {
        used.add(j)
        return true
      }
    }
    return false
  }
  const used = new Set()
  let n = 0
  const re = /<(Pressable|TouchableOpacity)\b/g
  let m
  while ((m = re.exec(src))) {
    const tag = m[1]
    // 跨行找标签结束的 '>'(按 {} 与引号深度;属性里的 => 不能当结束)
    let i = m.index + m[0].length
    let depth = 0
    let quote = null
    while (i < src.length) {
      const c = src[i]
      if (quote) {
        if (c === quote && src[i - 1] !== '\\') quote = null
      } else if (c === '"' || c === "'" || c === '`') quote = c
      else if (c === '{') depth++
      else if (c === '}') depth--
      else if (c === '>' && depth === 0) break
      i++
    }
    const attrs = src.slice(m.index, i)
    const selfClosing = src[i - 1] === '/'
    // 豁免①:手势/自定义按压/引用 pressed
    if (/onLongPress|onResponder|onPointer|android_ripple|\bpressed\b/.test(attrs)) continue
    // 豁免④⑤:事件吞噬容器 / 遮罩关闭层(2026-12-11 取证,换成 Tappable 语义直接错)
    if (/stopPropagation/.test(attrs)) continue
    if (/StyleSheet\.absoluteFill/.test(attrs)) continue
    // 豁免⑤b:遮罩关闭层的另两种写法 —— 具名样式(overlay/mask/backdrop 族)与压暗类名。
    // 2026-12-11 收编 R3 后余量取证:24 处里 16 处是这些,点空白关闭,整屏闪一下是错观感。
    if (/(?:overlay|backdrop|mask)/i.test(attrs)) continue
    if (/bg-black\/\d+/.test(attrs)) continue
    // 豁免⑥:className 已自带按压反馈(nativewind active:opacity-*),再套 Tappable 是双档
    if (/active:opacity/.test(attrs)) continue
    if (selfClosing) {
      if (!exempted(m.index)) n += 1
      re.lastIndex = i + 1
      continue
    }
    // 豁免②:函数 children(TouchableOpacity 不吃函数 children,无需豁免)
    const tail = src.slice(i + 1, i + 64)
    if (tag === 'Pressable' && /^\s*\{\s*\(\s*\{/.test(tail)) continue
    if (!exempted(m.index)) n += 1
    re.lastIndex = i + 1
  }
  return n
}

/**
 * R4 专用计数:裸 <TextInput> 里有一批**不能**换共享 TextField 的形态 ——
 * nativewind className 型(样式走 Tailwind 类,会被 TextField 的内联 style 压掉)、
 * 数值面板日期格、多行聊天输入、容器级描边由 useWrapFocus 承担的输入。
 * 这些在标签上方 8 行内写 `{/* input-exempt: 原因 *\/}` 留痕后放行;没留痕的照拦。
 * 留痕必须是 JSX 注释:stripComments 会剥掉 // 行,普通行注释活不到这里。
 */
function countBareTextInput(text) {
  const lines = text.split('\n')
  const used = new Set()
  let inBlock = false
  let n = 0
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]
    const wasInBlock = inBlock
    // 块注释区间(/* … */ 跨行):JSDoc 示例里写的 <TextInput 不是真实用法。
    const open = line.indexOf('/*')
    const close = line.indexOf('*/')
    if (open >= 0 && (close < 0 || close < open)) inBlock = true
    else if (close >= 0 && wasInBlock) inBlock = false
    if (!/<TextInput\b/.test(line)) continue
    if (wasInBlock || /^\s*\*/.test(line) || /^\s*\/\*/.test(line)) continue
    // 泛型/类型位:viz `useRef<TextInput | null>(null)`、`useRef<TextInput>(null)`
    // 这类是类型实参,不是渲染出一个输入框 —— 数进来会让这条门永远归不到零。
    const at = line.indexOf('<TextInput') + '<TextInput'.length
    if (/^(\s*[|>,;)])/.test(line.slice(at, at + 2))) continue
    // 一条留痕只认领紧跟它的第一个标签:否则相邻两处会被同一行豁免一起放掉。
    let mark = -1
    for (let j = i; j >= Math.max(0, i - 8); j--) {
      if (/input-exempt:/.test(lines[j]) && !used.has(j)) {
        mark = j
        break
      }
    }
    if (mark >= 0) {
      used.add(mark)
      continue
    }
    n += 1
  }
  return n
}

/**
 * R2 专用计数:裸 <Modal>。唯一底座 components/common/AppModal 自身必须直接写 RN Modal
 * (它就是那一层薄壳),用块注释 `/* modal-exempt: 原因 *\/` 留痕放行;其它文件没有留痕照拦。
 * 行级扫:块注释区间里的示例不算,留痕只认领紧跟它的第一个标签。
 */
/**
 * R1 专用计数:裸 ActivityIndicator。唯一出口是本包 Loading(像素档零变化)。
 * 组件本体自身(loading.tsx)用块注释 `/* spinner-exempt: 原因 *\/` 留痕放行;
 * 行级扫,块注释区间里的示例不算,留痕只认领紧跟它的第一个标签。
 */
function countBareSpinner(text) {
  const lines = text.split('\n')
  const used = new Set()
  let inBlock = false
  let n = 0
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]
    const wasInBlock = inBlock
    const open = line.indexOf('/*')
    const close = line.indexOf('*/')
    if (open >= 0 && (close < 0 || close < open)) inBlock = true
    else if (close >= 0 && wasInBlock) inBlock = false
    if (!/<ActivityIndicator\b/.test(line)) continue
    if (wasInBlock || /^\s*\*/.test(line) || /^\s*\/\*/.test(line)) continue
    let mark = -1
    for (let j = i; j >= Math.max(0, i - 8); j--) {
      if (/spinner-exempt:/.test(lines[j]) && !used.has(j)) {
        mark = j
        break
      }
    }
    if (mark >= 0) {
      used.add(mark)
      continue
    }
    n += 1
  }
  return n
}

function countBareModal(text) {
  const lines = text.split('\n')
  const used = new Set()
  let inBlock = false
  let n = 0
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]
    const wasInBlock = inBlock
    const open = line.indexOf('/*')
    const close = line.indexOf('*/')
    if (open >= 0 && (close < 0 || close < open)) inBlock = true
    else if (close >= 0 && wasInBlock) inBlock = false
    if (!/<Modal\b/.test(line)) continue
    if (wasInBlock || /^\s*\*/.test(line) || /^\s*\/\*/.test(line)) continue
    let mark = -1
    for (let j = i; j >= Math.max(0, i - 8); j--) {
      if (/modal-exempt:/.test(lines[j]) && !used.has(j)) {
        mark = j
        break
      }
    }
    if (mark >= 0) {
      used.add(mark)
      continue
    }
    n += 1
  }
  return n
}

/** 从 idx(指向 '<')起找标签结束的 '>',按引号与花括号配平(与迁移脚本同构) */
function tagEndOfIn(src, idx) {
  let i = idx + 1
  let depth = 0
  let quote = null
  while (i < src.length) {
    const c = src[i]
    if (quote) {
      if (c === quote && src[i - 1] !== '\\') quote = null
    } else if (c === '"' || c === "'" || c === '`') quote = c
    else if (c === '{') depth++
    else if (c === '}') depth--
    else if (c === '>' && depth === 0) break
    i++
  }
  return i
}

/**
 * R10 专用计数:裸 <KeyboardAvoidingView>。
 * 测试文件里的字符串断言不算(测试要求"这个组件出现过",那是另一件事);
 * 标签上方 8 行内写 `keyboard-exempt: 原因` 留痕放行。
 */
function countBareKeyboardAvoiding(text, rel, raw) {
  if (/\/__tests__\/|\/tests\//.test(rel || '')) return 0
  const mask = stripAllCommentsKeepLen(text)
  const rawLines = (raw ?? text).split('\n')
  const used = new Set()
  let n = 0
  let i = 0
  while ((i = mask.indexOf('<KeyboardAvoidingView', i)) >= 0) {
    const end = tagEndOfIn(mask, i)
    const lineIdx = mask.slice(0, i).split('\n').length - 1
    i = end + 1
    let mark = -1
    for (let j = lineIdx; j >= Math.max(0, lineIdx - 8); j--) {
      if (/keyboard-exempt:/.test(rawLines[j]) && !used.has(j)) {
        mark = j
        break
      }
    }
    if (mark >= 0) {
      used.add(mark)
      continue
    }
    n += 1
  }
  return n
}

/**
 * R9 专用计数:远程图(<Image source={{ uri }}>)没有失败兜底。
 * 本地 require 不会失败、自带 onError 的调用方要自己画失败态 —— 这两类不算;
 * 标签上方 8 行内写 `image-exempt: 原因` 留痕放行;注释里的示例标签不算(等长剥注释后定位)。
 */
function countBareRemoteImage(text, raw) {
  const mask = stripAllCommentsKeepLen(text)
  const rawLines = (raw ?? text).split('\n')
  const used = new Set()
  let n = 0
  let i = 0
  while ((i = mask.indexOf('<Image', i)) >= 0) {
    const after = mask[i + 6]
    if (after && /[A-Za-z0-9_]/.test(after)) {
      i += 6
      continue
    }
    const end = tagEndOfIn(mask, i)
    const tag = mask.slice(i, end + 1)
    const lineIdx = mask.slice(0, i).split('\n').length - 1
    i = end + 1
    if (!/\buri\s*:|source=\{\{\s*uri\s*[,}]/.test(tag)) continue
    if (/onError/.test(tag)) continue
    let mark = -1
    for (let j = lineIdx; j >= Math.max(0, lineIdx - 8); j--) {
      if (/image-exempt:/.test(rawLines[j]) && !used.has(j)) {
        mark = j
        break
      }
    }
    if (mark >= 0) {
      used.add(mark)
      continue
    }
    n += 1
  }
  return n
}

/**
 * R8 专用计数:裸 <RefreshControl> —— 同一件事的第二条出口。
 * 组件本体(refreshable.tsx)与品牌色特例用留痕 `refresh-exempt: 原因` 放行;
 * 块注释区间里的示例标签不算。
 */
function countBareRefresh(text) {
  const lines = text.split('\n')
  const used = new Set()
  let inBlock = false
  let n = 0
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]
    const wasInBlock = inBlock
    const open = line.indexOf('/*')
    const close = line.indexOf('*/')
    if (open >= 0 && (close < 0 || close < open)) inBlock = true
    else if (close >= 0 && wasInBlock) inBlock = false
    if (!/<RefreshControl\b/.test(line)) continue
    if (wasInBlock || /^\s*\*/.test(line) || /^\s*\/\*/.test(line)) continue
    let mark = -1
    for (let j = i; j >= Math.max(0, i - 8); j--) {
      if (/refresh-exempt:/.test(lines[j]) && !used.has(j)) {
        mark = j
        break
      }
    }
    if (mark >= 0) {
      used.add(mark)
      continue
    }
    n += 1
  }
  return n
}

/**
 * (字号/留白唯一源在跨端 spec、卡片内嵌表单、56 圆底图标形态),
 * 键上方 8 行内写 `/* empty-exempt: 原因 *\/` 块注释即放行;没留痕的照拦。
 * 同时排除块注释区间里的示例键(JSDoc 里举例不算违规)。
 */
function countOwnEmptyStyles(text) {
  const lines = text.split('\n')
  const used = new Set()
  const KEY = /^\s{2}empty[A-Za-z]*:\s*\{/
  let inBlock = false
  let n = 0
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]
    const wasInBlock = inBlock
    const open = line.indexOf('/*')
    const close = line.indexOf('*/')
    if (open >= 0 && (close < 0 || close < open)) inBlock = true
    else if (close >= 0 && wasInBlock) inBlock = false
    if (!KEY.test(line)) continue
    if (wasInBlock || /^\s*\*/.test(line) || /^\s*\/\*/.test(line)) continue
    let mark = -1
    for (let j = i; j >= Math.max(0, i - 8); j--) {
      if (/empty-exempt:/.test(lines[j]) && !used.has(j)) {
        mark = j
        break
      }
    }
    if (mark >= 0) {
      used.add(mark)
      continue
    }
    n += 1
  }
  return n
}

/** 行级剥注释:注释里写示例不该被算成违规;不追求完备词法,只认行首与行内空白后的 // */
function stripComments(text) {
  return text
    .split('\n')
    .map((line) => {
      const noLead = line.replace(/^\s*\/\/.*$/, '')
      return noLead.replace(/\s\/\/\s.*$/, '')
    })
    .join('\n')
}

/** 跨行剥注释但**保持字符长度不变**(换行保留):R7 要按偏移反推行号找留痕,长度一变全错位 */
const stripAllCommentsKeepLenCache = new Map()
function stripAllCommentsKeepLen(text) {
  const cached = stripAllCommentsKeepLenCache.get(text)
  if (cached !== undefined) return cached
  let out = ''
  let i = 0
  let quote = null
  let inBlock = false
  let inLine = false
  while (i < text.length) {
    const c = text[i]
    const n = text[i + 1]
    if (inLine) {
      if (c === '\n') {
        inLine = false
        out += '\n'
      } else out += ' '
      i++
      continue
    }
    if (inBlock) {
      if (c === '*' && n === '/') {
        inBlock = false
        out += '  '
        i += 2
        continue
      }
      out += c === '\n' ? '\n' : ' '
      i++
      continue
    }
    if (quote) {
      if (c === '\\') {
        out += c + (n || '')
        i += 2
        continue
      }
      if (c === quote) quote = null
      out += c
      i++
      continue
    }
    if (c === '/' && n === '/') {
      inLine = true
      out += '  '
      i += 2
      continue
    }
    if (c === '/' && n === '*') {
      inBlock = true
      out += '  '
      i += 2
      continue
    }
    if (c === '"' || c === "'" || c === '`') quote = c
    out += c
    i++
  }
  // 同一份 clean 文本会被几十条规则重复传入；按字符串缓存结果，只做一次逐字符扫描。
  if (stripAllCommentsKeepLenCache.size >= 2048) stripAllCommentsKeepLenCache.clear()
  stripAllCommentsKeepLenCache.set(text, out)
  return out
}

/**
 * R7 专用计数:剥注释后的「语义色字面量」—— 颜色这件事的第二条出口。
 *
 * 为什么单列一档:颜色只有一个源头(design-tokens 的 rn-tokens / tokens.css),
 * 屏里直接写 `#262626` 就等于在端内另开一条色源,换主题时它不跟着动(暗色档整屏突然一块亮斑),
 * 三端对账也永远对不齐。这一档把「颜色字面量」当同一种违规来数。
 *
 * 不算的四种(它们不是语义色,是材质 / 第三方品牌 / 数据 / 中性叠加):
 *   ① 中性叠加:`rgba(255,255,255,x)`、`rgba(0,0,0,x)`、`#fff`/`#000` 家族 —— 叠透明度用的黑白,
 *      不是主题色;② 白名单文件:token 定义本体、玻璃材质文件、启动屏插画调色板、第三方品牌图标、provider 品牌色;
 *      ③ 插值形态:`rgba(${X}, 0.24)` 值来自常量,不是字面量;④ 行内留痕 `color-literal-exempt: 原因`。
 */
function countSemanticColor(clean, rel, raw) {
  const ALLOW_FILES = [
    /\/theme\/active-tokens\.ts$/,
    /\/theme\/glass-bar-surface\.ts$/,
    /\/theme\/launch-palette\.ts$/,
    /\/components\/GlassBarLighting\.tsx$/,
    /\/components\/WechatBrandIcons\.tsx$/,
    /provider-colors\.ts$/,
    /\/lib\/web-shell\./,
    // 沙箱 HTML 包装:CSP 下独立文档的兜底排版样式,不是 RN 主题 UI,无法也不应消费 design-tokens
    /\/lib\/sandbox-html\.ts$/,
  ]
  if (rel && ALLOW_FILES.some((re) => re.test(rel))) return 0
  const source = raw === undefined ? clean : raw
  const src = stripAllCommentsKeepLen(source)
  const rawLines = source.split('\n')
  const lineStarts = [0]
  for (let k = 0; k < src.length; k++) if (src[k] === '\n') lineStarts.push(k + 1)
  const used = new Set()
  /** 该行往上 8 行内写 `color-literal-exempt: 原因` 即放行;一条只认领一处 */
  const exempted = (idx) => {
    const ln = lineOf(idx, lineStarts)
    for (let j = ln; j >= Math.max(0, ln - 8); j--) {
      if (/color-literal-exempt:/.test(rawLines[j]) && !used.has(j)) {
        used.add(j)
        return true
      }
    }
    return false
  }
  const HEX = /#[0-9a-fA-F]{3,8}\b/g
  const RGB = /\brgba?\([^)]*\)/g
  const LEGAL_HEX = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/
  const NEUTRAL_HEX = /^#(?:fff|ffffff|000|000000|fff0|0000|ffffff00|00000000)$/i
  const NEUTRAL_RGB = /^rgba?\(\s*(?:255\s*,\s*255\s*,\s*255|0\s*,\s*0\s*,\s*0)\s*[,)]/i
  let n = 0
  for (const re of [HEX, RGB]) {
    re.lastIndex = 0
    let m
    while ((m = re.exec(src))) {
      const v = m[0]
      if (v.includes('${')) continue
      if (v.startsWith('#')) {
        if (!LEGAL_HEX.test(v)) continue
        if (NEUTRAL_HEX.test(v)) continue
      } else if (NEUTRAL_RGB.test(v)) continue
      if (exempted(m.index)) continue
      n += 1
    }
  }
  return n
}

/** 单文件按规则计数 */
/**
 * R36/R37 共用:头像样式块与基础工具(2026-12-17 李总定档二次收口)。
 *
 * 立因:李总先追问「头像框为什么有那么粗、跟背景色高对比的描边」,收成 1px 后进一步纠偏 ——
 * 「头像框就不允许有描边,而且不能是圆形;胶囊型圆形的守门也没有彻底啊」。
 * 旧守门盲区:① 门 323 只扫 Web、门 342 R7 不判 stroke.strong/常量宽度;② 门 11/150 的几何
 * 定性把「正方盒 + 半径到半边」当允许的真圆放行,RN 头像又普遍用 rnRadiusFor.full /
 * rnRadius['2xl'] 压 32px 盒 / AVATAR_SIZE / 2 —— 圆形头像从三道门缝里漏过。
 * 本档在 RN 三根面(门 344 射程)内彻底堵死:头像=无描边 + 非圆非胶囊。
 */
const R36_AVATAR_KEY = /avatar/i
const R36_AVATAR_FILE = /(?:^|\/)[^/]*avatar[^/]*$/i
/** 输入框类样式键(avatarUrlInput 等)不是头像框,不参与描边/形状判定。 */
const R36_NON_FRAME_KEY = /^avatar[A-Za-z0-9_]*(?:Input|Field|Entry)$/i
const R36_WIDTH_PROP = /border(?:Top|Bottom|Left|Right|Start|End)?Width\s*:\s*([^,\n}]+)/g
const R36_COLOR_PROP = /border(?:Top|Bottom|Left|Right|Start|End)?Color\s*:\s*([^,\n}]+)/g
const R36_ANY_BORDER_PROP = /border(?:Top|Bottom|Left|Right|Start|End)?(?:Width|Color)\s*:/
const R36_RING_PAD_PROP = /\bpadding(?:Horizontal|Left|Right|Start|End)?\s*:\s*([^,\n}]+)/
const R36_BG_PROP = /\bbackgroundColor\s*:/

function collectAvatarBlocks(mask) {
  const starts = [0]
  for (let k = 0; k < mask.length; k++) if (mask[k] === '\n') starts.push(k + 1)
  const lineAt = (idx) => {
    let lo = 0
    let hi = starts.length - 1
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1
      if (starts[mid] <= idx) lo = mid
      else hi = mid - 1
    }
    return lo
  }
  const blocks = []
  const blockRe = /([A-Za-z0-9_$]+)\s*:\s*\{/g
  let m
  while ((m = blockRe.exec(mask))) {
    if (!R36_AVATAR_KEY.test(m[1]) || R36_NON_FRAME_KEY.test(m[1])) continue
    const open = blockRe.lastIndex - 1
    let depth = 0
    let quote = null
    let close = -1
    for (let i = open; i < mask.length; i++) {
      const c = mask[i]
      if (quote) {
        if (c === '\\') i++
        else if (c === quote) quote = null
        continue
      }
      if (c === "'" || c === '"' || c === '`') {
        quote = c
        continue
      }
      if (c === '{') depth++
      else if (c === '}') {
        depth--
        if (depth === 0) {
          close = i
          break
        }
      }
    }
    if (close < 0) continue
    blocks.push({
      key: m[1],
      body: mask.slice(open + 1, close),
      startLine: lineAt(open),
      endLine: lineAt(close),
    })
  }
  return blocks
}

/** R36:头像框描边零容忍 —— 任何 borderWidth/borderColor(含各边)与 padding+backgroundColor 伪环。 */
function countAvatarBorder(text, rel, raw) {
  if (/\/__tests__\/|\/tests\/|\.test\./.test(rel || '')) return 0
  const mask = stripAllCommentsKeepLen(raw ?? text)
  const blocks = collectAvatarBlocks(mask)
  const blockLines = new Set()
  let n = 0
  for (const b of blocks) {
    for (let k = b.startLine; k <= b.endLine; k++) blockLines.add(k)
    R36_WIDTH_PROP.lastIndex = 0
    let w
    while ((w = R36_WIDTH_PROP.exec(b.body))) {
      if (w[1].trim() !== '0') n += 1
    }
    R36_COLOR_PROP.lastIndex = 0
    while (R36_COLOR_PROP.exec(b.body)) n += 1
    const pad = R36_RING_PAD_PROP.exec(b.body)
    if (pad && R36_BG_PROP.test(b.body)) {
      const v = pad[1].trim()
      if (!/^(?:0|rnSpacing\.none|rnSpacing\[\s*['"]none['"]\s*\])$/.test(v)) n += 1
    }
  }
  const fileIsAvatar = R36_AVATAR_FILE.test(rel || '')
  const lines = mask.split('\n')
  for (let i = 0; i < lines.length; i++) {
    if (blockLines.has(i)) continue
    const line = lines[i]
    if (!R36_ANY_BORDER_PROP.test(line)) continue
    if (!fileIsAvatar && !R36_AVATAR_KEY.test(line)) continue
    R36_WIDTH_PROP.lastIndex = 0
    let w
    while ((w = R36_WIDTH_PROP.exec(line))) {
      if (w[1].trim() !== '0') n += 1
    }
    R36_COLOR_PROP.lastIndex = 0
    while (R36_COLOR_PROP.exec(line)) n += 1
  }
  return n
}

/** R37:头像圆角解析(档位/角色/常量/除法都按 radius.js 现值换算;解不出返回 NaN 不硬判)。 */
const R37_ROLE_PX = {
  tiny: 2,
  control: 6,
  popover: 6,
  chip: 6,
  card: 8,
  panel: 12,
  hero: 16,
  bubble: 16,
  full: 999,
}
const R37_STEP_PX = { xs: 2, md: 6, lg: 8, xl: 12, '2xl': 16 }

function resolveAvatarPx(expr, consts) {
  if (expr === null || expr === undefined) return NaN
  const s = String(expr)
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\/\/[^\n]*/g, '')
    .trim()
    .replace(/[;,]+$/, '')
    .trim()
  if (!s || /^['"]/.test(s) || /^rpx\(/.test(s)) return NaN
  const div = /^(.+?)\s*\/\s*(\d+(?:\.\d+)?)$/.exec(s)
  if (div) {
    const left = resolveAvatarPx(div[1], consts)
    return Number.isFinite(left) ? left / Number(div[2]) : NaN
  }
  if (/^\d+(?:\.\d+)?$/.test(s)) return Number(s)
  let m = /^rnRadiusFor\.([A-Za-z]+)$/.exec(s)
  if (m) return R37_ROLE_PX[m[1]] ?? NaN
  m = /^rnRadius\.([A-Za-z0-9]+)$/.exec(s)
  if (m) return R37_STEP_PX[m[1]] ?? NaN
  m = /^rnRadius\[\s*['"]([A-Za-z0-9]+)['"]\s*\]$/.exec(s)
  if (m) return R37_STEP_PX[m[1]] ?? NaN
  if (s === 'RADIUS_FULL' || s === 'rnRadius.full' || s === 'rnRadiusFor.full') return 999
  if (/^[A-Za-z_$][\w$]*$/.test(s) && Object.prototype.hasOwnProperty.call(consts, s))
    return consts[s]
  return NaN
}

/** R37:头像禁圆禁胶囊 —— 圆角必须严格小于短边一半;显式 full、半边、rounded-full 一律判红。 */
function countAvatarShape(text, rel, raw) {
  if (/\/__tests__\/|\/tests\/|\.test\./.test(rel || '')) return 0
  const mask = stripAllCommentsKeepLen(raw ?? text)
  const consts = {}
  for (const cm of mask.matchAll(/\b(?:const|let)\s+([A-Za-z_$][\w$]*)\s*=\s*(\d+(?:\.\d+)?)\b/g)) {
    consts[cm[1]] = Number(cm[2])
  }
  const fullRe = /\b(?:rnRadiusFor\.full|rnRadius\.full|RADIUS_FULL)\b|['"`]50%['"`]/
  const judge = (wRaw, hRaw, rRaw) => {
    if (fullRe.test(String(rRaw || ''))) return 1
    const r = resolveAvatarPx(rRaw, consts)
    if (r >= 999) return 1
    const w = resolveAvatarPx(wRaw, consts)
    const h = resolveAvatarPx(hRaw, consts)
    if (!Number.isFinite(r) || !Number.isFinite(w) || !Number.isFinite(h) || w <= 0 || h <= 0)
      return 0
    return r >= Math.min(w, h) / 2 ? 1 : 0
  }
  const blocks = collectAvatarBlocks(mask)
  let n = 0
  const blockLines = new Set()
  for (const b of blocks) {
    for (let k = b.startLine; k <= b.endLine; k++) blockLines.add(k)
    const r = (/\bborderRadius\s*:\s*([^,\n}]+)/.exec(b.body) || [])[1]
    if (r === null || r === undefined) continue
    const w = (/\bwidth\s*:\s*([^,\n}]+)/.exec(b.body) || [])[1]
    const h = (/\bheight\s*:\s*([^,\n}]+)/.exec(b.body) || [])[1]
    n += judge(w, h, r)
  }
  const fileIsAvatar = R36_AVATAR_FILE.test(rel || '')
  const lines = mask.split('\n')
  for (let i = 0; i < lines.length; i++) {
    if (blockLines.has(i)) continue
    const line = lines[i]
    if (/\brounded-(?:full|pill)\b/.test(line) && (fileIsAvatar || R36_AVATAR_KEY.test(line)))
      n += 1
  }
  if (fileIsAvatar) {
    const probes = []
    for (const sm of mask.matchAll(/style=\{\s*\{([^{}]*)\}\s*\}/g)) probes.push(sm[1])
    for (const sm of mask.matchAll(/\b(?:const|let)\s+[A-Za-z_$][\w$]*\s*=\s*\{([^{}]*)\}/g))
      probes.push(sm[1])
    for (const body of probes) {
      const r = (/\bborderRadius\s*:\s*([^,\n}]+)/.exec(body) || [])[1]
      if (r === null || r === undefined) continue
      const w = (/\bwidth\s*:\s*([^,\n}]+)/.exec(body) || [])[1]
      const h = (/\bheight\s*:\s*([^,\n}]+)/.exec(body) || [])[1]
      n += judge(w, h, r)
    }
  }
  return n
}

/** 提取 JSX 开标签(括号/引号平衡,遇到顶层 > 结束)。 */
function readJsxOpeningTag(text, start) {
  let depth = 0
  let quote = ''
  for (let i = start; i < text.length; i++) {
    const ch = text[i]
    if (quote) {
      if (ch === '\\') i += 1
      else if (ch === quote) quote = ''
      continue
    }
    if (ch === '"' || ch === "'" || ch === '`') {
      quote = ch
      continue
    }
    if (ch === '{') depth += 1
    else if (ch === '}') depth -= 1
    else if (ch === '>' && depth === 0) return text.slice(start, i + 1)
  }
  return ''
}

/** R38:手写选择片 —— 消费面仍用 Tappable + 本地 Chip/Pill 样式自绘可选标签。 */
function countHandRolledOptionChip(text, rel) {
  const r = rel || ''
  if (/\/__tests__\/|\/tests\/|\.test\./.test(r)) return 0
  if (/^packages\/ui-native\/src\//.test(r)) return 0
  let n = 0
  let from = 0
  while (true) {
    const at = text.indexOf('<Tappable', from)
    if (at < 0) break
    from = at + 9
    const ch = text[at + 9]
    if (ch && /[A-Za-z0-9_$]/.test(ch)) continue
    const open = readJsxOpeningTag(text, at)
    if (!open) continue
    const closeAt = text.indexOf('</Tappable>', at + open.length)
    const block = text.slice(at, closeAt < 0 ? at + open.length : closeAt + 11)
    const role =
      (open.match(/accessibilityRole\s*=\s*["'](radio|checkbox|tab|button)["']/) || [])[1] || ''
    const refs = [...open.matchAll(/styles\.([A-Za-z0-9_$]+)/g)].map((m) => m[1])
    const activeChip = refs.some((k) => /(?:Chip|Pill)(?:Active|On|Selected|Checked)$/i.test(k))
    const baseChip = refs.some((k) => /(?:Chip|Pill|Tab)$/i.test(k))
    const rowLevel = refs.some((k) => /(?:Row|Card|Item)$/i.test(k))
    // className 自绘紧凑选择片(px-3 py-1.5 + 选中态 bg-cta/border-line-selected)
    const classChip =
      /\bpx-3\s+py-1\.5\b/.test(open) &&
      /(?:bg-cta|border-line-selected)/.test(open) &&
      /(?:active|selected|checked)/i.test(open)
    // 内联样式自绘选择片(选中态 brand.cta / surface.inputBg + 水平垂直内边距)
    const styleChip =
      /(?:brand\.cta|surface\.inputBg)/.test(open) &&
      /(?:paddingHorizontal|paddingVertical)/.test(open)
    if (activeChip || classChip || styleChip || baseChip) {
      n += 1
      continue
    }
    if ((role === 'radio' || role === 'checkbox') && !rowLevel) {
      const wrapsShared = /<(?:Radio|Checkbox|Button)\b/.test(block)
      if (!wrapsShared) n += 1
    }
  }
  // Button 被当成选择片涂 className 底色(应由 OptionChip 承接)
  let fromBtn = 0
  while (true) {
    const at = text.indexOf('<Button', fromBtn)
    if (at < 0) break
    fromBtn = at + 7
    const ch = text[fromBtn]
    if (ch && /[A-Za-z0-9_$]/.test(ch)) continue
    const open = readJsxOpeningTag(text, at)
    if (!open) continue
    if (
      /\bpx-3\s+py-1\.5\b/.test(open) &&
      /(?:bg-cta|bg-muted)/.test(open) &&
      /(?:active|selected|checked)/i.test(open)
    ) {
      n += 1
    }
  }
  return n
}

/** R39:头像重复手绘 —— 消费面用 AppImage/Image + 兜底 Text + avatarInitial 自拼头像。 */
function countHandRolledAvatar(text, rel) {
  const r = rel || ''
  if (/\/__tests__\/|\/tests\/|\.test\./.test(r)) return 0
  if (/^packages\/ui-native\/src\/avatar\.tsx$/.test(r)) return 0
  const fileIsAvatar = /(?:^|\/)[^/]*avatar[^/]*\.(?:tsx?|jsx?)$/i.test(r)
  let n = 0
  for (const tag of ['AppImage', 'Image']) {
    let from = 0
    while (true) {
      const at = text.indexOf('<' + tag, from)
      if (at < 0) break
      from = at + tag.length + 1
      const ch = text[at + 1 + tag.length]
      if (ch && /[A-Za-z0-9_$]/.test(ch)) continue
      const open = readJsxOpeningTag(text, at)
      if (!open) continue
      const style = open.match(/\bstyle\s*=\s*\{([^}]*)\}/)
      if ((style && /avatar/i.test(style[1])) || /\bavatar/i.test(open) || fileIsAvatar) n += 1
    }
  }
  let tFrom = 0
  while (true) {
    const at = text.indexOf('<Text', tFrom)
    if (at < 0) break
    tFrom = at + 5
    const ch = text[tFrom]
    if (ch && /[A-Za-z0-9_$]/.test(ch)) continue
    const open = readJsxOpeningTag(text, at)
    if (!open) continue
    const style = open.match(/\bstyle\s*=\s*\{([^}]*)\}/)
    if (style && /avatar(?:FallbackText|Fallback|Placeholder|Initials|Text)\b/i.test(style[1]))
      n += 1
  }
  const initialCalls = text.match(/\bavatarInitial\s*\(/g)
  if (initialCalls) n += initialCalls.length
  return n
}

/** R40:非 Button 路径直取 buttonAppearance(按钮已统一走共享 Button)。 */
function countDirectButtonAppearance(text, rel) {
  const r = rel || ''
  if (/\/__tests__\/|\/tests\/|\.test\./.test(r)) return 0
  if (/^packages\/ui-native\/src\//.test(r)) return 0
  const m = text.match(/\bbuttonAppearance\s*\(/g)
  return m ? m.length : 0
}

/**
 * R41:Button 用 className 手写底色/圆角/内边距等视觉覆盖。
 * 只拦视觉原子类;外边距(mt/mb)、宽高(h-auto/w-full)、对齐(flex-row/justify-*)、
 * bg-transparent / px-0 / py-0 这类重置与布局类放行。行内 `button-exempt:` 豁免仍有效。
 */
function countButtonClassNameVisualOverride(text, rel, raw) {
  if (/\/__tests__\/|\/tests\/|\.test\./.test(rel || '')) return 0
  if (/(?:^|\/)packages\/ui-native\/src\/button\.tsx$/.test(rel || '')) return 0
  const source = raw ?? text
  const mask = stripAllCommentsKeepLen(source)
  let n = 0
  const re = /<Button(?![A-Za-z0-9_$])/g
  let m
  while ((m = re.exec(mask))) {
    const start = m.index
    let i = start + m[0].length
    let depth = 0
    let quote = null
    let end = -1
    for (; i < mask.length; i++) {
      const c = mask[i]
      if (quote) {
        if (c === '\\') i++
        else if (c === quote) quote = null
        continue
      }
      if (c === "'" || c === '"' || c === '`') {
        quote = c
        continue
      }
      if (c === '{') depth++
      else if (c === '}') depth--
      else if (c === '>' && depth === 0) {
        end = i
        break
      }
    }
    if (end < 0) continue
    if (source.slice(Math.max(0, start - 240), end + 1).includes('button-exempt:')) continue
    const tag = mask.slice(start, end + 1)
    const cm = /\bclassName\s*=/.exec(tag)
    if (!cm) continue
    let j = cm.index + cm[0].length
    while (j < tag.length && /\s/.test(tag[j])) j++
    let val = ''
    const q0 = tag[j]
    if (q0 === '"' || q0 === "'" || q0 === '`') {
      let k = j + 1
      while (k < tag.length) {
        if (tag[k] === '\\') {
          k += 2
          continue
        }
        if (tag[k] === q0) break
        k++
      }
      val = tag.slice(j + 1, k)
    } else if (q0 === '{') {
      let d = 0
      let q = null
      let k = j
      for (; k < tag.length; k++) {
        const c = tag[k]
        if (q) {
          if (c === '\\') k++
          else if (c === q) q = null
          continue
        }
        if (c === "'" || c === '"' || c === '`') {
          q = c
          continue
        }
        if (c === '{') d++
        else if (c === '}') {
          d--
          if (d === 0) break
        }
      }
      val = tag.slice(j + 1, k)
    } else {
      continue
    }
    const VISUAL_CLASS =
      /(?:^|[\s"'`{])(?:bg-(?!transparent(?:\b|["'`\s}]))[a-z0-9-]+|rounded(?:$|[\s"'`}])|rounded-[a-z0-9]+|px-(?!0(?:\b|["'`\s}]))[0-9.]+|py-(?!0(?:\b|["'`\s}]))[0-9.]+|p-(?!0(?:\b|["'`\s}]))[0-9.]+|border(?:$|[\s"'`}])|border-[a-z0-9-]+)/
    if (VISUAL_CLASS.test(val)) n += 1
  }
  return n
}

/**
 * R42:手写复选框盒(本地 check/checkBox 样式或 h-4 w-4 选中块 + Check 图标)。
 * 共享 Checkbox 的几何/描边/选中色/勾号由 @ihui/ui-native 统一兜底;
 * 消费面只许引用 <Checkbox>,不再自建带描边小盒。知识库屏给共享 Checkbox
 * 加 marginTop 的 `checkBox: { marginTop }` 无尺寸/描边,不算手绘盒。
 */
function countHandRolledCheckbox(text, rel) {
  if (/\/__tests__\/|\/tests\/|\.test\./.test(rel || '')) return 0
  if (/(?:^|\/)packages\/ui-native\/src\/checkbox\.tsx$/.test(rel || '')) return 0
  let n = 0
  const boxRe = /([A-Za-z0-9_$]+)\s*:\s*\{([^{}]*)\}/g
  let m
  while ((m = boxRe.exec(text))) {
    const key = m[1]
    if (!/(?:[Cc]heck|[Ss]witchBox)/.test(key)) continue
    const body = m[2]
    if (!/\bwidth\s*:/.test(body) || !/\bheight\s*:/.test(body)) continue
    if (!/\bborderRadius\s*:/.test(body)) continue
    if (!/\b(?:borderWidth|borderColor|backgroundColor)\s*:/.test(body)) continue
    n += 1
  }
  const inlineRe =
    /<View\b[^>]*\bclassName\s*=\s*["'`][^"'`]*\b(?:w-[45]|h-[45])\b[^"'`]*\b(?:rounded|border|bg-)[^"'`]*["'`][^>]*>[\s\S]{0,160}?<Check\b/g
  const inline = text.match(inlineRe)
  if (inline) n += inline.length
  return n
}

function countHandRolledCloseButton(text, rel) {
  if (/\/__tests__\/|\/tests\/|\.test\./.test(rel || '')) return 0
  if (/(?:^|\/)packages\/ui-native\/src\/close-button\.tsx$/.test(rel || '')) return 0
  let n = 0
  const btnRe = /<(Tappable|Pressable)\b([^>]*)>([\s\S]*?)<\/\1>/g
  let m
  while ((m = btnRe.exec(text))) {
    const attrs = m[2]
    const body = m[3]
    const labelMatch = attrs.match(
      /\baccessibilityLabel\s*=\s*(?:"([^"]*)"|'([^']*)'|\{((?:[^{}]|\{[^{}]*\})*)\})/,
    )
    if (!labelMatch) continue
    const labelExpr = labelMatch[1] ?? labelMatch[2] ?? labelMatch[3] ?? ''
    if (/\?/.test(labelExpr)) continue
    if (!/(?:close|dismiss|关闭|收起)/i.test(labelExpr)) continue
    if (!/<(?:X|CloseIcon)\b/.test(body)) continue
    if (/<CloseButton\b/.test(body)) continue
    n += 1
  }
  return n
}

/**
 * R44:手写纯图标按钮 —— 消费面仍用 <Tappable> 包单个(或 View 包裹的)图标元素自绘。
 * 用 TypeScript AST 解析,避免属性里带 `=>`/对象/三元时正则被截断。
 * 放行:非 button 角色、只挂 onLongPress 的长按手势、含文字(Text/JsxText/表达式内容)、
 * 含图片类元素(AppImage/Image/Avatar/Animated.*)的图片或视频封面。
 */
function countHandRolledIconButton(text, rel) {
  if (/\/__tests__\/|\/tests\/|\.test\./.test(rel || '')) return 0
  if (/(?:^|\/)packages\/ui-native\/src\/(?:button|close-button)\.tsx$/.test(rel || '')) return 0
  if (!/<Tappable\b/.test(text)) return 0
  const sf = ts.createSourceFile(
    rel || 'x.tsx',
    text,
    ts.ScriptTarget.Latest,
    true,
    /\.ts$/.test(rel || '') && !/\.tsx$/.test(rel || '') ? ts.ScriptKind.TS : ts.ScriptKind.TSX,
  )
  const NON_ICON = new Set([
    'View',
    'Text',
    'Image',
    'AppImage',
    'Avatar',
    'LogoWordmark',
    'ProgressBar',
    'Pressable',
    'Tappable',
    'Button',
    'CloseButton',
    'OptionChip',
    'ScrollView',
    'TextInput',
    'TextField',
    'Switch',
    'Checkbox',
    'Radio',
    'ActivityIndicator',
    'Loading',
    'Svg',
    'Path',
    'Circle',
    'Rect',
    'Defs',
    'LinearGradient',
    'Stop',
    'MaterialList',
    'Video',
  ])
  const IMAGE_LIKE = /^(?:AppImage|Image|Avatar|LogoWordmark|Video|Animated(?:\.|$))/
  let n = 0
  const attrName = (a) => (ts.isJsxAttribute(a) ? a.name.getText(sf) : '')
  const roleOf = (attrs) => {
    for (const a of attrs) {
      if (!ts.isJsxAttribute(a)) continue
      const name = attrName(a)
      if (name !== 'accessibilityRole' && name !== 'role') continue
      const init = a.initializer
      if (!init) return ''
      if (ts.isStringLiteral(init)) return init.text
      if (ts.isJsxExpression(init) && init.expression) {
        if (
          ts.isStringLiteral(init.expression) ||
          ts.isNoSubstitutionTemplateLiteral(init.expression)
        ) {
          return init.expression.text
        }
        return 'dynamic'
      }
      return ''
    }
    return ''
  }
  const visit = (node) => {
    if (ts.isJsxElement(node) && node.openingElement.tagName.getText(sf) === 'Tappable') {
      const attrs = node.openingElement.attributes.properties
      const names = attrs.filter(ts.isJsxAttribute).map(attrName)
      const role = roleOf(attrs)
      if (role && role !== 'button') {
        ts.forEachChild(node, visit)
        return
      }
      if (!names.includes('onPress')) {
        ts.forEachChild(node, visit)
        return
      }
      let hasText = false
      let hasImageLike = false
      let hasNonIconContent = false
      let glyphTextOnly = false
      let iconStyleRef = false
      let iconCount = 0
      const styleAttr = attrs
        .filter(ts.isJsxAttribute)
        .find((a) => attrName(a) === 'style' || attrName(a) === 'className')
      if (styleAttr) {
        const styleText = styleAttr.initializer ? styleAttr.initializer.getText(sf) : ''
        if (/icon/i.test(styleText)) iconStyleRef = true
      }
      const isGlyphTextElement = (el) => {
        let raw = ''
        let pure = true
        for (const c of el.children) {
          if (ts.isJsxText(c)) {
            raw += c.getText(sf)
          } else if (ts.isJsxExpression(c) && c.expression) {
            const e = c.expression
            if (ts.isStringLiteral(e) || ts.isNoSubstitutionTemplateLiteral(e)) raw += e.text
            else pure = false
          } else {
            pure = false
          }
        }
        const trimmed = raw.trim()
        return (
          pure && trimmed.length >= 1 && trimmed.length <= 2 && /^[^\p{L}\p{N}]+$/u.test(trimmed)
        )
      }
      const containsJsx = (e) => {
        if (!e) return false
        if (ts.isJsxElement(e) || ts.isJsxSelfClosingElement(e) || ts.isJsxFragment(e)) return true
        let found = false
        ts.forEachChild(e, (c) => {
          if (!found && containsJsx(c)) found = true
        })
        return found
      }
      const scan = (x) => {
        if (ts.isJsxText(x)) {
          if (x.getText(sf).trim()) hasText = true
          return
        }
        if (ts.isJsxExpression(x)) {
          // 空表达式(注释占位)放行;子树里含 JSX 的条件/映射继续下钻;其余表达式视为内容(标签/计数/函数文字)
          const e = x.expression
          if (!e) return
          if (containsJsx(e)) {
            ts.forEachChild(e, scan)
            return
          }
          hasNonIconContent = true
          return
        }
        if (ts.isJsxSelfClosingElement(x) || ts.isJsxOpeningElement(x)) {
          const tag = x.tagName.getText(sf)
          if (tag === 'Text' || tag === 'TextField') hasText = true
          if (IMAGE_LIKE.test(tag)) hasImageLike = true
          const base = tag.split('.')[0]
          if (!NON_ICON.has(tag) && !NON_ICON.has(base) && !IMAGE_LIKE.test(tag)) iconCount += 1
          return
        }
        if (ts.isJsxElement(x)) {
          const tag = x.openingElement.tagName.getText(sf)
          if (tag === 'Text' || tag === 'TextField') {
            hasText = true
            if (isGlyphTextElement(x)) glyphTextOnly = true
          }
          if (IMAGE_LIKE.test(tag)) hasImageLike = true
          const base = tag.split('.')[0]
          if (!NON_ICON.has(tag) && !NON_ICON.has(base) && !IMAGE_LIKE.test(tag)) iconCount += 1
          for (const c of x.children) scan(c)
          return
        }
        if (ts.isJsxFragment(x)) {
          for (const c of x.children) scan(c)
          return
        }
        ts.forEachChild(x, scan)
      }
      for (const c of node.children) scan(c)
      if (!hasText && !hasImageLike && !hasNonIconContent && iconCount === 1) n += 1
      else if (
        glyphTextOnly &&
        iconStyleRef &&
        !hasImageLike &&
        !hasNonIconContent &&
        iconCount === 0
      ) {
        n += 1
      }
    }
    ts.forEachChild(node, visit)
  }
  visit(sf)
  return n
}

/**
 * R45:手写骨架屏 —— 非共享出口文件里的 skeleton 或 shimmer 前缀样式块(自身带视觉几何/底色)。
 * 两个共享出口文件放行:ScreenStates.tsx(唯一实现)与 mobile-rn 的 Loading.tsx(薄壳包装,
 * skeletonRoot 只有布局 padding 也不会命中视觉属性判据)。
 */
function countHandRolledSkeleton(text, rel) {
  if (/\/__tests__\/|\/tests\/|\.test\./.test(rel || '')) return 0
  if (/(?:^|\/)packages\/app\/src\/components\/ScreenStates\.tsx$/.test(rel || '')) return 0
  if (/(?:^|\/)apps\/mobile-rn\/src\/components\/common\/Loading\.tsx$/.test(rel || '')) return 0
  if (!/(?:skeleton|shimmer)/i.test(text)) return 0
  const re = /\b(?:skeleton|shimmer)[A-Za-z0-9_]*\s*:\s*\{([^{}]|\{[^{}]*\})*\}/gi
  let n = 0
  let m
  while ((m = re.exec(text))) {
    if (/(?:height|width|backgroundColor|borderRadius)\s*:/.test(m[0])) n += 1
  }
  return n
}

/**
 * R46:手写页内错误提示条 —— 非统一出口文件里的错误条样式键 / 引用 / alert 自绘容器。
 *
 * 白名单 = 统一错误呈现组件本体(ErrorToast / ScreenStates / DevErrorToast / OfflineBanner /
 * UpdatePrompt / ApkUpdatePrompt / FloatBox / HostToastLayer),它们的 alert 与样式是基座自身。
 * 豁免:命中行上方 8 行内写 `error-presentation-exempt: 原因` 放行;`button-exempt` 不能代免。
 */
// 2026-12-18 扩展:识别全部错误样式键(前缀 error/err/fail/failed、中缀/后缀 camelCase 如
// flowErrorText/formErr/msgErrorCard/inlineError/listError/reportItemStatusFail、全大写常量
// ERROR_MSG/FAILED_TEXT 与 snake_case 词元);故意不匹配 failure/errors 等小写数据词,
// 避免误伤数据对象与 TS 类型字段。
function isErrorStyleKey(key) {
  if (typeof key !== 'string' || !key) return false
  if (/^(?:error|err|fail|failed)(?:[A-Z0-9_$]|$)/.test(key)) return true
  if (/(?:^|[a-z0-9_$])(?:Error|Err|Fail|Failed)(?:[A-Z0-9_$]|$)/.test(key)) return true
  if (/(?:^|_)(?:ERROR|ERR|FAIL|FAILED)(?:_|$)/.test(key)) return true
  if (/(?:^|_)(?:error|err|fail|failed)(?:_|$)/.test(key)) return true
  return false
}
// 样式变量名:styles / s / st / shellStyles / imageStyles 等 *Styles 命名的样式对象。
const R46_STYLE_OBJ_RE = /^(?:styles|[a-z][A-Za-z0-9_$]*[Ss]tyles?)$/
function hasErrorStyleRef(line) {
  const re =
    /\b([A-Za-z_$][A-Za-z0-9_$]*)\s*(?:\.\s*([A-Za-z_$][A-Za-z0-9_$]*)|\[\s*['"]([^'"]+)['"]\s*\])/g
  let m
  while ((m = re.exec(line))) {
    if (!R46_STYLE_OBJ_RE.test(m[1])) continue
    if (isErrorStyleKey(m[2] || m[3])) return true
  }
  return false
}
// 跳过 TS 类型字面量(如 TopupFail: { reason?: string }、controlError: { runId: string } | null),
// 它们与样式键同形但不是样式对象。
function r46LooksLikeTypeLiteral(lines, start) {
  let block = ''
  let depth = 0
  let seen = false
  for (let j = start; j < Math.min(lines.length, start + 16); j++) {
    const l = lines[j] || ''
    block += l + '\n'
    for (const ch of l) {
      if (ch === '{') {
        depth += 1
        seen = true
      } else if (ch === '}') {
        depth -= 1
      }
    }
    if (seen && depth <= 0) break
  }
  return /\b(?:string|number|boolean|unknown|never|undefined|void|Promise|ReactNode|ReactElement)\b|=>|\|\s*null\b/.test(
    block,
  )
}
const R46_ALLOW_FILES = [
  /(?:^|\/)packages\/app\/src\/components\/ErrorToast\.tsx$/,
  /(?:^|\/)packages\/app\/src\/components\/FieldError\.tsx$/,
  /(?:^|\/)packages\/app\/src\/components\/ScreenStates\.tsx$/,
  /(?:^|\/)apps\/mobile-rn\/src\/components\/DevErrorToast\.tsx$/,
  /(?:^|\/)apps\/mobile-rn\/src\/components\/OfflineBanner\.tsx$/,
  /(?:^|\/)apps\/mobile-rn\/src\/components\/UpdatePrompt\.tsx$/,
  /(?:^|\/)apps\/mobile-rn\/src\/components\/ApkUpdatePrompt\.tsx$/,
  /(?:^|\/)apps\/mobile-rn\/src\/components\/FloatBox\.tsx$/,
  /(?:^|\/)apps\/mobile-rn\/src\/host\/HostToastLayer\.tsx$/,
]

function countHandRolledErrorBar(text, rel, raw) {
  rel = rel || ''
  if (/\/__tests__\/|\/tests\/|\.test\./.test(rel)) return 0
  if (R46_ALLOW_FILES.some((re) => re.test(rel))) return 0
  const rawLines = (raw ?? text).split('\n')
  const lines = text.split('\n')
  const used = new Set()
  const exempted = (idx) => {
    for (let j = idx; j >= Math.max(0, idx - 8); j--) {
      if (/error-presentation-exempt:/.test(rawLines[j] || '') && !used.has(j)) {
        used.add(j)
        return true
      }
    }
    return false
  }
  let n = 0
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]
    let hit = false
    // a) 样式键定义:error/errorText/flowErrorText/formError/msgErrorCard/listError/reportItemStatusFail 等
    const dm = line.match(/^\s{2,8}(?:'([^']+)'|"([^"]+)"|([A-Za-z0-9_$]+))\s*:\s*\{/)
    const key = dm && (dm[1] || dm[2] || dm[3])
    if (key && isErrorStyleKey(key) && !r46LooksLikeTypeLiteral(lines, i)) hit = true
    // b) 样式引用 styles.<错误条键> / styles['错误条键'] / shellStyles.<错误条键>
    if (!hit && hasErrorStyleRef(line)) hit = true
    // c) 自绘 alert 容器(非白名单文件里的 accessibilityRole="alert")
    if (!hit && /accessibilityRole\s*=\s*["']alert["']/.test(line)) hit = true
    if (hit && !exempted(i)) n += 1
  }
  return n
}

/**
 * R47 专用计数:弹层底栏或表单成对动作行里的取消键错用了 outline(透明底+描边)。
 * 用 TypeScript AST 判 JSX(不靠正则截断属性里的箭头函数/对象/多行三元),判据与
 * 唯一设计决策见 RULES.R47 注释;`cancel-outline-exempt: 原因` 为可审计逃生舱。
 */
function countMisusedOutlineCancel(text, rel, raw) {
  rel = rel || ''
  if (/\/__tests__\/|\/tests\/|\.test\./.test(rel)) return 0
  if (!/\.tsx$/.test(rel)) return 0
  if (
    !/<(?:[A-Za-z_$][\w$]*\.)?(?:Button|ActionButton|MoneyCtaButton)\b/.test(text) ||
    (!/\boutline\b/.test(text) && !/\btone\s*=\s*['"]?light\b/.test(text))
  ) {
    return 0
  }
  const sf = ts.createSourceFile(rel, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
  const rawLines = (raw ?? text).split('\n')
  const usedExempt = new Set()
  const exemptedAt = (lineIdx) => {
    for (let j = Math.min(rawLines.length - 1, lineIdx); j >= Math.max(0, lineIdx - 8); j--) {
      const m = (rawLines[j] || '').match(/cancel-outline-exempt:\s*(.*)$/)
      if (!m) continue
      const reason = m[1].replace(/\*\/\s*$/, '').trim()
      if (reason.length >= 2 && /[A-Za-z0-9\u4e00-\u9fff]/.test(reason) && !usedExempt.has(j)) {
        usedExempt.add(j)
        return true
      }
    }
    return false
  }
  const tagOf = (n) =>
    ts.isJsxSelfClosingElement(n) ? n.tagName.getText(sf) : n.openingElement.tagName.getText(sf)
  const attrsOf = (n) =>
    ts.isJsxSelfClosingElement(n) ? n.attributes.properties : n.openingElement.attributes.properties
  const isButtonLike = (n) =>
    (ts.isJsxElement(n) || ts.isJsxSelfClosingElement(n)) &&
    /^(?:[A-Za-z_$][\w$]*\.)?(?:Button|ActionButton|MoneyCtaButton)$/.test(tagOf(n))
  const variantOf = (n) => {
    const a = attrsOf(n).find((x) => ts.isJsxAttribute(x) && x.name.getText(sf) === 'variant')
    if (!a || !a.initializer) return ''
    if (ts.isStringLiteral(a.initializer)) return a.initializer.text
    if (
      ts.isJsxExpression(a.initializer) &&
      a.initializer.expression &&
      ts.isStringLiteral(a.initializer.expression)
    ) {
      return a.initializer.expression.text
    }
    return ''
  }
  // ActionButton 的 tone="light" 没有显式 variant 时也解析成 outline(见 ActionButton.tsx),
  // 只认 variant 会把这条侧门放过去。
  const isOutlineStyle = (n) => {
    const v = variantOf(n)
    if (v === 'outline') return true
    if (v) return false
    if (!/(?:^|\.)ActionButton$/.test(tagOf(n))) return false
    const t = attrsOf(n).find((x) => ts.isJsxAttribute(x) && x.name.getText(sf) === 'tone')
    return !!(
      t &&
      t.initializer &&
      ts.isStringLiteral(t.initializer) &&
      t.initializer.text === 'light'
    )
  }
  const labelOf = (n) => {
    const own = attrsOf(n)
      .filter((a) => ts.isJsxAttribute(a) && /^(?:label|children)$/.test(a.name.getText(sf)))
      .map((a) => (a.initializer ? a.initializer.getText(sf) : ''))
      .join(' ')
    let kids = ''
    const rec = (x) => {
      if (ts.isJsxText(x)) kids += ' ' + x.getText(sf)
      else if (ts.isJsxExpression(x)) kids += ' ' + (x.expression ? x.expression.getText(sf) : '')
      else if (ts.isJsxElement(x) || ts.isJsxFragment(x)) {
        if (ts.isJsxElement(x) && x.openingElement.tagName.getText(sf) === 'Text') {
          x.children.forEach(rec)
          return
        }
        x.children.forEach(rec)
      }
    }
    if (ts.isJsxElement(n)) n.children.forEach(rec)
    return (kids.trim() || own).replace(/\s+/g, ' ').trim()
  }
  const CANCEL_TEXT = /(?:^|[\s{("'`])(?:取消|取消编辑)(?:$|[\s})"'`])/
  const CANCEL_KEY =
    /(?:common|\blabels?|[A-Za-z]+)\.cancel(?:['"`}\s]|$)|\.cancelBtn\b|\.cancelText\b|\bcancelLabel\b|\bcancelText\b/
  const CONFIRM_RE =
    /(?:\.(?:save|confirm|submit|delete|create|import)[A-Za-z0-9_]*\b)|保存|确认|确定|提交|删除|完成|导入|importBtn/i
  const flattenButtons = (children, acc) => {
    for (const c of children) {
      if (isButtonLike(c)) acc.push(c)
      else if (ts.isJsxFragment(c)) flattenButtons(c.children, acc)
      else if (ts.isJsxExpression(c) && c.expression) collectFromExpr(c.expression, acc)
    }
    return acc
  }
  const collectFromExpr = (e, acc) => {
    if (ts.isJsxSelfClosingElement(e)) {
      if (isButtonLike(e)) acc.push(e)
    } else if (ts.isJsxElement(e)) {
      if (isButtonLike(e)) acc.push(e)
      else if (/Fragment$/.test(tagOf(e))) flattenButtons(e.children, acc)
    } else if (ts.isJsxFragment(e)) flattenButtons(e.children, acc)
    else if (ts.isConditionalExpression(e)) {
      collectFromExpr(e.whenTrue, acc)
      collectFromExpr(e.whenFalse, acc)
    } else if (ts.isParenthesizedExpression(e) || ts.isNonNullExpression(e)) {
      collectFromExpr(e.expression, acc)
    } else if (
      ts.isBinaryExpression(e) &&
      (e.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken ||
        e.operatorToken.kind === ts.SyntaxKind.BarBarToken)
    ) {
      collectFromExpr(e.right, acc)
    } else if (ts.isArrayLiteralExpression(e)) {
      e.elements.forEach((x) => {
        if (ts.isJsxElement(x)) collectFromExpr(x, acc)
      })
    }
  }
  let n = 0
  const visit = (node, ancestors) => {
    if (
      (ts.isJsxElement(node) || ts.isJsxSelfClosingElement(node)) &&
      isButtonLike(node) &&
      isOutlineStyle(node)
    ) {
      const inFooter = ancestors.some(
        (a) => ts.isJsxAttribute(a) && a.name.getText(sf) === 'footer',
      )
      let group = null
      for (let i = ancestors.length - 1; i >= 0; i--) {
        const a = ancestors[i]
        if (ts.isJsxElement(a) && !/Fragment$/.test(tagOf(a))) {
          group = a
          break
        }
      }
      let hasPrimaryConfirm = false
      if (group && !/^(?:ScrollView|FlatList|SectionList)$/.test(tagOf(group))) {
        const siblings = flattenButtons(group.children, []).filter((b) => b !== node)
        hasPrimaryConfirm = siblings.some(
          (b) =>
            !['outline', 'ghost', 'tertiary'].includes(variantOf(b)) && CONFIRM_RE.test(labelOf(b)),
        )
      }
      const label = labelOf(node)
      const isCancel = CANCEL_TEXT.test(label) || CANCEL_KEY.test(label)
      if (inFooter || (hasPrimaryConfirm && isCancel)) {
        const lineIdx = sf.getLineAndCharacterOfPosition(node.getStart(sf)).line
        if (!exemptedAt(lineIdx)) n += 1
      }
    }
    ts.forEachChild(node, (c) => visit(c, [...ancestors, node]))
  }
  visit(sf, [])
  return n
}

/**
 * R48 专用计数:PressScale 双层样式 API / containerStyle 回潮。
 * 判据与唯一设计决策见 RULES.R48 注释;无逃生舱——单节点单 style 是硬要求。
 */
function countPressScaleDualStyle(text, rel) {
  rel = rel || ''
  if (/\/__tests__\/|\/tests\/|\.test\./.test(rel)) return 0
  const mask = stripAllCommentsKeepLen(text)
  let n = 0
  if (/\.(?:tsx|jsx)$/.test(rel) && /<(?:[A-Za-z_$][\w$]*\.)?PressScale\b/.test(mask)) {
    const sf = ts.createSourceFile(rel, mask, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
    const visit = (node) => {
      if (ts.isJsxElement(node) || ts.isJsxSelfClosingElement(node)) {
        const opening = ts.isJsxElement(node) ? node.openingElement : node
        const tag = opening.tagName.getText(sf)
        if (/(?:^|\.)PressScale$/.test(tag)) {
          for (const a of opening.attributes.properties) {
            if (ts.isJsxAttribute(a) && a.name.getText(sf) === 'containerStyle') n += 1
          }
        }
      }
      ts.forEachChild(node, visit)
    }
    visit(sf)
  }
  if (/(?:^|\/)packages\/ui-native\/src\/press-scale\.tsx$/.test(rel)) {
    if (/\bcontainerStyle\b/.test(mask)) n += 1
    if (/<Animated\.View\b[\s\S]*?<Pressable\b/.test(mask)) n += 1
  }
  return n
}

const R49_INPUT_TAGS = new Set(['TextField', 'LabeledField', 'PasswordField'])
const R49_BANNED_KEY_RE =
  /^(?:border(?:[A-Z]|$)|backgroundColor$|padding(?:[A-Z]|$)|outline(?:[A-Z]|$)|shadow(?:[A-Z]|$)|elevation$|includeFontPadding$|height$)/
const R49_SIZE_KEYS = new Set(['minHeight', 'maxHeight'])
const R49_VISUAL_CLASS_RE =
  /(?:^|\s)(?:rounded(?:-|$)|text-(?:xs|sm|base|lg|xl|2xl|body|heading)|p[trblxy]?-|px-|py-|pt-|pb-|pl-|pr-|bg-|border(?:-|$)|shadow(?:-|$)|h-|min-h-|max-h-)/

function r49KeyBanned(name, multiline) {
  if (R49_BANNED_KEY_RE.test(name)) return true
  if (!multiline && R49_SIZE_KEYS.has(name)) return true
  return false
}

/** R49:样式键对应块里是否手写了输入壳属性(支持 input-exempt 留痕)。 */
function r49BlockHasBanned(mask, raw, key, multiline) {
  const re = new RegExp(`(?:^|\\n)[ \\t]*${escRe(key)}\\s*:\\s*\\{`, 'g')
  let m
  while ((m = re.exec(mask))) {
    const blockStart = m.index
    if (/input-exempt:\s*\S/.test(raw.slice(Math.max(0, blockStart - 240), blockStart))) continue
    const open = mask.indexOf('{', blockStart)
    if (open < 0) continue
    let depth = 0
    let quote = null
    for (let i = open; i < mask.length; i++) {
      const c = mask[i]
      if (quote) {
        if (c === '\\') i++
        else if (c === quote) quote = null
        continue
      }
      if (c === "'" || c === '"' || c === '`') {
        quote = c
        continue
      }
      if (c === '{') depth++
      else if (c === '}') {
        depth--
        if (depth === 0) {
          const body = mask.slice(open + 1, i)
          const props = [...body.matchAll(/\b([A-Za-z_$][\w$]*)\s*:/g)].map((x) => x[1])
          return props.some((p) => r49KeyBanned(p, multiline))
        }
      }
    }
  }
  return false
}

/**
 * R49 专用计数:TextField/LabeledField/PasswordField 调用方给输入框叠重复外壳样式或 focusedStyle。
 * 判据与唯一规范见 RULES.R49 注释;input-exempt: 原因 为可审计逃生舱。
 */
function countTextFieldChromeOverride(text, rel, raw, allTexts) {
  rel = rel || ''
  if (/\/__tests__\/|\/tests\/|\.test\./.test(rel)) return 0
  if (/(?:^|\/)packages\/(?:ui-native|design-tokens)\/src\//.test(rel)) return 0
  if (
    /(?:^|\/)packages\/app\/src\/components\/(?:TextField|LabeledField|PasswordField)\.tsx$/.test(
      rel,
    )
  ) {
    return 0
  }
  if (!/\.tsx$/.test(rel)) return 0
  const source = raw ?? text
  const mask = stripAllCommentsKeepLen(source)
  if (!/\b(?:TextField|LabeledField|PasswordField)\b/.test(mask)) return 0
  let sf
  try {
    sf = ts.createSourceFile(rel, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
  } catch {
    return 0
  }
  const bindings = buildStyleModuleBindings(source, rel)
  const moduleCache = new Map()
  const localObjectInits = new Map()
  const collectInits = (node) => {
    if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.initializer) {
      let init = node.initializer
      while (
        init &&
        (ts.isAsExpression(init) ||
          ts.isSatisfiesExpression(init) ||
          ts.isParenthesizedExpression(init) ||
          ts.isNonNullExpression(init))
      ) {
        init = init.expression
      }
      if (init && ts.isObjectLiteralExpression(init)) {
        if (!localObjectInits.has(node.name.text)) localObjectInits.set(node.name.text, init)
      }
    }
    ts.forEachChild(node, collectInits)
  }
  collectInits(sf)

  const styleKeyBanned = (objName, key, multiline) => {
    if (styleBlockExistsIn(mask, key)) return r49BlockHasBanned(mask, source, key, multiline)
    const modBase = bindings[objName]
    if (!modBase) return false
    let mod = moduleCache.get(modBase)
    if (!mod) {
      const modText = resolveTextModule(allTexts, modBase)
      if (!modText) return false
      mod = { raw: modText, mask: stripAllCommentsKeepLen(modText) }
      moduleCache.set(modBase, mod)
    }
    if (!styleBlockExistsIn(mod.mask, key)) return false
    return r49BlockHasBanned(mod.mask, mod.raw, key, multiline)
  }

  const exprBanned = (expr, multiline, depth = 0) => {
    if (!expr || depth > 12) return false
    if (
      ts.isParenthesizedExpression(expr) ||
      ts.isAsExpression(expr) ||
      ts.isNonNullExpression(expr) ||
      ts.isSatisfiesExpression(expr)
    ) {
      return exprBanned(expr.expression, multiline, depth + 1)
    }
    if (ts.isArrayLiteralExpression(expr)) {
      return expr.elements.some((el) => exprBanned(el, multiline, depth + 1))
    }
    if (ts.isObjectLiteralExpression(expr)) {
      return expr.properties.some((p) => {
        if (
          ts.isPropertyAssignment(p) ||
          ts.isShorthandPropertyAssignment(p) ||
          ts.isMethodDeclaration(p)
        ) {
          const name = p.name
          if (
            name &&
            (ts.isIdentifier(name) || ts.isStringLiteral(name) || ts.isNumericLiteral(name))
          ) {
            if (r49KeyBanned(name.text, multiline)) return true
          }
        }
        return false
      })
    }
    if (ts.isPropertyAccessExpression(expr) && ts.isIdentifier(expr.expression)) {
      const key = expr.name.text
      if (styleKeyBanned(expr.expression.text, key, multiline)) return true
      const local = localObjectInits.get(expr.expression.text)
      if (local) {
        for (const p of local.properties) {
          if (
            ts.isPropertyAssignment(p) &&
            p.name &&
            (ts.isIdentifier(p.name) ||
              ts.isStringLiteral(p.name) ||
              ts.isNumericLiteral(p.name)) &&
            p.name.text === key
          ) {
            if (
              /input-exempt:\s*\S/.test(
                source.slice(Math.max(0, p.getFullStart() - 240), p.getFullStart()),
              )
            ) {
              continue
            }
            let val = p.initializer
            while (
              val &&
              (ts.isAsExpression(val) ||
                ts.isSatisfiesExpression(val) ||
                ts.isParenthesizedExpression(val) ||
                ts.isNonNullExpression(val))
            ) {
              val = val.expression
            }
            if (val && ts.isObjectLiteralExpression(val)) {
              return val.properties.some(
                (q) =>
                  ts.isPropertyAssignment(q) &&
                  q.name &&
                  (ts.isIdentifier(q.name) ||
                    ts.isStringLiteral(q.name) ||
                    ts.isNumericLiteral(q.name)) &&
                  r49KeyBanned(q.name.text, multiline),
              )
            }
          }
        }
      }
      return false
    }
    if (ts.isConditionalExpression(expr)) {
      return (
        exprBanned(expr.whenTrue, multiline, depth + 1) ||
        exprBanned(expr.whenFalse, multiline, depth + 1)
      )
    }
    if (ts.isBinaryExpression(expr)) {
      return (
        exprBanned(expr.left, multiline, depth + 1) || exprBanned(expr.right, multiline, depth + 1)
      )
    }
    if (ts.isIdentifier(expr)) {
      const init = localObjectInits.get(expr.text)
      if (init) return exprBanned(init, multiline, depth + 1)
    }
    return false
  }

  let n = 0
  const checkTag = (node) => {
    const tagName = node.tagName
    if (!tagName || !ts.isIdentifier(tagName) || !R49_INPUT_TAGS.has(tagName.text)) return
    const start = node.getStart(sf)
    if (/input-exempt:\s*\S/.test(source.slice(Math.max(0, start - 240), start))) return
    const attrs = node.attributes.properties
    const getAttr = (name) =>
      attrs.find((a) => ts.isJsxAttribute(a) && ts.isIdentifier(a.name) && a.name.text === name)
    let multiline = false
    const ml = getAttr('multiline')
    if (ml) {
      if (!ml.initializer) multiline = true
      else if (ts.isJsxExpression(ml.initializer) && ml.initializer.expression) {
        multiline = ml.initializer.expression.kind !== ts.SyntaxKind.FalseKeyword
      }
    }
    if (getAttr('focusedStyle')) {
      n += 1
      return
    }
    const cls = getAttr('className')
    if (
      cls &&
      cls.initializer &&
      ts.isStringLiteral(cls.initializer) &&
      R49_VISUAL_CLASS_RE.test(cls.initializer.text)
    ) {
      n += 1
      return
    }
    const st = getAttr('style')
    if (st && st.initializer && ts.isJsxExpression(st.initializer) && st.initializer.expression) {
      if (exprBanned(st.initializer.expression, multiline)) {
        n += 1
        return
      }
    }
  }
  const walk = (node) => {
    if (ts.isJsxSelfClosingElement(node) || ts.isJsxOpeningElement(node)) checkTag(node)
    ts.forEachChild(node, walk)
  }
  walk(sf)
  return n
}

const R50_INPUT_TAGS = new Set(['TextField', 'LabeledField', 'PasswordField'])
const R50_BORDER_WIDTH_RE = /^border(?:Top|Bottom|Left|Right|Start|End)?Width$/
const R50_BORDER_COLOR_RE = /^border(?:Top|Bottom|Left|Right|Start|End)?Color$/
const R50_RADIUS_RE = /^border(?:TopLeft|TopRight|BottomLeft|BottomRight)?Radius$/
const R50_FACT_KEYS = new Set([
  'borderWidth',
  'borderTopWidth',
  'borderBottomWidth',
  'borderLeftWidth',
  'borderRightWidth',
  'borderStartWidth',
  'borderEndWidth',
  'borderColor',
  'borderTopColor',
  'borderBottomColor',
  'borderLeftColor',
  'borderRightColor',
  'borderStartColor',
  'borderEndColor',
  'backgroundColor',
  'borderRadius',
  'borderTopLeftRadius',
  'borderTopRightRadius',
  'borderBottomLeftRadius',
  'borderBottomRightRadius',
  'alignItems',
  'flexDirection',
  'height',
  'minHeight',
])

function r50Unwrap(node) {
  let cur = node
  while (
    cur &&
    (ts.isParenthesizedExpression(cur) ||
      ts.isAsExpression(cur) ||
      ts.isNonNullExpression(cur) ||
      ts.isSatisfiesExpression(cur))
  ) {
    cur = cur.expression
  }
  return cur
}

function r50PropName(name) {
  if (!name) return null
  if (ts.isIdentifier(name) || ts.isStringLiteral(name) || ts.isNumericLiteral(name)) {
    return name.text
  }
  return null
}

function r50BuildModuleIndex(rel, text) {
  let sf
  try {
    sf = ts.createSourceFile(rel, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
  } catch {
    return null
  }
  const styleKeys = new Map()
  const localObjects = new Map()
  const collect = (node) => {
    if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.initializer) {
      const init = r50Unwrap(node.initializer)
      if (init && ts.isObjectLiteralExpression(init) && !localObjects.has(node.name.text)) {
        localObjects.set(node.name.text, init)
      }
    }
    if (ts.isPropertyAssignment(node)) {
      const key = r50PropName(node.name)
      const init = r50Unwrap(node.initializer)
      if (key && init && ts.isObjectLiteralExpression(init)) {
        if (!styleKeys.has(key)) styleKeys.set(key, [])
        styleKeys.get(key).push(init)
      }
    }
    ts.forEachChild(node, collect)
  }
  collect(sf)
  return { rel, text, sf, styleKeys, localObjects, bindings: buildStyleModuleBindings(text, rel) }
}

function r50ValueInfo(expr, idx) {
  const cur = r50Unwrap(expr)
  if (!cur) return null
  if (ts.isStringLiteral(cur) || ts.isNoSubstitutionTemplateLiteral(cur)) {
    return { kind: 'str', value: cur.text, lower: cur.text.trim().toLowerCase() }
  }
  if (ts.isNumericLiteral(cur)) {
    return { kind: 'num', value: Number(cur.text), lower: cur.text }
  }
  if (cur.kind === ts.SyntaxKind.TrueKeyword) return { kind: 'bool', value: true, lower: 'true' }
  if (cur.kind === ts.SyntaxKind.FalseKeyword) return { kind: 'bool', value: false, lower: 'false' }
  if (cur.kind === ts.SyntaxKind.NullKeyword) return { kind: 'null', value: null, lower: 'null' }
  if (
    ts.isPrefixUnaryExpression(cur) &&
    cur.operator === ts.SyntaxKind.MinusToken &&
    ts.isNumericLiteral(cur.operand)
  ) {
    const n = -Number(cur.operand.text)
    return { kind: 'num', value: n, lower: String(n) }
  }
  let text = ''
  try {
    text = cur.getText(idx.sf).replace(/\s+/g, ' ').trim()
  } catch {
    text = ''
  }
  return { kind: 'dyn', value: text, lower: text.toLowerCase() }
}

function r50IsZeroOrAbsent(info) {
  if (!info) return true
  if (info.kind === 'num') return !(info.value > 0)
  if (info.kind === 'str') {
    const s = info.lower.replace(/px$/, '')
    return s === '' || s === '0' || s === '0%'
  }
  if (info.kind === 'bool') return info.value !== true
  if (info.kind === 'null') return true
  if (info.kind === 'dyn') {
    // 字面 undefined / null 视作未设;常量 / token / 变量按已设处理
    return /^(?:undefined|null|false)$/.test(info.lower)
  }
  return false
}

function r50IsTransparent(info) {
  if (!info) return true
  if (info.kind === 'bool') return info.value !== true
  if (info.kind === 'null') return true
  if (info.kind === 'num') return info.value === 0
  const s = info.lower.replace(/\s+/g, '')
  if (!s) return true
  if (s === 'transparent' || s === 'none') return true
  if (s.includes('transparent')) return true
  if (/^(?:rgba?|hsla?)\([^)]*[,/]0(?:\.0+)?(?:%?)\)$/.test(s)) return true
  return false
}

function r50FactIsNegative(key, info) {
  if (key === 'backgroundColor' || R50_BORDER_COLOR_RE.test(key)) return r50IsTransparent(info)
  if (
    R50_BORDER_WIDTH_RE.test(key) ||
    R50_RADIUS_RE.test(key) ||
    key === 'height' ||
    key === 'minHeight'
  ) {
    return r50IsZeroOrAbsent(info)
  }
  return false
}

function r50MergeFacts(out, sub, additive) {
  for (const [k, v] of sub) {
    if (additive && out.has(k) && r50FactIsNegative(k, v)) continue
    out.set(k, v)
  }
  return out
}

function r50ResolveFacts(expr, ctx, depth = 0) {
  if (!expr || depth > 14) return new Map()
  const cur = r50Unwrap(expr)
  if (!cur) return new Map()
  if (ts.isObjectLiteralExpression(cur)) {
    const out = new Map()
    for (const p of cur.properties) {
      if (ts.isSpreadAssignment(p)) {
        r50MergeFacts(out, r50ResolveFacts(p.expression, ctx, depth + 1), false)
        continue
      }
      if (ts.isPropertyAssignment(p) || ts.isShorthandPropertyAssignment(p)) {
        const name = r50PropName(p.name)
        if (!name || !R50_FACT_KEYS.has(name)) continue
        const valNode = ts.isShorthandPropertyAssignment(p) ? p.name : p.initializer
        out.set(name, r50ValueInfo(valNode, ctx.idx))
      }
    }
    return out
  }
  if (ts.isArrayLiteralExpression(cur)) {
    const out = new Map()
    for (const el of cur.elements) {
      const bare = r50Unwrap(el)
      const optionalBranch =
        bare && (ts.isConditionalExpression(bare) || ts.isBinaryExpression(bare))
      r50MergeFacts(out, r50ResolveFacts(el, ctx, depth + 1), optionalBranch)
    }
    return out
  }
  if (ts.isConditionalExpression(cur)) {
    const out = new Map()
    r50MergeFacts(out, r50ResolveFacts(cur.whenTrue, ctx, depth + 1), true)
    r50MergeFacts(out, r50ResolveFacts(cur.whenFalse, ctx, depth + 1), true)
    return out
  }
  if (ts.isBinaryExpression(cur)) {
    const out = new Map()
    r50MergeFacts(out, r50ResolveFacts(cur.left, ctx, depth + 1), true)
    r50MergeFacts(out, r50ResolveFacts(cur.right, ctx, depth + 1), true)
    return out
  }
  if (ts.isPropertyAccessExpression(cur) && ts.isIdentifier(cur.expression)) {
    const objName = cur.expression.text
    const key = cur.name.text
    const local = ctx.idx.localObjects.get(objName)
    if (local) {
      for (const p of local.properties) {
        if (ts.isPropertyAssignment(p) && r50PropName(p.name) === key) {
          return r50ResolveFacts(p.initializer, ctx, depth + 1)
        }
      }
    }
    const modBase = ctx.idx.bindings[objName]
    if (modBase) {
      let mod = ctx.moduleCache.get(modBase)
      if (mod === undefined) {
        const modText = resolveTextModule(ctx.allTexts, modBase)
        mod = modText ? r50BuildModuleIndex(modBase, modText) : null
        ctx.moduleCache.set(modBase, mod)
      }
      if (mod && mod.styleKeys.has(key)) {
        const modCtx = { ...ctx, idx: mod }
        const out = new Map()
        for (const obj of mod.styleKeys.get(key)) {
          r50MergeFacts(out, r50ResolveFacts(obj, modCtx, depth + 1), false)
        }
        return out
      }
    }
    if (ctx.idx.styleKeys.has(key)) {
      const out = new Map()
      for (const obj of ctx.idx.styleKeys.get(key)) {
        r50MergeFacts(out, r50ResolveFacts(obj, ctx, depth + 1), false)
      }
      return out
    }
    return new Map()
  }
  if (ts.isIdentifier(cur)) {
    const local = ctx.idx.localObjects.get(cur.text)
    if (local) return r50ResolveFacts(local, ctx, depth + 1)
    return new Map()
  }
  return new Map()
}

function r50FactsDrawInputShell(facts) {
  const borderWidths = []
  const borderColors = []
  let hasRadius = false
  let hasShape = false
  for (const [key, info] of facts) {
    if (R50_BORDER_WIDTH_RE.test(key)) borderWidths.push(info)
    else if (R50_BORDER_COLOR_RE.test(key)) borderColors.push(info)
    else if (R50_RADIUS_RE.test(key)) {
      if (!r50IsZeroOrAbsent(info)) hasRadius = true
    } else if (key === 'backgroundColor') {
      // 单独在后面判
    } else if (key === 'flexDirection') {
      if (
        info &&
        ((info.kind === 'str' && /^row(?:-reverse)?$/.test(info.lower)) ||
          (info.kind === 'dyn' && /row/.test(info.lower)))
      ) {
        hasShape = true
      }
    } else if (key === 'alignItems') {
      if (
        info &&
        ((info.kind === 'str' && info.lower === 'center') ||
          (info.kind === 'dyn' && /center/.test(info.lower)))
      ) {
        hasShape = true
      }
    } else if (key === 'height' || key === 'minHeight') {
      if (!r50IsZeroOrAbsent(info)) hasShape = true
    }
  }
  const visibleBorder =
    borderWidths.some((info) => !r50IsZeroOrAbsent(info)) &&
    !(borderColors.length && borderColors.every((info) => r50IsTransparent(info)))
  const bg = facts.get('backgroundColor')
  const visibleBg = !!bg && !r50IsTransparent(bg)
  if (!hasRadius || !hasShape) return false
  return visibleBorder || visibleBg
}

function r50ClassDrawsInputShell(text) {
  const s = text.trim()
  if (!s) return false
  const tokens = s.split(/\s+/)
  const has = (re) => tokens.some((t) => re.test(t))
  if (!has(/^(?:border(?:-[a-z0-9-]+)?)$/) || has(/^border-0$/)) return false
  if (!has(/^bg-/) || has(/^bg-transparent$/)) return false
  if (!has(/^rounded(?:-[a-z0-9-]+)?$/)) return false
  return has(/^(?:h-|min-h-|flex-row$|items-center$)/)
}

function r50OpeningHasShell(opening, propName, ctx) {
  const attr = opening.attributes.properties.find(
    (a) => ts.isJsxAttribute(a) && ts.isIdentifier(a.name) && a.name.text === propName,
  )
  if (!attr || !attr.initializer) return false
  if (propName === 'className') {
    if (ts.isStringLiteral(attr.initializer)) return r50ClassDrawsInputShell(attr.initializer.text)
    if (ts.isJsxExpression(attr.initializer) && attr.initializer.expression) {
      const expr = r50Unwrap(attr.initializer.expression)
      if (ts.isStringLiteral(expr)) return r50ClassDrawsInputShell(expr.text)
      if (ts.isTemplateExpression(expr)) {
        try {
          return r50ClassDrawsInputShell(expr.getText(ctx.idx.sf))
        } catch {
          return false
        }
      }
    }
    return false
  }
  if (ts.isJsxExpression(attr.initializer) && attr.initializer.expression) {
    return r50FactsDrawInputShell(r50ResolveFacts(attr.initializer.expression, ctx))
  }
  return false
}

/**
 * R50 专用计数:复合输入壳(外层 View / PasswordField.containerStyle)画了输入框描边底色圆角,
 * 却没有用 InputShellProvider 包住内部 TextField/LabeledField/PasswordField,导致共享输入框
 * 默认壳与外层壳叠成双圈/双底色。判据与唯一规范见 RULES.R50 注释。
 */
function countCompositeInputShellWithoutProvider(text, rel, raw, allTexts) {
  rel = rel || ''
  if (/\/__tests__\/|\/tests\/|\.test\./.test(rel)) return 0
  if (/(?:^|\/)packages\/(?:ui-native|design-tokens)\/src\//.test(rel)) return 0
  if (
    /(?:^|\/)packages\/app\/src\/components\/(?:TextField|LabeledField|PasswordField)\.tsx$/.test(
      rel,
    )
  ) {
    return 0
  }
  if (!/\.tsx$/.test(rel)) return 0
  const source = raw ?? text
  const mask = stripAllCommentsKeepLen(source)
  if (!/\b(?:TextField|LabeledField|PasswordField)\b/.test(mask)) return 0
  let sf
  try {
    sf = ts.createSourceFile(rel, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
  } catch {
    return 0
  }
  const idx = r50BuildModuleIndex(rel, source)
  if (!idx) return 0
  const ctx = { idx, moduleCache: new Map(), allTexts }
  const exemptNear = (node) => {
    const start = node.getStart(sf)
    return /input-exempt:\s*\S/.test(source.slice(Math.max(0, start - 240), start))
  }
  let n = 0
  const checkInput = (opening, ancestors, insideProvider) => {
    if (insideProvider) return
    if (exemptNear(opening)) return
    const tag = opening.tagName && opening.tagName.getText(sf)
    let offending = null
    if (
      (tag === 'PasswordField' || tag === 'LabeledField') &&
      r50OpeningHasShell(opening, 'containerStyle', ctx)
    ) {
      offending = opening
    }
    if (!offending) {
      for (let i = ancestors.length - 1; i >= 0; i--) {
        const anc = ancestors[i]
        const ancTag = anc.tagName && anc.tagName.getText(sf)
        if (ancTag === 'InputShellProvider') break
        if (exemptNear(anc)) return
        if (r50OpeningHasShell(anc, 'style', ctx) || r50OpeningHasShell(anc, 'className', ctx)) {
          offending = anc
          break
        }
      }
    }
    if (offending && !exemptNear(offending)) n += 1
  }
  const visit = (node, ancestors, insideProvider) => {
    if (ts.isJsxElement(node)) {
      const opening = node.openingElement
      const tag = opening.tagName && opening.tagName.getText(sf)
      const isProvider = tag === 'InputShellProvider'
      if (R50_INPUT_TAGS.has(tag)) checkInput(opening, ancestors, insideProvider)
      const childProvider = insideProvider || isProvider
      const childAncestors = childProvider ? [] : ancestors.concat([opening])
      for (const child of node.children) visit(child, childAncestors, childProvider)
      return
    }
    if (ts.isJsxSelfClosingElement(node)) {
      const tag = node.tagName && node.tagName.getText(sf)
      if (R50_INPUT_TAGS.has(tag)) checkInput(node, ancestors, insideProvider)
      return
    }
    ts.forEachChild(node, (child) => visit(child, ancestors, insideProvider))
  }
  visit(sf, [], false)
  return n
}

/**
 * R51 专用计数:对话输入框底栏 / 画布工具栏跨端漂移回潮。
 * 判据与唯一规范见 RULES.R51 注释;只审四个锚点文件,跨端真实源码对照锁在
 * apps/mobile-rn/tests/composer-toolbar-web-parity.test.ts。
 */
function countComposerToolbarDrift(text, rel) {
  rel = rel || ''
  let n = 0
  if (/(?:^|\/)apps\/mobile-rn\/src\/components\/InputArea\.tsx$/.test(rel)) {
    if (/\bvoiceNoteNode\b/.test(text)) n += 1
    if (/icon-lg/.test(text)) n += 1
    const chipMax160Named = /\bconst\s+CAT_CHIP_MAX_WIDTH_PX\s*=\s*160\b/.test(text)
    const chipMax160 =
      /maxWidth:\s*160\b/.test(text) ||
      (chipMax160Named && /maxWidth:\s*CAT_CHIP_MAX_WIDTH_PX\b/.test(text))
    if (!chipMax160) n += 1
    const modelIdx = text.indexOf('resolvedModelButtonNode')
    const sendIdx = text.indexOf('sendInShellNode}')
    if (modelIdx < 0 || sendIdx < 0 || sendIdx < modelIdx) n += 1
    if (!/variant=\{micActive \? 'tertiary' : 'icon-muted'\}[\s\S]{0,160}size="icon"/.test(text))
      n += 1
    return n
  }
  if (/(?:^|\/)apps\/mobile-rn\/src\/components\/chat\/ChatInputBar\.tsx$/.test(rel)) {
    if (/\bvoiceNoteNode\b/.test(text)) n += 1
    if (!/micIconOnly/.test(text)) n += 1
    return n
  }
  if (/(?:^|\/)apps\/mobile-rn\/src\/screens\/(?:HomeScreen|AgentChatScreen)\.tsx$/.test(rel)) {
    if (/\bvoiceNoteNode\b/.test(text)) n += 1
    if (!/micIconOnly/.test(text)) n += 1
    return n
  }
  if (/(?:^|\/)packages\/app\/src\/features\/chat\/ChatFlowCanvas\.tsx$/.test(rel)) {
    if (/\b(?:bottomBar|zoomControls)\b/.test(text)) n += 1
    const zoomOut = text.indexOf('testID="flow-zoom-out"')
    const reset = text.indexOf('testID="flow-reset-zoom"')
    const zoomIn = text.indexOf('testID="flow-zoom-in"')
    const fit = text.indexOf('testID="flow-fit-button"')
    if (
      zoomOut < 0 ||
      reset <= zoomOut ||
      zoomIn <= reset ||
      fit <= zoomIn ||
      text.match(/testID="flow-zoom-out"/g)?.length !== 1 ||
      text.match(/testID="flow-zoom-in"/g)?.length !== 1
    ) {
      n += 1
    }
    if (!/followBar:\s*\{[\s\S]{0,160}position:\s*'absolute'/.test(text)) n += 1
    return n
  }
  return 0
}

function countInCleanText(clean, text, rule, rel, allTexts) {
  if (typeof rule.count === 'function') return rule.count(clean, rel, text, allTexts)
  const m = clean.match(rule.re)
  return m ? m.length : 0
}

function countInText(text, rule, rel, allTexts) {
  return countInCleanText(stripComments(text), text, rule, rel, allTexts)
}

/** 把 { relativePath -> text } 转成 { ruleId -> { path -> count } } 与总量 */
function tally(texts) {
  const files = {}
  const totals = {}
  for (const r of RULES) {
    files[r.id] = {}
    totals[r.id] = 0
  }
  for (const [rel, text] of Object.entries(texts)) {
    // 同一文件的注释剥离只做一次，所有规则共用 clean 文本；此前每条规则各剥一遍，24s 里大头都耗在重复正则上。
    const clean = stripComments(text)
    for (const r of RULES) {
      const n = countInCleanText(clean, text, r, rel, texts)
      if (n > 0) {
        files[r.id][rel] = n
        totals[r.id] += n
      }
    }
  }
  return { files, totals }
}

/** 该面待扫的相对路径(相对仓根,跨 SCAN_ROOTS),排除测试与 node_modules */
const faceRelPaths = makeFaceRelPaths({
  scanRoots: SCAN_ROOTS,
  codeRe: CODE_RE,
  isTestPath: (p) => p.includes('/__tests__/') || p.includes('/tests/'),
})

/**
 * 读某一面的正文。四面同词法,差别只在"从哪儿取字节":
 *   head ⇒ catBatch('HEAD:<path>') / staged ⇒ catBatch(':<path>') / worktree ⇒ readWorktreeFile
 * 取不到的路径按 null 丢弃并计数;整面为 0 ⇒ Undetermined(调用方 exit 2)。
 */
function loadFaceTexts(root, face) {
  const rels = faceRelPaths(root, face)
  if (rels.length === 0) {
    throw new Undetermined(`面 ${face} 在 ${SCAN_ROOTS.join(' / ')} 下枚举到 0 个源文件`)
  }
  const texts = {}
  let missing = 0
  if (face === 'worktree') {
    for (const rel of rels) {
      const t = readWorktreeFile(root, rel)
      if (t === null || t === undefined) missing += 1
      else texts[rel] = t
    }
  } else {
    const specs = rels.map((rel) => (face === 'head' ? `HEAD:${rel}` : `:${rel}`))
    const got = catBatch(root, specs)
    rels.forEach((rel, i) => {
      const v = got.get(specs[i])
      if (typeof v === 'string') texts[rel] = v
      else missing += 1
    })
  }
  if (missing > 0) {
    console.error(`⚠️  面 ${face}:${missing} 个文件取不到正文,按缺省不计入(不当作 0 违规)`)
  }
  if (Object.keys(texts).length === 0) {
    throw new Undetermined(`面 ${face} 一个文件都没读到`)
  }
  return texts
}

function buildBaselineFromHead(root) {
  const texts = loadFaceTexts(root, 'head')
  const t = tally(texts)
  return {
    schema: 1,
    note: 'HEAD 面逐文件计数;只拦新增,存量只报数。更新:node scripts/check-rn-ui-single-source.mjs --update-baseline',
    generatedAt: new Date().toISOString(),
    fileCount: Object.keys(texts).length,
    rules: RULES.map((r) => ({ id: r.id, label: r.label, fix: r.fix })),
    totals: t.totals,
    files: t.files,
  }
}

/** 判定:返回新增清单(空数组 = 通过) */
const judge = judgeForRules(RULES)

/**
 * 推送中继接收端专用:按指定修订读取整棵 RN 扫描树并对比该修订内已提交基线。
 * 与主门共用同一套 RULES/tally/judge,不复制判据;推送端只需要 newrev,无需读旧树。
 */
export function checkRnRange({ root, newrev }) {
  if (!root || !newrev) throw new Undetermined('checkRnRange 缺少 root/newrev')
  const raw = String(
    gitRaw(['ls-tree', '-r', '--name-only', '-z', newrev, '--', ...SCAN_ROOTS], root, {
      timeout: 120000,
    }),
  )
  const rels = raw
    .split('\0')
    .filter(Boolean)
    .filter((p) => CODE_RE.test(p))
    .filter((p) => SCAN_ROOTS.some((r) => p.startsWith(r + '/')))
    .filter((p) => !p.includes('/__tests__/') && !p.includes('/tests/'))
    .filter((p) => !p.includes('/node_modules/'))
  if (rels.length === 0) {
    throw new Undetermined(`修订 ${newrev} 在 RN 扫描根下枚举到 0 个源文件`)
  }
  const specs = rels.map((rel) => `${newrev}:${rel}`)
  const got = catBatch(root, specs)
  const texts = {}
  let missing = 0
  rels.forEach((rel, i) => {
    const v = got.get(specs[i])
    if (typeof v === 'string') texts[rel] = v
    else missing += 1
  })
  if (missing > 0) throw new Undetermined(`修订 ${newrev} 有 ${missing} 个 RN 源文件取不到正文`)
  const current = tally(texts)
  const baselines = catBatch(root, [`${newrev}:${BASELINE_PATH}`])
  const baselineRaw = baselines.get(`${newrev}:${BASELINE_PATH}`)
  if (typeof baselineRaw !== 'string') {
    throw new Undetermined(`修订 ${newrev} 缺少基线 ${BASELINE_PATH}`)
  }
  let baseline
  try {
    baseline = JSON.parse(baselineRaw)
  } catch (e) {
    throw new Undetermined(`修订 ${newrev} 基线 ${BASELINE_PATH} 不是合法 JSON:${e.message}`)
  }
  if (!baseline || typeof baseline !== 'object' || !baseline.files || !baseline.totals) {
    throw new Undetermined(`修订 ${newrev} 基线 ${BASELINE_PATH} 形状缺失 files/totals`)
  }
  return { added: judge(current, baseline), totals: current.totals, fileCount: rels.length }
}

function selfTest() {
  const cases = [
    { text: '<ActivityIndicator size="small" />', id: 'R1', want: 1 },
    { text: '// 用 ActivityIndicator 也行\n<View />', id: 'R1', want: 0 },
    // R1 留痕通道:组件本体自身放行 / 块注释里的示例不算 / 一处留痕不牵连同文件第二处
    {
      text: '/* spinner-exempt: 组件本体 */\n<ActivityIndicator size={px} {...p} />',
      id: 'R1',
      want: 0,
    },
    { text: '/**\n * 示例:\n *   <ActivityIndicator />\n */\n<View />', id: 'R1', want: 0 },
    {
      text: '/* spinner-exempt: 本体 */\n<ActivityIndicator />\n<ActivityIndicator />',
      id: 'R1',
      want: 1,
    },
    { text: '<Modal visible>', id: 'R2', want: 1 },
    { text: '// <Modal 不该出现在注释里\n', id: 'R2', want: 0 },
    // R2 留痕通道两例:底座自身块注释放行 / 块注释里的示例不算
    { text: '/* modal-exempt: 统一底座自身 */\n<Modal visible />', id: 'R2', want: 0 },
    { text: '/**\n * 示例:\n *   <Modal visible />\n */\n<View />', id: 'R2', want: 0 },
    { text: '<Pressable activeOpacity={0.7} />', id: 'R3', want: 1 },
    { text: '<TextInput value={v} />', id: 'R4', want: 1 },
    { text: "<TextField value={v} label={t('x')} />", id: 'R4', want: 0 },
    // R4 留痕通道三例:带豁免放行 / 超 8 行的旧豁免不管用 / 一处豁免不牵连同文件另一处
    { text: '{/* input-exempt: 多行聊天输入 */}\n<TextInput multiline />', id: 'R4', want: 0 },
    {
      text: '{/* input-exempt: 太远 */}\n' + '\n'.repeat(9) + '<TextInput multiline />',
      id: 'R4',
      want: 1,
    },
    {
      text: '{/* input-exempt: 只这一处 */}\n<TextInput a />\n\n<TextInput b />',
      id: 'R4',
      want: 1,
    },
    // R4 不许把类型位与注释算成违规:这四例曾让 R4 永远停在 5(纯误报)
    { text: 'const ref = useRef<TextInput | null>(null)', id: 'R4', want: 0 },
    { text: 'const ref = useRef<TextInput>(null)', id: 'R4', want: 0 },
    { text: '/**\n *   <TextInput onChangeText={f} />\n */\n<View />', id: 'R4', want: 0 },
    { text: 'style={{ opacity: 0.7 }} // activeOpacity 只是注释', id: 'R3', want: 0 },
    // R6 三例:纯点击该拦 / 函数 children 豁免 / 手势类豁免
    {
      text: '<Pressable onPress={go} style={styles.btn}>\n  <Text>去</Text>\n</Pressable>',
      id: 'R6',
      want: 1,
    },
    {
      text: '<Pressable onPress={go}>\n  {({ pressed }) => <View style={pressed ? a : b} />}\n</Pressable>',
      id: 'R6',
      want: 0,
    },
    {
      text: '<Pressable onLongPress={del} onPress={go}><Text>x</Text></Pressable>',
      id: 'R6',
      want: 0,
    },
    // R6 三条新豁免(2026-12-11 取证):事件吞噬容器 / 遮罩关闭层 / className 自带按压反馈
    {
      text: '<Pressable style={s.body} onPress={(e) => e.stopPropagation()}>x</Pressable>',
      id: 'R6',
      want: 0,
    },
    { text: '<Pressable style={StyleSheet.absoluteFill} onPress={onClose} />', id: 'R6', want: 0 },
    {
      text: '<Pressable className="px-2 active:opacity-60" onPress={go}>x</Pressable>',
      id: 'R6',
      want: 0,
    },
    // 遮罩关闭层的另两种写法(2026-12-11 收编 R3 后补):具名样式族 / 压暗类名
    { text: '<Pressable style={styles.modalBackdrop} onPress={onClose} />', id: 'R6', want: 0 },
    { text: '<Pressable style={styles.pickerMask} onPress={go} />', id: 'R6', want: 0 },
    { text: '<Pressable className="flex-1 bg-black/50" onPress={onClose} />', id: 'R6', want: 0 },
    { text: '<Pressable style={styles.row} onPress={go}>x</Pressable>', id: 'R6', want: 1 },
    // R6 留痕通道两例:带留痕放行 / 超 8 行不管用
    {
      text: '{/* pressable-exempt: 全屏遮罩关闭层 */}\n<Pressable style={styles.body} onPress={onClose} />',
      id: 'R6',
      want: 0,
    },
    {
      text:
        '{/* pressable-exempt: 太远 */}\n' +
        '\n'.repeat(9) +
        '<Pressable style={styles.body} onPress={onClose} />',
      id: 'R6',
      want: 1,
    },
    // R5 四例:自建 empty 键该拦 / 块注释留痕放行 / 注释里的示例不算 / 一处留痕不牵连同文件第二处
    {
      text: "StyleSheet.create({\n  empty: {\n    alignItems: 'center',\n  },\n})",
      id: 'R5',
      want: 1,
    },
    {
      text: "StyleSheet.create({\n  /* empty-exempt: 字号唯一源在跨端 spec */\n  empty: {\n    alignItems: 'center',\n  },\n})",
      id: 'R5',
      want: 0,
    },
    {
      text: 'StyleSheet.create({\n  /*\n   * empty: { 示例 }\n   */\n  foo: {},\n})',
      id: 'R5',
      want: 0,
    },
    {
      text: 'StyleSheet.create({\n  /* empty-exempt: 只这一处 */\n  empty: { a: 1 },\n  emptyText: { b: 2 },\n})',
      id: 'R5',
      want: 1,
    },
    // R7 语义色字面量:中性叠加与插值不算,语义色算;留痕同一条只认领一处
    { text: "const s = { backgroundColor: '#262626' }", id: 'R7', want: 1 },
    { text: "const s = { backgroundColor: '#262626', color: '#f59e0b' }", id: 'R7', want: 2 },
    { text: "const s = { backgroundColor: 'rgba(255,255,255,0.06)' }", id: 'R7', want: 0 },
    {
      text: "const s = { backgroundColor: 'rgba(0,0,0,0.4)', borderColor: '#fff' }",
      id: 'R7',
      want: 0,
    },
    { text: 'const s = { boxShadow: `0 2px 7px rgba(${BLUE_RGB}, 0.24)` }', id: 'R7', want: 0 },
    {
      text: '// 注释里写 #262626 是说明,不算\nconst s = { color: tk.text.primary }',
      id: 'R7',
      want: 0,
    },
    { text: "/**\n * 示例:backgroundColor '#262626'\n */\nconst s = {}", id: 'R7', want: 0 },
    { text: "// color-literal-exempt: 第三方榜单金\nconst GOLD = '#F5B301'", id: 'R7', want: 0 },
    {
      text: "// color-literal-exempt: 只认一处\nconst A = '#F5B301'\nconst B = '#9cdcfe'",
      id: 'R7',
      want: 1,
    },
    {
      text: "export const SPLASH = { canvas: '#F5F5F5', bar: '#C9B8F2' }",
      id: 'R7',
      want: 0,
      rel: 'apps/mobile-rn/src/theme/launch-palette.ts',
    },
    // R8 裸下拉刷新:该拦 / 本体留痕放行 / 留痕太远不管用 / 注释里的示例不算
    { text: '<RefreshControl refreshing={r} onRefresh={f} />', id: 'R8', want: 1 },
    {
      text: '/* refresh-exempt: 组件本体 */\n<RefreshControl refreshing={r} onRefresh={f} />',
      id: 'R8',
      want: 0,
    },
    {
      text:
        '/* refresh-exempt: 太远 */\n' +
        '\n'.repeat(9) +
        '<RefreshControl refreshing={r} onRefresh={f} />',
      id: 'R8',
      want: 1,
    },
    { text: '/**\n * 示例:<RefreshControl refreshing={r} />\n */\n<View />', id: 'R8', want: 0 },
    // R9 远程图兜底:裸远程图该拦 / 自带 onError 放行 / 本地 require 不算 / 注释不算 / 留痕放行
    { text: '<Image source={{ uri: u }} style={s} />', id: 'R9', want: 1 },
    { text: '<Image source={{ uri: u }} onError={f} style={s} />', id: 'R9', want: 0 },
    { text: "<Image source={require('./a.png')} style={s} />", id: 'R9', want: 0 },
    { text: '/**\n * 旧实现塞 <Image source={{ uri }}>\n */\n<View />', id: 'R9', want: 0 },
    { text: '<Image\n  source={{ uri: u }}\n  style={s}\n/>', id: 'R9', want: 1 },
    {
      text: '{/* image-exempt: 首屏品牌大图自带静态兜底 */}\n<Image source={{ uri: u }} />',
      id: 'R9',
      want: 0,
    },
    // R10 键盘避让:裸该拦 / 留痕放行 / 注释不算 / 测试文件不算
    {
      text: '<KeyboardAvoidingView behavior={b} style={s}>x</KeyboardAvoidingView>',
      id: 'R10',
      want: 1,
    },
    {
      text: '{/* keyboard-exempt: 底部面板要 height 档 */}\n<KeyboardAvoidingView behavior="height" />',
      id: 'R10',
      want: 0,
    },
    {
      text: '/**\n * 示例:<KeyboardAvoidingView behavior="padding" />\n */\n<View />',
      id: 'R10',
      want: 0,
    },
    // R11 日志出口:裸 console 该拦 / log 不算 / 留痕放行 / 注释里的示例不算 /
    // .bind(console) 是取原函数不是打日志 / 测试文件与日志本体放行
    { text: "console.warn('[x] failed', e)", id: 'R11', want: 1 },
    { text: "console.error('[host-port] ' + d)", id: 'R11', want: 1 },
    { text: "log.warn('[x] failed', e)", id: 'R11', want: 0 },
    { text: '/* log-exempt: 这一条必须直连 console */\nconsole.error(e)', id: 'R11', want: 0 },
    { text: '/**\n * 示例:console.warn("x")\n */\nconst a = 1', id: 'R11', want: 0 },
    { text: 'const orig = console.error.bind(console)', id: 'R11', want: 0 },
    {
      text: 'console.error(e)',
      id: 'R11',
      want: 0,
      rel: 'packages/app/src/host/__tests__/ports.test.ts',
    },
    { text: 'console.error(e)', id: 'R11', want: 0, rel: 'packages/ui-native/src/log.ts' },
    // R12 尺寸取值:裸 Dimensions.get 该拦 / 注释不算 / 留痕放行 / 指纹与矮屏白名单放行
    { text: "maxHeight: Dimensions.get('window').height * 0.8,", id: 'R12', want: 1 },
    { text: '// 示例:Dimensions.get 已迁走\nconst a = 1', id: 'R12', want: 0 },
    {
      text: '/* dimension-exempt: 列表项卡片限高 */\nmaxHeight: Dimensions.get("window").height * 0.8,',
      id: 'R12',
      want: 0,
    },
    {
      text: "const { width } = Dimensions.get('screen')",
      id: 'R12',
      want: 0,
      rel: 'apps/mobile-rn/src/lib/device-fingerprint.ts',
    },
    {
      text: "const h = Dimensions.get('window').height",
      id: 'R12',
      want: 0,
      rel: 'apps/mobile-rn/src/components/TabBar.styles.ts',
    },
    { text: 'useDialogMaxHeightStyle(DIALOG_HEIGHT_RATIOS.tall)', id: 'R12', want: 0 },
    // R13 时间字符串:手拼 pad + 模板串该拦 / 走 formatDateByTemplate 放行 /
    // 时长(mm:ss)与校验分支不算 / 留痕放行 / 测试与格式化本体放行
    {
      text: "function fmt(d: Date) {\n  const pad = (n: number) => String(n).padStart(2, '0')\n  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`\n}",
      id: 'R13',
      want: 1,
    },
    {
      text: "function fmt(d: Date) {\n  return formatDateByTemplate(d, 'YYYY-MM-DD HH:mm')\n}",
      id: 'R13',
      want: 0,
    },
    {
      text: "function dur(s: number) {\n  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`\n}",
      id: 'R13',
      want: 0,
    },
    {
      text: "function valid(y: number, back: Date) {\n  if (back.getUTCFullYear() !== y) return false\n  const pad = (n: number) => String(n).padStart(2, '0')\n  return true\n}",
      id: 'R13',
      want: 0,
    },
    {
      text: "/* datetime-exempt: UTC 业务日期键 */\nfunction fmt(d: Date) {\n  const pad = (n: number) => String(n).padStart(2, '0')\n  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`\n}",
      id: 'R13',
      want: 0,
    },
    {
      text: "function fmt(d: Date) {\n  const pad = (n: number) => String(n).padStart(2, '0')\n  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`\n}",
      id: 'R13',
      want: 0,
      rel: 'packages/app/src/features/x/__tests__/fmt.test.ts',
    },
    {
      text: '`${d.getFullYear()}-${pad(d.getMonth() + 1)}`',
      id: 'R13',
      want: 0,
      rel: 'packages/shared/src/utils/date-utils.ts',
    },
    // R14 体积换算:手写 1024 进制 + 单位字面量该拦 / 阈值常量不算 / 走共享出口放行 / 留痕放行
    {
      text: 'if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`\nreturn `${(bytes / 1024 / 1024).toFixed(1)} MB`',
      id: 'R14',
      want: 1,
    },
    { text: 'export const MAX_FILE_SIZE = 5 * 1024 * 1024', id: 'R14', want: 0 },
    { text: 'return formatFileSizeShared(bytes)', id: 'R14', want: 0 },
    {
      text: '/* filesize-exempt: 单位串走 i18n */\nreturn `${(bytes / 1024).toFixed(1)} ${unitKb}`',
      id: 'R14',
      want: 0,
    },
    {
      text: 'if (b < 1048576) return `${(b / 1024).toFixed(1)}KB`',
      id: 'R14',
      want: 0,
      rel: 'packages/app/src/features/x/__tests__/size.test.ts',
    },
    // R15 分转元:手写该拦 / 走 formatPrice 放行 / 留痕放行 / 测试文件不算
    { text: 'return `¥${(cents / 100).toFixed(2)}`', id: 'R15', want: 1 },
    { text: 'return `¥${formatPrice(cents)}`', id: 'R15', want: 0 },
    { text: "const v = '¥' + formatPrice((balance ?? 0))", id: 'R15', want: 0 },
    {
      text: '/* money-exempt: 美元成本列,不是人民币 */\nreturn `$${(v / 100).toFixed(2)}`',
      id: 'R15',
      want: 0,
    },
    {
      text: 'return `¥${(cents / 100).toFixed(2)}`',
      id: 'R15',
      want: 0,
      rel: 'packages/app/src/features/x/__tests__/price.test.ts',
    },
    // 2026-12-11 补漏:(x / 100).toLocaleString() 是同一件事的第二种写法,必须同档拦;
    // 走 formatPriceGrouped 放行(它才是千分位那一支的正确出口,formatPrice 会丢千分位)
    { text: 'const p = (priceCents / 100).toLocaleString()', id: 'R15', want: 1 },
    { text: 'return `¥${(cents / 100).toLocaleString()}`', id: 'R15', want: 1 },
    { text: 'const p = formatPriceGrouped(priceCents)', id: 'R15', want: 0 },
    // R16 开关:原生直取该拦(单行 / 多行 / 改别名三种写法)/ 走 ui-native 放行 /
    // 类型位 SwitchProps 不算 / 留痕放行
    { text: "import { ScrollView, Switch, Text } from 'react-native'", id: 'R16', want: 1 },
    {
      text: "import {\n  ScrollView,\n  Switch,\n  Text,\n} from 'react-native'",
      id: 'R16',
      want: 1,
    },
    { text: "import { Switch as RNSwitch } from 'react-native'", id: 'R16', want: 1 },
    { text: "import { Switch } from '@ihui/ui-native'", id: 'R16', want: 0 },
    { text: "import { SwitchProps } from 'react-native'", id: 'R16', want: 0 },
    {
      text: "/* switch-exempt: 系统设置页要求原生控件 */\nimport { Switch } from 'react-native'",
      id: 'R16',
      want: 0,
    },
    // R17 色档:直取系统该拦 / 走 useAppColorScheme 放行 / 权威解析与本体放行 / 留痕放行 / 注释不算
    { text: 'const systemScheme = useColorScheme()', id: 'R17', want: 1 },
    { text: 'const scheme = useAppColorScheme()', id: 'R17', want: 0 },
    {
      text: 'const systemScheme = useColorScheme()',
      id: 'R17',
      want: 0,
      rel: 'apps/mobile-rn/src/context/ThemeContext.tsx',
    },
    {
      text: 'const system = useColorScheme()',
      id: 'R17',
      want: 0,
      rel: 'packages/ui-native/src/color-scheme.tsx',
    },
    {
      text: '/* color-scheme-exempt: 演示需要原生外观 */\nconst s = useColorScheme()',
      id: 'R17',
      want: 0,
    },
    { text: '// 说明里写 useColorScheme() 不算\nconst s = 1', id: 'R17', want: 0 },
    // R18 外链:裸调该拦 / 走 openExternal 放行 / 出口本体放行 / 深链监听不算 / 留痕放行
    { text: 'void Linking.openURL(url)', id: 'R18', want: 1 },
    { text: 'await Linking . openURL( x )', id: 'R18', want: 1 },
    { text: 'void openExternal(url, onFail)', id: 'R18', want: 0 },
    {
      text: 'await Linking.openURL(target)',
      id: 'R18',
      want: 0,
      rel: 'packages/ui-native/src/open-external.ts',
    },
    {
      text: "Linking.addEventListener('url', cb)\nawait Linking.getInitialURL()",
      id: 'R18',
      want: 0,
    },
    {
      text: '/* open-url-exempt: 演示用原生浏览器入口 */\nvoid Linking.openURL(u)',
      id: 'R18',
      want: 0,
    },
    { text: '// 注释里写 Linking.openURL(u) 不算', id: 'R18', want: 0 },
    // R19 分享:裸调该拦 / 走 shareContent 放行 / 结果常量不算 / 出口本体与测试放行 / 留痕放行
    { text: 'void Share.share({ message })', id: 'R19', want: 1 },
    { text: 'await Share . share({ message })', id: 'R19', want: 1 },
    { text: 'const o = await shareContent({ message })', id: 'R19', want: 0 },
    { text: 'if (result.action === Share.sharedAction) {}', id: 'R19', want: 0 },
    { text: 'return action === Share.dismissedAction', id: 'R19', want: 0 },
    {
      text: 'const r = await Share.share(payload)',
      id: 'R19',
      want: 0,
      rel: 'packages/ui-native/src/share.ts',
    },
    {
      text: 'await Share.share({ message })',
      id: 'R19',
      want: 0,
      rel: 'apps/mobile-rn/tests/share.test.ts',
    },
    {
      text: '/* share-exempt: 需自己判目标应用是否在列表里 */\nvoid Share.share({ message })',
      id: 'R19',
      want: 0,
    },
    { text: '// 注释里写 Share.share(x) 不算', id: 'R19', want: 0 },
    // R20 按压:import 与使用都算直取 / 走 Tappable 放行 / 注释与测试不算 / 留痕放行
    { text: "import { TouchableOpacity, View } from 'react-native'", id: 'R20', want: 1 },
    { text: '<TouchableOpacity style={s} onPress={f} />', id: 'R20', want: 1 },
    { text: '<Tappable style={s} onPress={f} />', id: 'R20', want: 0 },
    {
      text: '// 说明里写 TouchableOpacity 不算\nconst x = 1',
      id: 'R20',
      want: 0,
    },
    {
      text: '<TouchableOpacity onPress={f} />',
      id: 'R20',
      want: 0,
      rel: 'packages/app/src/features/x/__tests__/a.test.tsx',
    },
    {
      text: '/* touchable-exempt: 第三方日历件要求原生手势 */\n<TouchableOpacity onPress={f} />',
      id: 'R20',
      want: 0,
    },
    // R21 剪贴板:写该拦 / 走 copyText 放行 / 读不算 / 出口本体与测试放行 / 留痕放行
    { text: 'Clipboard.setString(text)', id: 'R21', want: 1 },
    { text: 'await Clipboard . setStringAsync( x )', id: 'R21', want: 1 },
    { text: 'if (!copyText(text)) toast(fail)', id: 'R21', want: 0 },
    { text: 'const s = await Clipboard.getString()', id: 'R21', want: 0 },
    {
      text: 'Clipboard.setString(content)',
      id: 'R21',
      want: 0,
      rel: 'apps/mobile-rn/src/lib/clipboard-copy.ts',
    },
    {
      text: 'Clipboard.setString(x)',
      id: 'R21',
      want: 0,
      rel: 'apps/mobile-rn/tests/clipboard-copy.test.ts',
    },
    {
      text: '/* clipboard-exempt: 需要在原生层直接写多段 */\nClipboard.setStrings(list)',
      id: 'R21',
      want: 0,
    },
    // R22 相册权限:直取该拦 / 走 ensureAlbumPermission 放行 / 通知与相机权限不在射程 / 出口与测试放行
    { text: 'const perm = await MediaLibrary.requestPermissionsAsync()', id: 'R22', want: 1 },
    { text: 'if (!(await ensureAlbumPermission())) return', id: 'R22', want: 0 },
    { text: 'await Notifications.requestPermissionsAsync()', id: 'R22', want: 0 },
    { text: 'await ImagePicker.requestCameraPermissionsAsync()', id: 'R22', want: 0 },
    { text: 'await MediaLibrary.saveToLibraryAsync(uri)', id: 'R22', want: 0 },
    {
      text: 'MediaLibrary.requestPermissionsAsync()',
      id: 'R22',
      want: 0,
      rel: 'apps/mobile-rn/src/lib/album-permission.ts',
    },
    {
      text: '/* album-perm-exempt: 需要拿 canAskAgain 决定是否跳设置页 */\nconst p = await MediaLibrary.requestPermissionsAsync()',
      id: 'R22',
      want: 0,
    },
    // R23 手写分页:自建 setter 该拦 / 用了统一出口放行 / 展示屏按 props 收不算 / 注释不算
    {
      text: 'const [loadingMore, setLoadingMore] = useState(false)\nsetLoadingMore(true)',
      id: 'R23',
      want: 1,
    },
    {
      text: 'import { usePaginatedList } from "@ihui/shared/hooks/use-paginated-list"\nconst list = usePaginatedList(fetcher, 20)',
      id: 'R23',
      want: 0,
    },
    {
      text: 'export function ArticleListScreen({ onEndReached, loadingMore, hasMore }: Props) {}',
      id: 'R23',
      want: 0,
    },
    {
      text: '// 旧实现里 setLoadingMore(true) 是这样写的\nconst x = 1',
      id: 'R23',
      want: 0,
    },
    // R24 跳设置页:裸调该拦 / 出口本体放行 / 同族 openURL 归 R18 不算 / 注释不算
    {
      text: 'void Linking.openSettings()',
      id: 'R24',
      want: 1,
    },
    {
      text: 'await Linking . openSettings( )',
      id: 'R24',
      want: 1,
    },
    {
      text: 'const ok = await openAppSettings(() => appAlert(t("common.cannotOpenSettings")))',
      id: 'R24',
      want: 0,
    },
    {
      text: 'void Linking.openURL("https://a.example")',
      id: 'R24',
      want: 0,
    },
    {
      text: '// 注释里写 Linking.openSettings() 不算\nconst x = 1',
      id: 'R24',
      want: 0,
    },
    // R25 原生提示窗:直取该拦(单行 / 多行 / prompt 分支)/ 走 appAlert 放行 /
    // 先赋给局部变量再调不算 / 注释与留痕放行
    { text: "Alert.alert('标题', '正文')", id: 'R25', want: 1 },
    { text: 'await new Promise((r) => Alert . prompt( title, msg, cb ))', id: 'R25', want: 1 },
    {
      text: "appAlert('退订', '确认退订?', [{ text: '取消', style: 'cancel' }])",
      id: 'R25',
      want: 0,
    },
    { text: 'const A = Alert\nA.alert(t)', id: 'R25', want: 0 },
    { text: '// 注释里写 Alert.alert(x) 不算\nconst x = 1', id: 'R25', want: 0 },
    { text: '/* 块注释 Alert.alert(x) 也不算 */\nconst x = 1', id: 'R25', want: 0 },
    {
      text: '/* alert-exempt: 本档只判直取调用 */\nAlert.alert(t, m)',
      id: 'R25',
      want: 0,
    },
    // R26 手写按钮外观块:三件套齐该拦 / 展开基座放行 / 方形图标钮不算 /
    // 状态叠加不算 / 文字键不算 / 留痕放行
    {
      text: "    submitBtn: {\n      height: rnControlHeight.touch,\n      borderRadius: rnRadius.md,\n      backgroundColor: tk.brand.cta,\n      alignItems: 'center',\n    },",
      id: 'R26',
      want: 1,
    },
    {
      text: "    submitBtn: {\n      ...buttonAppearance(tk, 'primary', 'touch'),\n      marginTop: 8,\n    },",
      id: 'R26',
      want: 0,
    },
    {
      text: '    closeBtn: {\n      width: 32,\n      height: 32,\n      borderRadius: 16,\n      backgroundColor: tk.surface.muted,\n    },',
      id: 'R26',
      want: 0,
    },
    {
      text: '    btnPressed: {\n      height: 44,\n      borderRadius: 6,\n      backgroundColor: c,\n    },',
      id: 'R26',
      want: 0,
    },
    {
      text: '    submitBtnText: {\n      height: 44,\n      borderRadius: 6,\n      backgroundColor: c,\n    },',
      id: 'R26',
      want: 0,
    },
    {
      text: '// button-exempt: 原生截图浮层\n    zoomBtn: {\n      height: 44,\n      borderRadius: 6,\n      backgroundColor: c,\n    },',
      id: 'R26',
      want: 0,
    },
    {
      // 2026-12-16:带类型断言的收尾(`} as ViewStyle,` / `} as const,`)同样计数
      text: '    submitBtn: {\n      height: 44,\n      borderRadius: 6,\n      backgroundColor: tk.brand.cta,\n    } as ViewStyle,',
      id: 'R26',
      want: 1,
    },
    {
      text: '    submitBtn: {\n      height: 44,\n      borderRadius: 6,\n      backgroundColor: tk.brand.cta,\n    } as const,',
      id: 'R26',
      want: 1,
    },
    {
      text: "    submitBtn: {\n      ...buttonAppearance(tk, 'primary', 'touch'),\n    } as ViewStyle,",
      id: 'R26',
      want: 0,
    },
    {
      // 2026-12-16:带类型断言的块也能认领 button-exempt 留痕
      text: '// button-exempt: 会员金标身份色\n    zoomBtn: {\n      height: 44,\n      borderRadius: 6,\n      backgroundColor: c,\n    } as ViewStyle,',
      id: 'R26',
      want: 0,
    },
    {
      // 2026-12-16:补认 paddingVertical 撑高的手写按钮(原只认显式 height/minHeight)
      text: "    submitBtn: {\n      paddingVertical: rnSpacing.md,\n      borderRadius: rnRadiusFor.control,\n      backgroundColor: tk.brand.cta,\n      alignItems: 'center',\n    },",
      id: 'R26',
      want: 1,
    },
    {
      text: "    submitBtn: {\n      ...buttonAppearance(tk, 'primary', 'regular'),\n      paddingHorizontal: rnSpacing.md,\n    },",
      id: 'R26',
      want: 0,
    },
    {
      text: '// button-exempt: 跨端几何契约常量钉死\n    submitBtn: {\n      paddingVertical: rnSpacing.md,\n      borderRadius: rnRadiusFor.control,\n      backgroundColor: tk.brand.cta,\n    },',
      id: 'R26',
      want: 0,
    },
    {
      // 2026-12-16:语义键名(非 *Btn/*Button)且大小写不敏感
      text: '    submit: {\n      height: rnControlHeight.touch,\n      borderRadius: rnRadiusFor.control,\n      backgroundColor: tk.brand.cta,\n    },',
      id: 'R26',
      want: 1,
    },
    {
      text: '    action: {\n      paddingVertical: rnSpacing.sm,\n      borderRadius: rnRadiusFor.control,\n      backgroundColor: tk.surface.muted,\n    },',
      id: 'R26',
      want: 1,
    },
    {
      // 2026-12-16:纯描边按钮(无 backgroundColor,只带 borderWidth + borderColor)
      text: '    retryBtn: {\n      paddingVertical: rnSpacing.xs,\n      borderRadius: rnRadiusFor.control,\n      borderWidth: 1,\n      borderColor: tk.line.container,\n    },',
      id: 'R26',
      want: 1,
    },
    {
      text: '    ghost: {\n      minHeight: rnControlHeight.medium,\n      borderRadius: rnRadiusFor.control,\n      borderWidth: StyleSheet.hairlineWidth,\n      borderColor: tk.line.container,\n    },',
      id: 'R26',
      want: 1,
    },
    {
      text: '    ctaGhost: {\n      minHeight: 40,\n      borderRadius: rnRadiusFor.control,\n      backgroundColor: tk.surface.card,\n    },',
      id: 'R26',
      want: 1,
    },
    {
      text: '    actionDisabled: {\n      height: 44,\n      borderRadius: 6,\n      backgroundColor: c,\n    },',
      id: 'R26',
      want: 0,
    },
    {
      text: '    answerEntry: {\n      minHeight: 32,\n      borderRadius: rnRadius.md,\n      backgroundColor: tk.surface.card,\n    },',
      id: 'R26',
      want: 0,
    },
    {
      text: '    masterEntry: {\n      padding: 16,\n      borderRadius: rnRadiusFor.card,\n      backgroundColor: tk.surface.card,\n    },',
      id: 'R26',
      want: 0,
    },
    {
      text: '// button-exempt: 跨端几何契约\n    stateGhostBtn: {\n      paddingVertical: 9,\n      borderRadius: rnRadiusFor.control,\n      borderWidth: 1,\n      borderColor: tk.line.divider,\n    },',
      id: 'R26',
      want: 0,
    },
    // R32:手搓徽标几何 —— 盒/文字未走 badgeBox/badgeTextStyle 即红;方形数字角标与纯色叠加放行
    {
      text: '    badge: {\n      paddingHorizontal: rnSpacing.sm,\n      paddingVertical: 2,\n      borderRadius: rnRadiusFor.chip,\n      backgroundColor: tk.surface.muted,\n    },',
      id: 'R32',
      want: 1,
    },
    {
      text: '    badge: {\n      ...badgeBox,\n      backgroundColor: tk.surface.muted,\n    },',
      id: 'R32',
      want: 0,
    },
    {
      text: '    badge: {\n      minWidth: 16,\n      height: 16,\n      paddingHorizontal: rnSpacing.xs,\n      borderRadius: rnRadiusFor.chip,\n      backgroundColor: tk.danger.DEFAULT,\n    },',
      id: 'R32',
      want: 0,
    },
    {
      text: '    badgeText: { fontSize: rnType.caption.size, lineHeight: rnType.caption.lineHeight, color: tk.text.secondary },',
      id: 'R32',
      want: 1,
    },
    {
      text: '    badgeText: {\n      ...badgeTextStyle,\n      color: tk.text.secondary,\n    },',
      id: 'R32',
      want: 0,
    },
    {
      text: '    badgeReadyText: { color: tk.brand.ctaForeground } as TextStyle,',
      id: 'R32',
      want: 0,
    },
    {
      text: '// badge-exempt: 排名角标数字，走方形角标几何\n    rankBadgeText: { fontSize: rnType.badge.size, lineHeight: rnType.badge.lineHeight } as TextStyle,',
      id: 'R32',
      want: 0,
    },
    // R28:SearchInput 漏传 colorScheme —— 单行/多行属性块/已传/注释/组件本体五例
    { text: '<SearchInput value={v} onSubmit={f} />', id: 'R28', want: 1 },
    {
      text: '<SearchInput\n  value={v}\n  onChangeText={f}\n/>',
      id: 'R28',
      want: 1,
    },
    {
      text: '<SearchInput\n  value={v}\n  colorScheme={scheme}\n  onSubmit={f}\n/>',
      id: 'R28',
      want: 0,
    },
    { text: '// <SearchInput value={v} />', id: 'R28', want: 0 },
    {
      text: '<SearchInput value={v} />',
      id: 'R28',
      want: 0,
      rel: 'packages/app/src/components/SearchInput.tsx',
    },
    // R29:手搓字号 —— 裸数字拦、展开档位放行、注释里的示例不算、rpx 形态不算
    { text: 'const s = StyleSheet.create({ desc: { fontSize: 13 } })', id: 'R29', want: 1 },
    { text: 'const s = { hint: { ...rnType.body, textAlign: "center" } }', id: 'R29', want: 0 },
    { text: '// 示例:fontSize: 14 不要裸写\nconst s = {}', id: 'R29', want: 0 },
    { text: 'const s = { t: { fontSize: rnType.body.size } }', id: 'R29', want: 0 },
    // R30:按钮 label 文字色通道 —— 缺表即红、非本文件不管
    {
      text: 'function renderButtonLabel(children, variant) {\n  return <Text className={cn("text-sm", tone)}>{children}</Text>\n}',
      id: 'R30',
      want: 1,
      rel: 'packages/ui-native/src/button.tsx',
    },
    {
      text: 'const BUTTON_LABEL_TONE = {}\nfunction renderButtonLabel(children, variant) { return null }',
      id: 'R30',
      want: 0,
      rel: 'packages/ui-native/src/button.tsx',
    },
    {
      text: 'function renderButtonLabel() {}',
      id: 'R30',
      want: 0,
      rel: 'apps/mobile-rn/src/x.tsx',
    },
    // R31:手搓空态 —— 自绘 emptyText/emptyWrap 一套即红;已消费 EmptyState 的文件与豁免留痕放行
    {
      text: 'const s = StyleSheet.create({ emptyWrap: { flex: 1 }, emptyText: { color: c } })',
      id: 'R31',
      want: 1,
      rel: 'apps/mobile-rn/src/screens/XScreen.tsx',
    },
    {
      text: "import { EmptyState } from '../../components/ScreenStates'\nconst s = StyleSheet.create({ emptyWrap: { flex: 1 } })\n<EmptyState bare title={t} colorScheme={cs} />",
      id: 'R31',
      want: 0,
      rel: 'apps/mobile-rn/src/screens/XScreen.tsx',
    },
    { text: 'const s = { emptyText: {} }', id: 'R31', want: 1, rel: 'apps/mobile-rn/src/x.tsx' },
    {
      text: 'const s = StyleSheet.create({ emptyBoxStyle: {} })',
      id: 'R31',
      want: 0,
      rel: 'apps/mobile-rn/src/screens/XScreen.tsx',
    },
    {
      text: '// 注释里的 emptyText: 不算\nconst s = {}',
      id: 'R31',
      want: 0,
      rel: 'apps/mobile-rn/src/x.tsx',
    },
    {
      text: '// empty-exempt: 这是空草稿占位不是空态\nconst s = { emptyText: {} }',
      id: 'R31',
      want: 0,
      rel: 'apps/mobile-rn/src/screens/XScreen.tsx',
    },
    // 豁免通道统一:行注释与块注释都认(2026-12-15 修 —— rawLines 曾取剥过注释的 clean 文本,
    // 行注释留痕到计数函数时已被抹空,整族 `// xxx-exempt:` 静默失效)
    { text: '// alert-exempt: 系统级权限引导用原生弹窗\nAlert.alert(t, m)', id: 'R25', want: 0 },
    {
      text: '// clipboard-exempt: 只读剪贴板判断\nawait Clipboard.setStringAsync(s)',
      id: 'R21',
      want: 0,
    },
    { text: '// log-exempt: 启动期排查\nconsole.log(x)', id: 'R11', want: 0 },
    { text: '// money-exempt: 分转元本地手算\nconst y = (x / 100).toFixed(2)', id: 'R15', want: 0 },
    {
      text: '// alert-exempt: 太远了\n' + '\n'.repeat(9) + 'Alert.alert(t, m)',
      id: 'R25',
      want: 1,
    },
    // R26 扩围:Btn 中缀变体(followBtnOutline / resultBtnOutline)也要拦
    {
      text: 'const s = StyleSheet.create({\n  followBtnOutline: {\n    borderWidth: 1,\n    borderColor: c,\n    borderRadius: 6,\n    paddingVertical: 6,\n  },\n})',
      id: 'R26',
      want: 1,
    },
    // R31 补词缝:本地 function EmptyState 不再是免检牌,必须真的 import 共享出口
    {
      text: 'function EmptyState() { return null }\nconst s = StyleSheet.create({ emptyText: { color: c } })',
      id: 'R31',
      want: 1,
      rel: 'apps/mobile-rn/src/components/ModelList.tsx',
    },
    // R31 扩面(2026-12-24):已引入 EmptyState 的文件自绘 emptyTitle/emptyDesc/emptyBlock/emptyCard 仍要拦
    {
      text: "import { EmptyState } from '../../components/ScreenStates'\nconst s = StyleSheet.create({ emptyTitle: { fontSize: 16 } })\n<EmptyState bare title={t} colorScheme={cs} />",
      id: 'R31',
      want: 1,
      rel: 'apps/mobile-rn/src/screens/XScreen.tsx',
    },
    {
      text: "import { EmptyState } from '../../components/ScreenStates'\nconst s = StyleSheet.create({ emptyCard: { padding: 16 } })",
      id: 'R31',
      want: 1,
      rel: 'apps/mobile-rn/src/screens/XScreen.tsx',
    },
    {
      text: "import { EmptyState } from '../../components/ScreenStates'\n// empty-exempt: 卡片内嵌表单空态不是整屏空态\nconst s = StyleSheet.create({ emptyTitle: { fontSize: 16 } })",
      id: 'R31',
      want: 0,
      rel: 'apps/mobile-rn/src/screens/XScreen.tsx',
    },
    // R33:本地同名组件声明拦下;共享 import 与唯一实现自身放行
    {
      text: 'function Avatar({ uri }) { return null }',
      id: 'R33',
      want: 1,
      rel: 'packages/app/src/features/chat-room/ChatRoomScreen.tsx',
    },
    {
      text: "import { Avatar } from '@ihui/ui-native'\nconst x = <Avatar />",
      id: 'R33',
      want: 0,
      rel: 'packages/app/src/features/chat-room/ChatRoomScreen.tsx',
    },
    {
      text: 'export function EmptyState() { return null }',
      id: 'R33',
      want: 0,
      rel: 'packages/app/src/components/ScreenStates.tsx',
    },
    {
      text: 'const Badge = memo(function Badge() { return null })',
      id: 'R33',
      want: 1,
      rel: 'apps/mobile-rn/src/x.tsx',
    },
    {
      text: 'function Checkbox() { return null }',
      id: 'R33',
      want: 1,
      rel: 'apps/mobile-rn/src/x.tsx',
    },
    {
      text: 'function Radio() { return null }',
      id: 'R33',
      want: 1,
      rel: 'apps/mobile-rn/src/x.tsx',
    },
    {
      text: 'function ProgressBar() { return null }',
      id: 'R33',
      want: 1,
      rel: 'apps/mobile-rn/src/x.tsx',
    },
    // R34:<Button> 不得再挂 buttonAppearance 样式块;纯布局放行,Tappable 与内联/注释不误伤
    {
      text: "const s = StyleSheet.create({\n  saveBtn: {\n    ...buttonAppearance(tk, 'primary', 'touch'),\n    marginTop: 8,\n  },\n})\n<Button style={styles.saveBtn} onPress={f}>保存</Button>",
      id: 'R34',
      want: 1,
      rel: 'apps/mobile-rn/src/x.tsx',
    },
    {
      text: 'const s = StyleSheet.create({\n  saveBtn: { marginTop: 8 },\n})\n<Button variant="default" size="lg" style={styles.saveBtn} onPress={f}>保存</Button>',
      id: 'R34',
      want: 0,
      rel: 'apps/mobile-rn/src/x.tsx',
    },
    {
      text: "const s = StyleSheet.create({\n  saveBtn: {\n    ...buttonAppearance(tk, 'primary', 'touch'),\n  },\n})\n<Button style={{ ...buttonAppearance(tk, 'primary', 'touch') }} onPress={f}>保存</Button>",
      id: 'R34',
      want: 1,
      rel: 'apps/mobile-rn/src/x.tsx',
    },
    {
      text: "const s = StyleSheet.create({\n  saveBtn: {\n    ...buttonAppearance(tk, 'primary', 'touch'),\n  },\n})\n<Tappable style={styles.saveBtn} onPress={f}>保存</Tappable>",
      id: 'R34',
      want: 0,
      rel: 'apps/mobile-rn/src/x.tsx',
    },
    {
      text: '// 说明:<Button style={styles.saveBtn}> 不要挂外观\nconst s = {}',
      id: 'R34',
      want: 0,
      rel: 'apps/mobile-rn/src/x.tsx',
    },
    // R35:<Button> 不得手写底色/描边/圆角/字号;纯布局、留痕豁免与 Tappable 放行
    {
      text: '<Button style={{ backgroundColor: tk.brand.cta }} onPress={f}>保存</Button>',
      id: 'R35',
      want: 1,
      rel: 'apps/mobile-rn/src/x.tsx',
    },
    {
      text: 'const s = StyleSheet.create({\n  saveBtn: {\n    borderRadius: rnRadius.md,\n    marginTop: 8,\n  },\n})\n<Button style={styles.saveBtn} onPress={f}>保存</Button>',
      id: 'R35',
      want: 1,
      rel: 'apps/mobile-rn/src/x.tsx',
    },
    {
      text: 'const s = StyleSheet.create({\n  saveBtn: {\n    marginTop: 8,\n    paddingHorizontal: 16,\n  },\n})\n<Button variant="default" size="default" style={styles.saveBtn} onPress={f}>保存</Button>',
      id: 'R35',
      want: 0,
      rel: 'apps/mobile-rn/src/x.tsx',
    },
    {
      text: 'const s = StyleSheet.create({\n  // button-exempt: VIP 金色身份色\n  buyBtn: {\n    backgroundColor: VIP_GOLD,\n  },\n})\n<Button style={styles.buyBtn} onPress={f}>购买</Button>',
      id: 'R35',
      want: 0,
      rel: 'apps/mobile-rn/src/x.tsx',
    },
    {
      text: 'const s = StyleSheet.create({\n  saveBtn: {\n    backgroundColor: tk.brand.cta,\n  },\n})\n<Tappable style={styles.saveBtn} onPress={f}>保存</Tappable>',
      id: 'R35',
      want: 0,
      rel: 'apps/mobile-rn/src/x.tsx',
    },
    {
      text: '// button-exempt: 特殊字号\n<Button style={{ fontSize: 12 }} onPress={f}>保存</Button>',
      id: 'R35',
      want: 0,
      rel: 'apps/mobile-rn/src/x.tsx',
    },
    // R35 扩面(2026-12-18):任意样式别名(不只 styles.)与跨文件 styles 模块/useMemo 工厂
    {
      text: 'const s = StyleSheet.create({\n  approve: { backgroundColor: tk.brand.cta },\n})\n<Button style={[s.action, s.approve]} onPress={f}>保存</Button>',
      id: 'R35',
      want: 1,
      rel: 'apps/mobile-rn/src/x.tsx',
    },
    {
      text: "import { useMemo } from 'react'\nimport { createAboutStyles } from './about-styles'\nconst styles = useMemo(() => createAboutStyles(tk), [tk])\n<Button style={styles.ctaPrimary} onPress={f}>注册</Button>",
      id: 'R35',
      want: 1,
      rel: 'packages/app/src/features/x/X.tsx',
      files: {
        'packages/app/src/features/x/X.tsx':
          "import { useMemo } from 'react'\nimport { createAboutStyles } from './about-styles'\nconst styles = useMemo(() => createAboutStyles(tk), [tk])\n<Button style={styles.ctaPrimary} onPress={f}>注册</Button>",
        'packages/app/src/features/x/about-styles.ts':
          'export function createAboutStyles(tk) {\n  return StyleSheet.create({\n    ctaPrimary: { backgroundColor: tk.brand.cta },\n  })\n}',
      },
    },
    {
      text: "import { useMemo } from 'react'\nimport { createAboutStyles } from './about-styles'\nconst styles = useMemo(() => createAboutStyles(tk), [tk])\n<Button style={styles.ctaPrimary} onPress={f}>注册</Button>",
      id: 'R35',
      want: 0,
      rel: 'packages/app/src/features/x/X.tsx',
      files: {
        'packages/app/src/features/x/X.tsx':
          "import { useMemo } from 'react'\nimport { createAboutStyles } from './about-styles'\nconst styles = useMemo(() => createAboutStyles(tk), [tk])\n<Button style={styles.ctaPrimary} onPress={f}>注册</Button>",
        'packages/app/src/features/x/about-styles.ts':
          'export function createAboutStyles(tk) {\n  return StyleSheet.create({\n    // button-exempt: 更新提示卡专有几何\n    ctaPrimary: { backgroundColor: tk.brand.cta },\n  })\n}',
      },
    },
    {
      text: "import { UPDATE_CARD_STYLES } from './update-card-styles'\n<Button style={UPDATE_CARD_STYLES.actionSlot} onPress={f}>好的</Button>",
      id: 'R35',
      want: 1,
      rel: 'apps/mobile-rn/src/components/X.tsx',
      files: {
        'apps/mobile-rn/src/components/X.tsx':
          "import { UPDATE_CARD_STYLES } from './update-card-styles'\n<Button style={UPDATE_CARD_STYLES.actionSlot} onPress={f}>好的</Button>",
        'apps/mobile-rn/src/components/update-card-styles.ts':
          'export const UPDATE_CARD_STYLES = StyleSheet.create({\n  actionSlot: { borderRadius: 10 },\n})',
      },
    },
    // R36:头像框描边零容忍 —— 任何 borderWidth/borderColor/伪环都拦;borderWidth:0 与输入框样式放行
    {
      text: 'const s = StyleSheet.create({\n  podiumAvatar: {\n    width: 48,\n    borderWidth: 2,\n    borderColor: tk.line.container,\n  },\n})',
      id: 'R36',
      want: 2,
      rel: 'packages/app/src/x.tsx',
    },
    {
      text: 'const s = StyleSheet.create({\n  listAvatar: {\n    borderWidth: 1,\n    borderColor: tk.line.container,\n  },\n})',
      id: 'R36',
      want: 2,
      rel: 'packages/app/src/x.tsx',
    },
    {
      text: 'const s = StyleSheet.create({\n  avatar: {\n    borderWidth: AVATAR_BORDER_WIDTH,\n    borderColor: tokens.line.container,\n  },\n})',
      id: 'R36',
      want: 2,
      rel: 'apps/mobile-rn/src/x.tsx',
    },
    {
      text: 'const s = StyleSheet.create({\n  avatar: {\n    borderWidth: 1,\n    borderColor: tokens.line.selected,\n  },\n})',
      id: 'R36',
      want: 2,
      rel: 'apps/mobile-rn/src/LoginPopUp.tsx',
    },
    {
      text: 'const s = StyleSheet.create({\n  avatar: {\n    borderWidth: 0,\n  },\n})',
      id: 'R36',
      want: 0,
      rel: 'apps/mobile-rn/src/x.tsx',
    },
    {
      text: 'const s = StyleSheet.create({\n  avatarWrap: {\n    paddingHorizontal: rnSpacing.sm,\n    backgroundColor: tokens.surface.card,\n  },\n})',
      id: 'R36',
      want: 1,
      rel: 'apps/mobile-rn/src/UserInfoCard.tsx',
    },
    {
      text: 'const s = StyleSheet.create({\n  avatarWrap: {\n    paddingVertical: rnSpacing.sm,\n    backgroundColor: tokens.surface.card,\n  },\n})',
      id: 'R36',
      want: 0,
      rel: 'apps/mobile-rn/src/UserInfoCard.tsx',
    },
    {
      text: 'const s = StyleSheet.create({\n  avatarUrlInput: {\n    borderWidth: 1,\n    borderColor: tk.line.container,\n  },\n})',
      id: 'R36',
      want: 0,
      rel: 'packages/app/src/x.tsx',
    },
    {
      text: '<View style={[styles.podiumAvatar, { borderColor: rankColor(item.rank) }]}>',
      id: 'R36',
      want: 1,
      rel: 'packages/app/src/x.tsx',
    },
    {
      text: 'const styles = StyleSheet.create({\n  row: {\n    borderWidth: 2,\n    borderColor: tk.line.container,\n  },\n})',
      id: 'R36',
      want: 0,
      rel: 'packages/app/src/x.tsx',
    },
    {
      text: 'export function MasterAgentAvatar() {\n  return <View style={{ width: 28, height: 28, borderRadius: rnRadiusFor.card, backgroundColor: tk.surface.muted }} />\n}',
      id: 'R36',
      want: 0,
      rel: 'packages/app/src/features/master/master-agent-avatar.tsx',
    },
    {
      text: 'export function MasterAgentAvatar() {\n  return <View style={{ borderWidth: 1, borderColor: tk.vip.goldText }} />\n}',
      id: 'R36',
      want: 2,
      rel: 'packages/app/src/features/master/master-agent-avatar.tsx',
    },
    {
      text: 'export function FooAvatar() {\n  return <View style={{ borderColor: tk.warning.amberText }} />\n}',
      id: 'R36',
      want: 1,
      rel: 'packages/app/src/features/foo/FooAvatar.tsx',
    },
    {
      text: '// 头像 borderWidth: 2 只写在注释里不算\nexport function FooAvatar() {\n  return <View style={{ width: 28, height: 28, borderRadius: rnRadiusFor.card }} />\n}',
      id: 'R36',
      want: 0,
      rel: 'packages/app/src/features/foo/FooAvatar.tsx',
    },
    // R37:头像禁圆禁胶囊 —— 半径 >= 短边一半、full、半边写法与 rounded-full 都拦
    {
      text: 'const s = StyleSheet.create({\n  podiumAvatar: {\n    width: 48,\n    height: 48,\n    borderRadius: rnRadiusFor.hero,\n  },\n})',
      id: 'R37',
      want: 0,
      rel: 'packages/app/src/x.tsx',
    },
    {
      text: "const s = StyleSheet.create({\n  commentAvatar: {\n    width: 32,\n    height: 32,\n    borderRadius: rnRadius['2xl'],\n  },\n})",
      id: 'R37',
      want: 1,
      rel: 'apps/mobile-rn/src/ArticleDetailScreen.tsx',
    },
    {
      text: 'const s = StyleSheet.create({\n  userAvatar: {\n    width: 48,\n    height: 48,\n    borderRadius: rnRadiusFor.full,\n  },\n})',
      id: 'R37',
      want: 1,
      rel: 'packages/app/src/features/wallet/WalletScreen.tsx',
    },
    {
      text: 'const s = StyleSheet.create({\n  miniAvatar: {\n    width: 22,\n    height: 22,\n    borderRadius: rnRadiusFor.panel,\n  },\n})',
      id: 'R37',
      want: 1,
      rel: 'packages/app/src/features/ai-group/AiGroupScreen.tsx',
    },
    {
      text: 'const s = StyleSheet.create({\n  avatar: {\n    width: 16,\n    height: 16,\n    borderRadius: rnRadiusFor.control,\n  },\n})',
      id: 'R37',
      want: 0,
      rel: 'apps/mobile-rn/src/components/PopularCourses.tsx',
    },
    {
      text: 'const s = StyleSheet.create({\n  avatarWrap: {\n    width: 24,\n    height: 24,\n    borderRadius: rnRadiusFor.card,\n  },\n})',
      id: 'R37',
      want: 0,
      rel: 'packages/app/src/features/plaza/PlazaScreen.tsx',
    },
    {
      text: 'const s = StyleSheet.create({\n  gridAvatar: {\n    width: 12,\n    height: 12,\n    borderRadius: rnRadiusFor.popover,\n  },\n})',
      id: 'R37',
      want: 1,
      rel: 'packages/app/src/features/study-index/StudyIndexScreen.tsx',
    },
    {
      text: 'const AVATAR_SIZE = 48\nconst s = StyleSheet.create({\n  avatar: {\n    width: AVATAR_SIZE,\n    height: AVATAR_SIZE,\n    borderRadius: AVATAR_SIZE / 2,\n  },\n})',
      id: 'R37',
      want: 1,
      rel: 'packages/app/src/features/lecturer/LecturerListScreen.tsx',
    },
    {
      text: "const s = StyleSheet.create({\n  avatarImg: {\n    width: '100%',\n    height: '100%',\n    borderRadius: rnRadius['2xl'],\n  },\n})",
      id: 'R37',
      want: 0,
      rel: 'packages/app/src/features/profile/ProfileScreen.tsx',
    },
    {
      text: 'const s = StyleSheet.create({\n  avatar: {\n    width: 80,\n    height: 24,\n    borderRadius: rnRadiusFor.panel,\n  },\n})',
      id: 'R37',
      want: 1,
      rel: 'packages/app/src/x.tsx',
    },
    {
      text: '<View className="h-8 w-8 rounded-full bg-muted" style={styles.avatar} />',
      id: 'R37',
      want: 1,
      rel: 'packages/app/src/x.tsx',
    },
    {
      text: 'const s = StyleSheet.create({\n  row: {\n    width: 32,\n    height: 32,\n    borderRadius: rnRadiusFor.panel,\n  },\n})',
      id: 'R37',
      want: 0,
      rel: 'packages/app/src/x.tsx',
    },
    // R38:手写选择片 —— Tappable 自绘可选标签一律拦,OptionChip 与含共享输入件的整行放行
    {
      text: "const s = StyleSheet.create({ chip: { paddingHorizontal: 8 }, chipActive: { backgroundColor: '#111' } })\n<Tappable style={[styles.chip, active && styles.chipActive]} onPress={f}><Text>日</Text></Tappable>",
      id: 'R38',
      want: 1,
      rel: 'packages/app/src/features/x/XScreen.tsx',
    },
    {
      text: '<OptionChip selected={active} role="radio" onPress={f} label="日" style={styles.chip} />',
      id: 'R38',
      want: 0,
      rel: 'packages/app/src/features/x/XScreen.tsx',
    },
    {
      text: '<Tappable style={styles.row} onPress={f} accessibilityRole="checkbox" accessibilityState={{ checked: done }}><Checkbox checked={done} /><Text>任务</Text></Tappable>',
      id: 'R38',
      want: 0,
      rel: 'packages/app/src/features/x/XScreen.tsx',
    },
    {
      text: '<Tappable style={styles.option} onPress={f} accessibilityRole="radio" accessibilityState={{ checked: active }}><Text>个人</Text></Tappable>',
      id: 'R38',
      want: 1,
      rel: 'apps/mobile-rn/src/screens/ChatScreen.tsx',
    },
    {
      text: '<Tappable style={styles.pageChip} onPress={f} accessibilityRole="link"><Text>打开</Text></Tappable>',
      id: 'R38',
      want: 1,
      rel: 'packages/app/src/features/x/XScreen.tsx',
    },
    {
      text: '<Tappable style={styles.followUpChip} onPress={f} accessibilityRole="button"><Text>继续</Text></Tappable>',
      id: 'R38',
      want: 1,
      rel: 'packages/app/src/features/x/XScreen.tsx',
    },
    {
      text: '<Tappable accessibilityRole="radio" style={styles.chip}><Text>日</Text></Tappable>',
      id: 'R38',
      want: 0,
      rel: 'packages/ui-native/src/option-chip.tsx',
    },
    // R39:头像重复手绘 —— 本地 Image/兜底 Text/自算首字都拦,共享 Avatar 与静态宣传图放行
    {
      text: '<AppImage source={{ uri: avatar }} style={styles.avatar} />',
      id: 'R39',
      want: 1,
      rel: 'packages/app/src/features/x/XScreen.tsx',
    },
    {
      text: '<Avatar size={40} name={user.name} source={user.avatar ? { uri: user.avatar } : undefined} />',
      id: 'R39',
      want: 0,
      rel: 'packages/app/src/features/x/XScreen.tsx',
    },
    {
      text: '<Image source={src} style={styles.promoImage} resizeMode="cover" />',
      id: 'R39',
      want: 0,
      rel: 'packages/app/src/features/x/XScreen.tsx',
    },
    {
      text: '<Text style={styles.avatarFallbackText}>{avatarInitial(name)}</Text>',
      id: 'R39',
      want: 2,
      rel: 'apps/mobile-rn/src/screens/XScreen.tsx',
    },
    {
      text: '<AppImage source={src} style={styles.avatar} />\n{avatarInitial(name)}',
      id: 'R39',
      want: 0,
      rel: 'packages/ui-native/src/avatar.tsx',
    },
    {
      text: '<AppImage source={{ uri: item.avatar }} style={styles.icon} resizeMode="cover" />',
      id: 'R39',
      want: 1,
      rel: 'apps/mobile-rn/src/components/AgentList.tsx',
    },
    {
      text: '<Image source={avatarSource} style={styles.heroImage} resizeMode="cover" />',
      id: 'R39',
      want: 1,
      rel: 'packages/app/src/features/carte/CarteScreen.tsx',
    },
    {
      text: '<AppImage source={{ uri: cover }} style={styles.coverImg} />',
      id: 'R39',
      want: 1,
      rel: 'packages/app/src/features/x/AgentAvatar.tsx',
    },
    {
      text: '<AppImage source={{ uri: a.cover }} style={styles.cardCoverImg} resizeMode="cover" />',
      id: 'R39',
      want: 0,
      rel: 'packages/app/src/features/community/CommunityHomeScreen.tsx',
    },
    // R38 扩展:className/内联样式自绘紧凑选择片与 Button 误用同样拦
    {
      text: "<Tappable className={`mb-2 mr-2 rounded-md px-3 py-1.5 ${active ? 'bg-cta' : 'bg-muted'}`}><Text>日</Text></Tappable>",
      id: 'R38',
      want: 1,
      rel: 'apps/mobile-rn/src/screens/XScreen.tsx',
    },
    {
      text: '<Tappable style={{ backgroundColor: on ? tk.brand.cta : tk.surface.inputBg, paddingHorizontal: rnSpacing.sm, paddingVertical: rnSpacing.xs }}><Text>正确</Text></Tappable>',
      id: 'R38',
      want: 1,
      rel: 'apps/mobile-rn/src/components/X.tsx',
    },
    {
      text: "<Button className={`rounded-md px-3 py-1.5 ${active ? 'bg-cta' : 'bg-muted'}`}><Text>流水线</Text></Button>",
      id: 'R38',
      want: 1,
      rel: 'apps/mobile-rn/src/screens/Y.tsx',
    },
    {
      text: "<Tappable className={`mt-2 rounded-md border p-3 ${checked ? 'border-line-selected bg-muted' : 'border-line-container'}`}><Text>来源</Text></Tappable>",
      id: 'R38',
      want: 0,
      rel: 'apps/mobile-rn/src/screens/Z.tsx',
    },
    // R40:消费面不得直接调用 buttonAppearance
    {
      text: "const s = StyleSheet.create({ btn: { ...buttonAppearance(tk, 'tertiary', 'compact') } })",
      id: 'R40',
      want: 1,
      rel: 'packages/app/src/features/x/XScreen.tsx',
    },
    {
      text: '<Button variant="tertiary" size="sm" disabled>{t(\'activities.join\')}</Button>',
      id: 'R40',
      want: 0,
      rel: 'packages/app/src/features/x/XScreen.tsx',
    },
    {
      text: "const s = { ...buttonAppearance(tk, 'default', 'regular') }",
      id: 'R40',
      want: 0,
      rel: 'packages/ui-native/src/button.tsx',
    },
    // R41:Button className 视觉覆盖
    {
      text: '<Button className="mt-2 rounded-md bg-warning px-4 py-2.5"><Text>运行</Text></Button>',
      id: 'R41',
      want: 1,
      rel: 'apps/mobile-rn/src/components/spec/SpecOpsPanel.tsx',
    },
    {
      text: "<Button className={`mt-2 ${busy ? 'bg-muted' : 'bg-cta'}`}><Text>运行</Text></Button>",
      id: 'R41',
      want: 1,
      rel: 'apps/mobile-rn/src/components/spec/SpecOpsPanel.tsx',
    },
    {
      text: '<Button variant="secondary" className="mt-2 h-auto"><Text>取消</Text></Button>',
      id: 'R41',
      want: 0,
      rel: 'apps/mobile-rn/src/components/spec/SpecOpsPanel.tsx',
    },
    {
      text: '<Button className="px-0" style={styles.tipMyModel}><Text>提示</Text></Button>',
      id: 'R41',
      want: 0,
      rel: 'packages/app/src/features/study-index/StudyIndexScreen.tsx',
    },
    {
      text: '<Button className="bg-transparent" style={styles.pickerBtn}><Text>选择</Text></Button>',
      id: 'R41',
      want: 0,
      rel: 'packages/app/src/features/aigc-publish/AigcPublishScreen.tsx',
    },
    // R42:手写复选框盒(本地样式盒 / className 选中块 + Check 图标)
    {
      text: "const styles = StyleSheet.create({ checkBox: { width: 18, height: 18, borderRadius: 6, borderWidth: 1, borderColor: '#000' } })",
      id: 'R42',
      want: 1,
      rel: 'apps/mobile-rn/src/screens/X.tsx',
    },
    {
      text: "const styles = StyleSheet.create({ check: { width: 16, height: 16, borderRadius: 8, backgroundColor: '#000' } })",
      id: 'R42',
      want: 1,
      rel: 'apps/mobile-rn/src/components/X.tsx',
    },
    {
      text: "const styles = StyleSheet.create({ editorSwitchBox: { width: 20, height: 20, borderRadius: 4, borderWidth: 1, borderColor: '#000' } })",
      id: 'R42',
      want: 1,
      rel: 'packages/app/src/features/master/X.tsx',
    },
    {
      text: '<View className="mr-2 h-4 w-4 items-center justify-center rounded-md bg-success"><Check size={16} /></View>',
      id: 'R42',
      want: 1,
      rel: 'apps/mobile-rn/src/components/Drawer.tsx',
    },
    {
      text: "const styles = StyleSheet.create({ checkBox: { marginTop: rnSpacing['2xs'] } })",
      id: 'R42',
      want: 0,
      rel: 'packages/app/src/features/knowledge-base/KnowledgeBaseScreen.tsx',
    },
    {
      text: '<Tappable onPress={toggle}><View style={styles.row}><Checkbox checked={checked} /></View></Tappable>',
      id: 'R42',
      want: 0,
      rel: 'apps/mobile-rn/src/screens/X.tsx',
    },
    // R43:手写关闭按钮(Tappable/Pressable + X/CloseIcon)
    {
      text: "<Tappable onPress={onClose} accessibilityLabel={t('common.close')}><X size={16} /></Tappable>",
      id: 'R43',
      want: 1,
      rel: 'apps/mobile-rn/src/screens/X.tsx',
    },
    {
      text: '<Pressable onPress={onClose} accessibilityLabel="关闭"><X size={20} /></Pressable>',
      id: 'R43',
      want: 1,
      rel: 'packages/app/src/features/x/X.tsx',
    },
    {
      text: '<Tappable onPress={onClose} accessibilityLabel={closeLabel}><CloseIcon size={18} /></Tappable>',
      id: 'R43',
      want: 1,
      rel: 'apps/mobile-rn/src/components/X.tsx',
    },
    {
      text: "<Tappable onPress={toggle} accessibilityLabel={opened ? t('common.close') : t('common.search')}><X size={20} /></Tappable>",
      id: 'R43',
      want: 0,
      rel: 'packages/app/src/features/search/SearchScreen.tsx',
    },
    {
      text: "<Tappable onPress={remove} accessibilityLabel={t('chat.imageDelete')}><X size={12} /></Tappable>",
      id: 'R43',
      want: 0,
      rel: 'apps/mobile-rn/src/screens/ChatScreen.tsx',
    },
    {
      text: "<Tappable onPress={onClose} accessibilityLabel={t('common.close')}><CloseButton onPress={onClose} accessibilityLabel={t('common.close')} /></Tappable>",
      id: 'R43',
      want: 0,
      rel: 'apps/mobile-rn/src/screens/X.tsx',
    },
    // R44:手写纯图标按钮(Tappable 包单个图标)
    {
      text: '<Tappable onPress={refresh} accessibilityRole="button" accessibilityLabel={t("common.refresh")}><RefreshCw size={20} /></Tappable>',
      id: 'R44',
      want: 1,
      rel: 'apps/mobile-rn/src/screens/X.tsx',
    },
    {
      text: '<Tappable onPress={remove}><Trash2 size={16} /></Tappable>',
      id: 'R44',
      want: 1,
      rel: 'packages/app/src/features/x/X.tsx',
    },
    {
      text: '<Tappable ref={viewRef} onLongPress={capture}><QrCode size={120} /></Tappable>',
      id: 'R44',
      want: 0,
      rel: 'apps/mobile-rn/src/screens/X.tsx',
    },
    {
      text: '<Tappable onLongPress={save} accessibilityRole="imagebutton"><Image source={qr} /></Tappable>',
      id: 'R44',
      want: 0,
      rel: 'packages/app/src/features/x/X.tsx',
    },
    {
      text: '<Button variant="icon-muted" size="icon" onPress={refresh}><RefreshCw size={16} /></Button>',
      id: 'R44',
      want: 0,
      rel: 'apps/mobile-rn/src/screens/X.tsx',
    },
    {
      text: '<Tappable onPress={save}><Text>保存</Text></Tappable>',
      id: 'R44',
      want: 0,
      rel: 'apps/mobile-rn/src/screens/X.tsx',
    },
    {
      text: '<Tappable onPress={() => onRefresh(ref)}><RefreshCw size={20} /></Tappable>',
      id: 'R44',
      want: 1,
      rel: 'apps/mobile-rn/src/screens/X.tsx',
    },
    {
      text: '<Tappable onPress={go}><View style={s.box}><ChevronLeft size={16} /></View></Tappable>',
      id: 'R44',
      want: 1,
      rel: 'packages/app/src/features/x/X.tsx',
    },
    {
      text: '<Tappable onPress={row.onPress}><View>{row.label}</View><ChevronRight size={16} /></Tappable>',
      id: 'R44',
      want: 0,
      rel: 'packages/app/src/features/x/X.tsx',
    },
    {
      text: '<Tappable onPress={() => onPlay(item.videoUrl)}><AppImage source={poster} /><Play size={24} /></Tappable>',
      id: 'R44',
      want: 0,
      rel: 'apps/mobile-rn/src/screens/X.tsx',
    },
    {
      text: '<Tappable onPress={go} accessibilityRole="imagebutton"><Play size={24} /></Tappable>',
      id: 'R44',
      want: 0,
      rel: 'apps/mobile-rn/src/screens/X.tsx',
    },
    {
      text: '<Tappable onPress={onPlus} style={styles.iconBtn}><Text style={styles.iconGlyph}>＋</Text></Tappable>',
      id: 'R44',
      want: 1,
      rel: 'packages/app/src/features/chat/X.tsx',
    },
    {
      text: '<Tappable onPress={open} style={styles.noticeLink}><Text>查看</Text></Tappable>',
      id: 'R44',
      want: 0,
      rel: 'packages/app/src/features/chat/X.tsx',
    },
    // R45:手写骨架屏(本地 skeleton*/shimmer* 骨架块样式)
    {
      text: 'const s = { skeletonRow: { height: 44, borderRadius: 16, backgroundColor: tk.surface.muted } }',
      id: 'R45',
      want: 1,
      rel: 'packages/app/src/features/x/X.tsx',
    },
    {
      text: 'const s = { skeletonTitle: { height: 20, width: 160, borderRadius: 8, backgroundColor: tk.surface.muted } }',
      id: 'R45',
      want: 1,
      rel: 'packages/app/src/features/x/x-styles.ts',
    },
    {
      text: 'const s = { skeletonRoot: { paddingVertical: rnSpacing.sm } }',
      id: 'R45',
      want: 0,
      rel: 'packages/app/src/features/x/X.tsx',
    },
    {
      text: 'const s = { skeletonRow: { height: 44, backgroundColor: tk.surface.muted } }',
      id: 'R45',
      want: 0,
      rel: 'apps/mobile-rn/src/components/common/Loading.tsx',
    },
    {
      text: '<ScreenSkeleton variant="list" count={2} colorScheme={colorScheme} />',
      id: 'R45',
      want: 0,
      rel: 'packages/app/src/features/x/X.tsx',
    },
    {
      text: 'const s = { skeletonRow: { height: 44, backgroundColor: tk.surface.muted } }',
      id: 'R45',
      want: 0,
      rel: 'packages/app/src/components/ScreenStates.tsx',
    },
    // R46:手写页内错误提示条(错误呈现三分类:ErrorToast / ErrorState / 表单字段旁)
    {
      text: 'const s = {\n  errorBar: { backgroundColor: tk.error.bg },\n}',
      id: 'R46',
      want: 1,
      rel: 'packages/app/src/features/x/X.tsx',
    },
    {
      text: '<View style={styles.errorBar}><Text>{error}</Text></View>',
      id: 'R46',
      want: 1,
      rel: 'packages/app/src/features/x/X.tsx',
    },
    {
      text: '<View style={styles.errorWrap}><Button onPress={onRetry}><Text>重试</Text></Button></View>',
      id: 'R46',
      want: 1,
      rel: 'packages/app/src/features/x/X.tsx',
    },
    {
      text: '<Text style={styles.errorText} accessibilityRole="alert">{formError}</Text>',
      id: 'R46',
      want: 1,
      rel: 'packages/app/src/features/x/X.tsx',
    },
    // 统一出口:ErrorToast / ErrorState / 白名单组件本体 不计数
    {
      text: '<ErrorToast message={error} />',
      id: 'R46',
      want: 0,
      rel: 'packages/app/src/features/x/X.tsx',
    },
    {
      text: '<ErrorState message={error} onRetry={onRefresh} colorScheme={colorScheme} />',
      id: 'R46',
      want: 0,
      rel: 'packages/app/src/features/x/X.tsx',
    },
    {
      text: 'const s = {\n  errorBar: { backgroundColor: tk.error.bg },\n}\n<View accessibilityRole="alert" />',
      id: 'R46',
      want: 0,
      rel: 'packages/app/src/components/ErrorToast.tsx',
    },
    {
      text: 'const s = {\n  errorBar: { backgroundColor: tk.error.bg },\n}',
      id: 'R46',
      want: 0,
      rel: 'packages/app/src/features/x/__tests__/x.test.tsx',
    },
    // 豁免通道:error-presentation-exempt 放行;button-exempt 不能代免(本次补丁钻的就是这个口子)
    {
      text: '/* error-presentation-exempt: 任务排期表单字段校验错误 */\n<Text accessibilityRole="alert">{formError}</Text>',
      id: 'R46',
      want: 0,
      rel: 'packages/app/src/features/x/X.tsx',
    },
    {
      text: '/* button-exempt: 错误提示条内嵌重试胶囊 */\nconst s = {\n  errorBar: { backgroundColor: tk.error.bg },\n}',
      id: 'R46',
      want: 1,
      rel: 'packages/app/src/features/x/X.tsx',
    },
    // 2026-12-18 扩展:中缀/后缀/全大写/蛇形错误样式族全部纳入,不再漏网
    {
      text: 'const s = {\n  flowErrorText: { color: tk.danger.deepText },\n}',
      id: 'R46',
      want: 1,
      rel: 'packages/app/src/features/x/X.tsx',
    },
    {
      text: '<Text style={styles.flowErrorText}>{flowError}</Text>',
      id: 'R46',
      want: 1,
      rel: 'packages/app/src/features/x/X.tsx',
    },
    {
      text: 'const s = {\n  formError: { color: tk.danger.DEFAULT },\n}',
      id: 'R46',
      want: 1,
      rel: 'packages/app/src/features/x/X.tsx',
    },
    {
      text: '<Text style={styles.formError}>{formError}</Text>',
      id: 'R46',
      want: 1,
      rel: 'packages/app/src/features/x/X.tsx',
    },
    {
      text: 'const s = {\n  msgErrorCard: { backgroundColor: tk.danger.light },\n}',
      id: 'R46',
      want: 1,
      rel: 'packages/app/src/features/x/X.tsx',
    },
    {
      text: '<View style={styles.inlineError} />',
      id: 'R46',
      want: 1,
      rel: 'packages/app/src/features/x/X.tsx',
    },
    {
      text: 'const s = {\n  listError: { color: tk.danger.deepText },\n}',
      id: 'R46',
      want: 1,
      rel: 'packages/app/src/features/x/X.tsx',
    },
    {
      text: '<Text style={styles["reportItemStatusFail"]}>没跑成</Text>',
      id: 'R46',
      want: 1,
      rel: 'packages/app/src/features/x/X.tsx',
    },
    {
      text: '<Text style={shellStyles.errMsg}>{err}</Text>',
      id: 'R46',
      want: 1,
      rel: 'packages/app/src/features/x/X.tsx',
    },
    {
      text: 'const s = {\n  ERROR_MSG: { color: tk.danger.deepText },\n}',
      id: 'R46',
      want: 1,
      rel: 'packages/app/src/features/x/X.tsx',
    },
    {
      text: '<Text style={styles.flow_error_text}>{err}</Text>',
      id: 'R46',
      want: 1,
      rel: 'packages/app/src/features/x/X.tsx',
    },
    // 中性化后的状态/诊断键与普通数据字段不误报
    {
      text: '<Text style={styles.statusDanger}>{label}</Text>',
      id: 'R46',
      want: 0,
      rel: 'packages/app/src/features/x/X.tsx',
    },
    {
      text: '<Text style={styles.headerRow}>{label}</Text>',
      id: 'R46',
      want: 0,
      rel: 'packages/app/src/features/x/X.tsx',
    },
    {
      text: 'const a = res.errors\nconst b = res.failure === null',
      id: 'R46',
      want: 0,
      rel: 'packages/app/src/features/x/X.tsx',
    },
    // TS 类型字面量(路由名/对象字段类型)不是样式对象,不误报
    {
      text: 'type Route = {\n  TopupFail: { reason?: string }\n}',
      id: 'R46',
      want: 0,
      rel: 'apps/mobile-rn/src/navigation/RootNavigator.tsx',
    },
    {
      text: 'type State = {\n  controlError: {\n    runId: string\n    message: string\n  } | null\n}',
      id: 'R46',
      want: 0,
      rel: 'packages/app/src/features/master/use-master-tasks-model.ts',
    },
    {
      text: 'type X = {\n  failure: { id: string; message: string } | null\n}',
      id: 'R46',
      want: 0,
      rel: 'packages/app/src/features/x/X.tsx',
    },
    // 状态枚举映射键可带理由豁免,无理由仍拦
    {
      text: 'const s = {\n  // error-presentation-exempt: 任务态势图标与配色映射键,状态枚举值不是错误提示\n  failed: { icon: "x" },\n}',
      id: 'R46',
      want: 0,
      rel: 'apps/mobile-rn/src/components/ai/TaskStatusBar.tsx',
    },
    {
      text: 'const s = {\n  failed: { icon: "x" },\n}',
      id: 'R46',
      want: 1,
      rel: 'apps/mobile-rn/src/components/ai/TaskStatusBar.tsx',
    },
    // 2026-12-18 扩展:error/errorText/errorLine/failedTag 等纯文字错误样式一并纳入,不能再漏网
    {
      text: '<Text style={styles.errorText}>{error}</Text>',
      id: 'R46',
      want: 1,
      rel: 'packages/app/src/features/x/X.tsx',
    },
    {
      text: 'const s = {\n  errorText: { color: tk.danger.DEFAULT },\n}',
      id: 'R46',
      want: 1,
      rel: 'packages/app/src/features/x/X.tsx',
    },
    {
      text: '<Text style={styles.error}>{error}</Text>',
      id: 'R46',
      want: 1,
      rel: 'packages/app/src/features/x/X.tsx',
    },
    {
      text: "<Text style={styles['failedTag']}>{status}</Text>",
      id: 'R46',
      want: 1,
      rel: 'packages/app/src/features/x/X.tsx',
    },
    // 统一字段级校验组件 FieldError 自身在白名单,允许 accessibilityRole=alert
    {
      text: '<Text accessibilityRole="alert">{message}</Text>',
      id: 'R46',
      want: 0,
      rel: 'packages/app/src/components/FieldError.tsx',
    },
    // R47:弹层底栏/表单取消键禁 outline 描边(统一 tertiary 灰底无框)
    {
      text: "<BottomPops footer={<View><Button variant='outline' onPress={onClose}>{t('common.cancel')}</Button><Button onPress={onSave}>{t('common.save')}</Button></View>} />",
      id: 'R47',
      want: 1,
      rel: 'apps/mobile-rn/src/screens/X.tsx',
    },
    {
      text: "<BottomPops footer={<View><Button variant='outline' onPress={onCopy}>{t('goChat')}</Button><Button onPress={onCopy}>{t('common.copy')}</Button></View>} />",
      id: 'R47',
      want: 1,
      rel: 'apps/mobile-rn/src/screens/X.tsx',
    },
    {
      text: "<BottomPops footer={<View><Button variant='tertiary' onPress={onClose}>{t('common.cancel')}</Button><Button onPress={onSave}>{t('common.save')}</Button></View>} />",
      id: 'R47',
      want: 0,
      rel: 'apps/mobile-rn/src/screens/X.tsx',
    },
    {
      text: "<View style={styles.row}><Button variant='outline' onPress={onClose}>{t('common.cancel')}</Button><Button onPress={onSave}>{t('common.save')}</Button></View>",
      id: 'R47',
      want: 1,
      rel: 'packages/app/src/features/x/X.tsx',
    },
    {
      text: "<View style={styles.row}><Button variant='tertiary' onPress={onClose}>{t('common.cancel')}</Button><Button onPress={onSave}>{t('common.save')}</Button></View>",
      id: 'R47',
      want: 0,
      rel: 'packages/app/src/features/x/X.tsx',
    },
    {
      text: "<View style={styles.row}><Button variant='outline' onPress={onCancel}>{t('agentRuntime.cancel')}</Button><Button onPress={onResume}>{t('agentRuntime.resume')}</Button></View>",
      id: 'R47',
      want: 0,
      rel: 'packages/app/src/features/x/X.tsx',
    },
    {
      text: "<View style={styles.row}><Button variant='outline' onPress={onRefresh}>{t('refresh')}</Button><Button variant='outline' onPress={onToggle}>{addOpen ? t('common.cancel') : t('add')}</Button></View>",
      id: 'R47',
      want: 0,
      rel: 'packages/app/src/features/x/X.tsx',
    },
    {
      text: "<ScrollView><Button variant='outline' onPress={clear}>{t('common.cancel')}</Button><Button variant='destructive' onPress={del}>{t('common.delete')}</Button></ScrollView>",
      id: 'R47',
      want: 0,
      rel: 'apps/mobile-rn/src/screens/X.tsx',
    },
    {
      text: "<View style={styles.row}><ActionButton label='取消编辑' variant='outline' onPress={reset} /><ActionButton label='保存' onPress={save} /></View>",
      id: 'R47',
      want: 1,
      rel: 'apps/mobile-rn/src/components/AdminX.tsx',
    },
    {
      text: "<View style={styles.row}><ActionButton label='取消编辑' tone='light' onPress={reset} /><ActionButton label='保存' onPress={save} /></View>",
      id: 'R47',
      want: 1,
      rel: 'apps/mobile-rn/src/components/AdminX.tsx',
    },
    {
      text: "// <Button variant='outline'>{t('common.cancel')}</Button>\\n<View />",
      id: 'R47',
      want: 0,
      rel: 'apps/mobile-rn/src/screens/X.tsx',
    },
    {
      text: "/* cancel-outline-exempt: 确属并排工具条次级动作非表单底栏 */\n<View><Button variant='outline' onPress={onClose}>{t('common.cancel')}</Button><Button onPress={onSave}>{t('common.save')}</Button></View>",
      id: 'R47',
      want: 0,
      rel: 'apps/mobile-rn/src/components/X.tsx',
    },
    {
      text: "/* cancel-outline-exempt: */\n<View><Button variant='outline' onPress={onClose}>{t('common.cancel')}</Button><Button onPress={onSave}>{t('common.save')}</Button></View>",
      id: 'R47',
      want: 1,
      rel: 'apps/mobile-rn/src/components/X.tsx',
    },
    // R48 四例:调用点带 containerStyle 拦下 / 单 style 放行 / 组件自身双节点回潮拦下 / 注释不算
    {
      text: '<PressScale containerStyle={styles.quickItem} onPress={go}><Text>x</Text></PressScale>',
      id: 'R48',
      want: 1,
      rel: 'apps/mobile-rn/src/screens/ProfileScreen.tsx',
    },
    {
      text: '<PressScale style={styles.quickItem} onPress={go}><Icon /><Text>x</Text></PressScale>',
      id: 'R48',
      want: 0,
      rel: 'apps/mobile-rn/src/screens/ProfileScreen.tsx',
    },
    {
      text: 'export interface PressScaleProps { containerStyle?: StyleProp<ViewStyle> }\n<Animated.View style={[containerStyle]}><Pressable style={style} /></Animated.View>',
      id: 'R48',
      want: 2,
      rel: 'packages/ui-native/src/press-scale.tsx',
    },
    {
      text: '// <PressScale containerStyle={styles.x} />\n// containerStyle 已删除\n<PressScale style={styles.x} />',
      id: 'R48',
      want: 0,
      rel: 'packages/ui-native/src/press-scale.tsx',
    },
    // R49 七例:内联壳样式拦下 / 多行 minHeight 放行 / 单行 minHeight 拦下 / focusedStyle 拦下 / 样式块壳属性拦下 / 豁免放行 / 内部实现放行
    {
      text: "<TextField colorScheme='light' style={{ backgroundColor: '#fff', paddingHorizontal: 12 }} />",
      id: 'R49',
      want: 1,
      rel: 'apps/mobile-rn/src/screens/X.tsx',
    },
    {
      text: "<TextField colorScheme='light' multiline style={{ minHeight: 96 }} />",
      id: 'R49',
      want: 0,
      rel: 'apps/mobile-rn/src/screens/X.tsx',
    },
    {
      text: "<TextField colorScheme='light' style={{ minHeight: 36 }} />",
      id: 'R49',
      want: 1,
      rel: 'apps/mobile-rn/src/screens/X.tsx',
    },
    {
      text: "<TextField colorScheme='light' focusedStyle={{ borderColor: 'red' }} />",
      id: 'R49',
      want: 1,
      rel: 'apps/mobile-rn/src/screens/X.tsx',
    },
    {
      text: "const styles = { input: { borderWidth: 1, borderColor: 'red', padding: 8 } };\n<TextField colorScheme='light' style={styles.input} />",
      id: 'R49',
      want: 1,
      rel: 'apps/mobile-rn/src/screens/X.tsx',
    },
    {
      text: "/* input-exempt: 组合输入壳内部布局 */\n<TextField colorScheme='light' style={{ paddingLeft: 0 }} />",
      id: 'R49',
      want: 0,
      rel: 'apps/mobile-rn/src/screens/X.tsx',
    },
    {
      text: "<TextField colorScheme='light' style={{ borderWidth: 0 }} />",
      id: 'R49',
      want: 0,
      rel: 'packages/app/src/components/TextField.tsx',
    },
    // R50 八例:外层输入壳缺 provider 拦下 / provider 放行 / 外层壳在 provider 外放行 /
    // 非输入壳卡片放行 / 透明描边底色放行 / PasswordField containerStyle 拦下 / 豁免放行 / 数组样式与导入样式拦下
    {
      text: "const styles = { shell: { flexDirection: 'row', alignItems: 'center', height: 44, borderWidth: 1, borderColor: '#ddd', borderRadius: 12, backgroundColor: '#fff' } };\n<View style={styles.shell}><TextField colorScheme='light' /></View>",
      id: 'R50',
      want: 1,
      rel: 'apps/mobile-rn/src/screens/X.tsx',
    },
    {
      text: "const styles = { shell: { flexDirection: 'row', alignItems: 'center', height: 44, borderWidth: 1, borderColor: '#ddd', borderRadius: 12, backgroundColor: '#fff' } };\n<View style={styles.shell}><InputShellProvider><TextField colorScheme='light' /></InputShellProvider></View>",
      id: 'R50',
      want: 0,
      rel: 'apps/mobile-rn/src/screens/X.tsx',
    },
    {
      text: "const styles = { shell: { flexDirection: 'row', alignItems: 'center', height: 44, borderWidth: 1, borderColor: '#ddd', borderRadius: 12, backgroundColor: '#fff' } };\n<InputShellProvider><View style={styles.shell}><TextField colorScheme='light' /></View></InputShellProvider>",
      id: 'R50',
      want: 0,
      rel: 'apps/mobile-rn/src/screens/X.tsx',
    },
    {
      text: "const styles = { card: { width: '82%', padding: 16, borderWidth: 1, borderColor: '#ddd', borderRadius: 12, backgroundColor: '#fff' } };\n<View style={styles.card}><TextField colorScheme='light' /></View>",
      id: 'R50',
      want: 0,
      rel: 'apps/mobile-rn/src/screens/X.tsx',
    },
    {
      text: "const styles = { shell: { flexDirection: 'row', alignItems: 'center', height: 44, borderWidth: 1, borderColor: 'transparent', borderRadius: 12, backgroundColor: 'transparent' } };\n<View style={styles.shell}><TextField colorScheme='light' /></View>",
      id: 'R50',
      want: 0,
      rel: 'apps/mobile-rn/src/screens/X.tsx',
    },
    {
      text: "const styles = { inputBox: { flexDirection: 'row', alignItems: 'center', height: 44, borderWidth: 1, borderColor: '#ddd', borderRadius: 12, backgroundColor: '#fff' } };\n<PasswordField colorScheme='light' containerStyle={styles.inputBox} showLabel='a' hideLabel='b' />",
      id: 'R50',
      want: 1,
      rel: 'apps/mobile-rn/src/screens/X.tsx',
    },
    {
      text: "const styles = { inputBox: { flexDirection: 'row', alignItems: 'center', height: 44, borderRadius: 12, backgroundColor: '#fff' } };\n<PasswordField colorScheme='light' containerStyle={styles.inputBox} showLabel='a' hideLabel='b' />",
      id: 'R50',
      want: 1,
      rel: 'apps/mobile-rn/src/screens/X.tsx',
    },
    {
      text: "/* input-exempt: 原生搜索卡片外壳 */\nconst styles = { shell: { flexDirection: 'row', alignItems: 'center', height: 44, borderWidth: 1, borderColor: '#ddd', borderRadius: 12, backgroundColor: '#fff' } };\n<View style={styles.shell}><TextField colorScheme='light' /></View>",
      id: 'R50',
      want: 0,
      rel: 'apps/mobile-rn/src/screens/X.tsx',
    },
    {
      text: "import { inputStyles } from './x-styles';\nconst styles = { focused: { borderColor: '#000' } };\n<View style={[inputStyles.shell, styles.focused]}><TextField colorScheme='light' /></View>",
      id: 'R50',
      want: 1,
      rel: 'apps/mobile-rn/src/screens/X.tsx',
      files: {
        'apps/mobile-rn/src/screens/x-styles.ts':
          "export const inputStyles = { shell: { flexDirection: 'row', alignItems: 'center', minHeight: 44, borderWidth: 1, borderColor: '#ddd', borderRadius: 12, backgroundColor: '#fff' } }",
      },
    },
    // R51 四例:底栏多出 voiceNoteNode 拦下 / 合规底栏放行 / 画布底部缩放条拦下 / 合规画布放行
    {
      text: "const catChip = { maxWidth: 160 }; const a = 'resolvedModelButtonNode'; const b = 'sendInShellNode}'; const c = 'voiceNoteNode'; <Button variant={micActive ? 'tertiary' : 'icon-muted'} size=\"icon\" />",
      id: 'R51',
      want: 1,
      rel: 'apps/mobile-rn/src/components/InputArea.tsx',
    },
    {
      text: "const catChip = { maxWidth: 160 }; const a = 'resolvedModelButtonNode'; const b = 'sendInShellNode}'; <Button variant={micActive ? 'tertiary' : 'icon-muted'} size=\"icon\" />",
      id: 'R51',
      want: 0,
      rel: 'apps/mobile-rn/src/components/InputArea.tsx',
    },
    {
      text: "const CAT_CHIP_MAX_WIDTH_PX = 160; const catChip = { maxWidth: CAT_CHIP_MAX_WIDTH_PX }; const a = 'resolvedModelButtonNode'; const b = 'sendInShellNode}'; <Button variant={micActive ? 'tertiary' : 'icon-muted'} size=\"icon\" />",
      id: 'R51',
      want: 0,
      rel: 'apps/mobile-rn/src/components/InputArea.tsx',
    },
    {
      text: 'testID="flow-zoom-out" testID="flow-reset-zoom" testID="flow-zoom-in" testID="flow-fit-button" const styles = { followBar: { position: \'absolute\' } }; const old = \'bottomBar\';',
      id: 'R51',
      want: 1,
      rel: 'packages/app/src/features/chat/ChatFlowCanvas.tsx',
    },
    {
      text: 'testID="flow-zoom-out" testID="flow-reset-zoom" testID="flow-zoom-in" testID="flow-fit-button" const styles = { followBar: { position: \'absolute\' } };',
      id: 'R51',
      want: 0,
      rel: 'packages/app/src/features/chat/ChatFlowCanvas.tsx',
    },
  ]
  let bad = 0
  for (const c of cases) {
    const rule = RULES.find((r) => r.id === c.id)
    const got = countInText(c.text, rule, c.rel, c.files)
    if (got !== c.want) {
      bad += 1
      console.error(`✗ 自测失败 ${c.id} 期望 ${c.want} 实得 ${got} :: ${JSON.stringify(c.text)}`)
    }
  }
  // 棘轮本身的两例:同量放行 / 增量拦下
  const base = { files: { R1: { 'a.tsx': 2 } }, totals: { R1: 2 } }
  const same = { files: { R1: { 'a.tsx': 2 } }, totals: { R1: 2 } }
  const more = { files: { R1: { 'a.tsx': 3 } }, totals: { R1: 3 } }
  if (judge(same, base).length !== 0) {
    bad += 1
    console.error('✗ 自测失败:同量必须放行')
  }
  if (judge(more, base).length !== 1) {
    bad += 1
    console.error('✗ 自测失败:增量必须拦下')
  }
  // 汇总层单测(2026-12-10 加:曾把 RegExp 当 rule 传进 countInText,match(undefined)
  // 把每个文件都算成 1 次,基线四档总量等于文件数 —— 自测只测了单函数,没测汇总,漏掉了)
  const summed = tally({
    'a.tsx': '<ActivityIndicator />\n<ActivityIndicator />',
    'b.tsx': '<View />',
  })
  if (summed.totals.R1 !== 2 || Object.keys(summed.files.R1).length !== 1) {
    bad += 1
    console.error(`✗ 自测失败:汇总层计数错 ${JSON.stringify(summed.totals)}`)
  }
  if (bad === 0) console.log(`✅ 自测通过(${cases.length + 3} 例)`)
  return bad === 0 ? 0 : 1
}

function main() {
  const argv = process.argv.slice(2)
  if (argv.includes('--self-test')) return selfTest()
  if (process.env.HUSKY_SKIP_RN_UI_SINGLE_SOURCE === '1') {
    console.log('（跳过 RN UI 单源守门:HUSKY_SKIP_RN_UI_SINGLE_SOURCE=1,须在提交信息写定向说明）')
    return 0
  }

  let root
  try {
    root = repoRoot()
  } catch {
    console.error('❌ 未判定:取不到仓库根(git 不可用)')
    return 2
  }

  if (argv.includes('--update-baseline')) {
    let baseline
    try {
      baseline = buildBaselineFromHead(root)
    } catch (err) {
      console.error(
        '❌ 未判定:无法从 HEAD 读取扫描面 → ' + (err && err.message ? err.message : String(err)),
      )
      return 2
    }
    // 基线合理性守卫:导出/取字节一旦失败会得到"0 计数"的空基线,而空基线等于把
    // 全仓存量当新增。取不到输入宁可 exit 2(未判定),绝不写空基线冒绿。
    //
    // 但全档归零也是合法终态(2026-12-11 R1-R8 真清零)。区分口径:上一份基线的
    // fileCount 与本轮一致 ⇒ 同一批文件、同一读取口径,0 是真清零;扫描面变了
    // (文件数不同)或压根没有上一份基线 ⇒ 仍按"读不到输入"拒绝。
    // 2026-12-11 补充:R8 落地时新增了 refreshable.tsx 一个文件(1149 → 1150),
    // 扫描面**变大**不是读取失败(读失败只会变小),所以差值方向要分开判:
    // 只增 ⇒ 放行(新组件文件合理);减少 ⇒ 仍拒绝(说明面缩水,基线会把存量当新增)。
    const fileCount = baseline.fileCount ?? 0
    let prevFileCount = -1
    try {
      prevFileCount = JSON.parse(readFileSync(join(root, BASELINE_PATH), 'utf8')).fileCount ?? -1
    } catch {}
    const allZero = RULES.every((r) => (baseline.totals[r.id] ?? 0) === 0)
    const shrank = fileCount < prevFileCount
    const suspicious = fileCount < 100 || (allZero && prevFileCount > 0 && shrank)
    if (suspicious) {
      console.error(
        `❌ 未判定:HEAD 面只扫到 ${fileCount} 个文件、各档合计 ${JSON.stringify(baseline.totals)} —— ` +
          `这不像真实仓库(正常应有数百文件)、或扫描面与上一份基线(${prevFileCount} 个文件)不一致,拒绝写入空基线。`,
      )
      return 2
    }
    writeFileSync(join(root, BASELINE_PATH), JSON.stringify(baseline, null, 2) + '\n')
    const summary = RULES.map((r) => `${r.id} ${baseline.totals[r.id]}`).join(' / ')
    console.log(`✅ 基线已从 HEAD 重算并写入 ${BASELINE_PATH}:${summary}`)
    return 0
  }

  const baseline = readBaselineJson(root, BASELINE_PATH)
  if (!baseline) {
    console.error(`❌ 未判定:缺基线 ${BASELINE_PATH}(先跑 --update-baseline)`)
    return 2
  }

  const wantStaged = argv.includes('--staged')
  // 面语义对齐全仓约定(gate-face-declarations.json 的 face:"auto"):--staged ⇒ 索引面,
  // --worktree ⇒ 工作区(人工逃生舱),否则 ⇒ **HEAD 面**。
  //
  // 2026-12-12 修正:旧实现传 `worktree: !wantStaged`,于是无旗时落到工作区面,而
  // `judged` 又只认显式 --staged/--worktree ⇒ guardian / CI 的全量腿(不传 --staged)
  // 既不判 HEAD 面、也不判红,等于这道门从来没进过流水线;同时它还会把"别人未提交的
  // 改动"当成被审面。改成默认 HEAD 面后,干净 checkout 上判的就是提交面本身。
  const wantWorktree = argv.includes('--worktree')
  const faceSel = selectFace({ staged: wantStaged, worktree: wantWorktree, def: 'head' })
  if (faceSel.error) {
    console.error(`❌ 未判定:${faceSel.error}`)
    return 2
  }
  // 除显式 --report(只报数)之外一律判红:三个面同一口径,否则接进 CI 也是恒绿。
  const onlyReport = argv.includes('--report')
  const judged = !onlyReport

  let current
  try {
    current = tally(loadFaceTexts(root, faceSel.face))
  } catch (err) {
    console.error('❌ 未判定:' + (err && err.message ? err.message : String(err)))
    return 2
  }

  const added = judge(current, baseline)
  const totalsLine = RULES.map(
    (r) => `${r.id} ${current.totals[r.id]}(基线 ${baseline.totals?.[r.id] ?? 0})`,
  ).join(' / ')
  console.log(`RN 端 UI 单源现状:${totalsLine}`)

  if (added.length === 0) {
    console.log('✅ 无新增(存量按棘轮只报数,不阻塞)')
    return 0
  }

  const headline = judged
    ? '❌ 本次改动新增了「同一件事的第二条出口」:'
    : 'ℹ️ 现状与基线之差(仅报数,不判红):'
  console.error('\n' + headline)
  for (const a of added) {
    console.error(`  [${a.rule.id}] ${a.file}  ${a.before} → ${a.now}  (${a.rule.label})`)
    console.error(`       改成:${a.rule.fix}`)
  }
  console.error(
    '\n如果这是把存量从 A 文件挪到 B 文件,请在提交信息里写清迁移意图并对齐基线:\n' +
      '  node scripts/check-rn-ui-single-source.mjs --update-baseline',
  )
  if (!judged || onlyReport) {
    console.log('\n（以上仅为报数:没加 --staged / --worktree,或显式 --report —— 不判红,不阻塞提交)')
    return 0
  }
  return 1
}

const isDirectRun = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href
if (isDirectRun) {
  // main 是同步的(取材层那几条也是同步出口):直接取返回码,不套 then
  let code
  try {
    code = main()
  } catch (e) {
    console.error('❌ 未判定:' + (e && e.message ? e.message : String(e)))
    code = 2
  }
  process.exit(code)
}

// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
