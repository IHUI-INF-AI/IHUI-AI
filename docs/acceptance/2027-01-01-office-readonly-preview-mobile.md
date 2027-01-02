<!-- ai-super-app-acceptance:v1 -->
# 交付报告：RN 办公只读预览验收 —— DOCX/PPTX/XLSX 缩放·翻页·查找·全屏（Android 15 模拟器实测）

- 日期：2027-01-01
- 任务：现场修复（12 项收尾清单第 12 项「安卓真机验收与收尾」；本轮在开发机 Android 15 模拟器 emulator-5554 验收；真机 JLG-AN00 复验已于 2027-01-02 补齐，见 docs/acceptance/2027-01-02-office-readonly-preview-real-device.md）
- 变更范围：本报告 + 12 张实测截图资产（docs/acceptance/assets/）；被验代码为本日已落 origin/main 的 RN 只读预览层、共享缩放规则与预览入口修复（提交 b9c364eced / 9ee21cd75a / 207902d1fe）
- 是否新增用户可见页面或功能：否（本轮是给既有只读预览能力补验收证据）

## 验证证据

- 验收环境：开发机 Android 15 模拟器 `emulator-5554`（sdk_gphone64_x86_64，1080×2340），App `zh.ai.sq` 1.49.2 + 本日修复的 JS bundle 补丁 v4（含 207902d1fe 预览入口、9ee21cd75a 查找索引/memo 优化）；截图全部取自 `adb exec-out screencap -p`。
- 预览入口：工作区「办公 P10 验收工作区」9 个文件列表中，`周报.docx` / `项目路演.pptx` / `预算表验收.xlsx` / `预算表.xlsx` 等文件行都出现「Preview」按钮（修复前只有 imind/iboard/ibase），点 Preview 进入只读预览。
- DOCX 纸面：`周报.docx` 只读预览为 A4 白纸悬浮 + 灰阶画布 + 页边距保留；底部缩放条为 `− 100% ＋ | 整页 适宽 1:1`，底部手势条不压内容。
- 缩放：点「＋」100%→110%；「整页」=100%、「适宽」=100%、「1:1」=154%（RN 自然尺寸为 pt，故 1:1 大于适宽）；连点「−」夹在 40%，连点「＋」夹在 200%（XLSX 上同样读到 200% 与 40% 两端边界）。
- 按文件记忆：调到 40% 后关闭进程、设备重启后再开 `周报.docx`，仍显示 40%（AsyncStorage 键与 Web 同一规则 `ihui:file-viewer:docx-zoom:<fileKey>`）。
- 查找：打开查找输入 `IHUI` → 计数 1/2，正文两处黄底高亮；点「下一条」→ 2/2 并定位到第二处。
- 全屏：点「全屏」→ 顶部大标题/版本历史收起，显示「退出全屏」；点「退出全屏」恢复原标题栏；状态栏与底部安全区均不压正文。
- PPTX：`项目路演.pptx` 共 4 页，缩放条左侧出现「上一页 1/4 下一页」；点「下一页」→ 2/4（问题与机会）；点「跳页」输入 3 → 跳转 → 3/4（解决方案）；缩放条与 DOCX 同款。
- XLSX：`预算表验收.xlsx` 正常渲染（绿表头 + 合计行）；缩放条同款，预设 整页=100%、1:1=124%、适宽=100%；从只读预览点「编辑」照常进入原电子表格编辑页（保存等能力原样，未被改动）。
- 单测（前序轮次已跑）：`apps/mobile-rn` 三套 33/33 通过（office-readonly-preview / office-preview-core / office-file-preview-pptx-flow）、`packages/app` 预览入口 3 例 + editable-copy 6 例 9/9 通过、tsc 0 错。
- 已知限制：本轮在模拟器上验收（真机 JLG-AN00 已于 2027-01-02 补验，见 docs/acceptance/2027-01-02-office-readonly-preview-real-device.md）；双指捏合手势未在模拟器上模拟（按钮/预设路径全验）。

## 实测截图（docs/acceptance/assets/）

| 文件 | 画面 | 说明 |
| --- | --- | --- |
| `docs/acceptance/assets/2027-01-01-office-preview-01-docx-a4.png` | DOCX 只读预览（100%） | A4 白纸悬浮 + 灰阶画布 + 底部缩放条 |
| `docs/acceptance/assets/2027-01-01-office-preview-02-docx-zoom-110.png` | DOCX 放大后 | 点「＋」后 110%，纸面等比放大可横向滚动 |
| `docs/acceptance/assets/2027-01-01-office-preview-03-docx-reopen-40pct.png` | 重启后重开 DOCX | 缩放记忆生效：仍是 40% |
| `docs/acceptance/assets/2027-01-01-office-preview-04-docx-find-1of2.png` | 预览内查找 | 输入 IHUI → 1/2，两处黄底高亮 |
| `docs/acceptance/assets/2027-01-01-office-preview-05-docx-find-next-2of2.png` | 查找下一条 | 2/2，第二处高亮激活 |
| `docs/acceptance/assets/2027-01-01-office-preview-06-docx-fullscreen.png` | 全屏阅读 | 头部收起，显示「退出全屏」 |
| `docs/acceptance/assets/2027-01-01-office-preview-07-docx-exit-fullscreen.png` | 退出全屏 | 恢复原标题栏布局 |
| `docs/acceptance/assets/2027-01-01-office-preview-08-pptx-1of4.png` | PPTX 只读预览 1/4 | 页码导航「上一页 1/4 下一页」+ 缩放条 |
| `docs/acceptance/assets/2027-01-01-office-preview-09-pptx-page2of4.png` | PPTX 下一页 2/4 | 「问题与机会」页 |
| `docs/acceptance/assets/2027-01-01-office-preview-10-pptx-jump-3of4.png` | PPTX 跳页 3/4 | 跳页输入 3 后到「解决方案」页 |
| `docs/acceptance/assets/2027-01-01-office-preview-11-xlsx-preview.png` | XLSX 只读预览 | 表格正常渲染 + 缩放条 |
| `docs/acceptance/assets/2027-01-01-office-preview-12-xlsx-edit-entry.png` | 点「编辑」进原编辑页 | 电子表格编辑页正常（保存等原样） |

## AI 增量

不适用：本次只补移动端只读预览的实测验收证据与报告，未新增任何用户可见功能、页面或智能体可调能力，不涉及 AI 增量五问。

## 后续工作

- 真机（JLG-AN00）已可连（开发机 USB adb），2027-01-02 已按同一清单完成真机复验并出报告（docs/acceptance/2027-01-02-office-readonly-preview-real-device.md）。
- 官方 1.49.3 整包 bundle 里预览入口仍是旧正则（`\.(imind|iboard|ibase)$`），下次发版需带上 207902d1fe；当前验证用的是基于 1.49.2 的补丁包。
