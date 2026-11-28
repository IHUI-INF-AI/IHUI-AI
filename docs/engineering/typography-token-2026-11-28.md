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
| 小程序 CSS | `body/page`、`.btn`、登录 label/input 改 `var(--text-body)`;`.cs-float-*`、社区标题、审批说明、支付/余额金额改对应 `--text-*`;图标/空态/字形选择器按字形盒豁免;302 处 `font-weight` 改 `var(--font-weight-*)`、9 处 `font-family` 改 `var(--font-brand|mono)` |
| 小程序根变量 | `base.css` 的 `:root,page` 补齐六档 `--font-weight-*` 与 `--font-brand` / `--font-mono`;`sync-miniapp-tokens.mjs` 同步到 `app.css` 六档字重与品牌/等宽字族 |
| Web 任意字号 | 2454 处 `text-[Npx]` 改 `text-size-*`(509 个 `.ts/.tsx`);新增 18 个只落 `font-size` 的 `text-size-*` 工具类,字重/行高继续由页面控制;装饰性 `text-[120px]/[160px]` 按 `@font-glyph` 保留 |
| Web 内联字号/字重/字族 | 114 处 `fontSize`、17 处 `fontWeight` 改 `var(--text-*)` / `TYPE_STEPS` / `FONT_WEIGHTS` / `var(--font-weight-*)`;16 处 SVG `fontSize={6…9}` 统一到 `TYPE_STEPS.badge.size`;3 处 `'monospace'` 改 `var(--font-mono)` |
| Web 标准字号类 | 新增 `packages/design-tokens/src/styles/tailwind-text-aliases.css`(Web/扩展端专用,不随小程序同步),增加 `--text-xs|sm|base|lg|xl|2xl|3xl|4xl|5xl|6xl` → `--text-label|body|title|subtitle|heading|display|display-lg|hero-sm|hero|hero-lg` 别名;1900+ 处 Tailwind 标准类只改 font-size 变量、保留原行高/字重口径,视觉零跳变并跟随界面缩放 |
| 扩展端 | 86 处 `text-[Npx]` 改 `text-size-*`,1 处 `html{font-size:14px}` 改 `var(--text-body)`;`text-size-*` 下沉到 `tokens.css`,Web/扩展端共用 |
| Web 文档/展示例外 | 10 个 PDF/PPTX/证书/分享图/导出 HTML 文件加 `@font-doc`;`.font-edix` 与监控大屏 `Bahnschrift` 加 `@font-display`;外观模式枚举加 `@font-config`;代码编辑器/外观面板字号上下限加 `@font-runtime`;独立错误页系统字体加 `@font-fallback`;iOS 输入框 16px 加 `@font-ios` |

H5 实拍反查又补了两处「令牌形状/变量落点」事故:

- **`rnType` 不能直接等于内部表**:旧写法 `rnType = TYPE_STEPS` 把 `size`/`weight` 原键一起 spread,RN 端合法、H5 内联样式却落成 `size:14px`/`weight:400`,浏览器整条丢弃,无显式样式的文字全部继承 Taro 根字号 20.8px。现在每档由 `toRnTypeStep` 派生 `{ fontSize, lineHeight, fontWeight }`,`.size` 改为不可枚举只读别名,既不改调用方读法,也不再污染 style 对象。
- **`@theme static` 不是 Tailwind v3/WXSS 的变量载体**:`--text-*` 写在该 at-rule 内,H5 与小程序都取不到,`body,page{font-size:var(--text-body)}` 整条失效。现于 `packages/design-tokens/src/styles/base.css` 的真实 `:root,page` 选择器重落 18 档 `--text-*` / `--text-*-line-height` / `--text-*-font-weight`(web 用 px),小程序同步脚本再按 designWidth 750 折 rpx(10px→20rpx);H5 产物 `--text-body` 为 `0.7rem`,body 字号 14px,小程序 `app.wxss` 落 `--text-body:28rpx`。`typography-css-vars.test.ts` 逐档对账 `TYPE_STEPS`,防止这份运行期副本漂移。

