-- © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
-- Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

-- 2026-12-29 知识库 Wiki 表：wiki_spaces / wiki_pages（树形页面）
-- 可重复执行。

CREATE TABLE IF NOT EXISTS wiki_spaces (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name varchar(128) NOT NULL,
  description varchar(500),
  owner_id uuid REFERENCES users(id) ON DELETE SET NULL,
  visibility varchar(16) NOT NULL DEFAULT 'private',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);
CREATE INDEX IF NOT EXISTS wiki_spaces_owner_idx ON wiki_spaces (owner_id);

CREATE TABLE IF NOT EXISTS wiki_pages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  space_id uuid NOT NULL REFERENCES wiki_spaces(id) ON DELETE CASCADE,
  parent_id uuid,
  title varchar(255) NOT NULL,
  content text NOT NULL DEFAULT '',
  sort_order integer NOT NULL DEFAULT 0,
  created_by uuid REFERENCES users(id) ON DELETE SET NULL,
  updated_by uuid REFERENCES users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);
CREATE INDEX IF NOT EXISTS wiki_pages_space_idx ON wiki_pages (space_id);
CREATE INDEX IF NOT EXISTS wiki_pages_parent_idx ON wiki_pages (parent_id);