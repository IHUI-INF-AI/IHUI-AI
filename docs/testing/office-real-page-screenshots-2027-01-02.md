# 办公编辑六类真实页面多视口截图验收（2027-01-02）

## 验收环境

- 对应任务：`OFFICE-CLOSE-14`（真机/实机验收与真实页面截图）。
- 浏览器：豆包内置浏览器（不新开 Chrome / 不启动 Playwright / Chromium 测试内核），管理员会话。
- 真实入口：`https://fast.aizhs.top:8443/workspace/585948a4-1478-40e3-918e-f67d87bdbebd`（工作区「办公 P10 验收工作区」），通过工作区文件列表进入统一文件预览/编辑栈，不经过任何临时页或模拟页。
- 样本与入口：
  - Word：`周报.docx`（工作区原有文件，进入「编辑文档」）
  - Excel：`预算表验收.xlsx`（工作区原有文件，进入「编辑表格」）
  - PPT：`项目路演.pptx`（工作区原有文件，进入「编辑演示文稿」）
  - 多维表格：`生产验收多维表格P10.ibase`（工作区原有文件，进入「编辑多维表格」）
  - 思维笔记：`办公收尾验收思维笔记.imind`（在该验收工作区通过「新建 → 思维笔记」创建，录入并保存 3 个节点）
  - 画板：`办公收尾验收画板.iboard`（在该验收工作区通过「新建 → 画板」创建，添加便签/矩形/文本元素并保存）
- 视口：
  - 窄窗口：`551×538`（豆包内置浏览器默认侧栏宽度），直接原样保存，宽度 551 ≤ 960。
  - `1366×768`：真实视口 `1366×768` 截图后等比缩放到宽度 `960`（`960×540`）。
  - `1920×1080`：真实视口 `1920×1080` 截图后等比缩放到宽度 `960`（`960×540`）。

## 截图清单（全部为真实页面，宽度均 ≤ 960）

| 编辑页 | 窄窗口 551×538 | 1366×768（输出 960×540） | 1920×1080（输出 960×540） |
| --- | --- | --- | --- |
| Word | `assets/office-close-14/word-narrow.png` | `assets/office-close-14/word-1366x768.png` | `assets/office-close-14/word-1920x1080.png` |
| Excel | `assets/office-close-14/excel-narrow.png` | `assets/office-close-14/excel-1366x768.png` | `assets/office-close-14/excel-1920x1080.png` |
| PPT | `assets/office-close-14/ppt-narrow.png` | `assets/office-close-14/ppt-1366x768.png` | `assets/office-close-14/ppt-1920x1080.png` |
| 多维表格 | `assets/office-close-14/bitable-narrow.png` | `assets/office-close-14/bitable-1366x768.png` | `assets/office-close-14/bitable-1920x1080.png` |
| 思维笔记 | `assets/office-close-14/mindnote-narrow.png` | `assets/office-close-14/mindnote-1366x768.png` | `assets/office-close-14/mindnote-1920x1080.png` |
| 画板 | `assets/office-close-14/board-narrow.png` | `assets/office-close-14/board-1366x768.png` | `assets/office-close-14/board-1920x1080.png` |

## 画面核验要点

- Word：编辑工具栏、页面设置与页眉页脚面板、正文「工作周报」均可见。
- Excel：编辑工具栏、公式栏、表格数据与列筛选均可见。
- PPT：幻灯片缩略图、当前页编辑属性、保存为 PPT 按钮均可见。
- 多维表格：保存多维表格工具栏、数据表/视图切换、字段与视图配置均可见。
- 思维笔记：编辑态保存/取消工具栏、根节点与两个子节点文字均可见。
- 画板：编辑态添加便签/文本/矩形工具栏与已保存的便签、矩形、文本元素均可见。

以上 18 张截图合计约 1.17 MB，全部保存在仓库 `docs/testing/assets/office-close-14/`，可直接复核。
