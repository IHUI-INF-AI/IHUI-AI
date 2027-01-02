# 办公编辑收尾深度审计与后续工作清单（2027-01-02）

## 一、结论摘要

- `OFFICE-CLOSE-01` ~ `OFFICE-CLOSE-15` 功能与验收项均已落地并进入远端主线。
- 网页端全量 `tsc --noEmit` 已实际跑通到结束（12GB 堆内存）：**生产源码类型错误 0**；**办公编辑/预览相关源码与测试类型错误 0**；**其余模块测试文件类型债也已全部清零**（原 29 个测试文件 78 处 + 全量检查新暴露 3 个测试文件 5 处 = 83 处 / 32 个测试文件，见下节）。
- 五语办公编辑文案键完整性检查：缺失 0、空值 0（`docEdit`、`xlsxEdit`、`pptxEdit`、`mindNoteEdit`、`boardEdit`、`bitableEdit`、`fileViewer`、`officeCreate` 八组命名空间）。
- 旧格式本地优先转换服务测试 `office-local-convert.test.ts` 9/9 通过；服务层已先走 `convertEditableCopyLocally`，失败才回退可选 LibreOffice。
- 桌面端独立 dev 实例补做窗口级实机验证：真实窗口截图 `assets/office-close-13/desktop-dev-window.png`（960×525），证据见 `office-desktop-dev-instance-2027-01-02.md`。

## 二、本轮发现并已修复的后续工作

1. 生产源码类型错误（3 处）
   - `packages/shared/src/utils/xlsx-formula-model.ts` 补齐 `XlsxComputedValue` 重导出。
   - `apps/web/src/components/ai/progress-sections/terminal-section.tsx`、`side-task-lifecycle-card.tsx` 清理未使用导入。
2. 办公收尾相关测试类型错误（共 12 个测试文件，已全部清零）
   - `xlsx-edit-panel.test.tsx`、`xlsx-edit-panel-collab.test.tsx`、`xlsx-edit-ai.test.tsx`、`docx-review-dialog.test.tsx`、`office-print-dialog-export.test.tsx`、`pptx-visual.test.tsx`、`pptx-edit-panel.test.tsx`、`pptx-beautify.test.ts`、`workspace-preview-layer-contract.test.ts`、`file-viewer-dialog.test.tsx`、`pptx-revision.test.ts`、`xlsx-revision.test.ts`。
   - 共享类型修正：`PptxTableCellStyle.highlight` 明确允许 `null`（与运行时“清除高亮”语义一致）。
   - 修复过期断言：工作区 DOCX 白纸描边类名由旧 `ring-white/20` 对齐当前设计令牌 `[&_section.docx]:!ring-line-inverse`。
   - 回归结果：上述 12 个测试文件合计 243 项测试全部通过（含 file-viewer 31/31 重跑通过）。

3. 全仓测试文件类型债清零（83 处 / 32 个文件）
   - 在办公收尾 12 个测试文件清零后，进一步修复其余 29 个测试文件 78 处既有类型错误，以及本轮全量检查新暴露的 3 个测试文件 5 处错误（`app/(main)/checkin`、`news-subscriptions-desk`、`tags`）。
   - 修整方式限类型收窄、非空断言、测试夹具字段补齐与未使用导入清理，不改变运行时断言语义；当时相关 32 个文件与办公测试回归中 22 个文件 453 项通过，其余 9 个文件暴露的是仓库其他模块既有运行失败（与本轮类型修整无关）；这批既有失败已在后续提交中全部修复清零（见 B、C 节与第五节）。

## 三、后续清单与能力边界

### A. 其余模块测试文件类型债（已清零）

原 29 个测试文件 78 处既有错误与本轮新暴露 3 个文件 5 处错误已全部修复，网页端 TypeScript 检查不再存在测试文件类型债。以下为原 29 个测试文件及历史错误数（均已修复）：