最终复扫:裸 `fontWeight` / `fontFamily` / `fontStyle` / 数值 `*_FONT*` 常量为 0;裸 `fontSize` 与 CSS 裸 `font-size` 只剩 37 处图标/emoji/头像首字母/空态/装饰符字形盒,均由 style key、CSS 选择器或 `@font-glyph` 显式豁免;Web/扩展端另有 11 个 `@font-doc` 文件按导出保真。

## 4. 门禁 332

新增 `scripts/check-typography-tokens.mjs`(pre-commit 332 / push 332p):

- **射程**:`packages/app/src`、`apps/mobile-rn/src`、`packages/ui-native/src`、`packages/shared/src`、`apps/miniapp-taro/src`、`apps/web/app`、`apps/web/src`、`packages/ui-react/src`、`apps/extension/entrypoints`。
- **红**:`fontSize` 裸数值 / `px` / `rpx` 字面量 / `rpx(n)` / `toUnit(n)` / JSX `fontSize={字面量}` / 三元/表达式里的 `'Npx'` / Tailwind 任意 `text-[Npx|Npx|Nrem]`;`const *_FONT* = 数字`;`fontWeight` 数值或 `'bold'`/`'normal'`;`fontFamily` 字符串;`fontStyle` 字符串;`fontSize: rnGeometry.text*`;CSS 裸 `font-size: Npx|rpx|rem|em|%|pt`、`font-weight` 数字/关键字、`font-family` 裸栈、`font-style` 关键字。
- **豁免**:图标、emoji、头像首字母、logo、装饰符等字形盒不是文字号阶,按 style key(`glyph|emoji|icon|logo|avatar|initial|sparkle|decor|arrow|close` 等)或 `@font-glyph` 标注豁免;`@font-doc` 文件级用于 PDF/PPTX/证书/分享图/导出 HTML 保真;`@font-display` 用于品牌展示字族;`@font-config` 用于外观模式枚举;`@font-runtime` 用于代码编辑器/外观面板字号上下限;`@font-fallback` 用于独立错误页系统字体;`@font-ios` 用于 Safari 输入框 ≥16px 防缩放。`@font-face` 的字体资源元数据不判。门打印豁免条数与 doc 文件数,豁免不等于文字排版合规。
- **标准类别名锁**:`packages/design-tokens/src/styles/tailwind-text-aliases.css` 必须存在 10 条 `--text-xs|sm|base|lg|xl|2xl|3xl|4xl|5xl|6xl → --text-*` 映射,缺任一条即红;该文件只许 Web/扩展端 import,不得并进 `tokens.css`(否则会被小程序同步复制并改坏 `text-sm`)。
- **面**:默认 HEAD、`--staged` 索引、`--worktree` 人工排查;自带 `--self-test` 44 个正反样本。
- **现读**:`TYPOGRAPHY_TOKEN=PASS (0 raw font size/weight/family/style, 37 glyph-box exemptions, 11 doc files, face=worktree)`。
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
| `pnpm --filter @ihui/design-tokens test` | 37/37 通过(新增 `typography-rn-shape.test.ts` 形状锁、`typography-css-vars.test.ts` 变量对账;18 档 + 6 档字重) |
| `pnpm --filter @ihui/shared test` | 268 文件 / 3757 用例全过(含 tabs/section-header 接线锁;字号档由 `rnType` 取,不再写死数字) |
| `pnpm --filter @ihui/web typecheck` | 0 |
| `pnpm --filter @ihui/extension typecheck` | 0 |
| `pnpm --filter @ihui/web build` | exit 0;主 CSS 实测 `.text-size-badge{font-size:var(--text-badge)}`、`.text-sm{font-size:var(--text-sm);line-height:var(--text-sm--line-height)}`、`--text-sm:var(--text-body)`、`--text-6xl:var(--text-hero-lg)` 全部生成 |
| `pnpm --filter @ihui/extension build` | exit 0;扩展 CSS 实测 `text-size-*` 与 `--text-sm:var(--text-body)` 生效 |
| `node scripts/check-typography-tokens.mjs`(HEAD) | 提交后判;索引面见下一行 |
| `node scripts/check-typography-tokens.mjs --worktree` | PASS(0 裸值,37 字形豁免,11 doc 文件) |
| `node scripts/sync-css-tokens.mjs --check` | PASS(间距 15 + 字号/字重 60 + 阴影 5 = 80 变量) |
| `node scripts/sync-miniapp-tokens.mjs --check` | PASS(app.css / style.ts 与 tokens.css 无漂移) |
| `node scripts/check-miniapp-tokens-sync.mjs --worktree` | PASS(603/603 受管档逐位同值,0 缺档) |
| `GUARDIAN_SELFTEST_ONLY=332 node scripts/guardian-runner.mjs --self-test` | PASS(1/1 门,44 样本) |
| H5 构建 `pnpm --filter @ihui/miniapp-taro build:h5` | exit 0(HEAD 隔离工作树;仅补 junction realpath include,未入仓) |
| 微信小程序构建 `pnpm --filter @ihui/miniapp-taro build:weapp` | exit 0,`app.wxss` 的 `--text-*` 变量落地 |
| H5 提现页字体实拍 | 标题 20/700、金额 24/700、正文 14/400、提交 16/600、手续费 11/400;内联样式只含 `font-size`/`line-height`/`font-weight` |

