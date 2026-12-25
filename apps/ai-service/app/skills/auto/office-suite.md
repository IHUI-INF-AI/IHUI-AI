<!--
  © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
  Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
  [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
-->

---
name: office-suite
description: Office 成品工具套件：读 Excel/CSV、分组统计、一键多页报表、筛选另存、生成或更新 Excel、原地改 Excel 单元格与行列、读 Word、原地改 Word、生成 Word、读 PPT、原地改 PPT、生成 PPT、一键复盘 PPT、生成图表 PNG、读 PDF 文本与表格、批量读 PDF 并抽发票字段。需要产出可打开的 xlsx/docx/pptx/png、修改已有 Office 文件或从 PDF/Excel 取数时使用；飞书云文档/云表格请用 feishu-office，不要混用。
allowed-tools: excel_read, excel_aggregate, word_read, ppt_read, pdf_read, pdf_batch_read
version: 1.6.0
---

# Office 成品工具

这些工具负责本地 Office 产物，不依赖 LibreOffice 或 Office 进程。不要在 `run_command` 里拼 Python/Node 脚本自己造 xlsx/docx/pptx，优先用固定入口。

## 什么时候用

- 用户给一个 `.xlsx/.xlsm/.csv`，要读表头、数据、公式或做汇总。
- 用户要把统计结果、对账表、台账写成新的 `.xlsx`，或在已有 `.xlsx` 上改单元格、增删行列与工作表。
- 用户要生成合同、报告、纪要等 `.docx`，或在已有 `.docx` 上改段落、改表格。
- 用户要生成经营复盘、汇报等 `.pptx`，或在已有 `.pptx` 上改文字、改表格、调页序。
- 用户要把一组数据画成柱状图、折线图或饼图。
- 用户给 `.pdf` 发票、合同、报表，要提取正文或表格。

## 工具选择

- 读 Excel：`excel_read`，参数 `path`，可选 `sheet`、`range`、`max_rows`、`max_cols`。返回每张表的 `headers`、`values`、`formulas`、结构化表格 `tables`（名称、区域、样式、条纹/首尾列开关、表头行与汇总行计数）与原生图表 `charts`（索引、类型、标题、横纵轴标题、图例及位置、数据标签开关与位置、锚点、宽高厘米、系列名称/引用、缓存数值、系列颜色、单点配色 `point_colors` 与数值轴刻度 `value_axis`（min/max/major_unit/gridlines）与数字格式 `axis_number_format`/`data_labels_number_format`）。
- 读 Word：`word_read`，参数 `path`，可选 `include_tables`、`max_chars`。返回非空段落（带 `index`）、样式、表格、正文、文档属性 `properties`（标题/主题/作者/关键词/说明/分类/语言/版本/最后修改人）与各节页面设置 `sections`（节序号、分节类型 `start_type`、纸张、方向、页宽页高、页边距、页眉页脚文本与是否沿用前一节、分栏 `text_columns` 含栏数/栏间距/分隔线）；按公司模板写合同/报告前先读模板，不要凭空猜格式。
- 改 Word：`word_edit`，参数 `path` 与 `operations`，可替换/插入/删除/追加段落，按原文批量替换（`replace_text`：可限定正文或表格），添加外部链接（`add_hyperlink`：`url` 支持 http/https/mailto，`text` 自定义链接文字，`index` 指定追加到非空段落末尾，缺省新建段落），在文末追加带表头表格（`add_table`），设置段落字体与段落格式（`set_paragraph_style`：`style` 段落样式名如 `Heading 1`/`Title`/`Quote`/`List Bullet`，加粗/斜体/下划线/字号/颜色/字体/对齐，行距倍数 `line_spacing`、段前段后间距 `space_before`/`space_after`、首行缩进 `first_line_indent`、左缩进 `left_indent`（单位磅）、与下段同页 `keep_with_next`、段前分页 `page_break_before`），插入本地图片（`add_image`：PNG/JPG、厘米宽高、对齐、`caption` 图注、`index` 指定插在非空段落前，缺省追加末尾），删除整张表格（`delete_table`：按 `table` 索引），改表格单元格，追加/指定位置插入/删除表格行，按位置插入表格列（`add_table_column`：可设列宽与各行初始值），删除表格列，设置表格单元格样式（`set_table_cell_style`：字体/加粗/斜体/字号/颜色/底纹 `fill`/水平与垂直对齐，`fill` 填 `none` 清除底纹），设置单元格边框（`set_table_cell_borders`：`borders` 按 `top`/`left`/`bottom`/`right` 指定样式 `single`/`double`/`dashed`/`dotted`/`thick` 或 `none`、粗细磅值与颜色），设置表格列宽（`set_table_column_width`：`col` 列序号、`width` 厘米 0.5-30，同步写入列网格与普通单元格宽度）、设置行高（`set_table_row_height`：`row` 行序号、`height` 厘米 0.3-30、`rule` 为 `at_least`/`exact`/`auto`，默认 `at_least`）、设置表格对齐与自动调整（`set_table_alignment`：`align` 支持 `left`/`center`/`right`，`autofit` 为布尔值，至少提供一项）、设置单元格内边距（`set_table_cell_margins`：`row`/`col` 定位单元格，`margins` 可设 `top`/`left`/`bottom`/`right`，厘米 0-5，未给出的边保留原值）、设置行属性（`set_table_row_properties`：`header` 控制标题行跨页重复，`cant_split` 控制行内不跨页，布尔值，至少提供一项），插入分页符（`insert_page_break`：可用 `index` 指定插在对应非空段落之前，缺省追加末尾），设置文档属性（`set_document_properties`：标题/主题/作者/关键词/说明/分类/语言/版本/最后修改人，空值可清除），页面设置（`set_page_setup`：纸张 A4/A3/A5/B5/Letter、横向/纵向、四边页边距、页眉页脚文本、`{page}`/`{pages}` 页码域，默认作用于全部节，可用 `section` 指定节序号），设置分节分栏（`set_section_columns`：`columns` 栏数 1-6、`spacing_cm` 栏间距 0-10 厘米、`separator` 是否显示分隔线，可指定 `section`，至少提供一项），插入分节符（`insert_section_break`：可用 `index` 指定插在对应非空段落之前，缺省追加末尾；`start_type` 支持 `continuous`/`next_page`/`even_page`/`odd_page`，默认 `next_page`）；段落 `index` 只数非空段落，与 `word_read` 一致。会直接改原文件，调用前先读清结构。
- 写 Excel：`excel_write`，参数 `path` 与 `rows` 二维数组；多表用 `sheets`。字符串以 `=` 开头会写成公式；金额列用 `money_columns` 套两位小数。
- 改 Excel：`excel_edit`，参数 `path` 与 `operations`，可改单个单元格（`set_cell`，可带 `number_format`）、单元格富文本（`set_cell_rich_text`：`runs` 分段设置同一单元格内局部字体、加粗、斜体、下划线、删除线、颜色、字号与字体）、单元格或区域样式（`set_cell_style`：`cell` 或 `range`，支持加粗/斜体/字体色/底色/对齐/换行/边框/边框色/数字格式）、区域（`set_range` 配二维 `values`）、清空区域（`clear_range`：内容或内容加格式）、自动填充（`fill_range`：单行/单列按源单元格复制公式并平移引用；`fill_series`：按起始值与步长填数字序列）、排序（`sort_range`：按多列升序/降序，可指定表头，列可写字母或表头名）、去重（`remove_duplicates`：按指定列保留首次出现，列可写字母或表头名）、查找替换（`find_replace`：不指定工作表时全工作簿替换，可限定区域、区分大小写、整格匹配）、数据验证（`set_data_validation`：下拉列表或数值/文本长度/日期/自定义校验）、条件格式（`set_conditional_format`：单元格条件、公式、包含文本、重复/唯一、色阶、数据条）、超链接（`set_hyperlink`：单元格或区域，`url` 为空清除）、行列显隐（`set_visibility`：`rows`/`cols` 配 `hidden`）、原生图表（`add_chart`：`column`/`bar`/`line`/`pie`，`range` 自动取首行表头、首列分类，也可用 `data_range`+`categories_range` 指定，`anchor` 设放置单元格；`delete_chart`：按从 0 起的 `index` 删除本表图表，对应 `excel_read` 返回的 `charts` 索引；`set_chart_title`：按 `index` 改标题，`title` 为空清除；`set_chart_legend`：按 `index` 显示/隐藏图例，显示时 `position` 支持 `bottom`/`top`/`left`/`right`/`corner`；`set_chart_position`：移动或缩放图表，可设 `anchor` 与 `width`/`height`（2-60 厘米）；`set_chart_axis_titles`：设或清 `x_title`/`y_title`，空值清除；`set_chart_data_labels`：`show` 开关，显示时可设 `show_value`/`show_series_name`/`show_category_name`/`show_percent`/`show_legend_key` 与 `position`，隐藏时不接受位置；`set_chart_series_color`：按 `index` 与从 0 起的 `series` 序号设置系列颜色，柱/条/饼图设填充色、折线图设线条色，`color` 为 6 位十六进制，`none` 或空字符串清除；`set_chart_point_color`：按 `index`、`series` 与从 0 起的 `point` 序号设置数据点填充色，仅柱/条/饼图，`color` 为 6 位十六进制，`none` 或空字符串清除并恢复系列配色；`set_chart_value_axis`：设置数值轴刻度，可设 `min`/`max` 最小最大值、`major_unit` 主要刻度单位（大于 0）、`gridlines` 主要网格线开关，数值传 `auto` 或 `null` 恢复自动，`min` 必须小于 `max`；`set_chart_number_format`：设数值轴数字格式 `axis_format` 与数据标签数字格式 `data_labels_format`，格式代码如 `0.0%`、`#,##0.00`，传空字符串或 `general` 恢复常规，数据标签需先启用）、图片（`add_image`：插入本地 PNG/JPG，`anchor` 默认 `E2`，可设像素宽高等比缩放；`delete_image`：按从 0 起的序号删除本表图片）、打印设置（`set_print_setup`：纸张/方向/缩放或适应页宽/打印区域/打印标题行列/页边距/居中/打印网格线/页眉页脚含 `{page}`、`{pages}`）、手动分页符（`set_page_breaks`：`row_breaks` 为行号数组，在该行之后分页；`col_breaks` 为列字母或列号数组，在该列之后分页；传空数组清除对应方向分页符）、批注（`set_comment`：单元格批注，可设作者与宽高，文本为空清除）、合并/取消合并、列宽行高、冻结窗格（`set_freeze_panes`）、自动筛选（`set_auto_filter`）、工作表视图（`set_sheet_view`：网格线/缩放）、工作表标签颜色（`set_tab_color`：`color` 为空或 `none` 清除）、单元格锁定设置（`set_cell_style` 的 `locked`/`formula_hidden`）与工作表保护（`set_sheet_protection`：`protected` 默认开启，可设密码与允许动作（格式、行列增删、排序、筛选、选择单元格等，未列出的动作默认禁止），`protected:false` 取消保护）、工作簿结构/窗口保护（`set_workbook_protection`：`protected` 默认开启，可设密码、`lock_structure`、`lock_windows`，`protected:false` 取消）、文档属性（`set_workbook_properties`：标题/主题/作者/关键词/说明/分类/语言/版本/最后修改人，空值可清除）、工作表显示状态（`set_sheet_visibility`：`state` 为 `visible`/`hidden`/`very_hidden` 或 `visible` 布尔值，至少保留一张可见表）、命名区域（`set_named_range`：`name` 与 `range`，可指定 `sheet`；`delete_named_range` 按名称删除）、行列分组（`group_rows`/`group_cols`：`rows`/`cols` 支持范围或列表，可设 `level` 1-7 与 `collapsed` 折叠隐藏；`ungroup_rows`/`ungroup_cols` 取消分组）、复制工作表（`copy_sheet`：`sheet` 源表、`new_name` 新表名，缺省加“副本”）、调整工作表顺序（`move_sheet`：`sheet` 与 `to` 最终位置 0 起）、结构化表格（`create_table`：`range` 指定区域，首行需唯一非空表头且至少一行数据，不能含合并单元格或与已有表格重叠；`name` 可选唯一表名，缺省自动取 `Table1`/`Table2`…；`style` 默认 `TableStyleMedium9`，可填 `TableStyleLight/Medium/Dark` 加序号或 `none`；`show_row_stripes`/`show_column_stripes`/`show_first_column`/`show_last_column` 为布尔开关；`set_table_style`：按 `name`（可配 `sheet`）更新 `style` 或四个开关，至少一项，`style: "none"` 清除样式；`delete_table`：按 `name` 删除表格对象，单元格内容保留）、插入/删除行列、增删改名工作表；仅支持 `.xlsx/.xlsm`，会直接改原文件。插入/删除行列不会自动改写公式引用，涉及公式需随后用 `set_cell` 更新。
- 生成 Word：`word_create`，参数 `path`、`title`、`blocks`。块类型支持 `heading`、`paragraph`、`bullet`、`numbered`、`table`、`page_break`。
- 读 PPT：`ppt_read`，参数 `path`。返回每页 `slide` 索引、形状 `shape` 索引/类型（文字/表格/图片/图表）/位置宽高（`left`/`top`/`width`/`height` 英寸）与旋转角度 `rotation`/文字或表格数据，图片形状含裁剪 `crop`（四边百分比）与 `image_width_px`/`image_height_px`/`image_format`，图表含 `chart_type`、`title`、横纵轴标题 `x_title`/`y_title`、`legend`、数据标签开关与位置 `data_labels`、`categories` 与各系列 `series` 数值、颜色 `color`、单点配色 `point_colors` 与数值轴刻度 `value_axis`、数字格式 `axis_number_format`/`data_labels_number_format`，以及备注；返回幻灯片尺寸 `slide_width_in`/`slide_height_in`（英寸）与预设 `slide_size_preset`（`16:9`/`4:3`/`custom`），改已有 PPT 前先读它。
- 改 PPT：`ppt_edit`，参数 `path` 与 `operations`，可改文本框、表格单元格、设置表格单元格样式（`set_table_cell_style`：填充色或 `none`、字体色/字号/加粗/斜体、水平与垂直对齐）、设置单元格内边距（`set_table_cell_margins`：`margins` 的 `left`/`right`/`top`/`bottom`，英寸 0-3）、合并单元格（`merge_table_cells`：`row`/`col` 起点、`row_span`/`col_span` 行列数）、调整行高（`set_table_row_height`）与列宽（`set_table_column_width`）、备注，对表格增删行列（`add_table_row`：指定位置插入或末尾追加、可设行高与初值；`delete_table_row`；`add_table_column`：插入列、可设列宽与初值；`delete_table_column`；含合并单元格时拒绝结构变更），设置指定页纯色背景（`set_slide_background`：`color` 填 6 位十六进制颜色或 `none` 清除），设置或清除切换动画（`set_slide_transition`：`effect` 支持 `none`/`fade`/`push`/`wipe`/`cover`，`speed` 支持 `slow`/`med`/`fast`，`push`/`wipe`/`cover` 可设 `direction` 为 `left`/`right`/`up`/`down`），设置文本框/形状样式（`set_shape_style`：填充色、边框色与粗细、字体色/字号/加粗/斜体、水平与垂直对齐，颜色填 `none` 清除），在指定页新增文本框（`add_textbox`：文字/位置/宽高/字号/加粗/颜色/对齐），新增矢量形状（`add_shape`：矩形/圆角矩形/椭圆/三角/菱形/箭头/箭头条/星形/五边形/六边形，支持位置宽高、填充、边框、文字与字体），调整已有形状位置与宽高（`set_shape_position`），旋转形状（`set_shape_rotation`：`rotation` 为 -360 到 360 度，按 360 度归一），调整叠放顺序（`set_shape_order`：`position` 支持 `front`/`back`/`forward`/`backward`），新增表格（`add_table`：`headers`/`rows`、位置与宽高，表头深色加粗），新增原生图表（`add_chart`：`chart_type` 支持 `column`/`bar`/`line`/`pie`，`categories` 为 1-50 项分类，`series` 为 1-10 组 `{name, values}` 且每组数值个数与分类一致，饼图限一组系列；可设 `title`、`legend`、`left`/`top`/`width`/`height` 英寸），修改已有图表数据（`set_chart_data`：按 `shape` 指定图表，`categories`/`series` 规则同 `add_chart`，饼图仍限一组系列）、设置图表标题（`set_chart_title`：`title` 为空字符串清除标题）、设置图例（`set_chart_legend`：`legend` 布尔值，显示时可用 `position` 指定 `bottom`/`corner`/`left`/`right`/`top`）、设置坐标轴标题（`set_chart_axis_titles`：按 `shape` 设或清 `x_title`/`y_title`，空值清除，饼图拒绝）、设置数据标签（`set_chart_data_labels`：按 `shape` 开关 `show`，显示时可设 `show_value`/`show_series_name`/`show_category_name`/`show_percent`/`show_legend_key` 与 `position`，隐藏时不接受位置）、设置系列颜色（`set_chart_series_color`：按 `shape` 与从 0 起的 `series` 序号设置系列颜色，柱/条/饼图设填充色、折线图设线条色，`color` 为 6 位十六进制，`none` 或空字符串清除）、设置单个数据点颜色（`set_chart_point_color`：按 `shape`、`series` 与从 0 起的 `point` 序号设置数据点填充色，仅柱/条/饼图，`color` 为 6 位十六进制，`none` 或空字符串清除并恢复系列配色；`set_chart_value_axis`：设置数值轴刻度，可设 `min`/`max`、`major_unit`（大于 0）、`gridlines` 主要网格线开关，数值传 `auto` 或 `null` 恢复自动，`min` 必须小于 `max`；`set_chart_number_format`：设数值轴数字格式 `axis_format` 与数据标签数字格式 `data_labels_format`，传空字符串或 `general` 恢复常规，数据标签需先启用），新增图片（`add_image`：本地 PNG/JPG、位置与宽高、等比适配、`alt` 替代文字），裁剪已有图片（`set_picture_crop`：按 `slide`/`shape` 设置 `crop` 的 `left`/`right`/`top`/`bottom` 百分比 0 到小于 100，至少一项，未给出的边保留原值，左右与上下裁剪合计须分别小于 100%），新增文字页（`add_slide`：标题/要点/备注/插入位置），复制指定页（`duplicate_slide`：复制形状、图片、纯色背景与备注，默认插在原页后，可用 `to` 指定最终位置），删除或移动幻灯片，隐藏或取消隐藏幻灯片（`set_slide_hidden`：`hidden` 默认 `true`），调整幻灯片尺寸（`set_slide_size`：`preset` 支持 `16:9`/`4:3`，或用 `width`/`height` 指定英寸 1-60，二者不能混用），删除指定形状（`delete_shape`：文本框/表格/图片等）；文本框按换行分段并保留首段字体和项目符号。会直接改原文件，调用前先 `ppt_read`。
- 生成 PPT：`ppt_create`，参数 `path`、`title`、`slides`。每页支持 `title`、`bullets`、`table`、`image_path`、`notes`。
- 一键复盘 PPT：`ppt_report`，参数 `path`、`title`、`pages`，可选 `expected_slides`、`subtitle`。每页可带 `chart` 自动生成并插入 PNG；`expected_slides` 会强制校验总页数，少页直接报错。
- 生成图表：`chart_create`，参数 `path`、`chart_type`、`categories`、`series`；输出 PNG 可直接给 `ppt_create` 的 `image_path`。
- 分组统计：`excel_aggregate`，参数 `path`，可选 `sheet`、`filters`、`group_by`、`aggregations`、`sort_by`、`sort_desc`、`limit`。大表先聚合再写文件，不要用 `excel_read` 把几千行原文塞进上下文；传 `detail=true` 可同时拿筛选后的明细行。
- 一键多页报表：`excel_report`，参数 `source_path`、`output_path`，可选 `detail`、`summaries`、`extra_details`、`overview_sum_columns`、`money_columns`、`percent_columns`。适合“缴费流水→对账工作簿”“出勤表→月报”，一次生成总览、明细、分组汇总、过滤清单，汇总行自带公式。
- 筛选另存：`excel_filter_write`，参数 `source_path`、`output_path`、`filters`、`columns`、`sheet_name`、`money_columns`。适合“筛出缺勤清单”“筛出未匹配流水”。
- 批量读 PDF：`pdf_batch_read`，参数 `paths` 或 `directory`，可选 `pattern`、`limit`、`max_chars_per_file`。一次返回每个文件的正文和 `invoice_hints`（发票号码/金额/税额/开票日期/购买方），以及跨文件 `invoice_summary` 合计；批量发票台账优先用它，不要一张张调 `pdf_read` 把轮次耗光。

## 执行顺序

- 先读后写：改已有工作簿先 `excel_read` 读清表头和范围；整表追加用 `excel_write` 的 `mode=update`，精确改单元格/行列/工作表用 `excel_edit`；改已有 Word/PPT 先 `word_read`/`ppt_read` 读清 `index`/`slide`/`shape`，再用 `word_edit`/`ppt_edit` 批量改；不要盲覆盖。
- 超过 500 行的台账先用 `excel_aggregate` 或 `excel_report`，不要逐行读；需要明细时传 `detail=true` 或 `filters`。
- 新建工作簿默认拒绝覆盖；确认覆盖已有文件必须显式传 `overwrite=true`。
- 做 PPT 需要图表时，优先 `ppt_report` 在 `pages[].chart` 里一次生成；只有已有 PNG 或要单独复用图表时才用 `chart_create` + `ppt_create`。不要把图表数据直接写成文字代替图。
- 金额必须保留两位小数：Excel 用 `money_columns` 或 `formats`，Word/PPT 的金额文本自己写成 `￥1,234.56`，不要丢精度。
- 一批 PDF 发票/单据先 `pdf_batch_read` 一次读回；单份 PDF 才用 `pdf_read`。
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
- `allowed-tools` 声明 `excel_read`、`excel_aggregate`、`word_read`、`ppt_read`、`pdf_read`、`pdf_batch_read` 六个只读入口；`excel_edit`、`word_edit`、`ppt_edit` 与产出工具不在授权名单里，由工具调用链按工作区写权限与审批门执行。
- 原地编辑工具（`excel_edit`/`word_edit`/`ppt_edit`）任一操作校验失败即整批不落盘，原文件保持不变；`ppt_edit` 至少保留一页，`excel_edit` 至少保留一张工作表。
<!-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠ -->
