-- © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
-- Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

-- 2026-12-29 知识库页面历史版本表：wiki_page_versions
-- 可重复执行。

CREATE TABLE IF NOT EXISTS wiki_page_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  page_id uuid NOT NULL REFERENCES wiki_pages(id) ON DELETE CASCADE,
  space_id uuid NOT NULL REFERENCES wiki_spaces(id) ON DELETE CASCADE,
  title varchar(255) NOT NULL,
  content text NOT NULL DEFAULT '',
  edited_by uuid REFERENCES users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS wiki_page_versions_page_idx ON wiki_page_versions (page_id);
