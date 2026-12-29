# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

# WATERMARK-PLACEHOLDER(本行由 scripts/watermark.mjs inject 替换为横幅)

"""G3 create_artifact 交付物工具测试(2026-10-30 立)。

覆盖:建卡(落盘 + 元数据 + checksum)、锚点必填、kind/payload 校验、
版本递增(旧版保留、跨会话拒绝)、会话结构化 JSON 附件登记(artifacts_store)。
产物目录经 env IHUI_ARTIFACTS_DIR 重定向到 tmp_path,不碰仓库 tmp/。
"""

from __future__ import annotations

import hashlib
import json
import os
from pathlib import Path

import pytest

from app.tools.artifact_tools import create_artifact


@pytest.fixture(autouse=True)
def _redirect_artifacts_dir(tmp_path: Path, monkeypatch):
    monkeypatch.setenv("IHUI_ARTIFACTS_DIR", str(tmp_path / "artifacts"))


def _args(**overrides):
    base = {
        "kind": "html_report",
        "title": "运营周报",
        "content": "<!DOCTYPE html><html><body>报告正文</body></html>",
        "message_id": "msg-42",
        "__user_id": "user-1",
        "__session_id": "sess-001",
    }
    base.update(overrides)
    return base


def _artifact_dir() -> Path:

    return Path(os.environ["IHUI_ARTIFACTS_DIR"])


class TestCreate:
    async def test_html_report_created(self):
        res = await create_artifact(_args())
        assert res["ok"] is True
        art = res["artifact"]
        assert art["kind"] == "html_report"
        assert art["version"] == 1
        assert art["status"] == "draft"
        assert art["session_id"] == "sess-001"
        assert art["turn_anchor"] == {"message_id": "msg-42"}
        # payload 落盘 + checksum/size 与字节一致
        payload_file = _artifact_dir() / art["id"] / "v1.html"
        assert payload_file.is_file()
        data = payload_file.read_bytes()
        assert art["checksum"] == hashlib.sha256(data).hexdigest()
        assert art["size_bytes"] == len(data)
        # 归属 sidecar(generate_chart 同契约)+ 目录级 owner.json
        assert (Path(str(payload_file) + ".owner")).is_file()
        owner = json.loads((_artifact_dir() / art["id"] / "owner.json").read_text(encoding="utf-8"))
        assert owner == {"user_id": "user-1", "session_id": "sess-001"}
        # artifact.json 与返回值一致
        stored = json.loads((_artifact_dir() / art["id"] / "artifact.json").read_text(encoding="utf-8"))
        assert stored["id"] == art["id"]

    async def test_anchor_required(self):
        for missing in ("message_id", "__session_id"):
            args = _args()
            args.pop(missing)
            res = await create_artifact(args)
            assert res["ok"] is False
            assert res["errorCode"] == ("MISSING_ANCHOR" if missing == "message_id" else "MISSING_SESSION")

    async def test_blank_anchor_rejected(self):
        res = await create_artifact(_args(message_id="   "))
        assert res["ok"] is False and res["errorCode"] == "MISSING_ANCHOR"

    async def test_invalid_kind_title_content(self):
        assert (await create_artifact(_args(kind="pdf")))["errorCode"] == "INVALID_KIND"
        assert (await create_artifact(_args(title="  ")))["errorCode"] == "MISSING_TITLE"
        assert (await create_artifact(_args(content="")))["errorCode"] == "MISSING_CONTENT"
        assert (await create_artifact(_args(status="published")))["errorCode"] == "INVALID_STATUS"
        assert (await create_artifact(_args(anchor_index=-1)))["errorCode"] == "INVALID_ANCHOR_INDEX"

    async def test_call_tool_autofills_missing_anchor(self):
        """模型漏填 message_id 时宿主补 auto- 锚点；显式传入的锚点原样保留。"""
        from app.services import mcp_server as mcp_mod

        res = await mcp_mod.mcp_server.call_tool(
            "create_artifact",
            {
                "kind": "sheet",
                "title": "自动锚点",
                "content": json.dumps({"columns": ["列"], "rows": [["值"]]}, ensure_ascii=False),
            },
            user_role=0,
            user_id="user-1",
            session_id="sess-auto",
        )
        assert res["ok"] is True
        assert res["artifact"]["turn_anchor"]["message_id"].startswith("auto-")
        kept = await mcp_mod.mcp_server.call_tool(
            "create_artifact",
            {"kind": "doc", "title": "显式锚点", "content": "# hi", "message_id": "master-output"},
            user_role=0,
            user_id="user-1",
            session_id="sess-auto",
        )
        assert kept["ok"] is True
        assert kept["artifact"]["turn_anchor"]["message_id"] == "master-output"


