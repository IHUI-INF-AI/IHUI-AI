---
name: office-suite
description: Office 成品九件套：读 Excel/CSV、分组统计、一键多页报表、筛选另存、生成或更新 Excel、生成 Word、生成 PPT、生成图表 PNG、读 PDF 文本与表格。需要产出可打开的 xlsx/docx/pptx/png 或从 PDF/Excel 取数时使用；飞书云文档/云表格请用 feishu-office，不要混用。
allowed-tools: excel_read, excel_aggregate, pdf_read
version: 1.2.0
---

# Office 成品九件套

这九个工具负责本地 Office 产物，不依赖 LibreOffice 或 Office 进程。不要在 `run_command` 里拼 Python/Node 脚本自己造 xlsx/docx/pptx，优先用固定入口。

## 什么时候用

- 用户给一个 `.xlsx/.xlsm/.csv`，要读表头、数据、公式或做汇总。
- 用户要把统计结果、对账表、台账写成新的 `.xlsx`。
- 用户要生成合同、报告、纪要等 `.docx`。
- 用户要生成经营复盘、汇报等 `.pptx`。
- 用户要把一组数据画成柱状图、折线图或饼图。
- 用户给 `.pdf` 发票、合同、报表，要提取正文或表格。

## 工具选择

- 读 Excel：`excel_read`，参数 `path`，可选 `sheet`、`range`、`max_rows`、`max_cols`。返回每张表的 `headers`、`values`、`formulas`。
- 写 Excel：`excel_write`，参数 `path` 与 `rows` 二维数组；多表用 `sheets`。字符串以 `=` 开头会写成公式；金额列用 `money_columns` 套两位小数。
- 生成 Word：`word_create`，参数 `path`、`title`、`blocks`。块类型支持 `heading`、`paragraph`、`bullet`、`numbered`、`table`、`page_break`。
- 生成 PPT：`ppt_create`，参数 `path`、`title`、`slides`。每页支持 `title`、`bullets`、`table`、`image_path`、`notes`。
- 生成图表：`chart_create`，参数 `path`、`chart_type`、`categories`、`series`；输出 PNG 可直接给 `ppt_create` 的 `image_path`。
- 分组统计：`excel_aggregate`，参数 `path`，可选 `sheet`、`filters`、`group_by`、`aggregations`、`sort_by`、`sort_desc`、`limit`。大表先聚合再写文件，不要用 `excel_read` 把几千行原文塞进上下文；传 `detail=true` 可同时拿筛选后的明细行。
- 一键多页报表：`excel_report`，参数 `source_path`、`output_path`，可选 `detail`、`summaries`、`extra_details`、`overview_sum_columns`、`money_columns`、`percent_columns`。适合“缴费流水→对账工作簿”“出勤表→月报”，一次生成总览、明细、分组汇总、过滤清单，汇总行自带公式。
- 筛选另存：`excel_filter_write`，参数 `source_path`、`output_path`、`filters`、`columns`、`sheet_name`、`money_columns`。适合“筛出缺勤清单”“筛出未匹配流水”。

## 执行顺序

- 先读后写：改已有工作簿先 `excel_read` 读清表头和范围，再用 `excel_write` 的 `mode=update`；不要盲覆盖。
- 超过 500 行的台账先用 `excel_aggregate` 或 `excel_report`，不要逐行读；需要明细时传 `detail=true` 或 `filters`。
- 新建工作簿默认拒绝覆盖；确认覆盖已有文件必须显式传 `overwrite=true`。
- 做 PPT 需要图表时，先 `chart_create` 生成 PNG，再把路径传给 `ppt_create` 的 `image_path`；不要把图表数据直接写成文字代替图。
- 金额必须保留两位小数：Excel 用 `money_columns` 或 `formats`，Word/PPT 的金额文本自己写成 `￥1,234.56`，不要丢精度。
- PDF 没有文本层（扫描件）时，不要编造发票号/金额；告诉用户需要 OCR 或上传可复制文本的 PDF。

## 失败恢复

- `FILE_NOT_FOUND`：让用户确认路径，不要换到别的目录猜文件。
- `FILE_EXISTS`：向用户确认是否覆盖；用户同意后才传 `overwrite=true`。
- `BAD_FILE_TYPE`：`.xls` 旧格式先用 `office_document` 转成 `.xlsx`，不要假装读过。
- `SHEET_NOT_FOUND`：先 `excel_read` 不传 `sheet` 拿全部工作表名，再按名称读。
- `is_scanned_hint=true`：不要用 `pdf_read` 的空文本编字段，改用 OCR 流程或要求用户提供文本版。

## 安全边界

- 所有路径必须在工作区白名单内；拒绝读取 `.env`、密钥、凭据文件。
- 写文件先写临时件再原子替换，避免留下半截文档。
- 不在文档里写入与任务无关的密钥、连接器 token、内部口令。
- `allowed-tools` 声明 `excel_read`、`excel_aggregate`、`pdf_read` 三个只读入口；六个产出工具不在授权名单里，由工具调用链按工作区写权限执行。
