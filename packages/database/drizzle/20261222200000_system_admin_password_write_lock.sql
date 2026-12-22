-- © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
-- Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
-- [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

-- 系统内置管理员密码冻结（2026-12-22）
-- 立因：2026-11-10 管理端接口 /api/admin/usercenter/users/:id/reset-password 成功重置 admin
--   并改密，本地库口令偏离权威口径；12-16 又用硬编码散列的一次性迁移修生产，本地未覆盖，
--   最终 admin 在开发机登录 401。应用层已封死全部 HTTP 改密入口，本迁移在数据库层加最后一道锁：
--   内置管理员的 password_hash 只能在显式会话开关 ihui.admin_password_reset=on 时变更，
--   该开关仅由运维命令 pnpm --filter @ihui/api reset:admin-password 在事务内 set_config(..., true) 打开。
-- 其余已放行字段（avatar / two_factor_* / updated_at）语义不变；仍禁止改身份、角色、状态等列。
-- 幂等：CREATE OR REPLACE FUNCTION，不扫表、不改数据。

CREATE OR REPLACE FUNCTION "users_block_system_admin_modify"()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF OLD.is_system_admin THEN
      RAISE EXCEPTION
        'system admin (id=%) is immutable and cannot be deleted', OLD.id
        USING ERRCODE = 'P0001';
    END IF;
    RETURN OLD;
  END IF;

  -- TG_OP = 'UPDATE'
  IF OLD.is_system_admin AND NEW IS DISTINCT FROM OLD THEN
    -- 无实际数据变化的 updated_at 刷新放行,避免幂等保存被误判为越权。
    IF (to_jsonb(NEW) - 'updated_at') = (to_jsonb(OLD) - 'updated_at') THEN
      RETURN NEW;
    END IF;

    -- 口令冻结：任何未显式打开运维开关的 password_hash 变更（含 HTTP 管理员接口、脚本直改）一律拒绝。
    IF NEW."password_hash" IS DISTINCT FROM OLD."password_hash"
       AND COALESCE(current_setting('ihui.admin_password_reset', true), '') <> 'on'
    THEN
      RAISE EXCEPTION
        'system admin (id=%) password_hash is frozen: use pnpm --filter @ihui/api reset:admin-password', OLD.id
        USING ERRCODE = 'P0001';
    END IF;

    -- 放行集合:凭据轮换（须带运维开关）、头像更换、两步验证开/关/重置(可同时发生)。
    -- 除下列列 + updated_at 外无任何字段变化时才放行。
    IF (to_jsonb(NEW)
          - 'password_hash' - 'avatar' - 'updated_at'
          - 'two_factor_secret' - 'two_factor_enabled'
          - 'two_factor_enabled_at' - 'two_factor_backup_codes')
         = (to_jsonb(OLD)
          - 'password_hash' - 'avatar' - 'updated_at'
          - 'two_factor_secret' - 'two_factor_enabled'
          - 'two_factor_enabled_at' - 'two_factor_backup_codes')
       AND (
         NEW."password_hash" IS DISTINCT FROM OLD."password_hash"
         OR NEW."avatar" IS DISTINCT FROM OLD."avatar"
         OR NEW."two_factor_secret" IS DISTINCT FROM OLD."two_factor_secret"
         OR NEW."two_factor_enabled" IS DISTINCT FROM OLD."two_factor_enabled"
         OR NEW."two_factor_enabled_at" IS DISTINCT FROM OLD."two_factor_enabled_at"
         OR NEW."two_factor_backup_codes" IS DISTINCT FROM OLD."two_factor_backup_codes"
       )
    THEN
      RETURN NEW;
    END IF;

    RAISE EXCEPTION
      'system admin (id=%) is immutable: only password_hash (via reset CLI) / avatar / two_factor_* can be changed', OLD.id
      USING ERRCODE = 'P0001';
  END IF;

  RETURN NEW;
END;
$$;
-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