class TestPayloadValidation:
    async def test_html_report_rejects_markdown_without_document_structure(self):
        res = await create_artifact(_args(content="# 新员工入职指引\n\n欢迎加入公司，流程见下。"))
        assert res["ok"] is False
        assert res["errorCode"] == "INVALID_PAYLOAD"
        assert "HTML 文档" in res["message"]

    async def test_slides_deck_valid_and_invalid(self):
        deck = {"slides": [{"title": "总览", "bullets": ["一", "二"], "notes": "备注"}]}
        res = await create_artifact(_args(kind="slides", content=json.dumps(deck, ensure_ascii=False)))
        assert res["ok"] is True
        assert res["artifact"]["mime"] == "application/json"
        # 空页 / 非 JSON / 缺 bullets 均拒收
        assert (await create_artifact(_args(kind="slides", content='{"slides":[]}')))["errorCode"] == "INVALID_PAYLOAD"
        assert (await create_artifact(_args(kind="slides", content="not-json")))["errorCode"] == "INVALID_PAYLOAD"
        bad = {"slides": [{"title": "t"}]}
        assert (await create_artifact(_args(kind="slides", content=json.dumps(bad))))["errorCode"] == "INVALID_PAYLOAD"

    async def test_sheet_and_video_ref(self):
        sheet = {"columns": ["姓名", "得分"], "rows": [["张三", 95], [None, 60]]}
        assert (await create_artifact(_args(kind="sheet", content=json.dumps(sheet, ensure_ascii=False))))["ok"] is True
        # 真实评测：模型在完整 JSON 后又写了说明尾巴，不应把合法表格判失败
        trailing = json.dumps(sheet, ensure_ascii=False) + " 以上是费用明细"
        assert (await create_artifact(_args(kind="sheet", content=trailing)))["ok"] is True
        assert (await create_artifact(_args(kind="sheet", content='{"columns":[],"rows":[]}')))["errorCode"] == "INVALID_PAYLOAD"
        mismatched = {"columns": ["功能", "我们", "竞品A"], "rows": [["协作编辑", "支持"], ["离线可用", "支持"]]}
        bad_rows = await create_artifact(_args(kind="sheet", content=json.dumps(mismatched, ensure_ascii=False)))
        assert bad_rows["errorCode"] == "INVALID_PAYLOAD"
        assert "列数与 columns" in bad_rows["message"] or "必须与 columns" in bad_rows["message"]
        non_json = await create_artifact(_args(kind="sheet", content="功能 | 我们\n协作 | 支持"))
        assert non_json["errorCode"] == "INVALID_PAYLOAD"
        assert '{"columns"' in non_json["message"]
        assert (await create_artifact(_args(kind="video_ref", content='{"url":"https://v/1"}')))["ok"] is True
        assert (await create_artifact(_args(kind="video_ref", content='{"url":""}')))["errorCode"] == "INVALID_PAYLOAD"

    async def test_sheet_accepts_headers_alias_and_object_rows(self):
        raw = {
            "headers": ["工具包", "数量"],
            "rows": [{"工具包": "office", "数量": 3}],
        }
        res = await create_artifact(_args(kind="sheet", content=json.dumps(raw, ensure_ascii=False)))
        assert res["ok"] is True
        payload = json.loads(
            (_artifact_dir() / res["artifact"]["id"] / "v1.json").read_text(encoding="utf-8")
        )
        assert payload == {"columns": ["工具包", "数量"], "rows": [["office", 3]]}
        # 对象行用英文/自定义键时按声明顺序映射，不能产出全 null
        raw_en = {
            "columns": ["类别", "金额（元）"],
            "rows": [{"category": "交通费", "amount": 1200}],
        }
        res_en = await create_artifact(_args(kind="sheet", content=json.dumps(raw_en, ensure_ascii=False)))
        assert res_en["ok"] is True
        payload_en = json.loads(
            (_artifact_dir() / res_en["artifact"]["id"] / "v1.json").read_text(encoding="utf-8")
        )
        assert payload_en == {"columns": ["类别", "金额（元）"], "rows": [["交通费", 1200]]}


