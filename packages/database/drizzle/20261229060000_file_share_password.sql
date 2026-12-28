-- © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
-- Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

-- 2026-12-29 文件分享「自定义密码」：file_shares 增加 password_hash 列
-- null 表示无需密码（兼容全部旧分享）；本迁移可重复执行。

ALTER TABLE file_shares ADD COLUMN IF NOT EXISTS password_hash varchar(128);