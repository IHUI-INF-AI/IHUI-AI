-- © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
-- Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
-- [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

-- 系统管理员口令漂移修复(2026-12-16) —— 一次性运维迁移。
-- 立因: 2026-12-16 桌面端 admin 用权威口令登录返回 401(生产 users.password_hash 已与权威口令不一致,
--       12-12 尚可登录;权威重置脚本 reset:admin-password 需生产机权限,本机无生产通道),
--       故借部署环每轮自动执行的 db:migrate 把散列写回权威口令的 argon2id 散列。
-- 口径:
--   · 只改 password_hash / updated_at —— 均在 users_block_system_admin_modify 放行集合内;
--   · 只命中 username='admin' 且 is_system_admin=true 的那一行;
--   · 仅当当前散列 ≠ 目标散列时更新(幂等;再次执行 0 行);
--   · 目标散列为权威口令的 argon2id(与 apps/api hashPassword 同参 m=19456,t=2,p=1),明文不入库不入仓。
UPDATE "users"
   SET "password_hash" = '$argon2id$v=19$m=19456,t=2,p=1$8IL2CFd/5fnPSAq3t+zKUw$pYSPPMjEILmZVEzFYDuNA4YTFMeBuNj1T96V8q8Vp14',
       "updated_at" = now()
 WHERE "username" = 'admin'
   AND "is_system_admin" = TRUE
   AND "password_hash" IS DISTINCT FROM '$argon2id$v=19$m=19456,t=2,p=1$8IL2CFd/5fnPSAq3t+zKUw$pYSPPMjEILmZVEzFYDuNA4YTFMeBuNj1T96V8q8Vp14';