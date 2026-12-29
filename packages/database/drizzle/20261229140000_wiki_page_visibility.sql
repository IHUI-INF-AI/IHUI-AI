-- © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
-- Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

-- 2026-12-29 知识库页面级权限：inherit(随知识库) / private(仅创建者) / public(登录用户可见)
-- 可重复执行。

ALTER TABLE wiki_pages ADD COLUMN IF NOT EXISTS visibility varchar(16) NOT NULL DEFAULT 'inherit';
