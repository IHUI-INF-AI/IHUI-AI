# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""厂商独立 AI 适配器(R74 审计 P2 补建)。

为每个厂商封装原生 API 差异(function calling 格式 / system prompt 处理 /
safety_settings 等),作为 LiteLLM 的可选增强。未配置时 fallback 到 LiteLLM。

适配器仅实现核心差异,不重复 LiteLLM 已做好的通用部分(重试/限流/路由等)。
不引入厂商 SDK,统一用 httpx 直接调用 API。
"""

from ..services.tool_schema_adapter import is_anthropic_model
from .alibaba_dashscope_provider import AlibabaDashscopeProvider
from .anthropic_provider import AnthropicProvider
from .base_provider import BaseProvider, ProviderError
from .doubao_provider import DoubaoProvider
from .gemini_provider import GeminiProvider
from .jimeng_provider import JimengProvider
from .kling_provider import KlingProvider
from .llama_cpp_provider import LlamaCppProvider
from .lmstudio_provider import LMStudioProvider
from .luyala_provider import LuyalaProvider
from .magi2_provider import Magi2Provider
from .ollama_provider import OllamaProvider
from .openai_provider import OpenAIProvider
from .openrouter_provider import OpenrouterProvider
from .qwen_local_provider import QwenLocalProvider
from .stepfun_provider import StepfunProvider
from .tencent_hunyuan_provider import TencentHunyuanProvider
from .volcengine_provider import VolcengineProvider
from .zhipu_provider import ZhipuProvider

__all__ = [
    "BaseProvider",
    "ProviderError",
    "OpenAIProvider",
    "AnthropicProvider",
    "GeminiProvider",
    "StepfunProvider",
    "AlibabaDashscopeProvider",
    "DoubaoProvider",
    "JimengProvider",
    "KlingProvider",
    "LuyalaProvider",
    "Magi2Provider",
    "OpenrouterProvider",
    "TencentHunyuanProvider",
    "ZhipuProvider",
    "VolcengineProvider",
    "OllamaProvider",
    "LMStudioProvider",
    "LlamaCppProvider",
    "QwenLocalProvider",
    "get_provider",
]


def get_provider(model: str, api_key: str | None, api_base: str | None) -> BaseProvider | None:
    """根据模型前缀返回对应适配器,无 key 或无匹配前缀时返回 None(fallback LiteLLM)。

    路由策略(2026-07 扩展):
    - 国内厂商(jimeng/kling/luyala/qwen/doubao/hunyuan/glm/volcengine)有专属适配器
      → 必须放在 OpenAI catchall 之前(否则无斜杠前缀会被吞)
    - 国际原厂(claude/gemini/stepfun)有专属适配器
    - 其他国际厂商(groq/mistral/cohere/perplexity/xai/replicate/stability/ai21/
      watsonx/vertex/together/cerebras/sambanova/deepinfra/friendli/anyscale/
      huggingface/ollama/azure/bedrock/moonshot/baichuan/y)都是 OpenAI 兼容
      → catchall OpenAIProvider 已能处理,此处显式列出仅为提高可读性
        + 未来若厂商有非 OpenAI 兼容协议(例如 ollama 原生 / vertex AI 原生),
          可在路由前补专属适配器
    """
    if not api_key:
        return None
    m = model.lower()
    if is_anthropic_model(model):
        return AnthropicProvider(api_key, api_base)
    if m.startswith("gemini/"):
        return GeminiProvider(api_key, api_base)
    if m.startswith("stepfun/"):
        return StepfunProvider(api_key, api_base)
    # 国内厂商 / 聚合平台:必须在 OpenAI 兼容 catchall 之前匹配(否则无斜杠前缀会被吞)
    if m.startswith("qwen-"):
        return AlibabaDashscopeProvider(api_key, api_base)
    if m.startswith("doubao-"):
        return DoubaoProvider(api_key, api_base)
    if m.startswith("jimeng-"):
        return JimengProvider(api_key, api_base)
    if m.startswith("kling-"):
        return KlingProvider(api_key, api_base)
    if m.startswith("luyala-"):
        return LuyalaProvider(api_key, api_base)
    if m.startswith("openrouter/"):
        return OpenrouterProvider(api_key, api_base)
    if m.startswith("hunyuan-"):
        return TencentHunyuanProvider(api_key, api_base)
    if m.startswith("glm-"):
        return ZhipuProvider(api_key, api_base)
    if m.startswith("volcengine-"):
        return VolcengineProvider(api_key, api_base)
    # 本地 LLM 专属适配器(ollama 原生 /api/chat 支持 tools;lmstudio/llamacpp OpenAI 兼容)
    if m.startswith("ollama/"):
        return OllamaProvider(api_key, api_base)
    if m.startswith("lmstudio/"):
        return LMStudioProvider(api_key, api_base)
    if m.startswith("llamacpp/"):
        return LlamaCppProvider(api_key, api_base)
    # Qwen3.5 本地主打适配器(ChatML stop tokens + 32K ctx 优化,基于 Ollama 原生协议)
    if m.startswith("qwen-local/"):
        return QwenLocalProvider(api_key, api_base)
    # 国际厂商(均为 OpenAI 兼容,catchall OpenAIProvider 可处理;此处显式列出便于未来扩展专属协议)
    # groq / mistral / cohere / perplexity / xai / replicate / stability / ai21
    # watsonx / vertex / together / cerebras / sambanova / deepinfra / friendli
    # anyscale / huggingface / ollama / azure / bedrock / moonshot / baichuan / y / z
    # → 全部由 catchall OpenAIProvider 处理(无 key 时返回 None → fallback LiteLLM)
    # Groq 为 OpenAI 兼容接口,复用 OpenAIProvider 处理 tools 差异
    # OpenRouter 已迁移至专属 OpenrouterProvider,catchall 不再覆盖 openrouter/
    # 2026-07-22 接入:免费 / 试用 credits provider(参考 cheahjs/free-llm-api-resources)
    # Cloudflare Workers AI(@cf/ 前缀)不走 catchall,因 _strip_prefix 会破坏 @cf/meta/... 完整 model ID,由 LiteLLM 处理
    # NVIDIA NIM 的 model id 本身含厂商前缀（nvidia/nemotron-...），
    # 不能走通用 _strip_prefix，否则上游 404。
    if m.startswith("nvidia/"):
        return OpenAIProvider(api_key, api_base, preserve_model_prefix=True)
    if m.startswith(("gpt-", "o1-", "o3-", "o4-", "o5-",
                     "openai/", "groq/", "mistral/", "codestral/", "pixtral/",
                     "command-", "sonar-", "grok-",
                     "replicate/", "stability-", "jamba-",
                     "watsonx/", "vertex/", "together-",
                     "cerebras/", "sambanova/", "deepinfra/",
                     "friendli/", "anyscale/", "infermatic/",
                     "huggingface/", "ollama/", "azure/", "bedrock/",
                     "moonshot-", "baichuan-", "yi-",
                     "ernie-", "abab", "minimax-", "spark-",
                     "internlm", "sensenova-", "skywork-",
                     "amazon-nova-",
                     "inflection-",
                     "snowflake-", "stablelm-", "nous-",
                     "phi-", "nemotron-", "llama-", "mistral-",
                     "gemma-", "qwen", "deepseek-",
                     "kimi-",
                     "ornith-", "codebrain-", "mai-",
                     "nvidia/", "github/", "vercel/", "opencode/",
                     "modal/", "inferencenet/", "nlpcloud/",
                     "scaleway/", "alibaba-intl/",
                     "claude", "gemini-")) or "/" not in model:
        return OpenAIProvider(api_key, api_base)
    return None
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