class TestVersioning:
    async def test_update_bumps_version_keeps_old_payload(self):
        first = await create_artifact(_args())
        aid = first["artifact"]["id"]
        second = await create_artifact(_args(artifact_id=aid, content="<html>v2</html>", status="final"))
        assert second["ok"] is True
        art2 = second["artifact"]
        assert art2["version"] == 2
        assert art2["status"] == "final"
        assert art2["created_at"] == first["artifact"]["created_at"]
        d = _artifact_dir() / aid
        assert (d / "v1.html").is_file() and (d / "v2.html").is_file()  # 旧版保留

    async def test_update_without_status_keeps_previous_status(self):
        first = await create_artifact(_args(status="final"))
        aid = first["artifact"]["id"]
        second = await create_artifact(_args(artifact_id=aid, content="<html>v2</html>"))
        assert second["ok"] is True
        assert second["artifact"]["version"] == 2
        assert second["artifact"]["status"] == "final"

    async def test_update_rejects_foreign_session_and_kind_change(self):
        first = await create_artifact(_args())
        aid = first["artifact"]["id"]
        res = await create_artifact(_args(artifact_id=aid, __session_id="sess-999"))
        assert res["ok"] is False and res["errorCode"] == "NOT_FOUND"
        res2 = await create_artifact(_args(artifact_id=aid, kind="doc", content="正文"))
        assert res2["ok"] is False and res2["errorCode"] == "KIND_MISMATCH"
        # 2026-12-28 真实评测：模型新建交付物时把标题 slug 当成 artifact_id 传入，
        # 不能再让整次交付失败；非 UUID 视为未指定，由服务端自动分配新 UUID。
        bad_id = await create_artifact(_args(artifact_id="not-a-uuid"))
        assert bad_id["ok"] is True
        assert bad_id["artifact"]["id"] != "not-a-uuid"
        assert bad_id["artifact"]["version"] == 1


class TestSessionAttachment:
    async def test_metadata_registered_as_structured_json_attachment(self):
        from app.services.artifacts_store import artifacts_store  # 模块单例(工具写入的那一份)

        res = await create_artifact(_args())
        art = res["artifact"]
        assert art.get("attachment_id")
        listed = await artifacts_store.list("sess-001")
        mine = [a for a in listed["artifacts"] if a.get("metadata", {}).get("artifact", {}).get("id") == art["id"]]
        assert len(mine) == 1
        assert mine[0]["type"] == "file"
        assert mine[0]["metadata"]["deliverable"] == "artifact"
        # 更新复用同一 attachment(不堆积)
        res2 = await create_artifact(_args(artifact_id=art["id"], content="<html>v2</html>"))
        assert res2["artifact"]["attachment_id"] == art["attachment_id"]
        listed2 = await artifacts_store.list("sess-001")
        mine2 = [a for a in listed2["artifacts"] if a.get("metadata", {}).get("artifact", {}).get("id") == art["id"]]
        assert len(mine2) == 1
        assert mine2[0]["metadata"]["artifact"]["version"] == 2


