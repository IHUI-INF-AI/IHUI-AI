<!--
  © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
  Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
  [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
-->

# 控件高度统一 token 收口（2026-11-28）

## 结论

提现页按钮容器偏高的直接原因不是“主题参数整体偏大”，而是共享屏与 RN 组件各自写了第二套数值真相：

- `packages/app/src/features/withdraw/WithdrawScreen.tsx` 输入框、提交按钮：`height: 50`
- `apps/mobile-rn/src/components/BottomPops.tsx` 确认/取消按钮：`height: 48`
- 银行卡、提现方式 chip：靠 `paddingVertical: rnSpacing.sm` 撑到 38
- 全项目严格口径下还有 272 处控件样式写了裸数值，分布在 50/48/46/44/42/40/38/36/34/32/30/28/24 十三档

项目此前只有间距、字号、圆角、阴影 token，没有“控件高度”语义 token。`rnGeometry` 虽有 `tapBox=36`、`touchTarget=44`、`controlBox=32`，但按钮没有消费它。

本次把控件高度收成 **唯一一张 control-height 表**，并把共享屏、RN 壳、权限位方形按钮全部迁到该表；单行控件裸数值清零，新增门禁防回潮。

## 唯一真相源

`packages/design-tokens/src/control-height.ts`

| 档位 | 值 | 用途 |
| --- | --- | --- |
| `mini` | 24 | 分页器、极小标签；不作为独立触控目标 |
| `compact` | 32 | 小 chip、工具行按钮 |
| `regular` | 36 | 常规 chip、银行卡/提现方式、行内按钮；小程序真实命中区下限 |
| `medium` | 40 | 桌面表单、工具条中档 |
| `touch` | 44 | 主按钮、输入框、确认/取消按钮；iOS HIG / Android 无障碍最小边 |

消费入口：

```ts
import { rnControlHeight } from '@ihui/design-tokens'

// RN / 共享包 StyleSheet
height: rnControlHeight.touch

// 小程序 rpx 场景
taroControlHeight.touch // 88 rpx
```

`compact`、`regular`、`touch` 分别复用既有 `GEOMETRY_PX.controlBox/tapBox/touchTarget`，不再新造第二套几何档。

## 提现页

- 输入框：50 → `rnControlHeight.touch`（44）
- 提交按钮：50 → `rnControlHeight.touch`（44）
- 银行卡 chip：`paddingVertical: 8` 撑高 → 固定 `rnControlHeight.regular`（36）
- 提现方式 chip：同上，两枚容器同档
- 确认/取消：48 → `rnControlHeight.touch`（44）

小程序/H5 的 `TouchableOpacity` 在 rn-compat 里等同 `View`，`hitSlop` 不产生真实外扩；chip 保持 36 的真实盒子，不靠假命中区补 44。

## 全项目迁移

- 严格口径（btn/button/input/field/control/chip/cta/tab/segment/toggle/search/select/picker/switch/submit/confirm/cancel，排除 icon/avatar/image/card/item/row 等）原 272 处裸高度
- 原 272 处全部收口；另把 8 处方形/圆形按钮的宽、高一起换档，共产生 283 个 token 消费点、143 个文件
- 数值映射：24→mini；28/30/32→compact；34/36/38→regular；40/42→medium；44/46/48/50→touch
- 迁移后单行控件裸 `height` 为 0；随后门禁补上 `minHeight` 判据，又清掉 23 处（16 个文件），现读单行控件 `height`/`minHeight` 裸数值均为 0

不纳入控件高度口径、保留原尺寸的 9 处：

- 多行输入/富文本：`fieldInputMulti=88`、`inputMultiline=120`、`contentInput=220`、`summaryInput=78`、`descInput=176`
- 取色盘：`pickerBox=100`
- 开关轨道：`toggleBox=20`
- 图片按钮：`withdrawBtn=23`、`withdrawBtnImg=23`（60×23 位图，改高会拉伸素材）

这些高度由内容行数、图形比例或素材比例决定，不能被 24/32/36/40/44 五档硬套；门禁按控件 key 与块内容（`maxHeight` / `textAlignVertical` / `numberOfLines`）双重显式排除，不做“一刀切”。

## 门禁

`scripts/check-control-height-tokens.mjs`，命令：

```bash
pnpm check:control-height
```

判定：

- 扫 `packages/app/src`、`apps/mobile-rn/src`、`packages/ui-native/src`
- 控件 key 的 style 块里出现 `height` / `minHeight` 裸数值即失败
- 多行输入（含 `maxHeight` / `textAlignVertical` / `numberOfLines`）、富文本、取色盘、开关轨道、图片按钮按显式规则豁免
- 门体自带 `--self-test`（8 个正反样本），满足 guardian 单门直跑预检
- 已接入 `guardian-runner`：pre-commit 面 `331`、push 面 `331p`（blocking），应急变量 `HUSKY_SKIP_CONTROL_HEIGHT`
- 当前结果：`CONTROL_HEIGHT_TOKEN=PASS (0 raw numeric control heights)`

## 验证状态

- 设计令牌包已重建，`dist/index.js` / `dist/index.d.ts` 已导出 `CONTROL_HEIGHT`、`rnControlHeight`、`taroControlHeight`；`@ihui/design-tokens` typecheck 0
- 143 个改动文件的 TypeScript 语法解析 0 错误；`@ihui/rn-app`、`@ihui/miniapp-taro` typecheck 均 0（`@ihui/mobile-rn` 仍被仓库既有 `expo-camera` 缺依赖与 `expo-media-library` 源类型错误挡住，与本次改动无关）
- 控件高度门禁 PASS
- 门禁二次收口：原脚本只匹配小写 `height`，漏掉 23 处 `minHeight` 裸数值（28/32/36/40/42/44/46/48），已按同一张表迁到 `rnControlHeight.*`；同时把「有 `maxHeight`/`textAlignVertical` 的自增高输入」纳入豁免，不再把多行输入当单行控件误判
- H5 实拍复验（`node scripts/verify-control-height-h5.mjs`，390×844 @2x，真实 Playwright 点击 + 后端信封 mock）：
  - 输入框 `44`、主提交按钮 `44`
  - 银行卡 chip `36`、提现方式 chip `36`
  - 确认弹层「确认 / 取消」均 `44`
  - `readOnly` 历史提现卡出现次数 0
  - 提现请求体 `{"amount":2000,"accountType":"bank","bankCardId":"bc_h5_second"}`
  - 截图见 `docs/engineering/assets/control-height-2026-11-28/`（默认态 / 确认弹层 / 成功态）
- weapp 重建通过：主包 `1,860,352 B / 2,097,152 B`，余量 `236,800 B`；`dist/` 已恢复为小程序产物（H5 验证构建曾临时占用同名目录）
<!-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠ -->
