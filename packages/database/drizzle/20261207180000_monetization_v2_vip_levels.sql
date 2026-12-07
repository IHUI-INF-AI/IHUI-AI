-- © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
-- Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
-- [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

-- 2026-12-07: 盈利模式 v2 — 四档会员改价、赠点与成本上限
-- 对应单一价目源 packages/shared/src/monetization/catalog.ts
-- 说明：只改四个在售档位；0.01 元测试档保持 status=0，公开面继续隐藏。

UPDATE "vip_levels" SET
  "level_name" = '创作者版 · 月付',
  "price" = 6900,
  "duration_days" = 30,
  "benefits" = '["exclusiveModel","prioritySupport"]'::jsonb,
  "ai_budget_defaults" = '{"dailyCostLimit":"1","dailyTokenLimit":100000,"monthlyCostLimit":"20","monthlyTokenLimit":2000000,"includedPoints":2000}'::jsonb
WHERE "id" = '4adeee4f-fdd9-4d37-9ded-accd9dc23d49'
  AND "level_name" = '月度会员';

UPDATE "vip_levels" SET
  "level_name" = '创作者版 · 年付',
  "price" = 69900,
  "duration_days" = 365,
  "benefits" = '["exclusiveModel","prioritySupport","referral"]'::jsonb,
  "ai_budget_defaults" = '{"dailyCostLimit":"1","dailyTokenLimit":100000,"monthlyCostLimit":"20","monthlyTokenLimit":2000000,"includedPoints":24000}'::jsonb
WHERE "id" = '1eb0b0c4-7b75-44a7-8cfc-3046072dff8b'
  AND "level_name" = '年度会员';

UPDATE "vip_levels" SET
  "level_name" = '创始会员 · 3 年',
  "price" = 198000,
  "duration_days" = 1095,
  "benefits" = '["exclusiveModel","prioritySupport","referral"]'::jsonb,
  "ai_budget_defaults" = '{"dailyCostLimit":"1","dailyTokenLimit":100000,"monthlyCostLimit":"20","monthlyTokenLimit":2000000,"includedPoints":54000}'::jsonb
WHERE "id" = 'f97a856c-a8fe-4ed3-be7d-d744d6c07811'
  AND "level_name" = '永久会员';

UPDATE "vip_levels" SET
  "level_name" = '操盘手 · 年付',
  "price" = 398000,
  "duration_days" = 365,
  "benefits" = '["distributionQualification","aiCourses","founderQa","agentBeta","vipMaxDiscount","customAgentDiscount","allVipRights","verticalAccountIncubation","secondaryDistribution","offlineLearning"]'::jsonb,
  "ai_budget_defaults" = '{"dailyCostLimit":"5","dailyTokenLimit":100000,"monthlyCostLimit":"50","monthlyTokenLimit":12000000,"maxConcurrency":5,"includedPoints":144000}'::jsonb
WHERE "id" = 'e4b41103-8a11-4de8-ae98-4d774ac1e2fb'
  AND "level_name" = '操盘手';
-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
