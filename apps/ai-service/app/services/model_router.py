# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""智能模型路由器(2026-07-22 立,按任务复杂度自动选择最优模型)。

路由策略:
1. 任务复杂度评估(token 数 / 代码量 / 工具调用数 / 推理深度)
2. 模型能力矩阵(各模型 context_length / 推理能力 / 速度 / 成本)
3. 路由决策(复杂度高→强模型,复杂度低→快模型)
4. 成本优化(简单任务用便宜模型,复杂任务才用贵模型)
5. 降级策略(首选模型不可用时降级到备选)

生产数据源接入(P0 补实,2026-09-01):
- `ModelRouter.from_catalog()` 从实时模型目录构建路由实例:
  * 模型目录: data/default_models.json(可外部传入覆盖)
  * 分类标注: model_catalog.annotate_models()(打 category / model_tier / family)
  * 可用性过滤: model_availability.get_available_models()(只保留可用状态的 provider 模型)
  * 只保留对话类(chat / vision)+ model_tier=latest 的模型,避免路由到 legacy
- 降级策略: catalog 加载 / 分类 / 可用性过滤任一步失败,或过滤后为空,
  一律 logger.warning 并回退到 DEFAULT_MODELS 兜底,保证调用方永远拿到可用实例、绝不抛异常。