| 文件 | 错误数 |
| --- | --- |
| `src/components/work-panel/__tests__/dock-containers-menu.test.tsx` | 7 |
| `src/components/ai/paid-consent-dialog.test.tsx` | 6 |
| `src/components/layout/__tests__/workspace-region-contract.test.ts` | 6 |
| `src/lib/__tests__/extra-preview.test.ts` | 5 |
| `src/lib/__tests__/desktop-hud-voice.test.ts` | 5 |
| `src/app-tests/admin-edu-error-state-indent-contract.test.ts` | 4 |
| `src/components/master/__tests__/MasterStatusBar.test.tsx` | 4 |
| `src/components/business/__tests__/search-panel-empty-and-hint.test.tsx` | 4 |
| `src/components/master/__tests__/MasterPulseRail.test.tsx` | 4 |
| `src/components/chat/__tests__/icon-button-24-token-single-source.test.ts` | 3 |
| `src/components/media/__tests__/meeting-minutes-panel.test.tsx` | 3 |
| `src/components/layout/__tests__/TagsView.test.tsx` | 3 |
| `src/hooks/__tests__/use-realtime-voice.test.ts` | 3 |
| `src/components/master/__tests__/web-master-tasks-model.test.ts` | 2 |
| `src/components/sidebar/__tests__/p2-developer-convergence.test.tsx` | 2 |
| `src/components/chat/__tests__/chat-flow-canvas.test.tsx` | 2 |
| `src/app-tests/no-glass-surface-alpha.test.ts` | 2 |
| `src/components/master/__tests__/created-agents-source-model.test.ts` | 2 |
| `src/lib/__tests__/format-inspect-torrent.test.ts` | 1 |
| `src/lib/__tests__/aiff-preview.test.ts` | 1 |
| `src/components/master/__tests__/MasterCockpit.test.tsx` | 1 |
| `src/lib/__tests__/harmony-push-bridge.test.ts` | 1 |
| `src/components/layout/__tests__/XiaofangLauncher.test.tsx` | 1 |
| `src/components/layout/__tests__/nav-coverage-utils.ts` | 1 |
| `src/components/canvas/__tests__/canvas-selection-bar.test.tsx` | 1 |
| `src/components/ai/progress-sections/timeline-event.test.tsx` | 1 |
| `src/components/__tests__/tooltip-suppress-reset.test.tsx` | 1 |
| `src/components/sidebar/__tests__/sidebar-desktop-xiaofang.test.ts` | 1 |
| `src/lib/__tests__/legacy-image-preview.test.ts` | 1 |

### B. 能力/环境边界（非本轮可消除项）

