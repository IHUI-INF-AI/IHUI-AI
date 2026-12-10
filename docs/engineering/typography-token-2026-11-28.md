<!--
  © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
  Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
  [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
-->

# 字体排版收口到唯一 token(2026-11-28)

## 1. 立因

控件高度收口后,文字层仍是第二份真相:

- 裸 `fontWeight` 1844 处、434 个文件,值集中在 600/700/500,另有 300/400/800 与 `'bold'`;
- 裸 `fontFamily` 29 处,其中 22 处字面量 `'monospace'`,6 处 `Platform.select({ ios: 'Menlo', ... })`;
- 裸 `fontStyle` 1 处 `'italic'`;
- 78 个组件本地 `const *_FONT* = 10…28` 字号常量;共享 UI spec 另有 59 个 `*_FONT_PX`/`*_FONT_SIZE` 数值;
- 98 处 `fontSize: rnGeometry.text*` 走的是 `TYPE_STEPS` 的第二份入口;
- 42 处 RN `fontSize: rpx(n)`、38 处 Taro rpx 字面量、35 处小程序数字/px 字号、53 处小程序字重;
- `DistributionScreen.tsx` 25 处字重因迁移脚本把 `features/distribution` 误判成 `dist` 目录而漏迁。

结论:只改字重不够,字号、字族、字形的数值真相都必须收到 `packages/design-tokens/src/typography.ts`。

## 2. 唯一 token

`packages/design-tokens/src/typography.ts` 现为四类字体属性的唯一源:

| 属性 | 唯一入口 | 取值 |
| --- | --- | --- |
| 字号/行高 | `TYPE_STEPS` → `rnType` / `taroType` | 18 档:badge 10 / caption 11 / label 12 / bodySm 13 / body 14 / strong 15 / title 16 / titleLg 17 / subtitle 18 / headingSm 19 / heading 20 / headline 22 / display 24 / displayXl 28 / displayLg 30 / heroSm 36 / hero 48 / heroLg 60 |
| RN 消费形状 | `rnType` | 每档直接产出 `{ fontSize, lineHeight, fontWeight }`;内部表键 `size`/`weight` 不再参与 spread,`.size` 保留为不可枚举只读别名 |
| 字重 | `FONT_WEIGHTS` | light 300 / regular 400 / medium 500 / semibold 600 / bold 700 / extrabold 800 |
| 字形 | `FONT_STYLES` | normal / italic |
| 字族 | `RN_FONT_FAMILIES` | sans `AlimamaFangYuanTiVF-Thin` / mono `monospace` / monoIos `Menlo` |

`packages/design-tokens/src/index.ts` 已导出 `FONT_STYLES`、`RN_FONT_FAMILIES`;`FONT_WEIGHTS` 原已导出。`apps/mobile-rn/App.tsx` 的 `Text`/`TextInput` 默认字体改为 `RN_FONT_FAMILIES.sans`,删除本地 `GLOBAL_FONT_FAMILY`。

## 3. 迁移结果

| 面 | 改动 |
| --- | --- |
| 共享屏 / RN 壳 / ui-native | 434 个文件字重 1844 处、字族 22 处、字形 1 处批量替换;`DistributionScreen.tsx` 25 处补迁;`rnGeometry.text*` 98 处改 `rnType.<档>.size`;42 处 RN `rpx(n)` 字号改为档位(低于地板的历史值收到 badge);6 处 Menlo 平台栈改 `RN_FONT_FAMILIES.monoIos` / `mono` |
| 组件本地字号常量 | 126 个 `const *_FONT* = 数字` 改为 `rnType.<档>.size`;保留常量名作为语义别名,数值不再有第二份 |
| 共享 UI spec | `packages/shared/src/ui/*-spec.ts` 的 `*_FONT_PX` / `*_FONT_SIZE` 数值改为 `rnType.<档>.size`,小程序 `toUnit()` 与 RN 直取继续共用同一 spec |
| 小程序 | 35 处数字/px 字号改 `taroType.<档>.fontSize`;38 处 rpx 字面量改 `taroType`;53 处字重改 `FONT_WEIGHTS`;1 处 `fontFamily: 'monospace'` 改 `RN_FONT_FAMILIES.mono`;9px / 18rpx 等低于地板的历史值收到 badge |
| 小程序 CSS | `body/page`、`.btn`、登录 label/input 改 `var(--text-body)`;`.cs-float-*`、社区标题、审批说明、支付/余额金额改对应 `--text-*`;9 处图标/空态/字形盒字号改 `var(--glyph-*)`;302 处 `font-weight` 改 `var(--font-weight-*)`、9 处 `font-family` 改 `var(--font-brand|mono)` |
| 小程序根变量 | `base.css` 的 `:root,page` 补齐六档 `--font-weight-*` 与 `--font-brand` / `--font-mono`;`sync-miniapp-tokens.mjs` 同步到 `app.css` 六档字重与品牌/等宽字族 |
| Web 任意字号 | 2454 处 `text-[Npx]` 改 `text-size-*`(509 个 `.ts/.tsx`);新增 18 个只落 `font-size` 的 `text-size-*` 工具类,字重/行高继续由页面控制;装饰性大字改 `text-[length:var(--glyph-decor-sm)]` / `min-[640px]:text-[length:var(--glyph-decor-lg)]` |
| Web 内联字号/字重/字族 | 114 处 `fontSize`、17 处 `fontWeight` 改 `var(--text-*)` / `TYPE_STEPS` / `FONT_WEIGHTS` / `var(--font-weight-*)`;16 处 SVG `fontSize={6…9}` 统一到 `TYPE_STEPS.badge.size`;3 处 `'monospace'` 改 `var(--font-mono)` |
| Web 标准字号类 | 新增 `packages/design-tokens/src/styles/tailwind-text-aliases.css`(Web/扩展端专用,不随小程序同步),增加 `--text-xs|sm|base|lg|xl|2xl|3xl|4xl|5xl|6xl` → `--text-label|body|title|subtitle|heading|display|display-lg|hero-sm|hero|hero-lg` 别名;1900+ 处 Tailwind 标准类只改 font-size 变量、保留原行高/字重口径,视觉零跳变并跟随界面缩放 |
| RN / 小程序标准字号类 | 共享 `packages/design-tokens/src/tailwind-preset.ts` 的 `theme.extend.fontSize` 改为从 `tokens.css` 读 10 条 `--text-*` / `--text-*--line-height`;RN 与小程序共用该 preset,`text-xs|sm|base|lg|xl|2xl|3xl|4xl|5xl|6xl` 从此由 token 派生,不再吃 Tailwind 默认 rem。`text-7xl|8xl|9xl` 无 token 档,门禁直接判红。`tailwind-preset-type-scale.test.ts` 锁 10 档数值与行高。 |
| 扩展端 | 86 处 `text-[Npx]` 改 `text-size-*`,1 处 `html{font-size:14px}` 改 `var(--text-body)`;`text-size-*` 下沉到 `tokens.css`,Web/扩展端共用 |
| 字符串内联 CSS | 小程序 9 处 `placeholderStyle` / 输入框串内 `28rpx|30rpx|font-weight:normal` 改为 `taroType.<档>.fontSize` / `FONT_WEIGHTS.regular`;扩展注入样式 6 处 `font-size|font-weight|font-family|font` 简写改 `var(--text-*|--font-*)`;Web 代码编辑器默认字号改 `TYPE_STEPS.body.size` |
| 字形盒字体层 | 36 处图标/emoji/头像首字母/空态/装饰序号字号全部收口:RN/共享屏 23 处改 `GLYPH_BOX_SIZES`(22/26/32/36/40/48/56/60/64 九档),小程序 9 处 CSS 改 `var(--glyph-*)`,Web 4 处装饰序号改 `--glyph-decor-sm|lg`;`GLYPH_BOX_SIZES` 进 `tokens.css` 受管块(11 档,px→rpx 由小程序同步),门禁字形盒豁免由 36 降为 0;另 1 处 `@font-ios` 16px 防缩放单独计 1 条 |
| Web 文档/展示例外 | 15 个 PDF/PPTX/证书/分享图/导出 HTML/独立打印面文件加 `@font-doc`(新增 Design 模板库、报告版式、证书下载页、Proxy 错误页);`.font-edix` 与监控大屏 `Bahnschrift` 加 `@font-display`;外观模式枚举加 `@font-config`;代码编辑器/外观面板字号上下限加 `@font-runtime`;独立错误页系统字体加 `@font-fallback`;iOS 输入框 16px 加 `@font-ios` |

H5 实拍反查又补了两处「令牌形状/变量落点」事故:

- **`rnType` 不能直接等于内部表**:旧写法 `rnType = TYPE_STEPS` 把 `size`/`weight` 原键一起 spread,RN 端合法、H5 内联样式却落成 `size:14px`/`weight:400`,浏览器整条丢弃,无显式样式的文字全部继承 Taro 根字号 20.8px。现在每档由 `toRnTypeStep` 派生 `{ fontSize, lineHeight, fontWeight }`,`.size` 改为不可枚举只读别名,既不改调用方读法,也不再污染 style 对象。
- **`@theme static` 不是 Tailwind v3/WXSS 的变量载体**:`--text-*` 写在该 at-rule 内,H5 与小程序都取不到,`body,page{font-size:var(--text-body)}` 整条失效。现于 `packages/design-tokens/src/styles/base.css` 的真实 `:root,page` 选择器重落 18 档 `--text-*` / `--text-*-line-height` / `--text-*-font-weight`(web 用 px),小程序同步脚本再按 designWidth 750 折 rpx(10px→20rpx);H5 产物 `--text-body` 为 `0.7rem`,body 字号 14px,小程序 `app.wxss` 落 `--text-body:28rpx`。`typography-css-vars.test.ts` 逐档对账 `TYPE_STEPS`,防止这份运行期副本漂移。

最终复扫:裸 `fontWeight` / `fontFamily` / `fontStyle` / 数值 `*_FONT*` 常量为 0;裸 `fontSize`、CSS 裸 `font-size`、TS 字符串内联 `font-size|font-weight|font-family|font:` 简写、Tailwind 任意字号类均为 0;36 处图标/emoji/头像首字母/空态/装饰序号字形盒已全部改 `GLYPH_BOX_SIZES` / `var(--glyph-*)`,门禁字形盒豁免 0;15 个 `@font-doc` 文件按导出保真,`@font-face` 资源元数据与 1 处 `@font-ios` 16px 防缩放单独登记。

## 4. 门禁 332

新增 `scripts/check-typography-tokens.mjs`(pre-commit 332 / push 332p):

- **射程**:`packages/app/src`、`apps/mobile-rn/src`、`packages/ui-native/src`、`packages/shared/src`、`apps/miniapp-taro/src`、`apps/web/app`、`apps/web/src`、`packages/ui-react/src`、`apps/extension/entrypoints`。
- **红**:`fontSize` 裸数值 / `px` / `rpx` 字面量 / `rpx(n)` / `toUnit(n)` / JSX `fontSize={字面量}` / 三元/表达式里的 `'Npx'` / Tailwind 任意 `text-[Npx|Npx|Nrem]` / 未映射的 `text-7xl|8xl|9xl`;`const *_FONT* = 数字`;`fontWeight` 数值或 `'bold'`/`'normal'`;`fontFamily` 字符串;`fontStyle` 字符串;`fontSize: rnGeometry.text*`;CSS 裸 `font-size: Npx|rpx|rem|em|%|pt`、`font-weight` 数字/关键字、`font-family` 裸栈、`font-style` 关键字;TS/TSX 字符串内联 CSS 的 `font-size: N…`、`font-weight: N|bold`、`font-family:` 裸栈、`font: Npx/…` 简写。
- **字形盒**:图标、emoji、头像首字母、logo、装饰符等不是文字号阶,统一走 `GLYPH_BOX_SIZES`(RN/共享屏)与 `var(--glyph-*)`(小程序/CSS)/`--glyph-decor-*`(Web 装饰序号);数值不再散落在组件里。`@font-glyph` 仍保留为人工审计标注,但门禁的“字形盒豁免”读数为 0,不再靠豁免消红。
- **其它文件级标注**:`@font-doc` 用于 PDF/PPTX/证书/分享图/导出 HTML/独立打印面保真;`@font-display` 用于品牌展示字族;`@font-config` 用于外观模式枚举;`@font-runtime` 用于代码编辑器/外观面板字号上下限;`@font-fallback` 用于独立错误页系统字体;`@font-ios` 用于 Safari 输入框 ≥16px 防缩放。`@font-face` 的字体资源元数据(含字符串内联的 `@font-face` 块)不判。
- **标准类别名锁**:`packages/design-tokens/src/styles/tailwind-text-aliases.css` 必须存在 10 条 `--text-xs|sm|base|lg|xl|2xl|3xl|4xl|5xl|6xl → --text-*` 映射,缺任一条即红;该文件只许 Web/扩展端 import,不得并进 `tokens.css`(否则会被小程序同步复制并改坏 `text-sm`)。RN/小程序侧由 `tailwind-preset.js` 的 `fontSize` 映射锁同一组 10 档。
- **面与档位(2026-12-10 收口)**:默认 HEAD、`--staged` 索引、`--worktree` 人工排查;三者一律按「**逐文件对锚点棘轮**」判,锚点 = 被审面的父面(HEAD 面锚 `HEAD^`,`--staged`/`--worktree` 锚 `HEAD`)。只有「该文件现读数 > 锚点读数」才算新增并判红;存量只报数不阻塞(AGENTS §5/§12e)。原实现按全仓存量 blocking,存量涨到 58 处后 332/332p 对任何提交都恒红,实际效果是逼人 `HUSKY_SKIP_TYPOGRAPHY` 连带废掉整条守门链——这是本轮改造的直接原因。要看清账进度走 `--full` 全量档(任何裸值即红,人工审计用,不进提交链)。自带 `--self-test` 60 个正反样本(含 6 条棘轮样本:持平/减少/增加/新文件/跨文件不抵扣/零违规)。
- **现读**:`TYPOGRAPHY_TOKEN=PASS (新增 0 处;存量 58 处按文件对 HEAD^ 棘轮只报数,不阻塞,face=head)`。
- **接线**:`scripts/guardian-runner.mjs` 注册 332/332p;`docs/GATEKEEPERS.md` 增条目与汇总表;根护栏清单重封。

## 5. 验证

| 检查 | 结果 |
| --- | --- |
| `pnpm --filter @ihui/design-tokens build` / `typecheck` | 0 |
| `pnpm --filter @ihui/shared typecheck` | 0 |
| `pnpm --filter @ihui/rn-app typecheck` | 0 |
| `pnpm --filter @ihui/ui-native typecheck` | 0 |
| `pnpm --filter @ihui/mobile-rn typecheck` | 0 |
| `pnpm --filter @ihui/miniapp-taro typecheck` | 0 |
| `pnpm --filter @ihui/design-tokens test` | 41/41 通过(5 文件;新增 `typography-rn-shape.test.ts` 形状锁 + 字形盒档位锁、`typography-css-vars.test.ts` 变量对账、`tailwind-preset-type-scale.test.ts` 10 档标准类映射;18 档 + 6 档字重 + 11 档字形盒) |
| `pnpm --filter @ihui/shared test` | 268 文件 / 3757 用例全过(含 tabs/section-header 接线锁;字号档由 `rnType` 取,不再写死数字) |
| `pnpm --filter @ihui/web typecheck` | 0 |
| `pnpm --filter @ihui/extension typecheck` | 0 |
| `pnpm --filter @ihui/web build` | exit 0;主 CSS 实测 `.text-size-badge{font-size:var(--text-badge)}`、`.text-sm{font-size:var(--text-sm);line-height:var(--text-sm--line-height)}`、`--text-sm:var(--text-body)`、`--text-6xl:var(--text-hero-lg)`、`.text-[length:var(--glyph-decor-sm)]{font-size:var(--glyph-decor-sm)}`、`min-[640px]:text-[length:var(--glyph-decor-lg)]` 全部生成 |
| `pnpm --filter @ihui/extension build` | exit 0;扩展 CSS 实测 `text-size-*` 与 `--text-sm:var(--text-body)` 生效 |
| `node scripts/check-typography-tokens.mjs`(HEAD) | 提交后判;索引面见下一行 |
| `node scripts/check-typography-tokens.mjs --worktree` | PASS(0 裸值,0 字形豁免,1 iOS 豁免,15 doc 文件) |
| `node scripts/sync-css-tokens.mjs --check` | PASS(间距 15 + 字号/字重 60 + 字形盒 11 + 阴影 5 = 91 变量) |
| `node scripts/sync-miniapp-tokens.mjs --check` | PASS(app.css / style.ts 与 tokens.css 无漂移) |
| `node scripts/check-miniapp-tokens-sync.mjs --worktree` | PASS(614/614 受管档逐位同值,0 缺档;字形盒 11 档以 rpx 落 `@theme`) |
| `GUARDIAN_SELFTEST_ONLY=332 node scripts/guardian-runner.mjs --self-test` | PASS(1/1 门,54 样本) |
| Tailwind `fontSize` 映射程序化编译 | PostCSS + tailwindcss 3.4.19 直接载入 `dist/tailwind-preset.js`:`text-xs` 12/16、`text-sm` 14/20、`text-base` 16/24、`text-lg` 18/26、`text-xl` 20/28、`text-2xl` 24/32、`text-3xl` 30/38、`text-4xl` 36/44、`text-5xl` 48/56、`text-6xl` 60/68 全部产出 |
| H5 构建 `pnpm --filter @ihui/miniapp-taro build:h5` | exit 0,`Compiled successfully in 1.80m`;根因与修法见 5.1;须带 `NODE_OPTIONS=--max-old-space-size=12288`(无此上限时本轮曾一次 `DataCloneError` OOM,复跑即过) |
| 微信小程序构建 `pnpm --filter @ihui/miniapp-taro build:weapp` | exit 0,`Compiled successfully in 3.33m`;后续 `patch-entry-chunks` 341 入口、`strip-scrollview-padding`、CSS landing 门全部通过;C3 主包 1,866,608 B / 上限 2,097,152 B,余量 230,544 B |
| H5 提现页字体实拍 | 标题 20/700、金额 24/700、正文 14/400、提交 16/600、手续费 11/400;内联样式只含 `font-size`/`line-height`/`font-weight` |

实拍证据:`docs/engineering/assets/typography-2026-11-28/font-withdraw-01-default.png`(默认态)、`font-withdraw-02-filled.png`(填写态)、`typography-measurements.json`(逐元素字号/字重/字族/内联样式)。

### 5.1 小程序构建面根因:expo-constants 拉进未编译的 expo-modules-core

H5/weapp 的 `ModuleParseError (5:7)` 与字体改动无关,实际链路已按 webpack 解析面取证:

1. RN 壳的 `apps/mobile-rn/src/lib/config.ts` 为读 `extra.appVersion` 引入 `expo-constants`;
2. `expo-constants` 真包入口链式 import `expo-modules-core`;后者 SDK 57 的 `main` 是 `src/index.ts`,发布的是未编译 TS;
3. Taro webpack 不转译 `node_modules` 里的 `.ts`,于是整轮构建在 `export type * from './ts-declarations/global'` 处中止。

根治不是把这一个包“临时放过”,而是两层收口:

- **承载面**:新增 `apps/miniapp-taro/src/rn-compat/expo-constants.ts`,端内没有 Expo 配置时如实返回空 `expoConfig`;`config.ts` 落回同源 `apps/mobile-rn/package.json` 的 version(当前 1.28.1,与小程序端一致)。`config/index.ts` 的 h5 / mini 两份 alias 同源登记 `expo-constants$`,不靠某一平台段的默认合并。
- **硬边界**:新增 `apps/miniapp-taro/config/expo-native-boundary-plugin.ts`,在 `normalModuleFactory.afterResolve` 拦截任何真实 `node_modules/expo-modules-core/` 资源,报出“谁 import 的、请求是什么”并直接中止。插件同时挂到 h5 与 mini 的 `webpackChain`;新增 Expo 依赖若没走 `rn-compat` 承载面,会在解析期失败,不会再拖到 92% 产物阶段。`tests/expo-native-boundary-plugin.test.ts` 锁住“真包抛错 / 替身放行”两态。

验证读数:H5 `Compiled successfully in 1.80m`、exit 0;weapp `Compiled successfully in 3.33m`、exit 0,`patch-entry-chunks` 补挂 341 个入口、`strip-scrollview-padding` 移除 4 处、CSS landing 门 exit 0;C3 主包 1,866,608 B / 2,097,152 B,余量 230,544 B。令牌门禁不受本次构建修复影响:91 个 CSS 变量、614/614 小程序受管档同源。

## 6. 边界

- **Web 已纳入,但有显式例外**:`apps/web/app`、`apps/web/src`、`packages/ui-react/src`、`apps/extension/entrypoints` 全部进 332;Tailwind 标准字号类通过 `tokens.css` 的 `--text-*` 别名收口,任意值与内联值必须落 token。PDF/PPTX/证书/分享图/导出 HTML 按 `@font-doc` 保真;品牌展示字族、外观枚举、代码编辑器字号上下限、独立错误页、iOS 输入框防缩放分别按 `@font-display|config|runtime|fallback|ios` 显式豁免,不允许用豁免盖住普通页面文字。
- **相对 em 留给内容层级**:`markdown-stream.tsx` 的 `text-[0.85em]/[1.6em]` 与 `rich-anchor-text` 的代码内联是相对父级的文档层级比例,不是页面字号绝对值;它们继承令牌根字号,门按相对单位放行。绝对 px/rpx/rem 仍一律判红。
- **字形盒不套文字档,但也要有 token**:图标/emoji 的 22/26/32/36/40/48/56/60/64 不是 `TYPE_STEPS` 档位,强行套档会改变图标视觉;现已独立为 `GLYPH_BOX_SIZES`(RN/共享屏)与 `--glyph-*`(CSS),页面正文仍禁止引用。Web 装饰序号 120/160 单独走 `--glyph-decor-sm|lg`。
- **共享 UI spec 仍守平台无关**:`tabs-spec` / `section-header-spec` 只允许从 `@ihui/design-tokens` 取纯令牌,禁止 react / react-native / @tarojs 依赖;接线锁按 `rnType.<档>.size` 判,字号写回数字会立即判红。
- **`lineHeight` 未强制收口**:本轮只判 `fontSize` / `fontWeight` / `fontFamily` / `fontStyle`。标准 Tailwind 类保留原行高口径,`text-size-*` 只落字号;行高继续随 `rnType.<档>` 的 `lineHeight` 走,未单独设门。
- **字体类未强制收口**:`text-[length:*]` 属图标盒,保留给图标尺寸;`text-[0.85em]` 等相对内容层级按上条放行。
- **H5 字体层已实拍,但页面本体需临时解除隐藏才可见**:当前 H5 产物在 `#app` 内把 `CustomerServiceFloat` 作为页面后的同级节点挂载,Taro 自带 `.taro_page:not(:last-child){display:none}` 会隐藏页面本体。截图脚本用测试专用 `display:block!important` 展示页面,字体取值不受影响;该全局浮层的挂载位置属 H5 路由/浮层问题,不在本轮字体收口范围,未改仓。
- **提现页只覆盖默认态与填写态**:该 H5 产物的绑定卡列表未渲染,确认弹层未出现;字号/字重结论已由默认态与填写态两组证据锁定,确认/成功态待后续补拍。
