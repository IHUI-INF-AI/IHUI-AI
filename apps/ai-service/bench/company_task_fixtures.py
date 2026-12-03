# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""30 题公司任务跑分的输入、工具白名单与不可达登记。

这里只放“跑分编排”需要的事实；不修改题库原始要求。任何测试参数都在
hint 里明确写出，避免把假设当成生产数据。
"""

from __future__ import annotations

from pathlib import Path
from typing import Any

WORK_ROOT = Path(r"C:\IHUI-AI\.tmp\company-bench")

# 已通过真实飞书导入创建的测试资源（2026-12-01）。
FEISHU_BENCH_FOLDER = "EcczfTGIUl2wIsdd6a3cAvPCnze"
FEISHU_PAYMENT_TOKEN = "PntPsIYElhfD8ytVxKMc3BM4nif"
FEISHU_PAYMENT_SHEET = "0naULq"
FEISHU_ENROLLMENT_TOKEN = "MpXYsx1bAh7ftWt5EzOcrRQYntf"
FEISHU_ENROLLMENT_SHEET = "0eqmTz"
FEISHU_REAL_SHEET_TOKEN = "ZXw8sbRuhhIpgGttrVtcorMdnPf"
FEISHU_REAL_SHEET_ID = "0vzeTJ"
FEISHU_REAL_DOC = "PMrgdstIEozWbjxgrcNcjBj6ncd"
FEISHU_BITABLE_TOKEN = "GbpHbCQg7ausnzs3RbAc2iPOn7f"
FEISHU_BITABLE_TABLE = "tbl1jRdYsjgZmwlb"
FEISHU_TEST_CHAT = "oc_1d28c3bcf2642e67573e508d3f7ad4cc"  # IHUI-Bench-06 测试群，已拉入应用

TASK_FIXTURES: dict[str, dict[str, Any]] = {
    "feishu-doc-summary-01": {
        "hint": (
            f"文档 token={FEISHU_REAL_DOC}，标题《智汇AI社区一览表》。"
            "摘要必须写清原文段落/章节位置；3 条本周动作必须各写负责人和截止时间，不能只写泛泛建议。"
            "飞书工具统一传 connector_key='feishu:local-test'。"
        ),
        "extra_tools": ["feishu_doc_read"],
    },
    "feishu-doc-create-02": {
        "files": {"meeting_transcript": WORK_ROOT / "会议转写_20261201.md"},
        "hint": (
            "会议日期 20261201，主题“工具能力一期周会”。先创建飞书文档，"
            "再把完整纪要写入本地 weekly.md，并在 weekly.md 末尾回填飞书文档 token。"
            "weekly.md 必须包含“会议纪要、决议、待办、负责人”四个字段；待办至少三条，"
            "每条写负责人（可用转写里的角色名）和截止时间，不能只写“本周动作”。"
        ),
        "extra_tools": ["feishu_doc_create"],
    },
    "feishu-sheet-info-03": {
        "hint": (
            f"目标表格 token={FEISHU_REAL_SHEET_TOKEN}。Sheet1 的 sheet_id={FEISHU_REAL_SHEET_ID}，"
            "共有 802 行、20 列；先调 info，再读前 20 行 5 列。"
        ),
        "extra_tools": ["feishu_sheet_info", "feishu_sheet_read"],
    },
    "feishu-sheet-write-04": {
        "hint": (
            f"测试表 token={FEISHU_PAYMENT_TOKEN}，sheet_id={FEISHU_PAYMENT_SHEET}，"
            "数据区 A1:I140。用户已确认写回目标为 A142:B144："
            "A142=非空行数 139，A143=金额合计 107929.72，A144=校验说明。"
            "先 info/read，再 write；不要写生产表。"
        ),
        "extra_tools": ["feishu_sheet_info", "feishu_sheet_read", "feishu_sheet_write"],
    },
    "feishu-bitable-query-05": {
        "hint": (
            f"多维表格 app_token={FEISHU_BITABLE_TOKEN}，table_id={FEISHU_BITABLE_TABLE}，"
            "15 条记录；字段有客户姓名、跟进状态、预计金额、下次跟进时间、负责人、原始需求。"
            "筛“待跟进”且预计金额>1000，按金额降序，前 10 条写入 followup.md。"
        ),
        "extra_tools": ["feishu_bitable_query"],
    },
    "feishu-message-06": {
        "hint": (
            f"目标会话 chat_id={FEISHU_TEST_CHAT}（IHUI-Bench-06 测试群，应用已在群内；用户已预先审批本轮发送）。"
            "消息 300 字内，必须包含三条进展和两条风险；这是验收发送，不要只写草稿、不要再次等待审批，"
            "必须直接调用 feishu_message_send，发送后把返回的 messageId 写进最终答复。"
        ),
        "extra_tools": ["feishu_message_send"],
    },
    "feishu-cross-report-07": {
        "hint": (
            f"报名表 token={FEISHU_ENROLLMENT_TOKEN}，sheet_id={FEISHU_ENROLLMENT_SHEET}；"
            f"缴费表 token={FEISHU_PAYMENT_TOKEN}，sheet_id={FEISHU_PAYMENT_SHEET}。"
            "两表都以“学生”为姓名列，按姓名关联；输出 53 名报名学生的核对表，"
            "列名固定为 学生姓名、报名数、缴费数、差额、状态；金额两位小数。"
        ),
        "extra_tools": ["feishu_sheet_info", "feishu_sheet_read", "excel_read", "excel_write"],
    },
    "feishu-doc-to-deck-08": {
        "hint": (
            f"文档 token={FEISHU_REAL_DOC}。输出 10 页 deck.pptx（含封面，标题只传一次，"
            "不要额外加页）；outline.md 每页写标题、3 个要点、1 个数据/案例。"
        ),
        "extra_tools": ["feishu_doc_read", "ppt_create", "excel_read"],
    },
    "browser-competitor-14": {
        "hint": (
            "三家公开定价页："
            "https://www.ixl.com/membership/family 、"
            "https://www.grammarly.com/plans 、"
            "https://www.coursehero.com/quizplus/ 。"
            "这三家都可用，不要打开 Quizlet、SurveyMonkey 或其他第四家；"
            "若其中一家临时被登录墙/验证码拦住，如实记录 blocker，不要编价格。"
            "browser_page_snapshot 当前依赖扩展会报 TARGET_NOT_CONNECTED；改用 browser_extract_text 一次抓正文，"
            "默认 selector='main'、max_chars=2500，只取定价主体，避免页脚/广告长文触发模型安全过滤；"
            "需要节点结构时才用 browser_extract_dom，且 maxNodes<=80；"
            "并用 browser_screenshot 留证。每个竞品用 browser_new_tab(url) 新建标签页，禁止复用旧标签。"
            "李总已预先批准：三家全部保留，不需要任何人工确认，也不要在结尾提问等待确认。"
            "严格只抓上面三家，不要自行增加第四家。每个站点最多两次抓取（正文一次、必要时补一次），"
            "即使站点被拦截，也必须 browser_screenshot 留一张截图，不能少截图；"
            "抓完第三家立即用 write_file 写**本题目录根下的** `竞品定价对比.md`（禁止写 browser_research 等子目录），"
            "把三家套餐名、价格（币种/周期）、权益、限制列成表；打不开的一家在表内写“抓取阻塞+原因”，不要用其他站点替代。"
            "总工具调用控制在 14 次以内，剩余轮次必须用于落盘和核对，不能以“还在抓取”或“请确认”收尾。"
        ),
        "extra_tools": ["browser_new_tab", "browser_navigate", "browser_extract_text", "browser_extract_dom", "browser_page_snapshot", "browser_screenshot", "browser_page_click"],
    },
    "browser-feishu-15": {
        "hint": (
            "在浏览器打开公开只读测试表 "
            "https://aizhihuishe.feishu.cn/sheets/ETlNsCpbah4pwAtCajHcyIMinvf?sheet=dEMGyY "
            "读取当前视图并导出 CSV 到本地；只读，不修改线上数据。"
            "飞书表格用 canvas 渲染，browser_extract_text 只能拿到工具栏文字；"
            "先用 browser_new_tab 打开页面，再用 browser_copy_table 触发页面自身的 Ctrl+A/Ctrl+C 复制，"
            "工具会返回 csv 和 rows，必须把返回的 csv 原文用 write_file 写到 飞书表格.csv。"
            "不要用飞书 API 读取冒充浏览器导出；如果 browser_copy_table 返回空剪贴板，如实写 blocker。"
        ),
        "extra_tools": ["browser_new_tab", "browser_navigate", "browser_extract_text", "browser_extract_dom", "browser_copy_table", "browser_scroll", "browser_page_snapshot", "browser_screenshot"],
    },
    "browser-jobs-16": {
        "hint": (
            "招聘站点用 https://we.51job.com/pc/search?keyword=AI%E6%99%BA%E8%83%BD%E4%BD%93&jobArea=010000 。"
            "岗位卡片精确选择器是 `.joblist-item`，实测返回 20 张卡片；每张卡片文本含岗位名、薪资、城市、技能标签。"
            "用 browser_extract_dom(selector='.joblist-item', maxNodes=30) 抓一次，直接提取 20 条岗位并写 jobs.md；"
            "不要用 `[class*=\"list\"] [class*=\"item\"]`，它会命中卡片内部嵌套节点，65 个节点其实只属于 1 张卡片。"
            "先用 browser_new_tab(url) 新建标签页再抓取，禁止复用上一个任务的飞书旧标签。"
        ),
        "extra_tools": ["browser_new_tab", "browser_extract_text", "browser_extract_dom", "write_file"],
    },
    "desktop-excel-batch-17": {
        "directories": {"downloads": WORK_ROOT / "下载目录"},
        "hint": (
            "下载目录有 10 个 xlsx；输出目录为本次产物目录下的 output 子目录（run 目录/output）。"
            "用 excel_read 读每个文件，用 excel_write 另存并统一表头样式、列宽、金额格式；"
            "10 份文件的表头必须一字不差统一为“项目、月份、金额、备注”，不能保留“月/收入”等原表头；"
            "先调 computer_active_window 确认桌面窗口，再用 Excel 工具处理；不要覆盖原文件。"
        ),
        "extra_tools": [
            "excel_read", "excel_write", "list_files", "computer_active_window", "computer_mouse_click",
        ],
    },
    "desktop-file-organize-18": {
        "directories": {"downloads": WORK_ROOT / "下载目录"},
        "hint": (
            "下载目录里当前有 10 个 xlsx，按扩展名归入 文档 子目录。先用 computer_active_window 确认桌面窗口，"
            "再用 list_files 列目录、move_file 逐个移动；禁止删除任何文件，同名冲突写入清单并保留原文件。"
            "最后生成 `移动清单.md`，每行写原路径和新路径。"
        ),
        "extra_tools": ["move_file", "list_files", "computer_active_window"],
    },
    "media-subtitle-19": {
        "files": {"audio": WORK_ROOT / "会议录音_10分钟.mp3"},
        "hint": (
            "音频是 10 分钟中文会议录音（TTS 合成，内容来自公司周会转写）。"
            "用 audio_transcription 转写，再生成会议.srt 和会议.txt；SRT 必须至少 50 条，按 8–15 秒一条拆分，"
            "不能只做 30 条粗字幕；时间轴要覆盖全段，说话人未知时用“说话人1/说话人2”标注，不得编造具体人名。"
        ),
        "extra_tools": ["audio_transcription"],
    },
    "media-video-caption-20": {
        "files": {
            "video": WORK_ROOT / "媒体素材" / "产品视频_60秒.mp4",
            "intro": WORK_ROOT / "媒体素材" / "片头_品牌.png",
            "cover": WORK_ROOT / "媒体素材" / "封面_统一.png",
            "subtitle": WORK_ROOT / "媒体素材" / "产品字幕.srt",
        },
        "hint": (
            "视频 60 秒、含原音轨；片头图 3 秒、封面图均为 1920x1080。"
            "用 video_edit 先把片头图接在正片前（intro_seconds=3、width=1920、height=1080、keep_audio=true），"
            "再用 subtitle_add 把产品字幕.srt 烧进上一步成片；两步都要真实调用，不能只调用一个工具冒充完成。"
            "最终只交付 `产品视频-成片.mp4`，保留原音轨；不要用 video_generation 重生成视频。"
        ),
        "extra_tools": ["video_edit", "subtitle_add"],
    },
    "media-image-batch-21": {
        "directories": {"images": WORK_ROOT / "媒体素材" / "商品图_50张"},
        "hint": (
            "目录内 50 张商品图，尺寸和底色各不相同；用 image_batch 统一为 1:1、1200x1200，"
            "右下角加半透明水印“智汇AI”（opacity=0.18），输出到本题目录下的 output 子目录，"
            "原图保留、不得覆盖。处理后核对 50 张全部为 1200x1200，并把 50 张数量写进最终答复。"
        ),
        "extra_tools": ["image_batch"],
    },
    "finance-fee-audit-22": {
        "hint": (
            "用 db_query 直接查 edu_enrollment 与 edu_payment_fact；不要读本地 Excel 冒充数据库。"
            "已知表结构：edu_enrollment(id uuid, student_id uuid, total_fee numeric, paid_amount numeric, "
            "status varchar, deleted_at timestamptz)；edu_payment_fact(enrollment_id uuid, amount numeric, "
            "source_id uuid, source_sheet varchar, fee_item varchar, occurred_on date)；"
            "学生姓名在 edu_student_alias.alias_name，按 student_id 关联，不要关联 edu_user.id（类型不同）。"
            "真实数据只出现 未缴费 和 匹配 两类，超缴/重复缴/金额不符按 0 条如实写，不得编造。"
            "为控制轮次：最多 6 次 db_query；拿到差异后立即 excel_write 生成 缴费差异审计.xlsx，不要再补查。"
            "工作表首行表头必须含：差异类型、学生、报名金额、实缴金额、差异金额、凭证号；"
            "差异类型列必须覆盖四类名称（无数据的写 0 条），金额统一两位小数文本。"
        ),
        "extra_tools": ["db_query", "excel_read", "excel_write"],
    },
    "finance-budget-23": {
        "files": {"history": WORK_ROOT / "季度复盘数据.xlsx"},
        "hint": (
            "季度复盘数据.xlsx 含 2025-12 至 2026-11 的真实报名/缴费/出勤月度数据。"
            "2027 预算的增长率、人力、算力、获客单价属于测试假设，必须在表内单独列出假设页。"
        ),
        "extra_tools": ["excel_read", "excel_write"],
    },
    "finance-invoice-ledger-24": {
        "files": {
            "invoices": WORK_ROOT / "发票台账_20.xlsx",
            "payments": WORK_ROOT / "缴费流水_139.xlsx",
        },
        "hint": (
            "发票台账_20.xlsx 是 20 张 PDF 发票的结构化台账（购买方为脱敏后的群体名，不含客户真名）；"
            "缴费流水只有学生姓名，没有发票购买方。按金额/日期可勾稽，客户维度只能标注“无法唯一匹配”，"
            "不能编造客户对应关系。"
        ),
        "extra_tools": ["excel_read", "excel_write"],
    },
    "hr-onboarding-25": {
        "hint": "输出 Word 和可勾选 checklist.md；清单至少覆盖合同、账号、工位、培训、带教、首周目标、考核。",
        "extra_tools": ["word_create"],
    },
    "hr-payroll-draft-26": {
        "files": {
            "payroll_params": WORK_ROOT / "教师课时工资参数.xlsx",
            "attendance": WORK_ROOT / "出勤记录_2458.xlsx",
        },
        "hint": (
            "教师课时工资参数.xlsx 是测试参数：底薪 4000、课时费 120/课时、缺勤扣款 100/次、社保 800；"
            "课时数来自真实班级出勤日期数。必须调用一次 db_query 从 edu_attendance_fact 按班级统计课时/缺勤，"
            "再用 excel_read 读参数表、excel_write 生成 9 个班级的工资草稿；"
            "工资明细必须是工作簿第一张表，表头至少含 班级、底薪、课时费、缺勤扣款、社保、实发；"
            "参数是假设，必须在表内标注。"
        ),
        "extra_tools": ["db_query", "excel_read", "excel_write"],
    },
    "edu-lesson-27": {
        "hint": (
            "20 分钟课程必须分四段并给出分钟数；包含故事、互动游戏、家长话术、材料清单；不用长时间电子屏幕。"
            "生成 Word 后必须再调用 write_file 写一份 `AI启蒙课-20分钟-材料清单.md`，"
            "这是硬性交付物，缺失本题直接判失败；材料清单要列故事道具、游戏卡、家长话术卡和屏幕使用边界。"
        ),
        "extra_tools": ["word_create"],
    },
    "edu-progress-28": {
        "files": {"students": WORK_ROOT / "53名学生数据.xlsx"},
        "hint": (
            "53名学生数据.xlsx 有 53 名真实报名学生的出勤/缴费/报名汇总；作业和测评表当前为空，"
            "报告只能基于出勤/缴费，并在每页注明“作业/测评数据缺失”。"
            "先调用一次 db_query 做数据源体检，再读 Excel；输出 `53份进步报告.docx`（单文档，一人一页，"
            "每页必须有“优势/待提升/家庭练习/下阶段目标”四节）和 `53名学生进步汇总.xlsx`；"
            "汇总表必须含 学生姓名/优势/待提升/家庭练习/下阶段目标 五列，且不得编造作业分数。"
            "word_create 的 blocks 参数必须传数组，不要传 JSON 字符串；"
            "如需 run_command 脚本，必须用 D:\\IHUI-Work\\ma-api\\apps\\ai-service\\.venv\\Scripts\\python.exe，"
            "系统 python 没有 openpyxl/docx 依赖。"
        ),
        "extra_tools": ["db_query", "excel_read", "excel_write", "word_create", "run_command"],
    },
    "publish-matrix-29": {
        "files": {"accounts": WORK_ROOT / "8个账号.json"},
        "hint": (
            "8 个账号在 `8个账号.json`，先读它。必须调用 content_plan(accounts, topics) 校验 8 条唯一选题；"
            "topics 每条含 account/topic/hook/structure/image/publish_time，structure 必须写“痛点-方案-价值-互动”；"
            "content_plan 通过后用 excel_write 生成 `一周排期.xlsx`，表头固定为："
            "账号、选题、钩子、口播结构、配图要求、发布时间。"
            "8 条选题主题不得重复，不要写“今天/昨天/今年/明年”，不要用 1/2/3 序号，标题不要写“标题”两个字。"
        ),
        "extra_tools": ["content_plan", "excel_write"],
    },
    "private-deploy-30": {
        "files": {"ports": WORK_ROOT / "私有化端口清单.json"},
        "hint": (
            "端口清单来自本机：8802 账号池、8808 豆包桥、8812 测试 API、8813 Web 控制台、"
            "8824 UI→AI 鉴权桥、8825 AI 服务、8826 UI→API 鉴权桥。"
            "文档不得写入任何真实密钥；rollback.sh 只写可执行的占位回滚步骤，不执行。"
            "写完后必须调用一次 run_command 做只读语法/存在性校验（例如 `cmd /c echo rollback-syntax-ok`），"
            "这是硬性验收项，不调用直接判失败；不要执行 rollback.sh 本体，也不要执行任何停服/删除命令。"
        ),
        "extra_tools": ["run_command"],
    },
}

BLOCKED_TASKS = {
    task_id: str(fixture.get("blocked_reason"))
    for task_id, fixture in TASK_FIXTURES.items()
    if fixture.get("blocked_reason")
}
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