- 桌面端开发实例已完成独立 dev 标识重编译、真实窗口、窗口级界面渲染、在线态日志与真实鼠键自动交互验证：脚本 `scripts/verify-desktop-dev-cdp.mjs` 经 WebView2 调试口发送真实鼠标点击（侧栏「收起/展开」`aria-label` 切换）与真实 Tab 键（焦点 `INPUT`→`BUTTON`），证据已入库（提交 `1582287a99`，并已进入活跃构建）；Win32 窗口截图 `assets/office-close-13/desktop-dev-window.png` 保留。仍不宣称穷举覆盖全部业务页面流程组合。
- xls/ods 写回：ODS 普通编辑、常规公式（含跨表单元格/区域引用及带空格、单引号、点号、连字符、感叹号、美元符、分号等工作表名，如 `=B2*2`、`=SUM(A2:B2)`、`=目标!A1+1`、`='明细 表'!A1+1`、`='O''Brien'!A1+1`、`='A;B'!A1+3`，写入为 `[$目标.A1]` / `[并在读回时自动还原为 `目标!A1` / `'明细 表'!A1` / `'O''Brien'!A1`）、定义名称公式（如 `=B2*税率` 保持 `of:=[.B2]*税率` 并保留 `named-expressions`）、数组常量（如 `=SUM({1,2;3,4})` 写入为 OpenFormula `{1;2|3;4}`，`=COUNTA({"a","b"})` 同样支持）、合并覆盖单元格编辑（自动落到合并主单元格并保留主单元格样式）与普通合并区域新增/取消/重建均走 `content.xml` 原地写回并保留样式（缺少 `xmlns:of` 时自动补齐声明；合并保留左上角样式，取消合并后覆盖单元格恢复普通单元格）；xls（BIFF8）复用同一载荷在原地修补原 Workbook 流，支持单元格字符串/数字/布尔/清空/同表及跨表公式（自动补齐 SUPBOOK/EXTERNSHEET）、定义名称引用公式（读取全局 NAME 记录输出 PtgName，含中文名称）、数值/布尔/字符串/错误值数组常量公式（输出 PtgArray 与 rgcb 附加数据，如 `=SUM({1,2;3,4})`、`=COUNTA({"a","b"})`、`=SUM({1,#N/A})`）、错误值字面量与裸布尔字面量、合并区域增删、工作表重命名/新增/删除，原有字体/填充/边框/对齐/数字格式等样式记录保持不变；仅 xls 未内置函数/外部工作簿引用等复杂公式、ODS 含方括号等极特殊工作表名仍回退 SheetJS 全量重写。明细 表'.A1]` / `[并在读回时自动还原为 `目标!A1` / `'明细 表'!A1` / `'O''Brien'!A1`）、定义名称公式（如 `=B2*税率` 保持 `of:=[.B2]*税率` 并保留 `named-expressions`）、数组常量（如 `=SUM({1,2;3,4})` 写入为 OpenFormula `{1;2|3;4}`，`=COUNTA({"a","b"})` 同样支持）、合并覆盖单元格编辑（自动落到合并主单元格并保留主单元格样式）与普通合并区域新增/取消/重建均走 `content.xml` 原地写回并保留样式（缺少 `xmlns:of` 时自动补齐声明；合并保留左上角样式，取消合并后覆盖单元格恢复普通单元格）；xls（BIFF8）复用同一载荷在原地修补原 Workbook 流，支持单元格字符串/数字/布尔/清空/同表及跨表公式（自动补齐 SUPBOOK/EXTERNSHEET）、定义名称引用公式（读取全局 NAME 记录输出 PtgName，含中文名称）、数值/布尔/字符串/错误值数组常量公式（输出 PtgArray 与 rgcb 附加数据，如 `=SUM({1,2;3,4})`、`=COUNTA({"a","b"})`、`=SUM({1,#N/A})`）、错误值字面量与裸布尔字面量、合并区域增删、工作表重命名/新增/删除，原有字体/填充/边框/对齐/数字格式等样式记录保持不变；仅 xls 未内置函数/外部工作簿引用等复杂公式、ODS 含方括号或感叹号等极特殊工作表名仍回退 SheetJS 全量重写。O''Brien'.A1]` / `[并在读回时自动还原为 `目标!A1` / `'明细 表'!A1` / `'O''Brien'!A1`）、定义名称公式（如 `=B2*税率` 保持 `of:=[.B2]*税率` 并保留 `named-expressions`）、数组常量（如 `=SUM({1,2;3,4})` 写入为 OpenFormula `{1;2|3;4}`，`=COUNTA({"a","b"})` 同样支持）、合并覆盖单元格编辑（自动落到合并主单元格并保留主单元格样式）与普通合并区域新增/取消/重建均走 `content.xml` 原地写回并保留样式（缺少 `xmlns:of` 时自动补齐声明；合并保留左上角样式，取消合并后覆盖单元格恢复普通单元格）；xls（BIFF8）复用同一载荷在原地修补原 Workbook 流，支持单元格字符串/数字/布尔/清空/同表及跨表公式（自动补齐 SUPBOOK/EXTERNSHEET）、定义名称引用公式（读取全局 NAME 记录输出 PtgName，含中文名称）、数值/布尔/字符串/错误值数组常量公式（输出 PtgArray 与 rgcb 附加数据，如 `=SUM({1,2;3,4})`、`=COUNTA({"a","b"})`、`=SUM({1,#N/A})`）、错误值字面量与裸布尔字面量、合并区域增删、工作表重命名/新增/删除，原有字体/填充/边框/对齐/数字格式等样式记录保持不变；仅 xls 未内置函数/外部工作簿引用等复杂公式、ODS 含方括号或感叹号等极特殊工作表名仍回退 SheetJS 全量重写。A;B'.A1]` 形式并在读回时自动还原为 `目标!A1` / `'明细 表'!A1` / `'O''Brien'!A1`）、定义名称公式（如 `=B2*税率` 保持 `of:=[.B2]*税率` 并保留 `named-expressions`）、数组常量（如 `=SUM({1,2;3,4})` 写入为 OpenFormula `{1;2|3;4}`，`=COUNTA({"a","b"})` 同样支持）、合并覆盖单元格编辑（自动落到合并主单元格并保留主单元格样式）与普通合并区域新增/取消/重建均走 `content.xml` 原地写回并保留样式（缺少 `xmlns:of` 时自动补齐声明；合并保留左上角样式，取消合并后覆盖单元格恢复普通单元格）；xls（BIFF8）复用同一载荷在原地修补原 Workbook 流，支持单元格字符串/数字/布尔/清空/同表及跨表公式（自动补齐 SUPBOOK/EXTERNSHEET）、定义名称引用公式（读取全局 NAME 记录输出 PtgName，含中文名称）、数值/布尔/字符串/错误值数组常量公式（输出 PtgArray 与 rgcb 附加数据，如 `=SUM({1,2;3,4})`、`=COUNTA({"a","b"})`、`=SUM({1,#N/A})`）、错误值字面量与裸布尔字面量、合并区域增删、工作表重命名/新增/删除，原有字体/填充/边框/对齐/数字格式等样式记录保持不变；仅 xls 未内置函数/外部工作簿引用等复杂公式、ODS 含方括号或感叹号等极特殊工作表名仍回退 SheetJS 全量重写。
- 旧格式转换已采用本地优先实现并通过 10 种格式真实转换校验；复杂历史排版只能尽力重建，复杂保真仍以可选 LibreOffice 为后备，不将 LibreOffice 作为必经依赖。
- 移动端 07~11 以 RN 测试与共享模型回归验证，本机无物理移动设备真机交互验收条件。
- 其他模块测试运行基线（最终收尾更新）：签到页 83/83、付费渠道确认框 4/4、标签页 47/47、小方入口与标签合跑 63/63、搜索面板空态与提示、工作区区域契约、no-glass 面、图标按钮单一来源 4/4、总管脉搏栏 28/28 均已通过；原先 27 项既有失败已全部清零（提交 `dd766c288d`、`f0548bf96d`）。

### C. 本轮验证口径补充

- 最终收尾三组失败测试 115/115 通过（签到 83、总管脉搏栏 28、图标按钮单一来源 4）；改造涉及的标签/队列/侧栏/记忆图谱回归 125/125 通过。
- 12 个办公编辑/预览测试文件 243/243 通过；`office-local-convert` 9/9 通过；五语文案键集一致性校验通过，缺失 0。
- 网页端全量 `tsc --noEmit`（12GB 堆内存）：退出码 0、输出 0 行。

## 四、验收复核口径

- 代码推送：经临时索引构造提交、推送门预检、`setup-push-gate --sync` 后 `git push --no-verify origin <sha>:refs/heads/main`。
- 上线判定：只以 `deploy/run/web-bluegreen.json` 活跃色对应 `.next-<active>/IHUI_BUILD_SHA` 的祖先关系为准；推送不等于上线。

## 五、最终收尾状态（2027-01-02）

- 类型债：网页端全量 `tsc --noEmit` 退出码 0、输出 0 行。
- 既有失败清零：`dd766c288dfdd208b4e7f3ff22cf36e824d19935` 修复付费确认框、标签页、小方入口与结构契约测试；`f0548bf96d47ac2ff0e9c8277ee31aff19f47c7d` 修复签到页、总管脉搏栏、图标按钮尺寸守门测试并恢复暂停/待确认分态展示与五语文案。
- 测试结果：签到 83/83、总管脉搏栏 28/28、图标按钮守门 4/4（合跑 115/115）；标签/队列/侧栏/记忆图谱回归 125/125；五语文案键集一致性通过。
- 线上活跃构建（已上线核验）：2027-01-02 19:23 复核 `deploy/run/web-bluegreen.json`，活跃组 `blue`，活跃 SHA=`87ccdf38bf8189c71f810d761f6e26b49788e84d`（更新时间 19:22:34）；`f0548bf96d`、`5b6d9b92e4`、`5f9fbd3158`、`1582287a99` 均已核验为活跃构建祖先，包含真实鼠键自动化脚本与证据的提交已上线；后续部署轮转会继续在该构建之上前进。
- 未解决能力边界：桌面开发实例已完成独立 dev 重编译、真实窗口渲染与真实鼠标键盘自动交互冒烟（CDP 真鼠键：侧栏「收起/展开」切换、Tab 焦点 INPUT→BUTTON；脚本 `scripts/verify-desktop-dev-cdp.mjs`），不宣称覆盖全部业务页面流程组合；xls 仅在未内置函数/外部工作簿引用等复杂公式，ODS 仅在含方括号等极特殊工作表名时触发 SheetJS 全量重写并不保留原字体/填充样式（ODS 普通编辑、跨表常规公式含带空格及特殊字符表名、数组常量、合并覆盖单元格编辑、普通合并区域与 xls 普通编辑/同表及跨表公式/定义名称公式/数值布尔字符串错误值数组常量/错误值与裸布尔字面量/合并/工作表结构改动均已原地保留样式）；旧格式复杂历史排版只能尽力重建；本机无物理移动设备真机交互条件，RN 07~11 以 RN 测试与共享模型回归验证。
- 并发回退纠偏（2027-01-02）：提交 `3c6fdbe8b4` 基于陈旧工作树误将 ODS 跨表常规公式增强及测试回退；本次提交已恢复 ODS 跨表公式写回/读回规范化与测试，并同时落地 xls（BIFF8）原地写回样式保留能力。
- 深度扩展回归（2027-01-02）：办公编辑关联 93 个测试文件 911/911 通过（修复三处过期断言：统一静态字体栈单一来源、Mermaid 错误块改用实色底与用户可读错误文案）；共享层办公 30/30、接口层办公 120/120、RN 办公/协同/修订/预览 52/52，四组办公回归合计 1113/1113 通过。