class TestDeliveryChecklist:
    async def _with_user_message(self, monkeypatch, message: str):
        from app.services.memory import memory_store

        async def fake_get(session_id, limit=100, *, user_id=None):
            return [{"role": "user", "content": message}]

        monkeypatch.setattr(memory_store, "get", fake_get)

    async def test_email_auto_prepends_subject_line(self, monkeypatch):
        await self._with_user_message(monkeypatch, "请写一封给王经理的回复邮件，单独写出邮件主题和正文")
        res = await create_artifact(_args(kind="doc", title="给王经理的交付进度回复", content="王经理您好，进度如下。"))
        assert res["ok"] is True
        assert res.get("autoRepairs") == ["邮件主题"]
        payload = (_artifact_dir() / res["artifact"]["id"] / "v1.md").read_text(encoding="utf-8")
        assert payload.startswith("主题：给王经理的交付进度回复\n\n王经理您好")

    async def test_email_guard_reads_real_session_memory(self):
        from app.services.memory import memory_store

        sid, uid = "sess-email-guard", "user-email-guard"
        await memory_store.add(
            sid,
            "user",
            "请起草回复邮件，请单独写出邮件主题和正文。",
            user_id=memory_store.scope_user_id(sid, uid),
        )
        res = await create_artifact(
            _args(
                kind="doc",
                title="交付进度回复",
                content="王经理您好，项目进度如下。",
                __session_id=sid,
                __user_id=uid,
            )
        )
        assert res["ok"] is True and res.get("autoRepairs") == ["邮件主题"]
        payload = (_artifact_dir() / res["artifact"]["id"] / "v1.md").read_text(encoding="utf-8")
        assert "主题：交付进度回复" in payload

    async def test_email_subject_line_variants_not_rewritten(self, monkeypatch):
        await self._with_user_message(monkeypatch, "请写回复邮件，包含邮件主题和正文")
        for content in (
            "主题：关于项目交付进度的回复\n\n王经理您好",
            "**邮件主题**：关于项目交付进度的回复\n\n王经理您好",
            "- **主题：**关于项目交付进度的回复\n\n王经理您好",
        ):
            res = await create_artifact(_args(kind="doc", title="回复王经理", content=content))
            assert res["ok"] is True, content
            assert not res.get("autoRepairs"), content
            payload = (_artifact_dir() / res["artifact"]["id"] / "v1.md").read_text(encoding="utf-8")
            assert payload == content

    async def test_email_relative_date_wrong_week_is_corrected(self, monkeypatch):
        await self._with_user_message(monkeypatch, "请写回复邮件并写明邮件主题，剩余工作预计下周三完成，今天下班前先发中间成果")
        res = await create_artifact(
            _args(
                kind="doc",
                title="交付进度回复",
                content="主题：交付进度回复\n\n王经理您好，剩余工作预计本周三完成，今天下班前先发中间成果。",
            )
        )
        assert res["ok"] is True
        assert "下周三" in res.get("autoRepairs", [])
        payload = (_artifact_dir() / res["artifact"]["id"] / "v1.md").read_text(encoding="utf-8")
        assert "下周三" in payload and "本周三" not in payload

    async def test_missing_explicit_date_rejected(self, monkeypatch):
        await self._with_user_message(monkeypatch, "请写回复邮件，内含邮件主题，剩余工作预计下周三完成")
        res = await create_artifact(
            _args(kind="doc", title="交付进度回复", content="主题：交付进度回复\n\n王经理您好，剩余工作即将完成。")
        )
        assert res["ok"] is False
        assert res["errorCode"] == "DELIVERY_CHECKLIST_MISSING"
        assert "下周三" in res["message"]

    async def test_non_email_doc_not_blocked(self, monkeypatch):
        await self._with_user_message(monkeypatch, "帮我整理一份项目周报文档")
        res = await create_artifact(_args(kind="doc", title="项目周报", content="本周完成联调。"))
        assert res["ok"] is True


    async def test_placeholder_title_rejected(self, monkeypatch):
        await self._with_user_message(monkeypatch, "请写一份项目风险清单文档。")
        res = await create_artifact(_args(kind="doc", title="$1 交付说明", content="正文含风险与应对。"))
        assert res["ok"] is False
        assert res["errorCode"] == "DELIVERY_IDENTITY_MISMATCH"
        assert "$1" in res["message"]

    async def test_wrong_topic_title_rejected_and_right_title_passes(self, monkeypatch):
        await self._with_user_message(
            monkeypatch,
            "请用 slides 交付物做一份新品发布会演示稿，标题「新品发布会」，至少 3 页。",
        )
        deck = json.dumps(
            {
                "slides": [
                    {"title": "新品发布会", "bullets": ["产品亮点"]},
                    {"title": "上市时间", "bullets": ["12 月"]},
                    {"title": "价格", "bullets": ["待公布"]},
                ]
            },
            ensure_ascii=False,
        )
        wrong = await create_artifact(_args(kind="slides", title="2026 年度总结", content=deck))
        assert wrong["ok"] is False
        assert wrong["errorCode"] == "DELIVERY_IDENTITY_MISMATCH"
        assert "新品发布会" in wrong["message"]
        right = await create_artifact(_args(kind="slides", title="新品发布会", content=deck))
        assert right["ok"] is True

    async def test_explicit_required_terms_must_appear_in_doc(self, monkeypatch):
        await self._with_user_message(
            monkeypatch,
            "请写一份常见问题解答，用 doc 交付物保存，标题「常见问题解答」。"
            "正文必须出现「问题」和「解答」两个词。",
        )
        weak = await create_artifact(_args(kind="doc", title="常见问题解答", content="登录、上传、权限三段说明。"))
        assert weak["ok"] is False
        assert weak["errorCode"] == "DELIVERY_CHECKLIST_MISSING"
        assert "问题" in weak["message"] and "解答" in weak["message"]
        ok = await create_artifact(
            _args(kind="doc", title="常见问题解答", content="问题一：如何登录？解答：用手机号登录。")
        )
        assert ok["ok"] is True

    async def test_explicit_column_names_must_appear_in_sheet(self, monkeypatch):
        await self._with_user_message(
            monkeypatch,
            "请用 sheet 交付物做一份 2026 年 12 月值班表，标题「十二月值班表」。"
            "列名用「日期、姓名、班次」，至少排 4 行。",
        )
        weak = await create_artifact(
            _args(
                kind="sheet",
                title="十二月值班表",
                content=json.dumps({"columns": ["日期", "姓名"], "rows": [["12-01", "张三"]]}, ensure_ascii=False),
            )
        )
        assert weak["ok"] is False
        assert weak["errorCode"] == "DELIVERY_CHECKLIST_MISSING"
        assert "班次" in weak["message"]
        ok = await create_artifact(
            _args(
                kind="sheet",
                title="十二月值班表",
                content=json.dumps(
                    {"columns": ["日期", "姓名", "班次"], "rows": [["12-01", "张三", "早班"]]},
                    ensure_ascii=False,
                ),
            )
        )
        assert ok["ok"] is True

    async def test_meeting_attendee_roles_must_appear_in_minutes(self, monkeypatch):
        await self._with_user_message(
            monkeypatch,
            "请把会议记录整理成正式会议纪要，用 doc 交付物保存，标题叫「产品周会会议纪要」。"
            "时间：2026年12月18日；参会人：李总、产品经理、研发负责人、设计负责人。",
        )
        weak = await create_artifact(
            _args(
                kind="doc",
                title="产品周会会议纪要",
                content="时间：2026年12月18日。参会：李总、产品经理、研发负责、设计负责。待办：跟进。",
            )
        )
        assert weak["ok"] is False
        assert weak["errorCode"] == "DELIVERY_CHECKLIST_MISSING"
        assert "研发负责人" in weak["message"] and "设计负责人" in weak["message"]
        ok = await create_artifact(
            _args(
                kind="doc",
                title="产品周会会议纪要",
                content="时间：2026年12月18日。参会人：李总、产品经理、研发负责人、设计负责人。待办：跟进。",
            )
        )
        assert ok["ok"] is True

    async def test_slides_min_pages_and_required_sections_checked(self, monkeypatch):
        await self._with_user_message(
            monkeypatch,
            "请用 slides 交付物做一份新员工入职培训演示稿，标题「新员工入职培训」，"
            "至少 4 页：公司介绍、规章制度、常用系统、团队协作。",
        )
        short = await create_artifact(
            _args(
                kind="slides",
                title="新员工入职培训",
                content=json.dumps(
                    {"slides": [{"title": "新员工入职培训", "bullets": ["公司介绍", "规章制度"]}]},
                    ensure_ascii=False,
                ),
            )
        )
        assert short["ok"] is False
        assert short["errorCode"] == "DELIVERY_STRUCTURE_INVALID"
        few_sections = await create_artifact(
            _args(
                kind="slides",
                title="新员工入职培训",
                content=json.dumps(
                    {
                        "slides": [
                            {"title": "新员工入职培训", "bullets": ["公司介绍", "规章制度"]},
                            {"title": "常用系统", "bullets": ["入口"]},
                            {"title": "团队协作", "bullets": ["流程"]},
                            {"title": "结尾", "bullets": ["总结"]},
                        ]
                    },
                    ensure_ascii=False,
                ),
            )
        )
        assert few_sections["ok"] is True

    async def test_slides_numbered_page_sections_normalized(self, monkeypatch):
        await self._with_user_message(
            monkeypatch,
            "请生成一份季度复盘演示文稿，用 slides 交付物保存，标题「第四季度复盘」。"
            "至少 4 页：第1页标题页，第2页本季度目标与完成情况，第3页关键成果与数据，第4页下季度计划。",
        )
        deck = {
            "slides": [
                {"title": "第四季度复盘", "bullets": ["季度回顾"]},
                {"title": "本季度目标与完成情况", "bullets": ["目标达成"]},
                {"title": "关键成果与数据", "bullets": ["交付率提升"]},
                {"title": "下季度计划", "bullets": ["持续优化"]},
            ]
        }
        ok = await create_artifact(
            _args(kind="slides", title="第四季度复盘", content=json.dumps(deck, ensure_ascii=False))
        )
        assert ok["ok"] is True
        deck["slides"][3]["title"] = "后续安排"
        missing = await create_artifact(
            _args(kind="slides", title="第四季度复盘", content=json.dumps(deck, ensure_ascii=False))
        )
        assert missing["ok"] is False
        assert missing["errorCode"] == "DELIVERY_CHECKLIST_MISSING"
        assert "下季度计划" in missing["message"]

    async def test_html_report_required_sections_checked(self, monkeypatch):
        await self._with_user_message(
            monkeypatch,
            "请用 html_report 交付物写一份人工智能行业调研报告，标题「人工智能行业调研报告」，"
            "正文包含行业现状、发展趋势、主要玩家、结论建议四部分，至少 300 字。",
        )
        missing = await create_artifact(
            _args(
                kind="html_report",
                title="人工智能行业调研报告",
                content="<!DOCTYPE html><html><body><h1>人工智能行业调研报告</h1><p>行业现状与发展趋势</p></body></html>",
            )
        )
        assert missing["ok"] is False
        assert missing["errorCode"] == "DELIVERY_CHECKLIST_MISSING"
        assert "主要玩家" in missing["message"] and "结论建议" in missing["message"]
        assert "四部分" not in missing["message"] and "300" not in missing["message"]
        full = await create_artifact(
            _args(
                kind="html_report",
                title="人工智能行业调研报告",
                content=(
                    "<!DOCTYPE html><html><body><h1>人工智能行业调研报告</h1>"
                    "<h2>行业现状</h2><h2>发展趋势</h2><h2>主要玩家</h2><h2>结论建议</h2></body></html>"
                ),
            )
        )
        assert full["ok"] is True

    async def test_delivery_required_terms_dimension_and_data_items(self, monkeypatch):
        await self._with_user_message(
            monkeypatch,
            "请生成一份 HTML 竞品对比简报，标题「竞品对比简报」。维度包括智能体调度、"
            "文档交付、权限审计、价格透明度。直接生成交付物。",
        )
        missing = await create_artifact(
            _args(
                kind="html_report",
                title="竞品对比简报",
                content="<html><body><h1>竞品对比简报</h1><p>文档交付、权限审计、价格透明度</p></body></html>",
            )
        )
        assert missing["ok"] is False
        assert missing["errorCode"] == "DELIVERY_CHECKLIST_MISSING"
        assert "智能体调度" in missing["message"]
        full = await create_artifact(
            _args(
                kind="html_report",
                title="竞品对比简报",
                content=(
                    "<html><body><h1>竞品对比简报</h1><p>智能体调度、文档交付、"
                    "权限审计、价格透明度</p></body></html>"
                ),
            )
        )
        assert full["ok"] is True

    async def test_delivery_required_terms_data_categories(self, monkeypatch):
        await self._with_user_message(
            monkeypatch,
            "请把费用明细整理成 sheet 交付物，标题「12月费用明细」。数据：交通费 1200 元，"
            "餐饮费 860 元，办公用品 540 元，云服务 2300 元，培训费 1800 元。",
        )
        missing = await create_artifact(
            _args(
                kind="sheet",
                title="12月费用明细",
                content=json.dumps(
                    {
                        "columns": ["类别", "金额（元）", "占比", "备注"],
                        "rows": [["餐饮费", 860, "12.8%", "午餐"]],
                    },
                    ensure_ascii=False,
                ),
            )
        )
        assert missing["ok"] is False
        assert missing["errorCode"] == "DELIVERY_CHECKLIST_MISSING"
        assert "交通费" in missing["message"]

    async def test_quoted_required_terms_not_treated_as_one_section(self, monkeypatch):
        await self._with_user_message(
            monkeypatch,
            "请写一份新员工入职培训大纲，用 doc 交付物保存，标题「新员工入职培训大纲」。"
            "正文必须包含「培训目标」「课程安排」「考核方式」三个词。直接生成交付物。",
        )
        bad = await create_artifact(
            _args(
                kind="doc",
                title="新员工入职培训大纲",
                content="# 新员工入职培训大纲\n\n## 培训目标\n熟悉公司。\n\n## 课程安排\n三天课程。",
            )
        )
        assert bad["ok"] is False
        assert bad["errorCode"] == "DELIVERY_CHECKLIST_MISSING"
        assert "考核方式" in bad["message"]
        good = await create_artifact(
            _args(
                kind="doc",
                title="新员工入职培训大纲",
                content=(
                    "# 新员工入职培训大纲\n\n## 培训目标\n熟悉公司。\n\n"
                    "## 课程安排\n三天课程。\n\n## 考核方式\n笔试与实操。"
                ),
            )
        )
        assert good["ok"] is True

    async def test_memory_read_failure_does_not_block(self, monkeypatch):
        from app.services.memory import memory_store

        async def broken_get(*args, **kwargs):
            raise RuntimeError("memory unavailable")

        monkeypatch.setattr(memory_store, "get", broken_get)
        res = await create_artifact(_args(kind="doc", title="文档", content="正文内容"))
        assert res["ok"] is True

    def test_colon_requirement_list_is_not_treated_as_missing_sections(self):
        from app.tools.artifact_tools import _delivery_sections_missing

        prompt = (
            "请写一份公司请假管理制度说明，用 doc 交付物保存，标题「请假管理制度」。"
            "内容要包括：年假、事假、病假三类，请假需提前申请并经审批，"
            "以及紧急情况先口头报备事后补办。正文必须出现「请假」「审批」两个词。"
        )
        content = (
            "请假管理制度\n年假、事假、病假三类假期；请假需提前申请并经审批；"
            "紧急情况可先口头报备，事后及时补办。"
        )
        assert _delivery_sections_missing(content, prompt) == []
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
