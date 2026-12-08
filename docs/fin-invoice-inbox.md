# 票据收件箱：让票源自己进来

> 2026-12-08 立。配套代码：`apps/api/src/workers/fin-invoice-inbox-worker.ts`。

## 这条链路解决什么

报税/记账要“全自动”，卡点从来不是算，而是**票怎么进来**。邮箱 IMAP 直连要新增客户端依赖，本机 pnpm store 固定、装不了新包；所以走一条零依赖、零费用的确定路径：

```
邮箱客户端规则 / 票夹批量下载  →  指定目录  →  API 每 5 分钟扫一次  →  幂等入库
```

建行、工行、招行等网银导出的 CSV/TSV 流水走同一机制。

## 怎么开

在 API 进程环境里加四项（不配就整段静默不启，不影响现网）：

| 变量 | 必填 | 说明 |
|---|---|---|
| `FIN_INVOICE_INBOX_DIR` | 是 | 收件箱根目录，如 `D:\IHUI-FIN-INBOX` |
| `FIN_INVOICE_INBOX_LEDGER_ID` | 是 | 入库目标账套 ID |
| `FIN_INVOICE_INBOX_BANK_ACCOUNT_ID` | 否 | 配了才处理 `bank/` 下的流水 |
| `FIN_INVOICE_INBOX_INTERVAL_MS` | 否 | 轮询间隔，默认 300000（5 分钟），最小 60000 |

目录结构（首次启动自动建）：

```
<INBOX>/
  input/*.xml     进项票（收到的）
  output/*.xml    销项票（开出的）
  bank/*.csv|.txt 银行流水（需配账户 ID）
  done/<类别>/    已入库归档（文件名前加时间戳）
  failed/         解析不出/重试 3 次仍失败，旁边有 .reason.txt 写明原因
```

## 邮箱怎么自动落盘（不用 IMAP）

- **Outlook**：规则 → “将附件保存到文件夹”，目标选 `<INBOX>\input` 或 `output`。
- **Foxmail / 网易邮箱大师**：收信规则里同样可设“附件另存到指定目录”。
- **电子税务局票夹**：批量下载时把保存目录指到 `<INBOX>\input`。

## 行为约定

- 同一文件连续失败 3 次才移入 `failed`，避免数据库瞬时抖动丢票。
- 入库走既有 `importInvoices` / `importStatements`，同日同方向同票号的重复投放自动跳过，重复扫不会造重复账。
- 解析出 0 张票（全部被跳过）**不算成功**：直接进 `failed` 并点名原因。
- 微信/支付宝账单的“收/支”列已识别；表头认不出会报 `FIN_STATEMENT_PARSE_FAILED` 而不是猜。
