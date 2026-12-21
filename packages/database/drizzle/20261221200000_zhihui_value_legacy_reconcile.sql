-- © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
-- Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
-- [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠


-- 智汇值旧账余额补记（2026-12-21）
-- 立因：部分环境（本地先用 schema push 建出 zhihui_value_* 空壳表）没有执行
-- 20261218200000_zhihui_value_unified_ledger.sql 的数据搬迁段，旧 user_points / user_margins
-- 余额仍留在旧表，新统一账户却从 0 开始并只发每日赠送（首页遂显示 98 / 100）。
-- 本迁移只补记旧余额、旧流水与旧持有单：已有统一账户按「新账原值 + 旧账余额」相加，
-- 不重复发当日赠送；旧表已删的环境整段空操作；对账不平则整事务回滚并保留旧表。

CREATE TABLE IF NOT EXISTS "api_quota_grants" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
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

CREATE TEMP TABLE IF NOT EXISTS "zz_zhihui_legacy_prior" (
  "user_id" uuid PRIMARY KEY,
  "balance_cents" integer NOT NULL,
  "reserved_cents" integer NOT NULL,
  "frozen_cents" integer NOT NULL
) ON COMMIT DROP;

INSERT INTO "zz_zhihui_legacy_prior" ("user_id", "balance_cents", "reserved_cents", "frozen_cents")
SELECT "user_id", "balance_cents", "reserved_cents", "frozen_cents"
FROM "zhihui_value_accounts"
ON CONFLICT ("user_id") DO NOTHING;

DO $zhihui_reconcile$
DECLARE
  v_mismatch bigint := 0;
  v_orphan_rows bigint := 0;
BEGIN
  IF to_regclass('public.user_points') IS NULL
     AND to_regclass('public.user_margins') IS NULL THEN
    RAISE NOTICE 'zhihui_value reconcile: 旧账本不存在或已合并，跳过';
    RETURN;
  END IF;

  IF to_regclass('public.user_token_balance') IS NOT NULL THEN
    EXECUTE 'SELECT count(*) FROM public.user_token_balance' INTO v_orphan_rows;
    IF v_orphan_rows > 0 THEN
      RAISE EXCEPTION 'zhihui_value reconcile 中止：user_token_balance 仍有 % 行历史数据，需先人工核对归属', v_orphan_rows;
    END IF;
  END IF;

  -- 1) 账户补记：旧积分 + 旧钱包 1:1 并入统一账户；冲突行只加旧余额，不动当日赠送状态。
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
    ON CONFLICT (user_id) DO UPDATE SET
      balance_cents = zhihui_value_accounts.balance_cents + EXCLUDED.balance_cents,
      reserved_cents = zhihui_value_accounts.reserved_cents + EXCLUDED.reserved_cents,
      frozen_cents = zhihui_value_accounts.frozen_cents + EXCLUDED.frozen_cents,
      total_earned_cents = zhihui_value_accounts.total_earned_cents + EXCLUDED.total_earned_cents,
      total_spent_cents = zhihui_value_accounts.total_spent_cents + EXCLUDED.total_spent_cents,
      level = GREATEST(zhihui_value_accounts.level, EXCLUDED.level),
      experience = GREATEST(zhihui_value_accounts.experience, EXCLUDED.experience),
      updated_at = GREATEST(zhihui_value_accounts.updated_at, EXCLUDED.updated_at);

    SELECT count(*) INTO v_mismatch
    FROM (
      SELECT ids.user_id
      FROM (SELECT user_id FROM user_points UNION SELECT user_id FROM user_margins) ids
      LEFT JOIN user_points p ON p.user_id = ids.user_id
      LEFT JOIN user_margins m ON m.user_id = ids.user_id
      LEFT JOIN zhihui_value_accounts a ON a.user_id = ids.user_id
      LEFT JOIN zz_zhihui_legacy_prior pr ON pr.user_id = ids.user_id
      WHERE a.user_id IS NULL
         OR a.balance_cents IS DISTINCT FROM (COALESCE(pr.balance_cents, 0) + COALESCE(p.points, 0) + COALESCE(m.token_quantity, 0))
         OR a.reserved_cents IS DISTINCT FROM (COALESCE(pr.reserved_cents, 0) + COALESCE(p.reserved_points, 0))
         OR a.frozen_cents IS DISTINCT FROM (COALESCE(pr.frozen_cents, 0) + COALESCE(m.frozen_quantity, 0))
    ) d;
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
    ON CONFLICT (user_id) DO UPDATE SET
      balance_cents = zhihui_value_accounts.balance_cents + EXCLUDED.balance_cents,
      reserved_cents = zhihui_value_accounts.reserved_cents + EXCLUDED.reserved_cents,
      total_earned_cents = zhihui_value_accounts.total_earned_cents + EXCLUDED.total_earned_cents,
      total_spent_cents = zhihui_value_accounts.total_spent_cents + EXCLUDED.total_spent_cents,
      level = GREATEST(zhihui_value_accounts.level, EXCLUDED.level),
      experience = GREATEST(zhihui_value_accounts.experience, EXCLUDED.experience),
      updated_at = GREATEST(zhihui_value_accounts.updated_at, EXCLUDED.updated_at);

    SELECT count(*) INTO v_mismatch
    FROM (
      SELECT p.user_id
      FROM user_points p
      LEFT JOIN zhihui_value_accounts a ON a.user_id = p.user_id
      LEFT JOIN zz_zhihui_legacy_prior pr ON pr.user_id = p.user_id
      WHERE a.user_id IS NULL
         OR a.balance_cents IS DISTINCT FROM (COALESCE(pr.balance_cents, 0) + p.points)
         OR a.reserved_cents IS DISTINCT FROM (COALESCE(pr.reserved_cents, 0) + p.reserved_points)
    ) d;
  ELSIF to_regclass('public.user_margins') IS NOT NULL THEN
    INSERT INTO zhihui_value_accounts (user_id, balance_cents, frozen_cents, updated_at)
    SELECT m.user_id, m.token_quantity, m.frozen_quantity, m.updated_at
    FROM user_margins m
    ON CONFLICT (user_id) DO UPDATE SET
      balance_cents = zhihui_value_accounts.balance_cents + EXCLUDED.balance_cents,
      frozen_cents = zhihui_value_accounts.frozen_cents + EXCLUDED.frozen_cents,
      updated_at = GREATEST(zhihui_value_accounts.updated_at, EXCLUDED.updated_at);

    SELECT count(*) INTO v_mismatch
    FROM (
      SELECT m.user_id
      FROM user_margins m
      LEFT JOIN zhihui_value_accounts a ON a.user_id = m.user_id
      LEFT JOIN zz_zhihui_legacy_prior pr ON pr.user_id = m.user_id
      WHERE a.user_id IS NULL
         OR a.balance_cents IS DISTINCT FROM (COALESCE(pr.balance_cents, 0) + m.token_quantity)
         OR a.frozen_cents IS DISTINCT FROM (COALESCE(pr.frozen_cents, 0) + m.frozen_quantity)
    ) d;
  END IF;

  IF v_mismatch > 0 THEN
    RAISE EXCEPTION 'zhihui_value reconcile 对账失败：% 个用户补记后余额与旧账不一致，已回滚', v_mismatch;
  END IF;

  -- 2) 旧 AI 积分流水原样并入，保留原 id/时间/关联资源。
  IF to_regclass('public.point_transactions') IS NOT NULL THEN
    INSERT INTO zhihui_value_transactions (
      id, user_id, type, source, amount_cents, balance_after_cents, description, reference_id, created_at
    )
    SELECT id, user_id, type, source, amount, balance_after, description, reference_id, created_at
    FROM point_transactions
    ON CONFLICT (id) DO NOTHING;
  END IF;

  -- 3) 旧 API 订阅配额流水（op_type=6）先迁入独立台账，不随钱包流水丢弃。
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

  -- 4) 旧钱包流水逐条映射（op_type 6 已单独入配额台账，不是钱，不进智汇值流水）。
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

  -- 5) 旧预扣持有单并入统一持有表。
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

  -- 6) 按合并后的统一时间线重算每笔流水的变更后余额（末笔 = 当前可用额）。
  WITH opening AS (
    SELECT a.user_id,
           (a.balance_cents
            + CASE WHEN a.daily_date = (now() AT TIME ZONE 'Asia/Shanghai')::date
                   THEN GREATEST(a.daily_cents, 0) ELSE 0 END
            - GREATEST(a.reserved_cents, 0))
           - COALESCE(SUM(t.amount_cents), 0) AS opening_cents
    FROM zhihui_value_accounts a
    JOIN zhihui_value_transactions t ON t.user_id = a.user_id
    GROUP BY a.user_id, a.balance_cents, a.daily_cents, a.daily_date, a.reserved_cents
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

  -- 7) 累计获得/消耗按统一流水重算（每日赠送不计入累计获得）。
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

  -- 8) 对平后删旧表（旧名零保留）。
  DROP TABLE IF EXISTS point_holds;
  DROP TABLE IF EXISTS point_transactions;
  DROP TABLE IF EXISTS user_points;
  DROP TABLE IF EXISTS token_flows;
  DROP TABLE IF EXISTS user_margins;
  DROP TABLE IF EXISTS user_token_balance;
END
$zhihui_reconcile$;
