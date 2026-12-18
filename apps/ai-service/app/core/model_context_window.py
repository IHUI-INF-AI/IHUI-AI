#!/usr/bin/env python3
# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""模型上下文窗口解析(V3 #55,2026-09-26 立)。

背景:AgentLoopV2 的自动压缩由两道闸共同决定 —— 灰度开关
(`AGENT_COMPACTION_MODE`,off/ratio/full + canary 放量,见 compaction_canary.py)
与压缩上限 `compaction_context_limit`(env `AGENT_COMPACTION_CONTEXT_LIMIT`,
默认 0=未配置=永不压缩)。放量基础设施(灰度桶/指标/回退)自 2026-09-12 起齐备,
但 **limit 只能配一个全局静态值** —— 对 1M 窗口的模型过小(过早压缩),
对 32K 的模型过大(永不触发直到上游 400)。这是压缩"代码完整但线上不跑"的
最后一缺工程件。

本模块把上限缺省值改为**按请求模型动态解析**:
- 与 TS 侧 `packages/api-client/src/model-context-capacity.ts` 同源(该表注释
  自述"为 88% 自动压缩而建",兜底同为 128K,原因亦同:2026 主流模型 ≥128K,
  32K 兜底会让自动压缩误触发);
- 只列 **低于 128K 的例外**(TS 表 56 条中筛出 22 条),其余模型一律兜底值 ——
  未知模型上"过晚压缩"的失败方向是上游显式报错(fail-visible),优于静默丢上下文;
- env 显式配置(`AGENT_COMPACTION_CONTEXT_LIMIT` > 0)永远优先于本解析,
  运维覆盖能力不变。

