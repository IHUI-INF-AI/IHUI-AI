-- © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
-- Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
-- 清理 gpt-4o-mini-tts 遗留的 token 定价行:该模型已统一走 per_call 按次计费,
-- 旧 token 行来自价表同步的跨模式重复数据;保留 per_call 行不动。
DELETE FROM ai_pricing
WHERE model_id = 'gpt-4o-mini-tts'
  AND billing_mode = 'token';