- `route_live()` 是基于当前注册模型(由 from_catalog 构建时即实时)的便捷路由入口。
"""

import json
import logging
import os
from dataclasses import dataclass, field
from enum import Enum
from functools import lru_cache
from pathlib import Path
from typing import Any

logger = logging.getLogger(__name__)

class TaskComplexity(Enum):
    """任务复杂度等级。"""
    TRIVIAL = "trivial"      # 简单问答 / 翻译 / 格式转换
    SIMPLE = "simple"        # 单文件修改 / 简单查询
    MODERATE = "moderate"    # 多文件修改 / 中等推理
    COMPLEX = "complex"      # 架构设计 / 复杂调试
    EXPERT = "expert"        # 跨系统重构 / 算法优化

@dataclass
class ModelCapability:
    """模型能力描述。"""
    model_id: str
    name: str
    context_length: int
    reasoning_power: int  # 1-10,推理能力(10 最强)
    speed_tps: int        # tokens/second(越高越快)
    input_price: float    # 美元/1M tokens
    output_price: float   # 美元/1M tokens
    supports_tools: bool = True
    supports_vision: bool = False
    # 离线评测台账里的工具调用成功率（BFCL 多轮 200 题）；None=无实测证据，
    # 只在 has_tools=True 时参与排序，避免把无证据模型误当成 0 分。
    tool_success_rate: float | None = None
    tool_success_graded: int = 0

@dataclass
class RoutingDecision:
    """路由决策结果。"""
    selected_model: str
    complexity: TaskComplexity
    reason: str
    alternatives: list[str] = field(default_factory=list)
    estimated_cost: float = 0.0  # 美元
    # 预算降级(D16 ③)回显:调用方据此决定是否提示用户/是否放行,
    # 而不是拿一个"看起来选了模型"的结论继续跑。
    budget_usd: float | None = None
    budget_exceeded: bool = False

class ModelRouter:
    """智能模型路由器。

    用法:
        router = ModelRouter()
        router.register_model(ModelCapability(model_id="gpt-4o", ...))
        router.register_model(ModelCapability(model_id="gpt-4o-mini", ...))

        decision = router.route(
            prompt="重构这个模块",
            token_count=5000,
            has_tools=True,
            has_code=True,
        )
        logger.info("model_router_selected", model=decision.selected_model)  # gpt-4o(复杂任务)
    """

    # 离线工具调用台账（scripts/model_route_ledger.py 产物）：只读本地文件、零网络。
    TOOL_EVIDENCE_TASK = "bfcl-v4-multi-turn-200"
    TOOL_EVIDENCE_PRIOR_RATE = 0.5
    TOOL_EVIDENCE_PRIOR_GRADED = 20.0

    # 默认模型库(可扩展)
    DEFAULT_MODELS: list[ModelCapability] = [
        ModelCapability("gpt-4o", "GPT-4o", 128000, 9, 80, 2.5, 10.0, True, True),
        ModelCapability("gpt-4o-mini", "GPT-4o mini", 128000, 6, 150, 0.15, 0.6, True, True),
        ModelCapability("claude-3.5-sonnet", "Claude 3.5 Sonnet", 200000, 9, 80, 3.0, 15.0, True, True),
        ModelCapability("claude-3.5-haiku", "Claude 3.5 Haiku", 200000, 5, 200, 0.25, 1.25, True, False),
        # 本地模型(免费)
        ModelCapability("ollama/llama3.2", "Llama 3.2 (Ollama 本地)", 128000, 5, 50, 0.0, 0.0, True, False),
        ModelCapability("ollama/qwen2.5:32b", "Qwen 2.5 32B (Ollama 本地)", 32768, 6, 40, 0.0, 0.0, True, False),
    ]

    # 复杂度 → 推理能力要求 + 速度偏好
    COMPLEXITY_REQUIREMENTS = {
        TaskComplexity.TRIVIAL: {"min_reasoning": 1, "prefer_speed": True, "max_price": 0.5},
        TaskComplexity.SIMPLE: {"min_reasoning": 3, "prefer_speed": True, "max_price": 1.0},
        TaskComplexity.MODERATE: {"min_reasoning": 5, "prefer_speed": False, "max_price": 5.0},
        TaskComplexity.COMPLEX: {"min_reasoning": 7, "prefer_speed": False, "max_price": 20.0},
        TaskComplexity.EXPERT: {"min_reasoning": 9, "prefer_speed": False, "max_price": 50.0},
    }

    def __init__(self, models: list[ModelCapability] | None = None) -> None:
        self.models: dict[str, ModelCapability] = {}
        for m in (models or self.DEFAULT_MODELS):
            self.register_model(m)

    def register_model(self, model: ModelCapability) -> None:
        """注册模型。"""
        self.models[model.model_id] = model

    def assess_complexity(
        self,
        prompt: str,
        token_count: int = 0,
        has_tools: bool = False,
        has_code: bool = False,
        has_vision: bool = False,
    ) -> TaskComplexity:
        """评估任务复杂度。

        判定规则(从高到低,命中即返回):
        - EXPERT:token > 50000 或 含"重构/架构/优化算法"关键词
        - COMPLEX:token > 10000 或 含"调试/设计/分析"关键词 或 has_tools + has_code
        - MODERATE:token > 3000 或 含"修改/实现/开发"关键词 或 has_code
        - SIMPLE:token > 500 或 含"查询/翻译/转换"关键词
        - TRIVIAL:其他
        """
        prompt_lower = prompt.lower() if isinstance(prompt, str) else ""

        # 关键词检测
        expert_keywords = ["重构", "架构", "优化算法", "refactor", "architecture", "optimize algorithm"]
        complex_keywords = ["调试", "设计", "分析", "debug", "design", "analyze"]
        moderate_keywords = ["修改", "实现", "开发", "modify", "implement", "develop"]
        simple_keywords = ["查询", "翻译", "转换", "query", "translate", "convert"]

        if token_count > 50000 or any(kw in prompt_lower for kw in expert_keywords):
            return TaskComplexity.EXPERT
        if token_count > 10000 or any(kw in prompt_lower for kw in complex_keywords) or (has_tools and has_code):
            return TaskComplexity.COMPLEX
        if token_count > 3000 or any(kw in prompt_lower for kw in moderate_keywords) or has_code:
            return TaskComplexity.MODERATE
        if token_count > 500 or any(kw in prompt_lower for kw in simple_keywords):
            return TaskComplexity.SIMPLE
        return TaskComplexity.TRIVIAL

    def route(
        self,
        prompt: str,
        token_count: int = 0,
        has_tools: bool = False,
        has_code: bool = False,
        has_vision: bool = False,
        preferred_model: str | None = None,
        budget_usd: float | None = None,
    ) -> RoutingDecision:
        """路由到最优模型。

        - 如果指定 preferred_model 且可用,直接返回
        - 否则按复杂度评估 + 模型能力矩阵选择
        - 优先本地模型(免费),不满足要求时升级到付费模型
        - budget_usd:本轮花费上限(美元)。给出时按原排序取**第一个付得起**的候选;
          全部超预算则落到最便宜的一档并置 budget_exceeded=True(**绝不静默**改选后
          当作正常结果 —— 调用方要靠这个标志提示用户或改走免排队路径)。
          传 None 时行为与未加此参数前逐字一致。
        """
        # 指定模型优先
        if preferred_model and preferred_model in self.models:
            pinned = self.models[preferred_model]
            pinned_cost = self._estimate_cost(pinned, token_count)
            return RoutingDecision(
                selected_model=preferred_model,
                complexity=TaskComplexity.TRIVIAL,
                reason=f"用户指定模型 {preferred_model}",
                alternatives=[],
                estimated_cost=round(pinned_cost, 6),
                budget_usd=budget_usd,
                # 用户点名 = 显式意图,不擅自换模型,只如实标超支
                budget_exceeded=budget_usd is not None and pinned_cost > budget_usd,
            )

        complexity = self.assess_complexity(prompt, token_count, has_tools, has_code, has_vision)
        req = self.COMPLEXITY_REQUIREMENTS[complexity]

        # 筛选满足要求的模型
        candidates = []
        for m in self.models.values():
            # 推理能力达标
            if m.reasoning_power < req["min_reasoning"]:
                continue
            # 支持 tools(如果需要)
            if has_tools and not m.supports_tools:
                continue
            # 支持 vision(如果需要)
            if has_vision and not m.supports_vision:
                continue
            # 价格上限
            if m.input_price > req["max_price"]:
                continue
            # context_length 足够
            if token_count > 0 and m.context_length < token_count:
                continue
            candidates.append(m)

        if not candidates:
            # 无候选,用最强模型
            best = max(self.models.values(), key=lambda m: m.reasoning_power)
            best_cost = self._estimate_cost(best, token_count)
            best_exceeded = budget_usd is not None and best_cost > budget_usd
            no_cand_reason = f"无满足要求的模型,降级到最强模型 {best.model_id}"
            if budget_usd is not None:
                # 标志位与 reason 必须同形:只置 budget_exceeded 而文案不提预算,
                # 日志/UI 读到的就是一条"看起来正常"的降级(本仓记过多次这种静默)。
                no_cand_reason += f",预算${budget_usd:g}" + ("已超·无更省可选" if best_exceeded else "内")
            return RoutingDecision(
                selected_model=best.model_id,
                complexity=complexity,
                reason=no_cand_reason,
                alternatives=[],
                estimated_cost=round(best_cost, 6),
                budget_usd=budget_usd,
                budget_exceeded=best_exceeded,
            )

        # 排序:优先本地(免费)→ 工具实测成功率(仅 has_tools 且有证据时)→ 速度(如果 prefer_speed)→ 价格
        # 无证据候选使用 0.5 收缩先验，和实测结果同尺度比较；预算截断仍在排序之后。
        use_tool_evidence = has_tools and any(
            m.tool_success_rate is not None and m.tool_success_graded > 0
            for m in candidates
        )

        def sort_key(m: ModelCapability) -> tuple[int, float, int, float]:
            cost_score = 0 if m.input_price == 0 else 1  # 本地优先
            evidence_score = (
                -self._empirical_tool_score(m) if use_tool_evidence else 0.0
            )
            speed_score = -m.speed_tps if req["prefer_speed"] else 0  # 速度优先时取负(越大越前)
            price_score = m.input_price
            return (cost_score, evidence_score, speed_score, price_score)

        candidates.sort(key=sort_key)

        # 预算降级:在**已按质量/成本排好序**的候选里取第一个付得起的。
        # 不重排、不引入新候选 —— 预算只应当把选择"往下截",不应当把更差的模型提到前面。
        budget_exceeded = False
        if budget_usd is not None:
            affordable = [
                m for m in candidates if self._estimate_cost(m, token_count) <= budget_usd
            ]
            if affordable:
                selected = affordable[0]
                alternatives = [m.model_id for m in affordable[1:4]]
            else:
                # 全超预算 → 落最便宜的一档,并如实标记(让调用方去提示/改道,而不是假装正常)
                selected = min(candidates, key=lambda m: self._estimate_cost(m, token_count))
                alternatives = [m.model_id for m in candidates if m.model_id != selected.model_id][:3]
                budget_exceeded = True
        else:
            selected = candidates[0]
            alternatives = [m.model_id for m in candidates[1:4]]  # 最多 3 个备选

        # 估算成本
        est_cost = self._estimate_cost(selected, token_count)

        reason = (
            f"复杂度={complexity.value},选择 {selected.name}"
            f"(推理={selected.reasoning_power},速度={selected.speed_tps}tps,"
            f"价格=${selected.input_price}/1M)"
        )
        if budget_usd is not None:
            reason += f",预算${budget_usd:g}" + ("已超·落到最便宜档" if budget_exceeded else "内")

        return RoutingDecision(
            selected_model=selected.model_id,
            complexity=complexity,
            reason=reason,
            alternatives=alternatives,
            estimated_cost=round(est_cost, 6),
            budget_usd=budget_usd,
            budget_exceeded=budget_exceeded,
        )

    @staticmethod
    def _estimate_cost(model: ModelCapability, token_count: int) -> float:
        """单次请求成本估算(输出按 0.5×输入量计,与本模块既有口径一致)。"""
        return (token_count * model.input_price + token_count * 0.5 * model.output_price) / 1_000_000

    @classmethod
    def _empirical_tool_score(cls, model: ModelCapability) -> float:
        """把有限样本实测成功率向 0.5 先验收缩，避免 1/1 偶然读数压过 157/200。"""
        rate = model.tool_success_rate
        graded = model.tool_success_graded
        if rate is None or graded <= 0:
            return cls.TOOL_EVIDENCE_PRIOR_RATE
        prior_n = cls.TOOL_EVIDENCE_PRIOR_GRADED
        return (rate * graded + cls.TOOL_EVIDENCE_PRIOR_RATE * prior_n) / (graded + prior_n)

    @classmethod
    def _tool_evidence_path(cls) -> Path | None:
        """定位离线路由台账：显式 env 优先，否则取 fc-bench/bfcl-data 最新一份。"""
        raw = os.environ.get("LLM_MODEL_ROUTE_LEDGER_PATH", "").strip()
        if raw:
            path = Path(raw)
            return path if path.exists() else None
        results_dir = Path(__file__).resolve().parents[4] / "fc-bench" / "bfcl-data"
        files = list(results_dir.glob("model-route-ledger-*.json"))
        if not files:
            return None
        try:
            return max(files, key=lambda p: p.stat().st_mtime)
        except OSError:
            return None

    @staticmethod
    @lru_cache(maxsize=8)
    def _read_tool_rates_cached(path_str: str, mtime_ns: int) -> dict[str, tuple[float, int]]:
        """读一份已汇总台账 JSON（结构由 scripts/model_route_ledger.py 生成并测试）。"""
        del mtime_ns  # 仅用于失效缓存
        data = json.loads(Path(path_str).read_text(encoding="utf-8"))
        if not isinstance(data, list):
            return {}
        best: dict[str, tuple[float, int]] = {}
        best_order: dict[str, tuple[int, float]] = {}
        for row in data:
            if not isinstance(row, dict):
                continue
            if row.get("task") != ModelRouter.TOOL_EVIDENCE_TASK:
                continue
            if row.get("status") != "判定":
                continue
            model = str(row.get("model") or "").strip()
            if not model:
                continue
            try:
                rate = float(row.get("rate"))
                graded = int(row.get("graded") or 0)
            except (TypeError, ValueError):
                continue
            if not (0.0 <= rate <= 1.0) or graded <= 0:
                continue
            order = (graded, float(row.get("mtime") or 0.0))
            if model not in best or order > best_order[model]:
                best[model] = (rate, graded)
                best_order[model] = order
        return best

    @classmethod
    def _load_tool_rates(cls) -> dict[str, tuple[float, int]]:
        """加载工具调用实测证据；台账缺失/损坏/开关关闭一律降级为空表。"""
        if os.environ.get("LLM_MODEL_ROUTE_LEDGER_ENABLED", "true").strip().lower() not in (
            "on", "1", "true", "yes",
        ):
            return {}
        path = cls._tool_evidence_path()
        if path is None:
            return {}
        try:
            return dict(cls._read_tool_rates_cached(str(path.resolve()), path.stat().st_mtime_ns))
        except Exception as e:  # noqa: BLE001 - 台账问题绝不能阻塞生产路由
            logger.warning("[ModelRouter] 读取离线路由台账失败，按无证据处理: %s", e)
            return {}

    def get_model_info(self, model_id: str) -> ModelCapability | None:
        """获取模型信息。"""
        return self.models.get(model_id)

    def list_models(self) -> list[ModelCapability]:
        """列出所有已注册模型。"""
        return list(self.models.values())

    # ------------------------------------------------------------------ #
    # 生产数据源接入(from_catalog + 内部辅助)
    # ------------------------------------------------------------------ #

    @classmethod
    def from_catalog(
        cls,
        models: list[dict[str, Any]] | None = None,
        *,
        now: Any = None,
    ) -> "ModelRouter":
        """从生产数据源构建路由器(实时模型目录 + 可用性过滤)。

        数据流:
            模型目录(default_models.json,可外部传入 dict 列表覆盖)
            → annotate_models() 打 category / model_tier / family 标注
            → model_availability.get_available_models() 过滤不可用模型
            → 只保留对话类(chat/vision)+ latest 代次
            → 映射为 ModelCapability 实例

        降级策略(绝不抛异常):
        - catalog 加载 / 分类 / 可用性过滤任一步失败 → logger.warning,跳过对应环节
        - 过滤后无可路由模型,或能力映射后为空 → 降级回 DEFAULT_MODELS
        - 兜底:整体 try/except 捕获未知异常 → 返回 cls()(DEFAULT_MODELS 兜底)

        Args:
            models: 可选,外部传入的模型 dict 列表(替代从 default_models.json 加载)。
                    dict 结构参考 data/default_models.json: id/name/provider/
                    context_length/input_price/caps{...},annotate_models() 会补 category/tier。
            now: 可选,分类时间基准(透传给 annotate_models(),测试注入用)。

        Returns:
            ModelRouter 实例,注册的模型为过滤后的实时可用对话模型。
        """
        try:
            if models is None:
                models = cls._load_catalog_file()
            if not models:
                logger.warning("[ModelRouter.from_catalog] 模型目录为空,降级到 DEFAULT_MODELS")
                return cls()

            # 1. 分类标注:给每个模型 dict 原地附加 category / model_tier / family
            try:
                from .model_catalog import annotate_models

                annotate_models(models, now=now)
            except Exception as e:
                # 分类失败不阻塞:依赖 JSON 预置的 model_tier(存在时)继续走过滤
                logger.warning("[ModelRouter.from_catalog] 模型分类失败,跳过分类过滤: %s", e)

            # 2. 可用性过滤:只保留 HEALTHY / DEGRADED / LOCAL / ZERO_COST / PENDING 等可用状态
            try:
                from .model_availability import model_availability

                models = model_availability.get_available_models(models)
            except Exception as e:
                logger.warning("[ModelRouter.from_catalog] 可用性过滤失败,跳过过滤: %s", e)

            # 3. 只保留对话类(chat/vision)+ latest 代次
            routable = [m for m in models if cls._is_routable(m)]
            if not routable:
                logger.warning("[ModelRouter.from_catalog] 无可路由模型(过滤后为空),降级到 DEFAULT_MODELS")
                return cls()

            # 4. 映射为 ModelCapability 实例(cost 等无数据字段用默认值)
            # 工具调用实测证据来自本地台账；无匹配条目则保持 tool_success_rate=None。
            tool_rates = cls._load_tool_rates()
            capabilities: list[ModelCapability] = []
            for m in routable:
                rate, graded = tool_rates.get(str(m.get("id") or ""), (None, 0))
                c = cls._to_capability(
                    m, tool_success_rate=rate, tool_success_graded=graded
                )
                if c is not None:
                    capabilities.append(c)
            if not capabilities:
                logger.warning("[ModelRouter.from_catalog] 能力映射后为空,降级到 DEFAULT_MODELS")
                return cls()

            logger.info("[ModelRouter.from_catalog] 实时模型路由构建成功: %d 个对话模型", len(capabilities))
            return cls(models=capabilities)
        except Exception as e:
            # 兜底:任何未知异常都降级回 DEFAULT_MODELS,保证调用方永远拿到可用实例
            logger.warning("[ModelRouter.from_catalog] 生产数据源接入失败,降级到 DEFAULT_MODELS: %s", e)
            return cls()

    @staticmethod
    def _load_catalog_file() -> list[dict[str, Any]]:
        """从 data/default_models.json 加载模型目录(与 /llm/models 同源)。

        文件不存在 / 解析失败 / 无有效条目时返回空列表(由 from_catalog 降级处理)。
        """
        import json
        from pathlib import Path

        catalog_path = Path(__file__).resolve().parent.parent / "data" / "default_models.json"
        try:
            if not catalog_path.exists():
                logger.warning("[ModelRouter.from_catalog] 模型目录不存在: %s", catalog_path)
                return []
            data = json.loads(catalog_path.read_text(encoding="utf-8"))
            raw_models = data.get("models", []) if isinstance(data, dict) else data
            if not isinstance(raw_models, list):
                return []
            return [m for m in raw_models if isinstance(m, dict) and m.get("id")]
        except Exception as e:
            logger.warning("[ModelRouter.from_catalog] 读取模型目录失败: %s", e)
            return []

    @staticmethod
    def _is_routable(m: dict[str, Any]) -> bool:
        """是否可路由:对话类用途(chat/vision)且 latest 代次。

        分类标注缺失时,类别默认 chat;代次取 dict 中的 model_tier(JSON 预置值),
        未标注的按 standard 处理(不进路由,避免把过时模型引入生产路由)。
        """
        category = str(m.get("category") or "chat")
        tier = str(m.get("model_tier") or "standard")
        return category in ("chat", "vision") and tier == "latest"

    @staticmethod
    def _to_capability(
        m: dict[str, Any],
        *,
        tool_success_rate: float | None = None,
        tool_success_graded: int = 0,
    ) -> ModelCapability | None:
        """模型 dict → ModelCapability 实例。

        字段映射:
        - model_id/name: 直接取自 dict(id/name)
        - context_length: 优先 dict.context_length,降级 caps.max_context,兜底 4096
        - supports_tools / supports_vision: 优先 capabilities 事实源(D23 派生 +
          显式预设,annotate_models 已随标注写入),缺失/非布尔时回退 caps 声明
          (tools 默认 True 允许工具任务,vision 默认 False,由 category=vision 兜底判定)
          —— auto 路由与 /llm/models 前端选择器消费同一能力事实源
        - reasoning_power / speed_tps / output_price: 目录无此数据,用保守默认值,
          避免在路由打分中失真(cost 无数据置 0,本地优先排序不受影响)
        """
        try:
            mid = str(m.get("id") or "")
            if not mid:
                return None
            caps = m.get("caps") or {}
            context_length = int(m.get("context_length") or caps.get("max_context") or 4096)
            derived = m.get("capabilities")
            derived_vision = derived.get("vision") if isinstance(derived, dict) else None
            derived_tools = derived.get("tools") if isinstance(derived, dict) else None
            supports_vision = (
                derived_vision
                if isinstance(derived_vision, bool)
                else bool(caps.get("supports_vision", False)) or str(m.get("category")) == "vision"
            )
            supports_tools = (
                derived_tools
                if isinstance(derived_tools, bool)
                else bool(caps.get("supports_tools", True))
            )
            return ModelCapability(
                model_id=mid,
                name=str(m.get("name") or mid),
                context_length=context_length,
                reasoning_power=5,  # 目录无推理力数据,取中等默认
                speed_tps=60,       # 目录无速度数据,取保守默认
                input_price=float(m.get("input_price") or 0.0),
                output_price=0.0,   # 目录无输出价格数据
                supports_tools=supports_tools,
                supports_vision=supports_vision,
                tool_success_rate=tool_success_rate,
                tool_success_graded=tool_success_graded,
            )
        except (TypeError, ValueError) as e:
            # 脏数据(字段类型异常)跳过该模型,不影响其余模型
            logger.warning("[ModelRouter.from_catalog] 模型能力映射失败(%s),跳过: %s", m.get("id"), e)
            return None

    def route_live(
        self,
        prompt: str,
        token_count: int = 0,
        has_tools: bool = False,
        has_code: bool = False,
        has_vision: bool = False,
        preferred_model: str | None = None,
    ) -> RoutingDecision:
        """便捷路由入口:基于当前注册模型列表做路由决策。

        与 `route()` 行为完全一致 —— 路由本就基于 self.models 工作,
        由 `from_catalog()` 构建的实例注册的就是实时过滤后的模型,
        故 route_live 仅为语义化命名,便于调用方表达"走实时模型路由"的意图。
        """
        return self.route(
            prompt=prompt,
            token_count=token_count,
            has_tools=has_tools,
            has_code=has_code,
            has_vision=has_vision,
            preferred_model=preferred_model,
        )

# 模块级单例
model_router = ModelRouter()
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