双端同步:TS 表增删条目时须同步 `LOW_WINDOW_OVERRIDES`(暂无自动对账门,
登记于 PROJECT_PLAN.md V3 #55 条目)。
"""

from __future__ import annotations

import os

# 兜底窗口(与 TS DEFAULT_CONTEXT_CAPACITY 同值同因,勿单方面改动)
DEFAULT_CONTEXT_WINDOW = 128_000

# 历史抓取占位值。数据库列默认值曾经就是 32000,上游 /v1/models 不返回窗口时
# 同步腿也会写 32000;它既可能是假值,也可能是豆包等模型的真值,单看数字无法分辨。
# 目录展示一律把它当"未知",宁可少一行也不把假值当官方上限。
PLACEHOLDER_CONTEXT_LENGTH = 32_000

# 厂商官方声明的最高上下文(2026-12-15 立)。
# 为什么单列:ai_model_config_models.context_length 曾经的列默认值是 32000,上游
# /v1/models 又常常不返回窗口字段,导致 GLM-5.4 这类百万窗口模型被误写成 32K。
# 这里只登记**有官方文档明确口径**的模型;未知模型不再回落到 32000,而是返回 None。
OFFICIAL_CONTEXT_WINDOWS: dict[str, int] = {
    # 智谱官方模型概览:GLM-5.2 / 5.3 系列 / 5.4 均为 1M;5.1 及 GLM-5 为 200K。
    "glm-5.4": 1_048_576,
    "glm-5.3": 1_048_576,
    "glm-5.3-flash": 1_048_576,
    "glm-5.3-flashx": 1_048_576,
    "glm-5.3-flashx-legal": 1_048_576,
    "glm-5.2": 1_048_576,
    "glm-5.1": 200_000,
    "glm-5": 200_000,
    "glm-5-turbo": 200_000,
    "glm-5v-turbo": 200_000,
}


def _model_key(model: str | None) -> str:
    return (model or "").strip().lower()


def _official_context_window(model: str | None) -> int | None:
    """按模型 id 查官方窗口;兼容 `swiftapi/glm-5.4` 这类带通道前缀的写法。"""
    key = _model_key(model)
    if not key:
        return None
    hit = OFFICIAL_CONTEXT_WINDOWS.get(key)
    if hit:
        return hit
    bare = key.rsplit("/", 1)[-1]
    return OFFICIAL_CONTEXT_WINDOWS.get(bare)


def resolve_catalog_context_length(model: str | None, reported: int | None) -> int | None:
    """模型目录/选择器展示的上下文:官方口径优先,其次真实上报值。

    ``reported`` 可能来自 DB 的历史 32000 占位默认值。32000 单看数字无法区分
    "豆包真值"与"抓取假值",因此一律按未知处理;没有官方条目或真实上报值时
    返回 ``None``,由上层决定不展示,绝不拿占位值冒充模型上限。
    """
    official = _official_context_window(model)
    if official:
        return official
    if (
        isinstance(reported, int)
        and reported > 0
        and reported != PLACEHOLDER_CONTEXT_LENGTH
    ):
        return reported
    return None


# 低于兜底值的模型例外表(条目逐字取自 TS 侧 EXACT_CAPACITY < 128_000 的子集,
# 2026-09-26 对齐快照;TS 侧更新时同步这里)。
LOW_WINDOW_OVERRIDES: dict[str, int] = {
    # === Google ===
    "gemma-2-27b-it": 8_192,
    "gemma-2-9b-it": 8_192,
    # === DeepSeek ===
    "deepseek-chat": 64_000,
    "deepseek-reasoner": 64_000,
    "deepseek-v3": 64_000,
    # === 阿里 ===
    "qwen-max": 32_768,
    "qwen2.5-coder-32b-instruct": 32_768,
    # === 月之暗面 ===
    "moonshot-v1-8k": 8_000,
    "moonshot-v1-32k": 32_768,
    # === 字节 ===
    "doubao-1-6-pro": 32_768,
    "doubao-pro-32k": 32_768,
    # === 阶跃 ===
    "stepfun/step-3.5-flash": 8_000,
    "stepfun/step-router-v1": 8_000,
    # === 腾讯 ===
    "hunyuan-pro": 32_768,
    "hunyuan-turbo": 32_768,
    # === 百度 ===
    "ernie-4.0-turbo-8k": 8_000,
    # === 其他国内 ===
    "baichuan-4-turbo": 32_768,
    "spark-v4": 8_000,
    "yi-large": 32_768,
    "sensenova-5": 32_768,
    "skywork-4": 32_768,
    "internlm2.5-20b": 32_768,
}


def resolve_compaction_context_limit(model: str | None) -> int:
    """按模型解析压缩用的上下文上限(tokens)。

    规则:
    - 精确命中 ``LOW_WINDOW_OVERRIDES`` → 该值;
    - 其余(None/空/未知模型)→ ``DEFAULT_CONTEXT_WINDOW``;
    - env ``AGENT_COMPACTION_CONTEXT_LIMIT`` > 0 时由调用方优先采用(env 覆盖),
      本函数不读 env —— 保持"解析纯函数",env 语义留在 AgentLoopV2 原有链路。
    """
    if not model:
        return DEFAULT_CONTEXT_WINDOW
    normalized = model.strip().lower()
    if not normalized:
        return DEFAULT_CONTEXT_WINDOW
    official = _official_context_window(model)
    if official:
        return official
    return LOW_WINDOW_OVERRIDES.get(normalized, DEFAULT_CONTEXT_WINDOW)


def resolve_with_env_priority(model: str | None) -> int:
    """带 env 优先级的完整解析(供 AgentLoopV2 构造点直接使用)。

    ``AGENT_COMPACTION_CONTEXT_LIMIT`` 显式配置(>0)优先 —— 运维覆盖能力不变;
    未配置(0/缺省)时按模型动态解析。**注意语义变化**:env 未配置时不再等价
    "不压缩",而是按模型窗口启用压缩;要彻底关闭请用
    ``AGENT_COMPACTION_MODE=off``(灰度总闸,语义正确且可放量)。
    """
    try:
        env_limit = max(0, int(os.environ.get("AGENT_COMPACTION_CONTEXT_LIMIT", "0")))
    except ValueError:
        env_limit = 0
    if env_limit > 0:
        return env_limit
    return resolve_compaction_context_limit(model)


# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
