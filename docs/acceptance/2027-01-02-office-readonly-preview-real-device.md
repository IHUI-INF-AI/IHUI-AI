<!-- ai-super-app-acceptance:v1 -->
# 交付报告：RN 办公只读预览真机验收 —— 周报.docx / 项目路演.pptx / 预算表验收.xlsx（JLG-AN00 真机实测）

- 日期：2027-01-02
- 接续：`docs/acceptance/2027-01-01-office-readonly-preview-mobile.md`（模拟器版验收）；本轮为真机复验
- 任务：12 项收尾清单第 12 项「安卓真机验收与收尾」——在真机 JLG-AN00 上复验 RN 办公只读预览（DOCX/PPTX/XLSX 缩放·翻页·查找·全屏·缩放记忆·编辑入口）
- 变更范围：本报告 + 18 张真机实测截图资产（docs/acceptance/assets/）；被验代码为已在 origin/main 的 RN 只读预览层与共享缩放规则，验证所用安装包为官方 android-nightly CI 产物（1.50.1 / 1.50.4 / 1.51.0）
- 是否新增用户可见页面或功能：否（本轮是为既有只读预览能力补真机实测验收证据）

## 验证证据

- 真机与连接：荣耀 JLG-AN00（720×1612，density 320），经开发机 USB adb（serial 4RV9K25320005106）连接；由 SSH 反向隧道从办公机驱动 adb，截图全部取自 `adb exec-out screencap -p`。
- 被测包：官方 CI 构建（GitHub Release `android-nightly` 资产，sha256 与 android-version.json 对账一致）覆盖安装；验收期间其他会话连续发版，真机依次升到 1.50.1 → 1.50.4 → 1.50.5 → 1.51.0。DOCX 项在 **1.50.4** 上验，PPTX/XLSX 项在 **1.51.0** 上验（1.50.1 上另测过「＋」→110%）。
- DOCX 纸面（1.50.4）：`周报.docx` 只读预览为 A4 白纸悬浮 + 灰阶画布 + 页边距保留，底部缩放条 `− 100% ＋ | 整页 适宽 1:1`（截图 01）。
- 缩放预设（1.50.4）：「1:1」→177%（02）、「整页」→100%（03）、「适宽」→100%（04）。
- 缩放边界（1.50.4）：连点「−」夹在下限 40%（05），连点「＋」夹在上限 200%（06）。
- 按文件记忆（1.50.4）：调到 200% 后退出重进仍是 200%；`am force-stop` 强杀进程重开、进工作区再开 `周报.docx` 仍恢复 200%（07）。
- 预览内查找（1.50.4）：打开查找输入 IHUI → 计数 1/2、正文两处黄底高亮（08）；点「下一条」→ 2/2 并滚动定位到第二处（09）。
- 全屏阅读（1.50.4）：点「全屏」→ 顶部大标题/版本历史收起、显示「退出全屏」（10）；点「退出全屏」恢复（11）。
- PPTX（1.51.0）：`项目路演.pptx` 4 页，底部「上一页 1/4 下一页」；点「下一页」→ 2/4「问题与机会」（13）→ 3/4「解决方案」（14）；点「跳页」输入 4 → 跳转 → 4/4「下一步计划」（15）；「上一页」→ 3/4（14）。
- XLSX（1.51.0）：`预算表验收.xlsx` 正常渲染（绿表头 + 合计行 194000/162100/31900），缩放条同款（16）；「1:1」→143%（17）；点「编辑」照常进入原电子表格编辑页（「电子表格 · 1 张工作表」、保存按钮原样，18）。
- 已知限制：双指捏合手势未在真机模拟（按钮/预设路径全验；换算公式已抽到 shared pinchOfficePreviewZoom 并有单测覆盖，见提交 f39c9a753e）；验收过程中手机多次被拔出 USB/切走，最后统一在 1.51.0 上复验完成。

