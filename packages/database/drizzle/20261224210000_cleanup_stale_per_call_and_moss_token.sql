-- © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
-- Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
-- 清理三类遗留/串模式定价行，保留在售或合法双模式行:
-- 1) gpt-5.6 / Auto-Model 的按次三档:模型停用/非公开、近 90 天无成功调用，
--    分/次单价低到失真且无成本价,不再由定价种子重建;
-- 2) openmoss-team/moss-image 的旧 token 行:图片模型统一走 per_image 90/30,
--    token 行来自价表同步的跨模式重复数据;per_image 行保留不动。
DELETE FROM ai_pricing
WHERE lower(model_id) IN ('gpt-5.6', 'auto-model')
  AND billing_mode = 'per_call'
  AND effective_at <= now()
  AND (expires_at IS NULL OR expires_at > now());

DELETE FROM ai_pricing
WHERE lower(model_id) = 'openmoss-team/moss-image'
  AND billing_mode = 'token'
  AND effective_at <= now()
  AND (expires_at IS NULL OR expires_at > now());