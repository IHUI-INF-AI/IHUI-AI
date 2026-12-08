-- © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
-- Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
-- [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

-- 公司飞书历史数据归档层。
-- 目的: 先把公司知识库里“人肉维护”的原始表格按单元格原样归档,
-- 保留来源 URL / 工作表 / 真实行号 / 内容哈希, 再逐步归一化到 edu_* 业务表。
-- 这样缴费、出勤这类多块表头 / 合并单元格 / 多日期列的数据不会在导入阶段被强行拍平。

CREATE TABLE IF NOT EXISTS company_history_batch (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  started_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz,
  status text NOT NULL DEFAULT 'running',
  manifest jsonb NOT NULL DEFAULT '{}'::jsonb
);

CREATE TABLE IF NOT EXISTS company_history_source (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  batch_id uuid REFERENCES company_history_batch(id) ON DELETE SET NULL,
  category text NOT NULL,
  workbook_title text,
  source_token text NOT NULL,
  sheet_id text NOT NULL,
  sheet_name text NOT NULL,
  is_hidden boolean NOT NULL DEFAULT false,
  source_url text,
  actual_range text,
  physical_rows integer,
  col_count integer,
  nonempty_rows integer NOT NULL DEFAULT 0,
  raw_sha256 text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  imported_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT company_history_source_identity_uidx UNIQUE (source_token, sheet_name)
);

CREATE TABLE IF NOT EXISTS company_history_row (
  id bigserial PRIMARY KEY,
  source_id uuid NOT NULL REFERENCES company_history_source(id) ON DELETE CASCADE,
  row_no integer NOT NULL,
  is_blank boolean NOT NULL DEFAULT false,
  data jsonb NOT NULL,
  row_sha256 text NOT NULL,
  imported_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT company_history_row_source_row_uidx UNIQUE (source_id, row_no)
);

CREATE INDEX IF NOT EXISTS company_history_source_category_idx
  ON company_history_source (category, imported_at DESC);
CREATE INDEX IF NOT EXISTS company_history_row_source_idx
  ON company_history_row (source_id, row_no);
CREATE INDEX IF NOT EXISTS company_history_row_nonblank_idx
  ON company_history_row (source_id, is_blank);

COMMENT ON TABLE company_history_source IS '公司飞书历史表格来源清单: 一个工作表一行';
COMMENT ON TABLE company_history_row IS '公司飞书历史表格原始行归档: data 为按列顺序的单元格数组';
COMMENT ON COLUMN company_history_row.row_no IS '飞书工作表真实行号, 不是导入序号';
COMMENT ON COLUMN company_history_source.metadata IS '列字母、实际范围、完整性等读取元数据';
-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
