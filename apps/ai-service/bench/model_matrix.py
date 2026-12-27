# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""模型质量矩阵：把同一任务集在多个模型通道上的跑分汇总成可判读的矩阵。

本模块**零 IO、零网络、零副作用**，只做三件事：
1. 把 ``run_bench._run_all`` 的结果行按模型汇总（通过率 / token / 耗时 / 分类）；
2. 判定哪些模型是「有分数」、哪些是「未判定」（凭据不可用、全异常、零任务）；
3. 给出按任务族选型的建议与退出码。

为什么要区分「未判定」：跑分器把一次鉴权失败记成 0 通过，会让「没跑成」
看起来像「能力不行」。未判定的模型不参与选型，也不冒充失败率。

口径（写进报告，避免误读）：
- 每个任务单次执行，不做 best-of-N，不计算置信区间；
- token 是执行器自报值，不是账单；
- 通过率只在同任务集、同执行器（loop_v2）之间可比。
"""

from __future__ import annotations

import re
from dataclasses import dataclass, field
from typing import Any

#: 错误文本里出现这些词，且异常占比很高 ⇒ 判「凭据/鉴权不可用」而不是「模型差」。
CREDENTIAL_MARKERS = (
    "api_key",
    "api key",
    "apikey",
    "credential",
    "unauthorized",
    "authentication",
    "no key",
    "missing key",
    "401",
    "403",
    "未配置",
    "鉴权",
    "密钥",
)

#: 异常占比达到该阈值且命中凭据关键词，才判未判定（避免一条偶发 401 把整轮判掉）。
CREDENTIAL_ERROR_RATIO = 0.8


@dataclass(frozen=True)
class CategoryStat:
    """单个任务族的通过情况。"""

    total: int
    passed: int

    @property
    def pass_rate(self) -> float:
        return self.passed / self.total if self.total else 0.0


@dataclass(frozen=True)
class ModelSummary:
    """单个模型的汇总。``verdict`` 只有 scored / unjudged 两态。

    ``foreign_tasks``：实际被网关用过的模型与名义模型不一致的任务数。
    只要有一个任务跑在别的模型上，这份分数就不能归因给名义模型（``attributable``
    为假），不参与选型 —— 限流降级会把「别的模型跑出来的分」算到它头上。
    """

    model: str
    total: int
    passed: int
    errors: int
    tokens: int
    duration_ms: float
    categories: dict[str, CategoryStat] = field(default_factory=dict)
    verdict: str = "unjudged"
    reason: str = ""
    foreign_tasks: int = 0
    models_seen: tuple[str, ...] = ()

    @property
    def pass_rate(self) -> float:
        return self.passed / self.total if self.total else 0.0

    @property
    def scored(self) -> bool:
        return self.verdict == "scored"

    @property
    def attributable(self) -> bool:
        """有分数且每个任务都真跑在名义模型上。"""
        return self.scored and self.foreign_tasks == 0

    @property
    def degraded_ratio(self) -> float:
        return self.foreign_tasks / self.total if self.total else 0.0

    @property
    def tokens_per_task(self) -> float:
        return self.tokens / self.total if self.total else 0.0

    @property
    def duration_per_task(self) -> float:
        return self.duration_ms / self.total if self.total else 0.0

    def to_dict(self) -> dict[str, Any]:
        return {
            "model": self.model,
            "verdict": self.verdict,
            "attributable": self.attributable,
            "reason": self.reason,
            "foreign_tasks": self.foreign_tasks,
            "degraded_ratio": round(self.degraded_ratio, 4),
            "models_seen": list(self.models_seen),
            "total": self.total,
            "passed": self.passed,
            "errors": self.errors,
            "pass_rate": round(self.pass_rate, 4),
            "tokens": self.tokens,
            "tokens_per_task": round(self.tokens_per_task, 1),
            "duration_ms": round(self.duration_ms, 1),
            "duration_per_task_ms": round(self.duration_per_task, 1),
            "categories": {
                name: {
                    "total": stat.total,
                    "passed": stat.passed,
                    "pass_rate": round(stat.pass_rate, 4),
                }
                for name, stat in sorted(self.categories.items())
            },
        }


def _first_error(results: list[dict[str, Any]]) -> str:
    for row in results:
        error = str(row.get("error") or "").strip()
        if error:
            return error
    return ""


def _looks_like_credential_failure(error_text: str) -> bool:
    lowered = error_text.lower()
    return any(marker in lowered for marker in CREDENTIAL_MARKERS)


def _model_basename(model: str) -> str:
    """去掉 provider 前缀与所有标点：``agnes/agnes-3.0-flash`` 与
    ``agnes-3-0-flash`` 是同一档（网关回传常把点换成横线）。"""
    raw = model.strip().lower().split("/")[-1]
    return re.sub(r"[^a-z0-9]", "", raw)


def _same_model(requested: str, used: str) -> bool:
    wanted = _model_basename(requested)
    actual = _model_basename(used)
    if not wanted or not actual:
        return False
    return wanted == actual or wanted in actual or actual in wanted


def summarize_model(model: str, results: list[dict[str, Any]]) -> ModelSummary:
    """把一次 ``_run_all`` 的结果汇成一个模型摘要。

    未判定的三态必须在选型前被排除，否则「没凭据」会被算成 0 分。
    """
    total = len(results)
    passed = sum(1 for row in results if row.get("pass") is True)
    errors = sum(1 for row in results if row.get("error"))
    tokens = sum(int(row.get("tokens_used") or 0) for row in results)
    duration_ms = sum(float(row.get("duration_ms") or 0.0) for row in results)

    models_seen: set[str] = set()
    foreign_tasks = 0
    for row in results:
        seen = [str(item).strip() for item in (row.get("models_seen") or []) if str(item).strip()]
        models_seen.update(seen)
        if seen and not any(_same_model(model, used) for used in seen):
            foreign_tasks += 1
    seen_tuple = tuple(sorted(models_seen))

    categories: dict[str, CategoryStat] = {}
    for row in results:
        name = str(row.get("category") or "unknown")
        prev = categories.get(name, CategoryStat(total=0, passed=0))
        categories[name] = CategoryStat(
            total=prev.total + 1,
            passed=prev.passed + (1 if row.get("pass") is True else 0),
        )

    if total == 0:
        return ModelSummary(
            model=model,
            total=0,
            passed=0,
            errors=0,
            tokens=0,
            duration_ms=0.0,
            categories={},
            verdict="unjudged",
            reason="没有任务结果（任务集为空或全部被过滤）",
            foreign_tasks=0,
            models_seen=(),
        )

    if errors == total:
        detail = _first_error(results)
        return ModelSummary(
            model=model,
            total=total,
            passed=passed,
            errors=errors,
            tokens=tokens,
            duration_ms=duration_ms,
            categories=categories,
            verdict="unjudged",
            reason=f"全部 {total} 个任务异常: {detail or '执行器未返回错误详情'}",
            foreign_tasks=foreign_tasks,
            models_seen=seen_tuple,
        )

    error_text = " ".join(str(row.get("error") or "") for row in results if row.get("error"))
    if errors / total >= CREDENTIAL_ERROR_RATIO and _looks_like_credential_failure(error_text):
        return ModelSummary(
            model=model,
            total=total,
            passed=passed,
            errors=errors,
            tokens=tokens,
            duration_ms=duration_ms,
            categories=categories,
            verdict="unjudged",
            reason=(
                f"{errors}/{total} 任务异常且命中凭据/鉴权关键词，"
                "判「未判定」而不是 0 分；配好凭据后重跑"
            ),
            foreign_tasks=foreign_tasks,
            models_seen=seen_tuple,
        )

    return ModelSummary(
        model=model,
        total=total,
        passed=passed,
        errors=errors,
        tokens=tokens,
        duration_ms=duration_ms,
        categories=categories,
        verdict="scored",
        reason="",
        foreign_tasks=foreign_tasks,
        models_seen=seen_tuple,
    )


def pick_routing(summaries: list[ModelSummary]) -> dict[str, str]:
    """按任务族选模型：通过率优先，平局取单任务 token 少、再取耗时短。

    只从 ``scored`` 且该族有任务结果的模型里选；选不出来就不写该族，
    不拿一个未判定模型顶位。
    """
    scored = [item for item in summaries if item.attributable]
    routing: dict[str, str] = {}

    def better(candidate: ModelSummary, current: ModelSummary, category: str) -> bool:
        c_stat = candidate.categories[category]
        cur_stat = current.categories[category]
        c_key = (
            -c_stat.pass_rate,
            candidate.tokens_per_task,
            candidate.duration_per_task,
            candidate.model,
        )
        cur_key = (
            -cur_stat.pass_rate,
            current.tokens_per_task,
            current.duration_per_task,
            current.model,
        )
        return c_key < cur_key

    categories = sorted({name for item in scored for name in item.categories})
    for category in categories:
        candidates = [item for item in scored if category in item.categories]
        if not candidates:
            continue
        winner = candidates[0]
        for candidate in candidates[1:]:
            if better(candidate, winner, category):
                winner = candidate
        routing[category] = winner.model

    if scored:
        overall = scored[0]
        for candidate in scored[1:]:
            c_key = (-candidate.pass_rate, candidate.tokens_per_task, candidate.model)
            o_key = (-overall.pass_rate, overall.tokens_per_task, overall.model)
            if c_key < o_key:
                overall = candidate
        routing["overall"] = overall.model
    return routing


def judge_exit(summaries: list[ModelSummary], min_pass_rate: float | None = None) -> int:
    """0=有可归因的有效分数；2=全部未判定/不可归因；1=有效分数但低于门槛。"""
    scored = [item for item in summaries if item.attributable]
    if not scored:
        return 2
    if min_pass_rate is not None and any(item.pass_rate < min_pass_rate for item in scored):
        return 1
    return 0


def _pct(value: float) -> str:
    return f"{value * 100:.1f}%"


def render_markdown(summaries: list[ModelSummary], routing: dict[str, str]) -> str:
    """渲染人读报告。先给口径与未判定，再给矩阵与选型，避免断章取义。"""
    lines: list[str] = [
        "# 模型质量矩阵",
        "",
        "## 口径",
        "",
        "- 同一任务集、同一执行器（loop_v2）、每个任务单次执行；不计算置信区间。",
        "- token 为执行器自报值，不是账单；耗时只计代理循环本身。",
        "- 只有「可归因」的模型参与选型：有分数且每个任务都真跑在名义模型上。",
        "- 网关限流/故障会把请求降级到别的模型；降级过的分数不参与排名。",
        "",
        "## 总表",
        "",
        "| 模型 | 判定 | 可归因 | 通过 | 通过率 | 异常 | 单任务 token | 单任务耗时 |",
        "| --- | --- | --- | --- | --- | --- | --- | --- |",
    ]
    for item in summaries:
        if item.attributable:
            mark = "有分数"
        elif item.scored:
            mark = "降级污染"
        else:
            mark = "未判定"
        attributable = "是" if item.attributable else "否"
        lines.append(
            f"| {item.model} | {mark} | {attributable} | {item.passed}/{item.total} | "
            f"{_pct(item.pass_rate)} | {item.errors} | "
            f"{item.tokens_per_task:.0f} | {item.duration_per_task:.0f}ms |"
        )
    lines.append("")

    blocked = [item for item in summaries if not item.attributable]
    if blocked:
        lines.extend(["## 未判定 / 不可归因", ""])
        for item in blocked:
            if item.reason:
                reason = item.reason
            elif item.scored:
                seen = "、".join(item.models_seen) or "未知模型"
                reason = (
                    f"{item.foreign_tasks}/{item.total} 个任务实际跑在 {seen}，"
                    "分数不能归因给名义模型；固定通道后重跑"
                )
            else:
                reason = "未判定"
            lines.append(f"- `{item.model}`：{reason}")
        lines.append("")

    categories = sorted({name for item in summaries if item.attributable for name in item.categories})
    if categories:
        scored = [item for item in summaries if item.attributable]
        header = "| 任务族 | " + " | ".join(item.model for item in scored) + " |"
        divider = "| --- | " + " | ".join("---" for _ in scored) + " |"
        lines.extend(["## 分类矩阵", "", header, divider])
        for category in categories:
            cells = []
            for item in scored:
                stat = item.categories.get(category)
                cells.append(_pct(stat.pass_rate) if stat and stat.total else "—")
            lines.append(f"| {category} | " + " | ".join(cells) + " |")
        lines.append("")

    if routing:
        lines.extend(["## 选型建议", ""])
        if "overall" in routing:
            lines.append(f"- 总体最优：`{routing['overall']}`")
        for category in sorted(name for name in routing if name != "overall"):
            lines.append(f"- {category}：`{routing[category]}`")
        lines.append("")

    return "\n".join(lines)
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