实拍证据:`docs/engineering/assets/typography-2026-11-28/font-withdraw-01-default.png`(默认态)、`font-withdraw-02-filled.png`(填写态)、`typography-measurements.json`(逐元素字号/字重/字族/内联样式)。

## 6. 边界

- **Web 已纳入,但有显式例外**:`apps/web/app`、`apps/web/src`、`packages/ui-react/src`、`apps/extension/entrypoints` 全部进 332;Tailwind 标准字号类通过 `tokens.css` 的 `--text-*` 别名收口,任意值与内联值必须落 token。PDF/PPTX/证书/分享图/导出 HTML 按 `@font-doc` 保真;品牌展示字族、外观枚举、代码编辑器字号上下限、独立错误页、iOS 输入框防缩放分别按 `@font-display|config|runtime|fallback|ios` 显式豁免,不允许用豁免盖住普通页面文字。
- **相对 em 留给内容层级**:`markdown-stream.tsx` 的 `text-[0.85em]/[1.6em]` 与 `rich-anchor-text` 的代码内联是相对父级的文档层级比例,不是页面字号绝对值;它们继承令牌根字号,门按相对单位放行。绝对 px/rpx/rem 仍一律判红。
- **字形盒不套文字档**:图标/emoji 的 26/32/36/48/56/64 不是 `TYPE_STEPS` 档位,强行套档会改变图标视觉;门按字形盒豁免并保留审计条数。
- **共享 UI spec 仍守平台无关**:`tabs-spec` / `section-header-spec` 只允许从 `@ihui/design-tokens` 取纯令牌,禁止 react / react-native / @tarojs 依赖;接线锁按 `rnType.<档>.size` 判,字号写回数字会立即判红。
- **`lineHeight` 未强制收口**:本轮只判 `fontSize` / `fontWeight` / `fontFamily` / `fontStyle`。标准 Tailwind 类保留原行高口径,`text-size-*` 只落字号;行高继续随 `rnType.<档>` 的 `lineHeight` 走,未单独设门。
- **字体类未强制收口**:`text-[length:*]` 属图标盒,保留给图标尺寸;`text-[0.85em]` 等相对内容层级按上条放行。
- **H5 字体层已实拍,但页面本体需临时解除隐藏才可见**:当前 H5 产物在 `#app` 内把 `CustomerServiceFloat` 作为页面后的同级节点挂载,Taro 自带 `.taro_page:not(:last-child){display:none}` 会隐藏页面本体。截图脚本用测试专用 `display:block!important` 展示页面,字体取值不受影响;该全局浮层的挂载位置属 H5 路由/浮层问题,不在本轮字体收口范围,未改仓。
- **提现页只覆盖默认态与填写态**:该 H5 产物的绑定卡列表未渲染,确认弹层未出现;字号/字重结论已由默认态与填写态两组证据锁定,确认/成功态待后续补拍。
