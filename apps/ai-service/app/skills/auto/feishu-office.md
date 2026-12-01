---
name: feishu-office
description: 飞书办公七件套：读文档、建文档、查工作表、读表格、写表格、查多维表格、发群消息。需要读飞书云文档/电子表格/多维表格，或把结果写回飞书时使用；不要用它代替通用的文件/Excel 工具。
allowed-tools: feishu_doc_read, feishu_sheet_info, feishu_sheet_read, feishu_bitable_query
version: 1.1.0
---

# 飞书办公七件套

这七个工具把飞书常用操作收窄成固定入口，不要先调 `connector_capabilities` 再自己拼 operation_id。只有连接器未配置、权限不足或返回错误时，才去连接器页排查。

## 什么时候用

- 用户给出飞书文档 token 或链接，要读正文、总结、改写成新文档。
- 用户给出飞书电子表格 token，要查工作表、读某个范围、写回一个范围。
- 用户给出多维表格 app_token/table_id，要查记录。
- 用户要给飞书群发一条文本消息。

## 工具选择

- 读文档：`feishu_doc_read`，参数 `document_id`。返回 `content` 是纯文本。
- 建文档：`feishu_doc_create`，参数 `title`。返回新文档 token；后续写入正文目前需另用飞书文档接口，不要伪造成功。
- 查工作表：`feishu_sheet_info`，参数 `spreadsheet_token`。返回每张表的 `sheet_id`、标题和行列数；读表前先用它。
- 读表格：`feishu_sheet_read`，参数 `spreadsheet_token`、`range`（如 `0vzeTJ!A1:C10`）。range 的 sheet 前缀必须是 `sheet_id`，不能写 `Sheet1`。
- 写表格：`feishu_sheet_write`，参数 `spreadsheet_token`、`range`、`values` 二维数组；行列数必须与 range 匹配，range 同样用 `sheet_id`。
- 查多维表格：`feishu_bitable_query`，参数 `app_token`、`table_id`、可选 `page_size`；返回 `items` 是原始记录列表，不会压成 doc_id/title 占位。
- 发群消息：`feishu_message_send`，参数 `chat_id`、`text`；文本里的引号由工具序列化，不要自己拼 JSON。

## 执行顺序

- 先查表再读表：拿到 spreadsheet_token 后先 `feishu_sheet_info`，按标题找到目标表的 `sheet_id`，再用 `sheet_id!A1:C10` 读。
- 先读后写：改表格前先用 `feishu_sheet_read` 读原范围，确认表头和行列数，再写。
- 写表格只写用户指定的范围，不整表覆盖；不确定范围时先问用户。
- 建文档、写表格、发消息都是写操作，执行前会弹审批；用户拒绝就不要重试、不要换工具绕过。
- 连接器返回 `NO_PRINCIPAL`、`READ_ONLY_DENIED`、`WRITE_NOT_ALLOWED` 时，说明连接器未授权或没开写权限，直接告诉用户去哪里开，不要反复试。
- 返回 `SHEET_ID_REQUIRED` 时，先 `feishu_sheet_info` 查 `sheet_id`，不要拿标题反复试。

## 失败恢复

- 文档 token 错：让用户从飞书文档 URL 重新复制 token，不要拿标题当 token。
- 表格范围错：先 `feishu_sheet_info` 确认 `sheet_id`，再读一个已知小范围；不要猜表名。
- 写表格返回行列不匹配：减少 values 或调整 range，不要截断用户数据后说已写完。
- 发消息失败：保留原文，返回错误码；不要改写到别的群。

## 安全边界

- 只操作当前用户已授权的飞书连接器，不读取凭据、不拼开放平台 URL。
- `allowed-tools` 只声明四个只读工具；建文档、写表格、发消息不在授权名单里，必须走审批门。
- 写操作必须经审批门；审批前不得声称“已创建/已写入/已发送”。
- 不在飞书里写入与任务无关的内部数据；不把连接器 token、app_secret 回显给用户。
