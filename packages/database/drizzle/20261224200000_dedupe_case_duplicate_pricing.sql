-- © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
-- Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
-- 清理大小写重复定价行:同一模型(忽略大小写)+同一计费模式只保留一条当前生效行。
-- 保留最近更新的一条(updated_at 最新),避免价表同步更新被旧行遮蔽;
-- 同名模型的不同计费模式(如可灵按张/按秒)不受影响。
WITH ranked AS (
  SELECT id,
         row_number() OVER (
           PARTITION BY lower(model_id), billing_mode
           ORDER BY updated_at DESC NULLS LAST,
                    effective_at DESC NULLS LAST,
                    created_at DESC NULLS LAST,
                    id DESC
         ) AS rn
  FROM ai_pricing
  WHERE effective_at <= now()
    AND (expires_at IS NULL OR expires_at > now())
)
DELETE FROM ai_pricing p
USING ranked r
WHERE p.id = r.id
  AND r.rn > 1;