## 实测截图（docs/acceptance/assets/）

| 文件 | 画面 | 说明 |
| --- | --- | --- |
| `docs/acceptance/assets/2027-01-02-office-preview-phone-01-docx-a4.png` | DOCX 只读预览（100%） | A4 白纸悬浮 + 灰阶画布 + 页边距 + 缩放条 |
| `docs/acceptance/assets/2027-01-02-office-preview-phone-02-docx-1to1-177.png` | DOCX 点「1:1」 | 比例变 177% |
| `docs/acceptance/assets/2027-01-02-office-preview-phone-03-docx-fitpage-100.png` | DOCX 点「整页」 | 回到 100%，整页可见 |
| `docs/acceptance/assets/2027-01-02-office-preview-phone-04-docx-fitwidth-100.png` | DOCX 点「适宽」 | 100% |
| `docs/acceptance/assets/2027-01-02-office-preview-phone-05-docx-min-40.png` | DOCX 缩放下限 | 连点「−」夹在 40% |
| `docs/acceptance/assets/2027-01-02-office-preview-phone-06-docx-max-200.png` | DOCX 缩放上限 | 连点「＋」夹在 200% |
| `docs/acceptance/assets/2027-01-02-office-preview-phone-07-docx-memory-after-kill-200.png` | 强杀重开后的缩放记忆 | 仍恢复 200% |
| `docs/acceptance/assets/2027-01-02-office-preview-phone-08-docx-find-1of2.png` | 预览内查找 | 输入 IHUI → 1/2，两处黄底高亮 |
| `docs/acceptance/assets/2027-01-02-office-preview-phone-09-docx-find-2of2.png` | 查找下一条 | 2/2，滚动定位到第二处 |
| `docs/acceptance/assets/2027-01-02-office-preview-phone-10-docx-fullscreen.png` | 全屏阅读 | 头部收起，显示「退出全屏」 |
| `docs/acceptance/assets/2027-01-02-office-preview-phone-11-docx-exit-fullscreen.png` | 退出全屏 | 恢复原标题栏布局 |
| `docs/acceptance/assets/2027-01-02-office-preview-phone-12-pptx-1of4.png` | PPTX 只读预览 1/4 | 封面页 + 「上一页 1/4 下一页」 |
| `docs/acceptance/assets/2027-01-02-office-preview-phone-13-pptx-2of4.png` | PPTX 下一页 2/4 | 「问题与机会」 |
| `docs/acceptance/assets/2027-01-02-office-preview-phone-14-pptx-3of4.png` | PPTX 3/4 | 「解决方案」（上一页回退后） |
| `docs/acceptance/assets/2027-01-02-office-preview-phone-15-pptx-jump-4of4.png` | PPTX 跳页 4/4 | 跳页输入 4 后到「下一步计划」 |
| `docs/acceptance/assets/2027-01-02-office-preview-phone-16-xlsx-preview.png` | XLSX 只读预览 | 绿表头 + 合计行 + 缩放条 |
| `docs/acceptance/assets/2027-01-02-office-preview-phone-17-xlsx-1to1-143.png` | XLSX 点「1:1」 | 比例变 143% |
| `docs/acceptance/assets/2027-01-02-office-preview-phone-18-xlsx-edit-entry.png` | 点「编辑」进原编辑页 | 电子表格编辑页正常（保存等原样） |

## AI 增量

不适用：本次只补移动端只读预览的真机实测验收证据与报告，未新增任何用户可见功能、页面或智能体可调能力，不涉及 AI 增量五问。

## 后续工作

- 双指捏合缩放未能在真机自动化中模拟（需真实手指），按钮/预设路径已全验；捏合换算已由 pinchOfficePreviewZoom 单测兜底（7 个断言，f39c9a753e）。
- 真机验收期间版本迭代较快（1.50.1→1.51.0），后续版本如需再确认，可按本报告清单复跑。
