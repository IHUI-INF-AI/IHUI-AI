# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""tools 包: LLM 工具调用实现集合。

当前导出:
- generate_chart: 图表生成工具(chart_tools);
- generate_report: 报表/汇报文档生成工具(report_tools,PROJECT_PLAN #81 最小一环);
- parse_document: 文档解析工具(document_tools);
- sheet_formula_eval / sheet_formula_validate: xlsx 公式重算/校验(spreadsheet_formula,
  逐格 provenance + 依赖图 + 结构化错误,零新增依赖);
- init_agents_md: AGENTS.md 草稿生成器(init_agents_md,D118 /init 式生成器);
- create_artifact: G3 统一交付物工具(artifact_tools,html_report/slides/sheet/doc/video_ref);
- generate_content: 内容出稿工具(content_tools,一句话→标题+正文,走 auto 模型路由);
- precheck_content: 发布前合规自检(content_compliance_tools,标题/字数/话题词/承诺词/硬引导);
- prepare_publish_draft: 一句话出稿→合规→落草稿(pipeline_tools,先查账号再生成,合规阻断不落库);
- list_publish_accounts / publish_preflight / create_publish_draft / get_publish_stats: 发布账号清单、只读预检、落草稿与发布统计(publish_tools,不解密凭据/不执行发布);
- read_douyin_account: 抖音本人号官方只读数据(douyin_cli_tools,作品/官方文本/收藏,不发布不进账号池);
- search_knowledge: 知识库检索/入库/文档清单(knowledge_tools,归属由内部凭据注入);
- ai_tutor: AI 助教讲解/提示/出题 + 课程检索/进度(learning_tools,复用 api/ai-tutor 与 api/learn);
- update_publish_draft: 编辑草稿(publish_tools,重新预检且仍保持 draft,不替人确认);
- get_publish_task: 单任务详情(publish_tools,只读状态/逐平台结果/失败原因/指标,供 Agent 诊断);
- list_publish_tasks: 发布任务队列(publish_tools,只读草稿/定时/失败任务摘要,不含正文与凭据);
- get_publish_acceptance: 发布验收矩阵(publish_tools,只读适配器/登录/真实发布证据三态,不触发平台请求);
- create_automation: G2 对话式自动化创建工具(automation_tools,经 apps/api automations 端点);
- ai_bookkeeping / ai_tax_filing: 财务部板块插件(RP-46,2026-11-12,finance_tools,
  AI 一键代账/一键报税,分阶段可续跑,过程经 tool-call 帧实时回显);
- ai_reimbursement: AI 一键报账报销(reimbursement_tools,费用明细 → 进项抵扣 +
  个税口径 + 合规校验 + 分录草案,财务部五腿扩展);
- social_insurance_calc: 社保医保月度缴费精算(social_insurance_tools,逐人五险一金
  + 医保个人账户/统筹拆分 + 基数封顶保底,财务部五腿扩展);
- special_deduction_calc: 个税七项专项附加扣除计算(special_deduction_tools,
  逐人七项明细 + 互斥合规校验,合计直接喂 ai_tax_filing 工资表,财务部五腿扩展)。
"""

from .account_connect_tools import start_account_connect
from .account_health_tools import check_account_health, renew_account_session
from .artifact_tools import create_artifact
from .automation_tools import create_automation
from .browser_selfcheck import capture_screenshot, selfcheck_report
from .chart_tools import generate_chart
from .content_compliance_tools import precheck_content
from .content_suite_tools import (
    generate_lesson_plan,
    generate_script,
    generate_titles,
    rewrite_content,
    translate_content,
)
from .content_tools import generate_content
from .document_asset_tools import document_tables, extract_document_assets
from .document_tools import parse_document
from .douyin_cli_tools import read_douyin_account
from .finance_ops_tools import (
    FINANCE_LEDGER_DESCRIPTION,
    FINANCE_TAX_DESCRIPTION,
    finance_ledger_ops,
    finance_tax_ops,
)
from .finance_tools import (
    AI_BOOKKEEPING_DESCRIPTION,
    AI_TAX_FILING_DESCRIPTION,
    ai_bookkeeping,
    ai_tax_filing,
)
from .hr_ops_tools import (
    HR_GAP_DESCRIPTION,
    HR_LIFECYCLE_DESCRIPTION,
    HR_PAYOUT_DESCRIPTION,
    hr_gap_ops,
    hr_lifecycle_ops,
    hr_payout_ops,
)
from .hr_tools import (
    HR_IMPORT_OPS_DESCRIPTION,
    HR_INSURANCE_READINESS_DESCRIPTION,
    HR_MY_ATTENDANCE_DESCRIPTION,
    HR_MY_LEAVES_DESCRIPTION,
    HR_MY_PAYROLL_DESCRIPTION,
    HR_MY_PAYROLL_PERIODS_DESCRIPTION,
    HR_ORG_OPS_DESCRIPTION,
    HR_PAYROLL_CALC_DESCRIPTION,
    HR_SETTLE_OPS_DESCRIPTION,
    hr_import_ops,
    hr_insurance_readiness,
    hr_my_attendance,
    hr_my_leaves,
    hr_my_payroll,
    hr_my_payroll_periods,
    hr_org_ops,
    hr_payroll_calc,
    hr_settle_ops,
)
from .init_agents_md import init_agents_md
from .media_edit_tools import edit_image_basic
from .learning_report_tools import generate_learning_report, get_parent_progress
from .knowledge_export_tools import export_knowledge
from .knowledge_card_tools import extract_knowledge_cards
from .knowledge_tools import search_knowledge
from .learning_tools import ai_tutor
from .payroll_handoff_tools import ai_payroll_handoff
from .pipeline_tools import prepare_publish_draft
from .publish_tools import (
    create_publish_draft,
    get_publish_acceptance,
    get_publish_stats,
    get_publish_task,
    list_publish_accounts,
    list_publish_tasks,
    publish_preflight,
    update_publish_draft,
)
from .publish_review_tools import review_publish_task
from .reimbursement_tools import AI_REIMBURSEMENT_DESCRIPTION, ai_reimbursement
from .report_tools import generate_report
from .social_insurance_tools import SOCIAL_INSURANCE_DESCRIPTION, social_insurance_calc
from .special_deduction_tools import SPECIAL_DEDUCTION_DESCRIPTION, special_deduction_calc
from .spreadsheet_formula import sheet_formula_eval, sheet_formula_validate
from .web_crawl_tools import crawl_site, extract_web, fetch_readable, map_site

__all__ = [
    "create_artifact",
    "create_automation",
    "generate_content",
    "precheck_content",
    "rewrite_content",
    "generate_titles",
    "generate_script",
    "translate_content",
    "generate_lesson_plan",
    "check_account_health",
    "renew_account_session",
    "start_account_connect",
    "review_publish_task",
    "extract_knowledge_cards",
    "export_knowledge",
    "generate_learning_report",
    "get_parent_progress",
    "edit_image_basic",
    "prepare_publish_draft",
    "read_douyin_account",
    "list_publish_accounts",
    "publish_preflight",
    "create_publish_draft",
    "get_publish_stats",
    "get_publish_task",
    "list_publish_tasks",
    "get_publish_acceptance",
    "update_publish_draft",
    "generate_chart",
    "generate_report",
    "parse_document",
    "search_knowledge",
    "ai_tutor",
    "sheet_formula_eval",
    "sheet_formula_validate",
    "extract_document_assets",
    "document_tables",
    "fetch_readable",
    "map_site",
    "crawl_site",
    "extract_web",
    "capture_screenshot",
    "selfcheck_report",
    "init_agents_md",
    "ai_bookkeeping",
    "ai_tax_filing",
    "ai_payroll_handoff",
    "ai_reimbursement",
    "social_insurance_calc",
    "special_deduction_calc",
    "hr_my_payroll",
    "hr_my_payroll_periods",
    "hr_my_attendance",
    "hr_my_leaves",
    "hr_payroll_calc",
    "hr_insurance_readiness",
    "hr_org_ops",
    "hr_import_ops",
    "hr_settle_ops",
    "finance_ledger_ops",
    "finance_tax_ops",
    "hr_lifecycle_ops",
    "hr_payout_ops",
    "hr_gap_ops",
    "FINANCE_LEDGER_DESCRIPTION",
    "FINANCE_TAX_DESCRIPTION",
    "HR_LIFECYCLE_DESCRIPTION",
    "HR_PAYOUT_DESCRIPTION",
    "HR_GAP_DESCRIPTION",
    "AI_BOOKKEEPING_DESCRIPTION",
    "AI_TAX_FILING_DESCRIPTION",
    "AI_REIMBURSEMENT_DESCRIPTION",
    "SOCIAL_INSURANCE_DESCRIPTION",
    "SPECIAL_DEDUCTION_DESCRIPTION",
    "HR_MY_PAYROLL_DESCRIPTION",
    "HR_MY_PAYROLL_PERIODS_DESCRIPTION",
    "HR_MY_ATTENDANCE_DESCRIPTION",
    "HR_MY_LEAVES_DESCRIPTION",
    "HR_PAYROLL_CALC_DESCRIPTION",
    "HR_INSURANCE_READINESS_DESCRIPTION",
    "HR_IMPORT_OPS_DESCRIPTION",
    "HR_ORG_OPS_DESCRIPTION",
    "HR_SETTLE_OPS_DESCRIPTION",
]
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
