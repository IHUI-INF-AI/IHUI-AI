# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""财务动作工具:持久化账套 + 税务申报(2026-11-23 立)。

与既有财务工具的分工(不要混用):
  · ai_bookkeeping / ai_tax_filing —— "算":把流水/工资算成凭证与报表文本,不落库;
  · **finance_ledger_ops / finance_tax_ops(本文件)** —— "存":把算好的东西写进正式账套
    (客户/账套/科目/期初/凭证/复核/结账/发票/银行对账/税种核定/申报日历),
    跨期连续性由"上期期末 = 下期期初"保证。

权限:每个端点由 apps/api 的 RBAC 逐请求现问(finance:ledger:view / finance:ledger:manage),
本工具不做二次鉴权,也不缓存结果。
"""

from __future__ import annotations

from typing import Any

from .api_ops_common import dispatch

# --- 账套主干(客户/科目/期初/凭证/报表/结账/复核) ---
FINANCE_LEDGER_ROUTES: dict[str, tuple[str, str]] = {
    "client.create": ("POST", "/api/fin-accounting/clients"),
    "client.list": ("GET", "/api/fin-accounting/clients"),
    "client.get": ("GET", "/api/fin-accounting/clients/:id"),
    "client.update": ("PATCH", "/api/fin-accounting/clients/:id"),
    "client.archive": ("POST", "/api/fin-accounting/clients/:id/archive"),
    "ledger.create": ("POST", "/api/fin-accounting/ledgers"),
    "ledger.list": ("GET", "/api/fin-accounting/ledgers"),
    "ledger.get": ("GET", "/api/fin-accounting/ledgers/:id"),
    "ledger.update": ("PATCH", "/api/fin-accounting/ledgers/:id"),
    "account.list": ("GET", "/api/fin-accounting/ledgers/:id/accounts"),
    "account.create": ("POST", "/api/fin-accounting/ledgers/:id/accounts"),
    "account.update": ("PATCH", "/api/fin-accounting/ledgers/:id/accounts/:code"),
    "opening.get": ("GET", "/api/fin-accounting/ledgers/:id/opening"),
    "opening.set": ("PUT", "/api/fin-accounting/ledgers/:id/opening"),
    "opening.summary": ("GET", "/api/fin-accounting/ledgers/:id/opening/summary"),
    "voucher.create": ("POST", "/api/fin-accounting/ledgers/:id/vouchers"),
    "voucher.list": ("GET", "/api/fin-accounting/ledgers/:id/vouchers"),
    "voucher.import": ("POST", "/api/fin-accounting/ledgers/:id/vouchers/import"),
    "voucher.get": ("GET", "/api/fin-accounting/vouchers/:id"),
    "voucher.update": ("PATCH", "/api/fin-accounting/vouchers/:id"),
    "voucher.delete": ("DELETE", "/api/fin-accounting/vouchers/:id"),
    "voucher.post": ("POST", "/api/fin-accounting/vouchers/:id/post"),
    "voucher.postBatch": ("POST", "/api/fin-accounting/ledgers/:id/vouchers/post-batch"),
    "voucher.reverse": ("POST", "/api/fin-accounting/vouchers/:id/reverse"),
    "report.trialBalance": ("GET", "/api/fin-accounting/ledgers/:id/trial-balance"),
    "report.balanceSheet": ("GET", "/api/fin-accounting/ledgers/:id/balance-sheet"),
    "report.incomeStatement": ("GET", "/api/fin-accounting/ledgers/:id/income-statement"),
    "report.detailLedger": ("GET", "/api/fin-accounting/ledgers/:id/detail-ledger"),
    "report.generalLedger": ("GET", "/api/fin-accounting/ledgers/:id/general-ledger"),
    "report.journal": ("GET", "/api/fin-accounting/ledgers/:id/journal"),
    "report.cashFlow": ("GET", "/api/fin-accounting/ledgers/:id/cash-flow"),
    "period.close": ("POST", "/api/fin-accounting/ledgers/:id/close"),
    "period.reopen": ("POST", "/api/fin-accounting/ledgers/:id/reopen"),
    "period.yearEnd": ("POST", "/api/fin-accounting/ledgers/:id/year-end"),
    "period.yearEnds": ("GET", "/api/fin-accounting/ledgers/:id/year-ends"),
    "tax.accrualVoucher": ("POST", "/api/fin-accounting/ledgers/:id/tax-accrual-voucher"),
    "tax.vatTransferVoucher": ("POST", "/api/fin-accounting/ledgers/:id/tax-vat-transfer-voucher"),
    "tax.paymentVoucher": ("POST", "/api/fin-accounting/ledgers/:id/tax-payment-voucher"),
    "period.list": ("GET", "/api/fin-accounting/ledgers/:id/periods"),
    "period.closeBulk": ("POST", "/api/fin-accounting/bulk/close-period"),
    "asset.list": ("GET", "/api/fin-accounting/ledgers/:id/assets"),
    "asset.summary": ("GET", "/api/fin-accounting/ledgers/:id/assets/summary"),
    "asset.create": ("POST", "/api/fin-accounting/ledgers/:id/assets"),
    "asset.get": ("GET", "/api/fin-accounting/assets/:assetId"),
    "asset.update": ("PATCH", "/api/fin-accounting/assets/:assetId"),
    "asset.dispose": ("POST", "/api/fin-accounting/assets/:assetId/dispose"),
    "asset.depreciationPreview": ("GET", "/api/fin-accounting/ledgers/:id/assets/depreciation-preview"),
    "asset.depreciate": ("POST", "/api/fin-accounting/ledgers/:id/assets/depreciate"),
    "report.auxLedger": ("GET", "/api/fin-accounting/ledgers/:id/aux-report"),
    "attachment.list": ("GET", "/api/fin-accounting/vouchers/:id/attachments"),
    "attachment.add": ("POST", "/api/fin-accounting/vouchers/:id/attachments"),
    "attachment.remove": ("DELETE", "/api/fin-accounting/vouchers/:id/attachments/:attachmentId"),
    "review.submit": ("POST", "/api/fin-accounting/vouchers/:id/submit-review"),
    "review.approve": ("POST", "/api/fin-accounting/vouchers/:id/approve-review"),
    "review.reject": ("POST", "/api/fin-accounting/vouchers/:id/reject-review"),
    "review.queue": ("GET", "/api/fin-accounting/ledgers/:id/review-queue"),
    "review.summary": ("GET", "/api/fin-accounting/ledgers/:id/review-summary"),
}

# --- 发票 / 银行对账 / 税种核定 / 申报日历 ---
FINANCE_TAX_ROUTES: dict[str, tuple[str, str]] = {
    "invoice.create": ("POST", "/api/fin-accounting/ledgers/:id/invoices"),
    "invoice.list": ("GET", "/api/fin-accounting/ledgers/:id/invoices"),
    "invoice.import": ("POST", "/api/fin-accounting/ledgers/:id/invoices/import"),
    "invoice.summary": ("GET", "/api/fin-accounting/ledgers/:id/invoices/summary"),
    "invoice.status": ("PATCH", "/api/fin-accounting/invoices/:id/status"),
    "invoice.verify": ("POST", "/api/fin-accounting/invoices/:id/verify"),
    "invoice.linkVoucher": ("POST", "/api/fin-accounting/invoices/:id/link-voucher"),
    "invoice.delete": ("DELETE", "/api/fin-accounting/invoices/:id"),
    "bank.account.create": ("POST", "/api/fin-accounting/ledgers/:id/bank-accounts"),
    "bank.account.list": ("GET", "/api/fin-accounting/ledgers/:id/bank-accounts"),
    "bank.statement.list": ("GET", "/api/fin-accounting/ledgers/:id/statements"),
    "bank.autoMatch": ("POST", "/api/fin-accounting/ledgers/:id/statements/auto-match"),
    "bank.statement.match": ("POST", "/api/fin-accounting/statements/:id/match"),
    "bank.statement.unmatch": ("POST", "/api/fin-accounting/statements/:id/unmatch"),
    "bank.statement.ignore": ("POST", "/api/fin-accounting/statements/:id/ignore"),
    "bank.attach": ("POST", "/api/fin-accounting/statements/attach"),
    "bank.reconcile": ("GET", "/api/fin-accounting/ledgers/:id/reconcile"),
    "tax.profile.upsert": ("POST", "/api/fin-accounting/clients/:id/tax-profiles"),
    "tax.profile.list": ("GET", "/api/fin-accounting/clients/:id/tax-profiles"),
    "tax.profile.update": ("PATCH", "/api/fin-accounting/tax-profiles/:id"),
    "tax.profile.deactivate": ("POST", "/api/fin-accounting/tax-profiles/:id/deactivate"),
    "filing.calendar.ensure": ("POST", "/api/fin-accounting/clients/:id/filing-calendar"),
    "filing.calendar.backfill": ("POST", "/api/fin-accounting/filing-calendar/backfill"),
    "client.bindLedger": ("POST", "/api/fin-accounting/clients/:id/bind-ledger"),
    "filing.task.list": ("GET", "/api/fin-accounting/filing-tasks"),
    "filing.task.update": ("PATCH", "/api/fin-accounting/filing-tasks/:id"),
    "filing.task.derive": ("POST", "/api/fin-accounting/filing-tasks/:id/derive"),
    "filing.deadlines": ("GET", "/api/fin-accounting/filing/deadlines"),
    "filing.summary": ("GET", "/api/fin-accounting/filing/summary"),
    "filing.deriveBulk": ("POST", "/api/fin-accounting/filing-tasks/bulk-derive"),
    "filing.markZero": ("POST", "/api/fin-accounting/filing-tasks/:id/mark-zero"),
    "filing.zeroBulk": ("POST", "/api/fin-accounting/filing-tasks/bulk-mark-zero"),
    "filing.remindNow": ("POST", "/api/fin-accounting/filing/deadlines/remind"),
    "filing.historyReconcile": ("GET", "/api/fin-accounting/filing/history-reconcile"),
    "filing.closeLoopFromHistory": ("POST", "/api/fin-accounting/filing/history-reconcile/close-loop"),
    "filing.coverageCheck": ("GET", "/api/fin-accounting/filing/coverage-check"),
    "filing.runAutomation": ("POST", "/api/fin-accounting/filing/automation/run"),
    "filing.fullCycleRun": ("POST", "/api/fin-accounting/filing/full-cycle/run"),
    "filing.prepBoard": ("GET", "/api/fin-accounting/filing/prep-board"),
    "filing.return.list": ("GET", "/api/fin-accounting/filing/returns"),
    "filing.return.summary": ("GET", "/api/fin-accounting/filing/returns/summary"),
    "filing.return.generate": ("POST", "/api/fin-accounting/filing/returns/generate"),
    "filing.return.get": ("GET", "/api/fin-accounting/filing/returns/:id"),
    "filing.return.patch": ("PATCH", "/api/fin-accounting/filing/returns/:id"),
    "filing.return.submit": ("POST", "/api/fin-accounting/filing/returns/:id/submit"),
    "filing.return.review": ("POST", "/api/fin-accounting/filing/returns/:id/review"),
    "filing.return.autoCheck": ("POST", "/api/fin-accounting/filing/returns/:id/auto-check"),
    "filing.return.prefillCompare": ("POST", "/api/fin-accounting/filing/returns/:id/prefill-compare"),
    "filing.return.officialScript": ("GET", "/api/fin-accounting/filing/returns/:id/official/script"),
    "filing.return.officialScriptSave": ("PUT", "/api/fin-accounting/filing/returns/:id/official/script"),
    "filing.return.officialScan": ("POST", "/api/fin-accounting/filing/returns/:id/official/scan"),
    "filing.return.officialCalibrationAudit": ("POST", "/api/fin-accounting/filing/returns/:id/official/calibration-audit"),
    "filing.return.officialPreflight": ("POST", "/api/fin-accounting/filing/returns/:id/official/preflight"),
    "filing.return.officialCalibrationApply": ("POST", "/api/fin-accounting/filing/returns/:id/official/calibration-apply"),
    "filing.return.officialRun": ("POST", "/api/fin-accounting/filing/returns/:id/official/run"),
    "filing.return.officialBatchRun": ("POST", "/api/fin-accounting/filing/returns/official/batch-run"),
    "filing.task.paymentScript": ("GET", "/api/fin-accounting/filing-tasks/:id/payment-official/script"),
    "filing.task.paymentScriptSave": ("PUT", "/api/fin-accounting/filing-tasks/:id/payment-official/script"),
    "filing.task.paymentScan": ("POST", "/api/fin-accounting/filing-tasks/:id/payment-official/scan"),
    "filing.task.paymentCalibrationAudit": ("POST", "/api/fin-accounting/filing-tasks/:id/payment-official/calibration-audit"),
    "filing.task.paymentPreflight": ("POST", "/api/fin-accounting/filing-tasks/:id/payment-official/preflight"),
    "filing.task.paymentCalibrationApply": ("POST", "/api/fin-accounting/filing-tasks/:id/payment-official/calibration-apply"),
    "filing.task.paymentRun": ("POST", "/api/fin-accounting/filing-tasks/:id/payment-official/run"),
    "filing.task.paymentBatchRun": ("POST", "/api/fin-accounting/filing-tasks/payment-official/batch-run"),
    "filing.task.certificateScript": ("GET", "/api/fin-accounting/filing-tasks/:id/certificate-official/script"),
    "filing.task.certificateScriptSave": ("PUT", "/api/fin-accounting/filing-tasks/:id/certificate-official/script"),
    "filing.task.certificateScan": ("POST", "/api/fin-accounting/filing-tasks/:id/certificate-official/scan"),
    "filing.task.certificateCalibrationAudit": ("POST", "/api/fin-accounting/filing-tasks/:id/certificate-official/calibration-audit"),
    "filing.task.certificatePreflight": ("POST", "/api/fin-accounting/filing-tasks/:id/certificate-official/preflight"),
    "filing.task.certificateCalibrationApply": ("POST", "/api/fin-accounting/filing-tasks/:id/certificate-official/calibration-apply"),
    "filing.task.certificateRun": ("POST", "/api/fin-accounting/filing-tasks/:id/certificate-official/run"),
    "filing.task.certificateBatchRun": ("POST", "/api/fin-accounting/filing-tasks/certificate-official/batch-run"),
}

FINANCE_LEDGER_DESCRIPTION = (
    "正式账套的动作入口(持久化,区别于只算不存的 ai_bookkeeping)。"
    "调 apps/api /api/fin-accounting,权限由后端 RBAC 现问。"
    "action 取值:" + ", ".join(sorted(FINANCE_LEDGER_ROUTES)) + "。"
    "payload 放该动作的参数;路径参数(client/ledger/voucher 的 id、科目 code)也放在 payload 同名键里,"
    "其余键自动成为 query(GET) 或 JSON body。"
    "典型串法:客户上线 = client.create → ledger.create → account.list(自动带 63 科目模板)"
    "→ opening.set(期初)→ voucher.create/import → voucher.post → period.close;"
    "印花税/企业所得税/附加税申报任务算出税额后会自动落税金计提草稿凭证"
    "(印花税借 5403 贷 222110,企业所得税借 5701 贷 222111,"
    "附加税借 5403 贷 222107/222108/222109 并按现行 7%/3%/2% 对任务总额分摊、尾差落分,"
    "地方 5%/1% 城建税地区需人工复核;幂等且不过账);已有税额的任务要补生成计提凭证用 "
    "tax.accrualVoucher(taskId)。"
    "增值税申报任务算出正税额后会自动落「结转未交增值税」草稿凭证(借 222105,贷 222106,留抵/零税额不生成,"
    "幂等且不过账);补生成用 tax.vatTransferVoucher(taskId)。"
    "登记已缴税额(filing.task.update 传 paidAmount)且已缴=应纳、任务已提交/受理时,会自动落缴税草稿凭证"
    "(增值税借 222106,附加税按 7:3:2 借 222107/222108/222109,其他借 222110/222111/222112,"
    "贷 1002 银行存款,幂等且不过账);补生成或指定缴款日期用 "
    "tax.paymentVoucher(taskId, paidDate 可选 YYYY-MM-DD),部分缴款/含滞纳金不自动制单;"
    "若该任务已归档完税凭证,制单或复用缴税凭证时会自动把官方完税凭证挂为凭证附件(幂等)。"
    "需要复核的账套先 review.submit 再 review.approve(复核人须≠制单人)。"
    "金额一律用「元」字符串(如 \"1234.56\"),不要传浮点数。"
)

FINANCE_TAX_DESCRIPTION = (
    "发票、银行对账与税务申报动作入口(持久化)。"
    "调 apps/api /api/fin-accounting,权限由后端 RBAC 现问。"
    "action 取值:" + ", ".join(sorted(FINANCE_TAX_ROUTES)) + "。"
    "payload 放该动作参数;路径参数(ledger/client/invoice/statement/taxProfile 的 id)放同名键。"
    "典型串法:① 发票 = invoice.import → invoice.summary(销项/进项/待认证)→ invoice.status(认证/作废);"
    "② 银行 = bank.account.create → bank.statement.list → bank.autoMatch → 未匹配逐条 "
    "bank.statement.match / ignore → bank.reconcile;"
    "③ 申报 = tax.profile.upsert(税种核定,同税种新建自动停用旧档)→ filing.calendar.ensure"
    "(按月/季/年生成申报任务)→ filing.task.list(到期日)→ filing.task.update(状态推进:"
    "pending→computed→drafted→submitted→accepted);税局取到已申报历史后跑 "
    "filing.historyReconcile(看哪些任务可自动闭环/金额不一致/税局查无记录)→ "
    "filing.closeLoopFromHistory(仅金额一致的自动回填 accepted,歧义/差额不动交人工);"
    "要查「有没有该报没报」跑 filing.coverageCheck(只读体检:按生效税种核定展开已过截止日的期间,"
    "对照税局申报历史与平台已受理任务,列出疑似漏报及证据,不改任何数据);"
    "要现在就把到期的申报一次备好跑 filing.runAutomation(payload 可传 clientId、withinDays 默认 7 天):"
    "补齐未来 3 个月申报日历,对窗口内未编表任务按 VAT→IIT→CIT→STAMP→SURTAX 依赖顺序"
    "先核零申报再取数编表,无确定性取数器的税种不空猜:未手工录入金额时跳过并提示 FIN_MANUAL_AMOUNT_REQUIRED,已有手工录入金额时直接编表(manual_drafted),逐任务返回 zero_filed/derived/manual_drafted/skipped、原因与 autoCheck 自动复核结论,"
    "汇总含 manualDrafted 手工金额直接编表数与 autoCheckFailed 提示有几张草稿仍带阻断项;同时扫描近 180 天已算出正税额、已绑账套但缺计提或增值税结转凭证的任务,"
    "幂等补制对应草稿凭证,结果在 accrualBackfill(candidates/accrualCandidates/accrualCreated/accrualReused/accrualSkipped/"
    "vatTransferCandidates/vatTransferCreated/vatTransferReused/vatTransferSkipped);"
    "并扫描近 180 天已受理、已足额缴款且已绑账套但缺缴税凭证的任务,"
    "幂等补制缴税草稿凭证并把已归档完税凭证自动挂为附件,结果在 postFiling(candidates/voucherCreated/voucherReused/certificateAttached/skipped);"
    "只生成草稿申报表与计提/结转/缴税草稿凭证,不自动提交申报、不自动缴款;"
    "④ 申报表 = filing.return.generate(按任务编表,草稿可重编;生成时自动做确定性复核并把结论写入表体 autoCheck)→ "
    "filing.return.get(看表体与 autoCheck 结论)→ filing.return.patch(草稿/驳回时改表体,改后自动重算 autoCheck)→ "
    "filing.return.autoCheck(按需重跑复核:查表头/表体合计/表样锚点行/申报任务金额是否一致;有 error 时 submit 与 review 通过会被阻断,"
    "warning 如人工行未补录、未做预填比对不阻断)→ filing.return.submit(提交复核前自动复跑 autoCheck,有阻断项返回错误原因)→ "
    "filing.return.prefillCompare(填 amount=税局预填应纳税额,或 manualChecked=true+note 说明平台无预填已人工核对;"
    "比对不一致会落痕并返回差额,复核通过前应先做)→ filing.return.review(approve=true/false 复核;通过前自动复跑 autoCheck);"
    "filing.return.list / filing.return.summary 查表清单与审批进度;"
    "⑤ 多客户办税总控直接用 filing.prepBoard(可按 clientId、today、horizonDays=1-120 过滤):"
    "逐任务返回每张申报表的 autoCheck/人工待补行/税局预填比对状态、blockers 阻断原因,并给出 nextAction"
    "(generate_return 取数编表(无确定性取数器的税种须先经 filing.task.update 手工录入 taxableBase/taxAmount 再编表)→enter_manual_amount 该税种无自动取数器且未录金额,先请用户提供计税依据与应纳税额并调 filing.task.update 录入,再调 filing.return.generate→fix_blockers 处理阻断→fill_manual_lines 补人工行→prefill_compare 做预填比对→"
    "submit_review 提交复核→review_return 复核→calibrate_filing_script 该税种申报脚本 tx_<税种> 尚未校准,"
    "先打开真实申报页面做 officialScan、保存校准步骤并 officialPreflight 通过→report_and_register 到电子税务局报送并登记受理;"
    "已受理(accepted)任务继续按缴款与完税凭证状态给出后续动作:calibrate_payment_script 缴款脚本 pay_<税种> 未校准,"
    "先对真实缴款页面做 paymentScan、保存校准步骤并 paymentPreflight 通过、pay_tax 未缴"
    "(调 filing.task.paymentRun 或 paymentBatchRun)、"
    "reconcile_payment 部分缴款或超额需人工核对勿重复缴款、calibrate_certificate_script 完税凭证脚本 cert_<税种> 未校准,"
    "先对真实完税证明页面做 certificateScan、保存校准步骤通过后 fetch_certificate 已足额缴款但未归档完税凭证"
    "(调 certificateRun 或 certificateBatchRun)、bind_ledger 已归档凭证但客户未绑定账套需先绑定、"
    "book_payment_voucher 已归档凭证且有账套但缺缴税凭证(调 tax.paymentVoucher,已归档完税凭证会自动挂到凭证附件)、"
    "completed 已申报足额缴款并归档凭证且缴税凭证已存在),"
    "并返回 taxAmount/paidAmount/unpaidAmount/ledgerId/paymentVoucherId/certificateArchived/certificateDownloadPath/manualEntryRequired,"
    "以及 scriptReadiness(申报/缴款/完税凭证三类官方页面脚本的 key/calibrated/version/calibratedAt)与 scriptBlockers 脚本缺口说明;"
    "nextAction 以 calibrate_ 开头时必须先按对应税种扫描真实页面、保存校准脚本并通过预检,不得跳过校准或伪造已校准;"
    "summary(客户数/任务数/逾期数/阻断数/已受理数 accepted/待缴款数 unpaid/待缴金额 unpaidAmount/待取凭证数 certificatePending/待补缴税凭证数 voucherPending/待校准脚本数 scriptPending/已完成数 completed/各动作任务数)与 clients 客户维度汇总;"
    "按 nextAction 顺序逐项调对应 filing.return.* / filing.task.* 工具即可把到期任务推进到报送、缴款与凭证归档;"
    "全流程自动闭环可直接调 filing.fullCycleRun(payload 传 clientId/period 可选、confirm=true、expectedTotalTaxAmount=本批可缴任务应纳税额合计、withinDays 可选):"
    "一次确认后按 备表(filing.runAutomation)→官方报送(officialBatchRun)→官方缴款(paymentBatchRun,必须给 expectedTotalTaxAmount 才执行,未传则明确跳过缴款)→取回完税凭证(certificateBatchRun)→申报后自动记账补齐(再次 filing.runAutomation,幂等补制计提/增值税结转/缴税草稿凭证并挂接已归档完税凭证) 顺序复用既有硬闸门,"
    "任一环节失败或进入不确定状态立即停住并返回 stages 每阶段状态、stoppedAt 失败阶段原因与各阶段结果(stages/结果新增 bookkeeping);"
    "记账补齐失败只标记 bookkeeping 阶段失败并明确提示申报、缴款与取证结果不受影响,不会把已完成官方结果说成失败或重做;"
    "没有可缴任务/可取证任务会标记为 skipped 并继续后续环节,不得把 skipped 当成完成;"
    "执行前必须先按 prepBoard 的 scriptReadiness/scriptBlockers 确认三类脚本已校准并复述金额取得确认,不得伪造校准;"
    "⑥ 电子税务局自动操作(真实操作官方页面,不是只登记人工已报):电子税务局登录态由管理员号池(tax_session_vault, accountKey=admin)后台持续保活,"
    "openTaxSession 会在内置浏览器尚未打开税局页时自动通过桌面端内置浏览器导航到税局首页(https://etax.jilin.chinatax.gov.cn:8443/loginb/),"
    "并把号池保活的 Cookie 与 localStorage 补种到页面,不要要求用户重新登录;"
    "若返回 FILING_OFFICIAL_SESSION_MISSING,按提示检查桌面端是否在线与号池状态;"
    "只有提示自动打开失败时,才用 desktop_browser 的 navigate 兜底打开税局首页后重试;"
    "只有号池缺失或明确 reauth_required 且自动续期失败时,才请用户完成一次企业登录(含实名/CA/扫码)后 AI 接管;"
    "filing.return.officialScript 读取该税种申报表的官方页面步骤脚本与是否已校准;"
    "filing.return.officialScan 只读扫描当前电子税务局页面的标题/文字/按钮/输入框/下拉/同源与跨域 iframe,"
    "返回 guidance 定位提示与 availableVars 可填变量(页面按钮可用于 clickText/clickAnyText,"
    "带唯一 id/name/data-testid 的按钮和输入项会返回 selector 稳定定位器并在 guidance 列出,可用 click/type 指定 selector 精确操作;"
    "输入项用 typeByLabel,下拉用 selectByLabel);"
    "AI 先调 officialScan 依据真实页面编写步骤,不得凭猜测编造页面文字或定位器;"
    "保存前调 filing.return.officialCalibrationAudit(可传候选 steps,省略则体检已存档脚本):只读扫描当前税局页面并复用申报硬校验做静态体检,"
    "返回 blockers/warnings/safety/scanAudit/guidance;缺最终提交动作、含缴款/扣款/作废按钮、页面跳转前定位不到元素或变量未定义等会进入 blockers,"
    "跳转后的步骤标为无法核对而不误报;该体检不点击不保存,按 blockers 修正后再保存与 preflight;"
    "filing.return.officialScriptSave 保存校准后的步骤(steps 为官方渠道步骤数组,含 click/typeByLabel/selectByLabel/assertAnyText/extract 等,"
    "最终提交按钮步骤必须带 commit=true,页面回执编号用 extract 命名为 officialRef;脚本禁止包含缴款/扣款/作废申报类按钮);"
    "filing.return.officialPreflight 会真实打开电子税务局页面按脚本执行到提交前一步就停住,不提交,用于核对定位器与页面文字;"
    "保存前可传候选 steps 直接试跑(不保存、不改已存档脚本,回执 source=candidate),不传则使用已存档脚本(source=stored);"
    "filing.return.officialCalibrationApply(必须传候选 steps)会先做同一套真实页面预检(停在最终提交前,不报送)再保存为已校准申报脚本,"
    "预检失败不保存且已存档脚本保持原样,预检与保存两份回执一起返回;"
    "filing.return.officialRun(必须传 confirm=true,且只能在本表已复核通过 approved、autoCheck 通过、已完成税局预填比对一致、脚本已校准时执行)"
    "会真实执行页面填报并点击最终提交,成功后回写申报表 filed、申报任务 accepted 与回执号;"
    "若失败在提交之前可直接修正后重试,若已进入提交阶段则返回“可能已提交”并禁止自动重试,必须先到电子税务局核对状态;"
    "多张已复核表一次批量报送可用 filing.return.officialBatchRun(payload 可传 clientId、period、confirm=true):"
    "先按单表同一套硬闸门筛出可报项,逐表执行并在任一表失败或提交阶段不确定时立即停止后续,返回 results/skipped/remaining 与 stoppedAt;"
    "AI 不得在未向用户复述本批全部可报申报表、所属期间与应纳税额并得到明确确认前调用 officialRun 或 officialBatchRun;"
    "⑦ 电子税务局缴款自动操作(申报任务已受理 accepted 且应纳税额>0 时,把申报受理推进到实际完税并自动制单):"
    "filing.task.paymentScript 读取该税种缴款页面脚本(pay_<税种>)与是否已校准;"
    "filing.task.paymentScan 只读扫描当前电子税务局缴款页面的标题/文字/按钮/输入框/下拉/iframe,不点击不扣款,"
    "返回 guidance 与 availableVars(含 taskId/period/taxType/taxAmount/paidAmount/receiptNo),"
    "按钮与输入项的稳定定位器 selector 同申报扫描规则返回;"
    "AI 先扫描真实缴款页面再写脚本,不得猜定位器;"
    "保存前调 filing.task.paymentCalibrationAudit(可传候选 steps 或省略体检已存档脚本):只读扫描当前页面并复用缴款硬校验,"
    "检查唯一 commit:true 缴款按钮、paidAmount 实缴金额提取、当前页按钮/字段匹配与变量定义,返回 blockers/warnings/scanAudit;不点击不扣款;"
    "filing.task.paymentScriptSave 保存校准后的缴款步骤:导航/查询按钮若文字含“缴款”但不是最终付款动作必须显式写 commit:false,"
    "全脚本只能有一个最终缴款/扣款/清缴按钮标记 commit=true;脚本禁止点击作废申报/提交申报类按钮;"
    "回执/税票号用 extract 命名 officialRef(或 receiptNo),实际缴款金额用 extract 命名 paidAmount;"
    "filing.task.paymentPreflight 会真实打开缴款页面执行到最终缴款按钮前就停住,不付款,用于核验定位器;"
    "保存前可传候选 steps 直接试跑(不保存、不改已存档脚本,回执 source=candidate),不传则使用已存档脚本(source=stored);"
    "filing.task.paymentCalibrationApply(必须传候选 steps)会先做同一套真实页面预检(停在最终缴款按钮前,不付款)再保存为已校准缴款脚本,"
    "预检失败不保存且已存档脚本保持原样,预检与保存两份回执一起返回;"
    "filing.task.paymentRun(必须传 confirm=true 与 expectedTaxAmount=申报任务应纳税额,逐分一致)才会真实点击缴款;"
    "成功后回写任务 paidAmount 与 officialPayment 回执,并复用现有 tax.paymentVoucher 自动生成缴税草稿凭证;"
    "若该税种已校准完税凭证下载脚本(cert_<税种>),缴款成功后还会自动尝试取回并归档官方完税凭证,结果返回 taxCertificate/certificateWarning,凭证取回失败不影响已成功的缴款状态;"
    "已缴、部分缴款、零税额、上次缴款不确定均会阻断;若进入缴款阶段后出错或页面回执/金额缺失、不一致,"
    "会标记不确定并禁止自动重试,必须先到电子税务局核对缴款记录与税票;"
    "AI 不得在未向用户复述税种、所属期间与缴款金额并得到明确确认前调用 paymentRun;"
    "多张已受理任务需要一次批量缴款可用 filing.task.paymentBatchRun(payload 可传 clientId、period、confirm=true、expectedTotalTaxAmount=本批可缴任务应纳税额合计):"
    "先按单任务同一套硬闸门筛出可缴项(已缴/部分缴款/零税额/未受理/脚本未校准/上次不确定逐条带原因跳过),"
    "确认合计金额与本批可缴任务应纳税额合计逐分一致才执行,逐任务复用同一套缴款逻辑,"
    "任一任务失败立即停止后续,返回 results/skipped/remaining/stoppedAt 与每笔缴款回执、自动生成的缴税凭证编号;"
    "AI 不得在未向用户复述本批全部待缴任务(税种、所属期间、每笔金额)与合计金额并得到明确确认前调用 paymentBatchRun;"
    "⑧ 电子税务局完税凭证自动取回归档(申报任务已受理、应纳税额>0 且已缴税额与应纳税额逐分相等后,把完税结果推进到官方凭证留档;"
    "paymentRun/paymentBatchRun 成功后会先自动尝试一次取回,脚本未校准或取回失败只返回 certificateWarning,可再用 certificateRun 单独重试):"
    "filing.task.certificateScript 读取该税种完税凭证下载脚本(cert_<税种>)与是否已校准,并返回 archived/certificate 看是否已归档;"
    "filing.task.certificateScan 只读扫描当前电子税务局完税证明/证明开具页面,返回 guidance 与 availableVars,"
    "按钮与输入项的稳定定位器 selector 同申报扫描规则返回,不点击不下载;"
    "AI 先扫描真实页面再写脚本,不得猜定位器;"
    "保存前调 filing.task.certificateCalibrationAudit(可传候选 steps 或省略体检已存档脚本):只读扫描当前页面并复用完税凭证硬校验,"
    "检查只读限制、name:\"certificate\" 下载步骤、certificateUrl 等变量是否已提取、当前页按钮/字段匹配,返回 blockers/warnings/scanAudit;不点击不下载;"
    "filing.task.certificateScriptSave 保存校准后的下载步骤:只允许查询/开具/下载动作,禁止缴款/扣款/作废/提交申报类按钮,"
    "脚本不能包含任何提交动作(导航按钮含提交/保存字样必须显式 commit:false),必须包含命名 name:\"certificate\" 的 fetchFile 步骤"
    "(通常先 extract 命名 certificateUrl 再 fetchFile url:\"${certificateUrl}\",官方编号可 extract 命名 officialRef);"
    "filing.task.certificatePreflight 会真实执行下载到内存并用官方证据闸门校验电子税务局 https 域名、非空与 PDF 文件头,不落盘不改数据;"
    "保存前可传候选 steps 直接试跑(不落盘、不写任务数据、不改已存档脚本,回执 source=candidate),不传则使用已存档脚本(source=stored);"
    "filing.task.certificateCalibrationApply(必须传候选 steps)会先真实下载到内存并通过官方证据闸门预检(不落盘、不写任务数据)再保存为已校准下载脚本,"
    "预检失败不保存且已存档脚本保持原样,预检与保存两份回执一起返回;"
    "filing.task.certificateRun 执行下载并在校验通过后原样归档官方 PDF 到私有存证目录,在申报任务 receiptPayload.taxCertificate 写入 sha256/来源地址/官方编号/时间,"
    "返回 certificate.downloadPath 供下载原件;重复执行可刷新归档,失败不触碰缴款与申报状态;"
    "AI 不得伪造、重排或用系统自排凭证代替官方完税凭证;若页面下载地址不是电子税务局 https 官方域名或不是 PDF,会直接拒收;"
    "历史已缴或脚本后补校准的任务可批量补取: filing.task.certificateBatchRun(payload 可传 clientId、period,单批最多 50 条)"
    "先筛选已受理、已缴税且尚未归档的任务,逐条复用单任务同一套门槛与官方证据校验,已归档/未缴/部分缴/金额不一致/脚本未校准逐条带原因跳过;"
    "取回为只读操作,单条失败不终止后续,返回 results/skipped 与每条 taxCertificate,失败项可再次执行重试;"
    "归档成功时若该任务已生成缴税草稿凭证(tax-payment 来源),自动把官方完税凭证挂为该凭证附件并同步附件数量,"
    "返回 voucherAttachment(含凭证号/附件号/alreadyAttached);挂载失败只返回 attachmentWarning,不影响凭证归档。"
)


async def finance_ledger_ops(arguments: Any) -> dict[str, Any]:  # noqa: ARG001
    """账套主干动作(客户/科目/期初/凭证/报表/结账/复核)。"""
    return await dispatch("finance_ledger_ops", arguments, FINANCE_LEDGER_ROUTES)


async def finance_tax_ops(arguments: Any) -> dict[str, Any]:  # noqa: ARG001
    """发票/银行对账/税种核定/申报日历动作。"""
    return await dispatch(
        "finance_tax_ops",
        arguments,
        FINANCE_TAX_ROUTES,
        timeouts={
            "filing.runAutomation": 120.0,
            "filing.fullCycleRun": 1200.0,
            "filing.return.officialScan": 60.0,
            "filing.return.officialCalibrationAudit": 60.0,
            "filing.return.officialPreflight": 120.0,
            "filing.return.officialCalibrationApply": 120.0,
            "filing.return.officialRun": 180.0,
            "filing.return.officialBatchRun": 600.0,
            "filing.task.paymentScan": 60.0,
            "filing.task.paymentCalibrationAudit": 60.0,
            "filing.task.paymentPreflight": 120.0,
            "filing.task.paymentCalibrationApply": 120.0,
            "filing.task.paymentRun": 180.0,
            "filing.task.paymentBatchRun": 600.0,
            "filing.task.certificateScan": 60.0,
            "filing.task.certificateCalibrationAudit": 60.0,
            "filing.task.certificatePreflight": 180.0,
            "filing.task.certificateCalibrationApply": 180.0,
            "filing.task.certificateRun": 180.0,
            "filing.task.certificateBatchRun": 600.0,
        },
    )
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
