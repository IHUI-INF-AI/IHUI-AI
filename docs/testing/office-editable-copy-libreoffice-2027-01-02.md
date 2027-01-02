# 旧格式转可编辑副本真实转换验证（OFFICE-CLOSE-12）

- 验证时间：2027-01-02（本机 ADMIN-PC，Windows）
- LibreOffice：本机随仓工具链 `C:\DevEnv\tools\libreoffice`（LibreOffice 26.8.3 Win x86-64）
- 调用路径：产品服务 `apps/api/src/services/office-converter.ts` 的 `convertOfficeToEditableCopy`（真实执行 `soffice --headless --convert-to <目标格式>`，未使用任何 mock）
- 验证脚本：`apps/api/scripts/verify-office-editable-copy.ts`
- 样本来源：最小文档内容由 LibreOffice 从 Flat ODF（.fodt/.fods/.fodp）生成旧格式样本；`.xlsb` 因 LibreOffice 自身无 xlsb 导出滤镜，由 SheetJS 0.18.5 生成最小工作簿样本（项目/金额/办公桌/1200）

## 实测结果（10/10 通过）

| 输入格式 | 目标格式 | 产物字节数 | 耗时(ms) | 结果 |
| --- | --- | ---: | ---: | --- |
| .doc | docx | 5007 | 20771 | 通过 |
| .ppt | pptx | 8969 | 27411 | 通过 |
| .rtf | docx | 5051 | 25527 | 通过 |
| .odt | docx | 5132 | 21425 | 通过 |
| .odp | pptx | 8320 | 11058 | 通过 |
| .ods | xlsx | 5608 | 22359 | 通过 |
| .docm | docx | 5432 | 21583 | 通过 |
| .xlsm | xlsx | 5951 | 22815 | 通过 |
| .pptm | pptx | 8239 | 33637 | 通过 |
| .xlsb | xlsx | 6282 | 20585 | 通过 |

核验口径：每个产物均为 ZIP 包（PK 头），并包含对应 OOXML 主文档部件（`word/document.xml` / `ppt/presentation.xml` / `xl/workbook.xml`），目标扩展名与共享能力映射 `EDITABLE_COPY_TARGET_EXTS` 一致。

## 兼容边界

- 转换产物是“可编辑副本”（OOXML），不是原文件的逐字节保真：复杂版式、特殊字体、SmartArt、部分图表/条件格式/数据透视表可能被 LibreOffice 简化或重新计算。
- `.docm/.xlsm/.pptm` 转成普通 `docx/xlsx/pptx` 时不含 VBA 宏工程（宏逻辑不会被带入可编辑副本）。
- 仅支持白名单旧格式（共享层 `EDITABLE_COPY_INPUT_EXTS`）；PDF 等其它格式按 `unsupported` 拒绝。
- 服务层硬限制：输入 > 50MB 拒绝（`too-large`），单次转换超时 60 秒（`timeout`）；LibreOffice 不可用时返回 `unavailable`。
- 转换进程每次使用独立临时用户配置目录与输出目录，结束后立即清理；相同输入命中进程内 LRU 缓存。
