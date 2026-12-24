-- 2026-12-24: 管理员自用/测试调用统一标记 internalTest=true
-- 背景：系统管理员账号（李总本人及 e2e-admin 测试账号）的调用与额度消耗不属于对外经营收入，
--       经营大屏和倍率分析必须排除；除查询层按 users.is_system_admin 实时过滤外，
--       这里把历史未标记的调用补齐标记，便于审计与其他报表复用同一口径。
-- 幂等：仅处理 metadata 中尚未标记 internalTest=true 的系统管理员记录。

UPDATE llm_call_logs l
SET metadata = jsonb_set(coalesce(l.metadata, '{}'::jsonb), '{internalTest}', 'true'::jsonb, true)
FROM users u
WHERE u.id = l.user_id
  AND u.is_system_admin = true
  AND coalesce(l.metadata->>'internalTest', '') <> 'true';

UPDATE ai_cost_records c
SET metadata = jsonb_set(
  coalesce(nullif(c.metadata, '')::jsonb, '{}'::jsonb),
  '{internalTest}',
  'true'::jsonb,
  true
)::text
FROM users u
WHERE u.id = c.user_id
  AND u.is_system_admin = true
  AND coalesce(
    (case when coalesce(c.metadata, '') = '' then '{}'::jsonb else c.metadata::jsonb end)->>'internalTest',
    ''
  ) <> 'true';