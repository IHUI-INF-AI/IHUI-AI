-- © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
-- Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
-- [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

-- 智汇值统一账本（2026-12-18）
-- 背景：历史遗留两本账 —— user_points/point_transactions（AI 积分）与
-- user_margins/token_flows（钱包余额）。本迁移按已拍板口径统一为「智汇值」：
--   1 智汇值 = 1 元，账内整数“分”存储；旧积分 1 积分 = 1 分，旧钱包 1 = 1 分，余额 1:1 相加。
--   两套流水全量迁入统一流水；活跃预扣迁入统一持有表；对账不平直接 RAISE 中止，对平后删旧表。
-- 可重放：建表 IF NOT EXISTS；数据迁移包在“旧表仍存在”守卫内，已切过的库重放为空操作。

CREATE TABLE IF NOT EXISTS "zhihui_value_accounts" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "user_id" uuid NOT NULL UNIQUE REFERENCES "users"("id") ON DELETE CASCADE,
  "balance_cents" integer DEFAULT 0 NOT NULL,
  "daily_cents" integer DEFAULT 0 NOT NULL,
  "daily_date" date,
  "reserved_cents" integer DEFAULT 0 NOT NULL,
  "frozen_cents" integer DEFAULT 0 NOT NULL,
  "total_earned_cents" integer DEFAULT 0 NOT NULL,
  "total_spent_cents" integer DEFAULT 0 NOT NULL,
  "level" integer DEFAULT 1 NOT NULL,
  "experience" integer DEFAULT 0 NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "zhihui_value_transactions" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "type" varchar(16) NOT NULL,
  "source" varchar(32) NOT NULL,
  "amount_cents" integer NOT NULL,
  "balance_after_cents" integer NOT NULL,
  "description" varchar(255),
  "reference_id" varchar(160),
  "related_order_no" varchar(64),
  "operator_id" uuid,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "zhihui_value_holds" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "source" varchar(32) NOT NULL,
  "reference_id" varchar(160) NOT NULL,
  "model_id" varchar(128),
  "amount_cents" integer NOT NULL,
  "pricing_snapshot" jsonb,
  "status" varchar(16) DEFAULT 'held' NOT NULL,
  "expires_at" timestamp with time zone NOT NULL,
  "settled_at" timestamp with time zone,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE INDEX IF NOT EXISTS "ix_zhihui_value_transactions_user_created_at"
  ON "zhihui_value_transactions" ("user_id", "created_at");

CREATE UNIQUE INDEX IF NOT EXISTS "ux_zhihui_value_transactions_order_source"
  ON "zhihui_value_transactions" ("related_order_no", "source");

CREATE UNIQUE INDEX IF NOT EXISTS "ux_zhihui_value_transactions_redeem_user_ref"
  ON "zhihui_value_transactions" ("user_id", "reference_id")
  WHERE "source" = 'redeem' AND "reference_id" IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS "ux_zhihui_value_transactions_ai_settlement_ref"
  ON "zhihui_value_transactions" ("user_id", "source", "reference_id")
  WHERE "type" = 'spend'
    AND "source" IN ('llm_chat', 'crew_llm', 'stock_analysis', 'ai_career_advice', 'agent_workflow_chat')
    AND "reference_id" IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS "ux_zhihui_value_transactions_media_settlement_ref"
  ON "zhihui_value_transactions" ("user_id", "source", "reference_id")
  WHERE "type" = 'spend' AND "source" = 'ai_media' AND "reference_id" IS NOT NULL;

CREATE INDEX IF NOT EXISTS "ix_zhihui_value_holds_user_ref"
  ON "zhihui_value_holds" ("user_id", "reference_id");

CREATE UNIQUE INDEX IF NOT EXISTS "ux_zhihui_value_holds_user_source_ref_active"
  ON "zhihui_value_holds" ("user_id", "source", "reference_id")
  WHERE "status" = 'held';

CREATE INDEX IF NOT EXISTS "ix_zhihui_value_holds_status_expiry"
  ON "zhihui_value_holds" ("status", "expires_at");

-- API 订阅配额台账：从 token_flows(op_type=6) 独立出来，配额不是钱，不进智汇值流水。
CREATE TABLE IF NOT EXISTS "api_quota_grants" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "order_no" varchar(64) NOT NULL,
  "kind" varchar(16) NOT NULL DEFAULT 'grant',
  "amount" integer NOT NULL,
  "balance_after" integer NOT NULL DEFAULT 0,
  "description" varchar(255),
  "created_at" timestamp with time zone NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS "ux_api_quota_grants_order_kind" ON "api_quota_grants" ("order_no", "kind");
CREATE INDEX IF NOT EXISTS "ix_api_quota_grants_user" ON "api_quota_grants" ("user_id");

DO $zhihui$
DECLARE
  v_mismatch bigint := 0;
  v_orphan_rows bigint := 0;
BEGIN
  -- 旧表还在 = 首迁；若已是新账本（旧表已删），整段跳过，重放安全。
  IF to_regclass('public.user_points') IS NULL
     AND to_regclass('public.user_margins') IS NULL THEN
    RAISE NOTICE 'zhihui_value: 旧账本已迁移完成，跳过数据搬迁';
    RETURN;
  END IF;

  -- 孤儿表 user_token_balance：全仓无入账写入点，若非空必须先人工核对，禁止静默丢弃。
  IF to_regclass('public.user_token_balance') IS NOT NULL THEN
    EXECUTE 'SELECT count(*) FROM public.user_token_balance' INTO v_orphan_rows;
    IF v_orphan_rows > 0 THEN
      RAISE EXCEPTION 'zhihui_value 迁移中止：user_token_balance 仍有 % 行历史数据，需先人工核对归属后再迁移', v_orphan_rows;
    END IF;
  END IF;

  -- 1) 账户合并：余额 1:1 相加；当日赠送仅在业务日=今天时承接；预扣/冻结/等级/经验原样承接。
  IF to_regclass('public.user_points') IS NOT NULL AND to_regclass('public.user_margins') IS NOT NULL THEN
    INSERT INTO zhihui_value_accounts (
      user_id, balance_cents, daily_cents, daily_date, reserved_cents, frozen_cents,
      total_earned_cents, total_spent_cents, level, experience, updated_at
    )
    SELECT
      ids.user_id,
      COALESCE(p.points, 0) + COALESCE(m.token_quantity, 0),
      CASE WHEN p.daily_points_date = (now() AT TIME ZONE 'Asia/Shanghai')::date
           THEN COALESCE(p.daily_points, 0) ELSE 0 END,
      CASE WHEN p.daily_points_date = (now() AT TIME ZONE 'Asia/Shanghai')::date
           THEN p.daily_points_date ELSE NULL END,
      COALESCE(p.reserved_points, 0),
      COALESCE(m.frozen_quantity, 0),
      COALESCE(p.total_earned, 0),
      COALESCE(p.total_spent, 0),
      COALESCE(p.level, 1),
      COALESCE(p.experience, 0),
      GREATEST(COALESCE(p.updated_at, to_timestamp(0)), COALESCE(m.updated_at, to_timestamp(0)))
    FROM (
      SELECT user_id FROM user_points
      UNION
      SELECT user_id FROM user_margins
    ) ids
    LEFT JOIN user_points p ON p.user_id = ids.user_id
    LEFT JOIN user_margins m ON m.user_id = ids.user_id
    ON CONFLICT (user_id) DO NOTHING;
  ELSIF to_regclass('public.user_points') IS NOT NULL THEN
    INSERT INTO zhihui_value_accounts (
      user_id, balance_cents, daily_cents, daily_date, reserved_cents, frozen_cents,
      total_earned_cents, total_spent_cents, level, experience, updated_at
    )
    SELECT
      p.user_id, p.points,
      CASE WHEN p.daily_points_date = (now() AT TIME ZONE 'Asia/Shanghai')::date
           THEN COALESCE(p.daily_points, 0) ELSE 0 END,
      CASE WHEN p.daily_points_date = (now() AT TIME ZONE 'Asia/Shanghai')::date
           THEN p.daily_points_date ELSE NULL END,
      p.reserved_points, 0, p.total_earned, p.total_spent, p.level, p.experience, p.updated_at
    FROM user_points p
    ON CONFLICT (user_id) DO NOTHING;
  ELSIF to_regclass('public.user_margins') IS NOT NULL THEN
    INSERT INTO zhihui_value_accounts (user_id, balance_cents, frozen_cents, updated_at)
    SELECT m.user_id, m.token_quantity, m.frozen_quantity, m.updated_at
    FROM user_margins m
    ON CONFLICT (user_id) DO NOTHING;
  END IF;

  -- 2) 统一流水：旧 AI 积分流水原样迁入，保留原 id/时间/关联资源。
  IF to_regclass('public.point_transactions') IS NOT NULL THEN
    INSERT INTO zhihui_value_transactions (
      id, user_id, type, source, amount_cents, balance_after_cents, description, reference_id, created_at
    )
    SELECT id, user_id, type, source, amount, balance_after, description, reference_id, created_at
    FROM point_transactions
    ON CONFLICT (id) DO NOTHING;
  END IF;

  -- 3) 统一流水：旧钱包流水逐条映射（op_type 6 是 API 订阅配额计数，不是钱，不迁）。
  IF to_regclass('public.token_flows') IS NOT NULL THEN
    INSERT INTO zhihui_value_transactions (
      user_id, type, source, amount_cents, balance_after_cents, description,
      related_order_no, operator_id, created_at
    )
    SELECT
      tf.user_id,
      CASE tf.op_type
        WHEN 0 THEN 'earn'
        WHEN 1 THEN 'spend'
        WHEN 2 THEN 'expire'
        WHEN 3 THEN 'refund'
        WHEN 4 THEN 'earn'
        WHEN 5 THEN 'adjust'
        WHEN 7 THEN 'transfer'
      END,
      CASE tf.op_type
        WHEN 0 THEN 'recharge'
        WHEN 1 THEN 'wallet_consume'
        WHEN 2 THEN 'wallet_expire'
        WHEN 3 THEN 'wallet_refund'
        WHEN 4 THEN 'commission'
        WHEN 5 THEN 'admin_adjust'
        WHEN 7 THEN 'wallet_exchange_out'
      END,
      tf.quantity, tf.balance_after, tf.remark, tf.related_order_no, tf.operator_id, tf.created_at
    FROM token_flows tf
    WHERE tf.op_type IN (0, 1, 2, 3, 4, 5, 7)
    ON CONFLICT DO NOTHING;
  END IF;

  -- 4) 预扣持有单迁移（含在途 held，TTL / 定价快照原样保留）。
  IF to_regclass('public.point_holds') IS NOT NULL THEN
    INSERT INTO zhihui_value_holds (
      id, user_id, source, reference_id, model_id, amount_cents,
      pricing_snapshot, status, expires_at, settled_at, created_at
    )
    SELECT id, user_id, source, reference_id, model_id, amount,
           pricing_snapshot, status, expires_at, settled_at, created_at
    FROM point_holds
    ON CONFLICT (id) DO NOTHING;
  END IF;

  -- 5) 重算每笔流水的变更后余额（按合并后的统一时间线），保证与账户余额闭合。
  WITH opening AS (
    SELECT a.user_id,
           a.balance_cents - COALESCE(SUM(t.amount_cents), 0) AS opening_cents
    FROM zhihui_value_accounts a
    LEFT JOIN zhihui_value_transactions t ON t.user_id = a.user_id
    GROUP BY a.user_id, a.balance_cents
  ),
  ordered AS (
    SELECT t.id,
           o.opening_cents + SUM(t.amount_cents) OVER (
             PARTITION BY t.user_id ORDER BY t.created_at, t.id
           ) AS new_after_cents
    FROM zhihui_value_transactions t
    JOIN opening o ON o.user_id = t.user_id
  )
  UPDATE zhihui_value_transactions t
  SET balance_after_cents = ordered.new_after_cents
  FROM ordered
  WHERE t.id = ordered.id;

  -- 6) 累计获得/消耗按统一流水重算（每日赠送不计入累计获得，延续旧口径）。
  UPDATE zhihui_value_accounts a
  SET total_earned_cents = COALESCE(s.earned, 0),
      total_spent_cents = COALESCE(s.spent, 0)
  FROM (
    SELECT user_id,
           SUM(CASE WHEN amount_cents > 0 AND source <> 'daily_grant' THEN amount_cents ELSE 0 END) AS earned,
           SUM(CASE WHEN amount_cents < 0 THEN -amount_cents ELSE 0 END) AS spent
    FROM zhihui_value_transactions
    GROUP BY user_id
  ) s
  WHERE s.user_id = a.user_id;

  -- 7) 对账门：逐用户校验新余额 == 旧积分 + 旧钱包，不平即中止（事务回滚，旧表原样保留）。
  IF to_regclass('public.user_points') IS NOT NULL AND to_regclass('public.user_margins') IS NOT NULL THEN
    SELECT count(*) INTO v_mismatch
    FROM (
      SELECT ids.user_id
      FROM (SELECT user_id FROM user_points UNION SELECT user_id FROM user_margins) ids
      LEFT JOIN user_points p ON p.user_id = ids.user_id
      LEFT JOIN user_margins m ON m.user_id = ids.user_id
      LEFT JOIN zhihui_value_accounts a ON a.user_id = ids.user_id
      WHERE a.balance_cents IS DISTINCT FROM (COALESCE(p.points, 0) + COALESCE(m.token_quantity, 0))
         OR a.reserved_cents IS DISTINCT FROM COALESCE(p.reserved_points, 0)
         OR a.frozen_cents IS DISTINCT FROM COALESCE(m.frozen_quantity, 0)
    ) d;
    IF v_mismatch > 0 THEN
      RAISE EXCEPTION 'zhihui_value 迁移对账失败：% 个用户新旧余额不一致，已回滚', v_mismatch;
    END IF;
  END IF;

  -- 8) 旧 API 订阅配额流水（op_type=6）先迁入独立台账，不随钱包流水丢弃。
  IF to_regclass('public.token_flows') IS NOT NULL THEN
    INSERT INTO api_quota_grants (
      user_id, order_no, kind, amount, balance_after, description, created_at
    )
    SELECT
      tf.user_id,
      COALESCE(NULLIF(tf.related_order_no, ''), 'legacy-token-flow-' || tf.id::text),
      CASE WHEN tf.quantity < 0 THEN 'revoke' ELSE 'grant' END,
      tf.quantity, tf.balance_after, tf.remark, tf.created_at
    FROM token_flows tf
    WHERE tf.op_type = 6
    ON CONFLICT (order_no, kind) DO NOTHING;
  END IF;

  -- 9) 对平后删旧表（旧名零保留）。
  DROP TABLE IF EXISTS point_holds;
  DROP TABLE IF EXISTS point_transactions;
  DROP TABLE IF EXISTS user_points;
  DROP TABLE IF EXISTS token_flows;
  DROP TABLE IF EXISTS user_margins;
  DROP TABLE IF EXISTS user_token_balance;
END
$zhihui$;
-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
