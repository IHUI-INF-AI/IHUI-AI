-- © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
-- Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE).

-- 20261224160000_remove_voice_clone_pricing.sql
-- 声纹克隆供应商未配置且前端/API 已整体下线，删除遗留的按次定价行（零售 2 分/次、成本为空）。
DELETE FROM ai_pricing WHERE model_id = 'voice-clone';