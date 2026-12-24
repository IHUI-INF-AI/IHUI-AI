-- © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
-- Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
-- 修正三档 API 订阅套餐的配额与当前成本护栏不匹配:
-- 旧配额按早已过时的低价模型估算，当前白名单最差输出成本下满额使用会亏损。
-- 按“白名单最差输出成本 × 配额 × 1.2 ≤ 售价”重算月配额与日高峰保护，并同步展示文案。
UPDATE plans
SET monthly_token_limit = 250000,
    daily_token_limit = 60000,
    features = jsonb_build_array(
      '250000 tokens/month',
      '每日 60K tokens 高峰保护',
      'GLM-5.3 / DeepSeek-V4.1 / MiMo / MiniMax 等 15 个普惠模型',
      '[OI] 兼容接口,sk_ 密钥即开即用'
    ),
    updated_at = now()
WHERE name = 'API Starter';

UPDATE plans
SET monthly_token_limit = 1500000,
    daily_token_limit = 150000,
    features = jsonb_build_array(
      '1500000 tokens/month',
      '每日 150K tokens 高峰保护',
      '普惠池 + Qwen3.8-Max / Qwen3.7-Max(20 个模型)',
      '优先渠道路由与失败自动切换'
    ),
    updated_at = now()
WHERE name = 'API Pro';

UPDATE plans
SET monthly_token_limit = 600000,
    daily_token_limit = 60000,
    features = jsonb_build_array(
      '600000 tokens/month',
      '每日 60K tokens 高峰保护',
      '全部 24 个模型,含 GPT-6 全系 / Qwen3.8-Flash / Kimi-K3',
      '优先渠道路由 + 失败自动切换 + 专属限流档'
    ),
    updated_at = now()
WHERE name = 'API Max';