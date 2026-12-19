-- © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
-- Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

-- 2026-12-19: 个人停保官方代办补齐完整闭环。
-- 增加停保备注(其他原因中断缴费场景)、居民医保参保材料、官方办结结果摘要。
ALTER TABLE "social_insurance_official_job"
  ADD COLUMN IF NOT EXISTS "stop_note" varchar(200),
  ADD COLUMN IF NOT EXISTS "materials" jsonb DEFAULT '[]'::jsonb NOT NULL,
  ADD COLUMN IF NOT EXISTS "result_summary" varchar(500);