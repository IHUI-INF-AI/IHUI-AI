# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""Python 工具的 ITCP 契约声明（O22）—— 单一真相源。

为什么存在：`protocol/itcp-registry.json` 过去只有 TS 面（apps/cli/src/tools），
`apps/ai-service/app/tools/` 的 53 枚工具 0 契约，导致"工具清单"有两套说法。
本文件把 Python 面的 permission 档集中声明在一处，由 `scripts/itcp-export.mjs`
读取并并入同一份注册表。

为什么集中而不是逐函数加装饰器：53 枚工具散在 24 个文件里，逐文件加装饰器会让
每次合并都撞同一批文件；集中一处的代价是"声明与实现可能漂移"，因此配套两条判据：
① `scripts/itcp-export.mjs` 每轮扫描实际工具面，声明里多出/缺少的名字当场报出来；
② 每条的 `evidence` 字段写清定档依据（docstring 原句或 HTTP 端点），供复核。

定档判据（与 TS 面 `contract:` 同语义）：
- riskLevel：read 只读；write 改服务端状态或落盘；dangerous 对外发布/不可逆回滚。
- effectScope：none 纯本地计算；workspace 落盘到工作区；network 出网；system 改服务端状态。
- requiresApproval：写系统状态一律 True（服务端有独立鉴权时也一样，审批是客户端第二道闸）。
- alwaysAsk：dangerous 且不可撤销时为 True。
"""

from __future__ import annotations

# 键 = 工具函数名（与函数定义逐字一致，导出器按名绑定）
TOOL_CONTRACTS: dict[str, dict[str, object]] = {
    # ── 交付物与文档 ────────────────────────────────────────────────
    "create_artifact": {
        "permissionKey": "artifact.create.write",
        "riskLevel": "write",
        "effectScope": "workspace",
        "requiresApproval": False,
        "alwaysAsk": None,
        "evidence": "落盘交付物（html_report/slides/sheet/doc/video_ref），失败自兜底；产物可删可重生成",
    },
    "generate_chart": {
        "permissionKey": "artifact.chart.write",
        "riskLevel": "write",
        "effectScope": "workspace",
        "requiresApproval": False,
        "alwaysAsk": None,
        "evidence": "生成 ECharts HTML 落盘；纯新增文件，不覆盖既有内容",
    },
    "generate_report": {
        "permissionKey": "artifact.report.write",
        "riskLevel": "write",
        "effectScope": "workspace",
        "requiresApproval": False,
        "alwaysAsk": None,
        "evidence": "生成报表/汇报 HTML 落盘；纯新增文件",
    },
    "parse_document": {
        "permissionKey": "document.parse.read",
        "riskLevel": "read",
        "effectScope": "none",
        "requiresApproval": False,
        "alwaysAsk": None,
        "evidence": "解析本地文档为文本，不写任何状态",
    },
    "document_tables": {
        "permissionKey": "document.tables.read",
        "riskLevel": "read",
        "effectScope": "none",
        "requiresApproval": False,
        "alwaysAsk": None,
        "evidence": "提取表格为二维文本 + GFM/CSV 字符串返回，不落盘",
    },
    "extract_document_assets": {
        "permissionKey": "document.assets.write",
        "riskLevel": "write",
        "effectScope": "workspace",
        "requiresApproval": False,
        "alwaysAsk": None,
        "evidence": "把文档内嵌图片/对象落盘到项目临时目录，返回清单",
    },
    "init_agents_md": {
        "permissionKey": "workspace.agents_md.write",
        "riskLevel": "write",
        "effectScope": "workspace",
        "requiresApproval": False,
        "alwaysAsk": None,
        "evidence": "扫描工作区生成 AGENTS.md 草稿，docstring 明确默认不落盘",
    },
    # ── 内容与发布 ──────────────────────────────────────────────────
    "generate_content": {
        "permissionKey": "content.generate.write",
        "riskLevel": "write",
        "effectScope": "network",
        "requiresApproval": False,
        "alwaysAsk": None,
        "evidence": "走 auto 模型路由出稿，返回正文；不落库、不发布",
    },
    "precheck_content": {
        "permissionKey": "content.precheck.read",
        "riskLevel": "read",
        "effectScope": "none",
        "requiresApproval": False,
        "alwaysAsk": None,
        "evidence": "标题/字数/话题词/承诺词/硬引导纯本地规则校验",
    },
    "rewrite_content": {
        "permissionKey": "content.rewrite.write",
        "riskLevel": "write",
        "effectScope": "network",
        "requiresApproval": False,
        "alwaysAsk": None,
        "evidence": "走 auto 模型路由按平台改写原稿，返回正文；不落库、不发布",
    },
    "generate_titles": {
        "permissionKey": "content.titles.write",
        "riskLevel": "write",
        "effectScope": "network",
        "requiresApproval": False,
        "alwaysAsk": None,
        "evidence": "走 auto 模型路由生成候选标题与话题词，返回数组；不落库、不发布",
    },
    "generate_script": {
        "permissionKey": "content.script.write",
        "riskLevel": "write",
        "effectScope": "network",
        "requiresApproval": False,
        "alwaysAsk": None,
        "evidence": "走 auto 模型路由按痛点-方案-价值-互动结构出口播稿；不落库、不发布",
    },
    "translate_content": {
        "permissionKey": "content.translate.write",
        "riskLevel": "write",
        "effectScope": "network",
        "requiresApproval": False,
        "alwaysAsk": None,
        "evidence": "走 auto 模型路由把原文翻译成目标语种，返回译文；不落库",
    },
    "generate_lesson_plan": {
        "permissionKey": "education.lesson.write",
        "riskLevel": "write",
        "effectScope": "network",
        "requiresApproval": False,
        "alwaysAsk": None,
        "evidence": "走 auto 模型路由生成教案/课件大纲/作业，返回文本；不落库",
    },
    "prepare_publish_draft": {
        "permissionKey": "publish.draft.write",
        "riskLevel": "write",
        "effectScope": "workspace",
        "requiresApproval": False,
        "alwaysAsk": None,
        "evidence": "出稿→合规→落草稿，docstring 明确仍待人确认、合规阻断不落库",
    },
    "list_publish_accounts": {
        "permissionKey": "publish.account.read",
        "riskLevel": "read",
        "effectScope": "network",
        "requiresApproval": False,
        "alwaysAsk": None,
        "evidence": "只列账号；docstring 明确不读取、不解密凭据",
    },
    "check_account_health": {
        "permissionKey": "publish.account.read",
        "riskLevel": "read",
        "effectScope": "network",
        "requiresApproval": False,
        "alwaysAsk": None,
        "evidence": "只读聚合发布账号状态与会话快照，不读凭据、不触发平台请求、不改任何状态",
    },
    "renew_account_session": {
        "permissionKey": "publish.account.renew",
        "riskLevel": "write",
        "effectScope": "system",
        "requiresApproval": True,
        "alwaysAsk": None,
        "evidence": "经既有 /api/publish/accounts/:id/refresh-cookie 触发单账号 Cookie 保活，写会话状态需审批",
    },
    "start_account_connect": {
        "permissionKey": "publish.account.connect",
        "riskLevel": "write",
        "effectScope": "system",
        "requiresApproval": True,
        "alwaysAsk": None,
        "evidence": "经既有 /api/publish/scan-login/start 启动扫码任务，不接收密码/验证码；需用户本人在账号池扫码确认",
    },
    "publish_preflight": {
        "permissionKey": "publish.preflight.read",
        "riskLevel": "read",
        "effectScope": "none",
        "requiresApproval": False,
        "alwaysAsk": None,
        "evidence": "只读预检，docstring 明确不创建任务",
    },
    "create_publish_draft": {
        "permissionKey": "publish.draft.write",
        "riskLevel": "write",
        "effectScope": "workspace",
        "requiresApproval": False,
        "alwaysAsk": None,
        "evidence": "只落 status='draft'，docstring 明确不执行、不排期",
    },
    "update_publish_draft": {
        "permissionKey": "publish.draft.write",
        "riskLevel": "write",
        "effectScope": "workspace",
        "requiresApproval": False,
        "alwaysAsk": None,
        "evidence": "只允许改 draft，改完重新预检仍保持 draft",
    },
    "list_publish_tasks": {
        "permissionKey": "publish.task.read",
        "riskLevel": "read",
        "effectScope": "network",
        "requiresApproval": False,
        "alwaysAsk": None,
        "evidence": "只读任务队列，不含正文与凭据",
    },
    "get_publish_task": {
        "permissionKey": "publish.task.read",
        "riskLevel": "read",
        "effectScope": "network",
        "requiresApproval": False,
        "alwaysAsk": None,
        "evidence": "只读单任务详情：状态/逐平台结果/失败原因/指标快照，不改任何状态",
    },
    "get_publish_acceptance": {
        "permissionKey": "publish.acceptance.read",
        "riskLevel": "read",
        "effectScope": "none",
        "requiresApproval": False,
        "alwaysAsk": None,
        "evidence": "只读验收矩阵，docstring 明确不触发平台请求",
    },
    "get_publish_stats": {
        "permissionKey": "publish.stats.read",
        "riskLevel": "read",
        "effectScope": "network",
        "requiresApproval": False,
        "alwaysAsk": None,
        "evidence": "只读统计快照：任务成功率/平台耗时/播放互动汇总，不改任何状态",
    },
    "review_publish_task": {
        "permissionKey": "publish.review.read",
        "riskLevel": "read",
        "effectScope": "network",
        "requiresApproval": False,
        "alwaysAsk": None,
        "evidence": "只读单任务详情后调用模型生成复盘文本，不落库、不改任务状态、不编造指标",
    },
    # ── 知识 / 学习 ────────────────────────────────────────────────
    "search_knowledge": {
        "permissionKey": "knowledge.search.read",
        "riskLevel": "read",
        "effectScope": "network",
        "requiresApproval": False,
        "alwaysAsk": None,
        "evidence": "检索/清单只读；入库分支走内部凭据注入的归属，不暴露他人数据",
    },
    "extract_knowledge_cards": {
        "permissionKey": "knowledge.cards.write",
        "riskLevel": "write",
        "effectScope": "system",
        "requiresApproval": True,
        "alwaysAsk": None,
        "evidence": "模型从给定文本抽知识卡并经既有 /api/knowledge-cards 接口写入当前用户知识卡库；写服务端状态需审批",
    },
    "export_knowledge": {
        "permissionKey": "knowledge.read",
        "riskLevel": "read",
        "effectScope": "network",
        "requiresApproval": False,
        "alwaysAsk": None,
        "evidence": "只读当前用户的知识库文档与切片并拼装 Markdown/JSON 正文，不写服务端状态",
    },
    "generate_learning_report": {
        "permissionKey": "education.report.read",
        "riskLevel": "read",
        "effectScope": "network",
        "requiresApproval": False,
        "alwaysAsk": None,
        "evidence": "只读当前用户批改记录的既有聚合端点 /api/ai-marking/report，不写状态、不读他人数据",
    },
    "get_parent_progress": {
        "permissionKey": "education.progress.read",
        "riskLevel": "read",
        "effectScope": "network",
        "requiresApproval": False,
        "alwaysAsk": None,
        "evidence": "只读当前用户批改聚合端点 /api/ai-marking/analysis，不写状态、不读他人数据",
    },
    "edit_image_basic": {
        "permissionKey": "media.image.edit",
        "riskLevel": "read",
        "effectScope": "network",
        "requiresApproval": False,
        "alwaysAsk": None,
        "evidence": "本机 Pillow 做确定性基础编辑（旋转/翻转/裁剪/缩放/调色/加边），只读公网图片或 data URI，输出 data URI，不调用计费服务、不写服务端状态",
    },
    "ai_tutor": {
        "permissionKey": "learning.tutor.read",
        "riskLevel": "write",
        "effectScope": "system",
        "requiresApproval": True,
        "alwaysAsk": None,
        "evidence": "讲解/出题/查进度只读；grade 上传作业图走个人号池批改并落本人批改记录，不扣智汇值、不对外发布",
    },
    # ── 自动化 ────────────────────────────────────────────────────
    "create_automation": {
        "permissionKey": "automation.create.write",
        "riskLevel": "write",
        "effectScope": "system",
        "requiresApproval": True,
        "alwaysAsk": None,
        "evidence": "POST /api/automations 创建定时任务；会持续产生后台副作用，属改系统状态",
    },
    # ── 财务 ──────────────────────────────────────────────────────
    "finance_ledger_ops": {
        "permissionKey": "finance.ledger.write",
        "riskLevel": "write",
        "effectScope": "system",
        "requiresApproval": True,
        "alwaysAsk": None,
        "evidence": "账套主干：客户/科目/期初/凭证/报表/结账/复核，全部改服务端账务状态",
    },
    "finance_tax_ops": {
        "permissionKey": "finance.tax.write",
        "riskLevel": "write",
        "effectScope": "system",
        "requiresApproval": True,
        "alwaysAsk": None,
        "evidence": "发票/银行对账/税种核定/申报日历，改服务端税务状态",
    },
    "ai_bookkeeping": {
        "permissionKey": "finance.bookkeeping.write",
        "riskLevel": "write",
        "effectScope": "system",
        "requiresApproval": True,
        "alwaysAsk": None,
        "evidence": "一键代账：业务流水→分录→凭证→试算平衡→结账→报表，分阶段落库可续跑",
    },
    "ai_tax_filing": {
        "permissionKey": "finance.filing.write",
        "riskLevel": "write",
        "effectScope": "system",
        "requiresApproval": True,
        "alwaysAsk": None,
        "evidence": "一键报税：取数→五项计提→勾稽校验→申报表草案；docstring 明确不代理对外报送",
    },
    "ai_reimbursement": {
        "permissionKey": "finance.reimbursement.write",
        "riskLevel": "write",
        "effectScope": "system",
        "requiresApproval": True,
        "alwaysAsk": None,
        "evidence": "费用明细→进项抵扣+个税口径+合规校验+分录草案，写服务端报销状态",
    },
    "social_insurance_calc": {
        "permissionKey": "finance.social_insurance.read",
        "riskLevel": "read",
        "effectScope": "none",
        "requiresApproval": False,
        "alwaysAsk": None,
        "evidence": "逐人五险一金精算，纯计算返回，不落库",
    },
    "special_deduction_calc": {
        # 2026-12-08 重修:此前声明 write/workspace/requiresApproval=True,与它的
        # 兄弟工具 social_insurance_calc(read/none/False)分档不一致,也与
        # `tool_plan_policy.PLAN_READ_ONLY_EXACT`(登记为只读、整份计划免审)打架。
        # 后果实测:同一份纯算数,经 run_tool_plan 能跑通,单独调用却因契约抬升
        # 进人工审批门、评测服无人点 ⇒ Approval timeout,模型连试三次被判死循环。
        # 它只读入参、产明细到 tmp/artifacts,不写服务端账务 ⇒ 与社保精算同档。
        "permissionKey": "finance.special_deduction.read",
        "riskLevel": "read",
        "effectScope": "none",
        "requiresApproval": False,
        "alwaysAsk": None,
        "evidence": "七项专项附加扣除逐人计算并落明细到 tmp/artifacts，纯计算，不写服务端账务",
    },
    "ai_payroll_handoff": {
        "permissionKey": "finance.payroll_handoff.write",
        "riskLevel": "write",
        "effectScope": "system",
        "requiresApproval": True,
        "alwaysAsk": None,
        "evidence": "POST /api/hr-payroll/handoff 生成财务交割凭证，写服务端",
    },
    # ── HR ────────────────────────────────────────────────────────
    "hr_my_payroll_periods": {
        "permissionKey": "hr.self.read",
        "riskLevel": "read",
        "effectScope": "network",
        "requiresApproval": False,
        "alwaysAsk": None,
        "evidence": "列本人工资单月份，归属由 uid 强制注入",
    },
    "hr_my_payroll": {
        "permissionKey": "hr.self.read",
        "riskLevel": "read",
        "effectScope": "network",
        "requiresApproval": False,
        "alwaysAsk": None,
        "evidence": "查本人某月工资单，只读",
    },
    "hr_my_attendance": {
        "permissionKey": "hr.self.read",
        "riskLevel": "read",
        "effectScope": "network",
        "requiresApproval": False,
        "alwaysAsk": None,
        "evidence": "查本人考勤，只读",
    },
    "hr_my_leaves": {
        "permissionKey": "hr.self.read",
        "riskLevel": "read",
        "effectScope": "network",
        "requiresApproval": False,
        "alwaysAsk": None,
        "evidence": "查本人请假单，只读",
    },
    "hr_payroll_calc": {
        "permissionKey": "hr.payroll.write",
        "riskLevel": "write",
        "effectScope": "system",
        "requiresApproval": True,
        "alwaysAsk": None,
        "evidence": "POST /api/hr-payroll/calculate 管理侧月度算薪，写服务端",
    },
    "hr_insurance_readiness": {
        "permissionKey": "hr.salary_config.read",
        "riskLevel": "read",
        "effectScope": "network",
        "requiresApproval": False,
        "alwaysAsk": None,
        "evidence": "docstring 明确 GET 只读体检",
    },
    "hr_org_ops": {
        "permissionKey": "hr.org.write",
        "riskLevel": "write",
        "effectScope": "system",
        "requiresApproval": True,
        "alwaysAsk": None,
        "evidence": "部门/员工主数据 GET+POST 读写，写分支改组织架构",
    },
    "hr_import_ops": {
        "permissionKey": "hr.import.write",
        "riskLevel": "write",
        "effectScope": "system",
        "requiresApproval": True,
        "alwaysAsk": None,
        "evidence": "考勤/请假/加班/外出表导入：上传→核对→确认/作废，改服务端原始数据",
    },
    "hr_settle_ops": {
        "permissionKey": "hr.settle.write",
        "riskLevel": "write",
        "effectScope": "system",
        "requiresApproval": True,
        "alwaysAsk": None,
        "evidence": "日结/月结汇总四类原始数据为月度考勤，写服务端结算状态",
    },
    "hr_lifecycle_ops": {
        "permissionKey": "hr.lifecycle.write",
        "riskLevel": "write",
        "effectScope": "system",
        "requiresApproval": True,
        "alwaysAsk": None,
        "evidence": "合同/转正/离职/招聘动作，改员工生命周期状态",
    },
    "hr_payout_ops": {
        "permissionKey": "hr.payout.write",
        "riskLevel": "write",
        "effectScope": "system",
        "requiresApproval": True,
        "alwaysAsk": None,
        "evidence": "发薪闭环动作，改薪酬发放状态",
    },
    "hr_gap_ops": {
        "permissionKey": "hr.gap.write",
        "riskLevel": "write",
        "effectScope": "system",
        "requiresApproval": True,
        "alwaysAsk": None,
        "evidence": "排班/社保增减员/年终奖/经济补偿/算薪复核，改服务端 HR 状态",
    },
    # ── 生成式应用 ────────────────────────────────────────────────
    "plan_gen_app": {
        "permissionKey": "genapp.plan.read",
        "riskLevel": "read",
        "effectScope": "network",
        "requiresApproval": False,
        "alwaysAsk": None,
        "evidence": "生成应用方案（计划态），不落应用、不发布",
    },
    "create_gen_app": {
        "permissionKey": "genapp.create.write",
        "riskLevel": "write",
        "effectScope": "workspace",
        "requiresApproval": False,
        "alwaysAsk": None,
        "evidence": "按方案创建应用（工作区内新产物）",
    },
    "query_gen_app_records": {
        "permissionKey": "genapp.records.read",
        "riskLevel": "read",
        "effectScope": "network",
        "requiresApproval": False,
        "alwaysAsk": None,
        "evidence": "按应用权限读记录，管理方看全部、访客只看自己（API 侧判定）",
    },
    "review_gen_app_records": {
        "permissionKey": "genapp.records.review",
        "riskLevel": "write",
        "effectScope": "system",
        "requiresApproval": True,
        "alwaysAsk": None,
        "evidence": "docstring 明确必须用户在对话里确认 confirmed=true 才可调用，改记录审核态",
    },
    "rollback_gen_app": {
        "permissionKey": "genapp.rollback.dangerous",
        "riskLevel": "dangerous",
        "effectScope": "system",
        "requiresApproval": True,
        "alwaysAsk": True,
        "evidence": "回滚到已发布版本，docstring 明确需 confirmed=true；覆盖线上版本不可撤销",
    },
    "publish_gen_app": {
        "permissionKey": "genapp.publish.dangerous",
        "riskLevel": "dangerous",
        "effectScope": "network",
        "requiresApproval": True,
        "alwaysAsk": True,
        "evidence": "发布应用对外可见，属对外发布类不可逆动作",
    },
    # ── 表格公式 ──────────────────────────────────────────────────
    "sheet_formula_eval": {
        "permissionKey": "sheet.formula.read",
        "riskLevel": "read",
        "effectScope": "none",
        "requiresApproval": False,
        "alwaysAsk": None,
        "evidence": "对 xlsx 公式重算并返回逐格值与依赖图，纯计算",
    },
    "sheet_formula_validate": {
        "permissionKey": "sheet.formula.read",
        "riskLevel": "read",
        "effectScope": "none",
        "requiresApproval": False,
        "alwaysAsk": None,
        "evidence": "语法/函数/引用/循环/类型/除零/漂移校验，纯计算",
    },
    # ── 网页抓取 ──────────────────────────────────────────────────
    "fetch_readable": {
        "permissionKey": "web.crawl.read",
        "riskLevel": "read",
        "effectScope": "network",
        "requiresApproval": False,
        "alwaysAsk": None,
        "evidence": "抓单页抽正文，出网只读",
    },
    "map_site": {
        "permissionKey": "web.crawl.read",
        "riskLevel": "read",
        "effectScope": "network",
        "requiresApproval": False,
        "alwaysAsk": None,
        "evidence": "抓起始页提取站内链接，出网只读",
    },
    "crawl_site": {
        "permissionKey": "web.crawl.read",
        "riskLevel": "read",
        "effectScope": "network",
        "requiresApproval": False,
        "alwaysAsk": None,
        "evidence": "同域名 BFS 递归抓取，出网只读",
    },
    "extract_web": {
        "permissionKey": "web.crawl.read",
        "riskLevel": "read",
        "effectScope": "network",
        "requiresApproval": False,
        "alwaysAsk": None,
        "evidence": "按字段 schema 抽取结构化数据，出网只读",
    },
    # ── 会话管理 ──────────────────────────────────────────────────
    "conversation_manage": {
        "permissionKey": "conversation.delete",
        "riskLevel": "dangerous",
        "effectScope": "workspace",
        "requiresApproval": True,
        "alwaysAsk": True,
        "evidence": "删除当前对话且不可撤销；归属只认服务端注入身份，docstring 要求用户明确要求才调用",
    },
    # ── 抖音本人号只读 ────────────────────────────────────────────
    # 2026-12-08 补登记：这枚工具 2026-12-07 就进了工具面，但当时这里没有声明 ——
    # 导出物把它当 184 条里的空壳（declared=False / 无 dangerLevel / 无 permission），
    # test_tool_contract_registry_sweep 4 条红钉的就是这一枚。
    # 2026-12-12 修 F601：补登记时没看见文件前段（get_publish_stats 之后）已有一份同名条目，
    # 于是成了重复键 —— Python dict 语义是**后者覆盖前者**，实际生效的一直是本条。现删前一份
    # （除 evidence 文案外逐字段相同，本条更详细），本条是唯一定义。
    "read_douyin_account": {
        "permissionKey": "douyin.account.read",
        "riskLevel": "read",
        "effectScope": "network",
        "requiresApproval": False,
        "alwaysAsk": None,
        "evidence": (
            "只读本人号已发布作品/官方文本/收藏/登录状态；docstring 明确不发布、"
            "不进账号池，归属只认服务端注入的 __user_id"
        ),
    },
}
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
