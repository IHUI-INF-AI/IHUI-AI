-- © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
-- Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
-- [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

-- 系统管理员两步验证(2FA/TOTP)自助开启与关闭(2026-12-16)
-- 立因(2026-12-16 真机实测死锁):
--   1) 后端 ADMIN_TOTP_MODE 默认 enforce —— 管理员账号未开 TOTP 时,所有 /api/admin/*
--      一律 403「管理员账号必须开启 TOTP 二次验证」;
--   2) 但 users_block_system_admin_modify 只放行 password_hash / avatar,
--      two_factor_secret 等四列被锁死;
--   3) 结果:POST /api/auth/2fa/setup 触发 P0001「system admin ... is immutable」→ 500,
--      安全中心「启用两步验证」永远报「服务器错误」,管理员永远开不了 TOTP,
--      后台数据面永久 403 —— 错误卡给出的出路是死胡同。
-- 口径:2FA 四个字段(two_factor_secret / two_factor_enabled / two_factor_enabled_at /
--   two_factor_backup_codes)属账号**自身**登录安全设置,与头像同性质,必须允许本人改;
--   身份、角色、状态、联系方式等其余字段与 DELETE 仍完全不可变。
-- 幂等可重复执行。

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

    -- 放行集合:凭据轮换、头像更换、两步验证开/关/重置(可同时发生)。
    -- 除下列列 + updated_at 外无任何字段变化时放行。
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
      'system admin (id=%) is immutable: only password_hash / avatar / two_factor_* can be changed', OLD.id
      USING ERRCODE = 'P0001';
  END IF;

  RETURN NEW;
END;
$$;
-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
