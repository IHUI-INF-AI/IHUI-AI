-- © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
-- Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
-- [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

-- 公司飞书历史数据归一化层。
-- 归档层(company_history_*)保留原始单元格与真实行号; 本层把“能确认”的部分
-- 归一化成学生、班级、报名、缴费事实、出勤事实和食谱模板, 并保留来源行号、
-- 原文日期/金额、置信度与复核状态。缴费里无法确认日期的文本不硬编日期,
-- 进 edu_import_issue 待复核, 不伪装成已核对流水。

ALTER TABLE company_history_batch
  ADD COLUMN IF NOT EXISTS normalized_at timestamptz,
  ADD COLUMN IF NOT EXISTS normalization_stats jsonb NOT NULL DEFAULT '{}'::jsonb;

-- 学生别名: 同一学生在不同历史表里可能写作“王昱钦/王昱钦（淼淼）”“高杨明/高扬明”，
-- 用别名表做一次性归一, 后续新增别名不再改代码。
CREATE TABLE IF NOT EXISTS edu_student_alias (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  alias_name varchar(100) NOT NULL,
  alias_key varchar(100) NOT NULL,
  source varchar(200),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT edu_student_alias_student_key_uidx UNIQUE (student_id, alias_key)
);

CREATE INDEX IF NOT EXISTS edu_student_alias_key_idx
  ON edu_student_alias (alias_key);

COMMENT ON TABLE edu_student_alias IS '历史学生姓名别名: 同学生在不同飞书表中的写法';

-- 缴费事实: 一条 = 一个可核对的最小缴费/退费单元。
-- occurred_on 为空表示原文没有可确认日期, 只保留 raw_date_text 并进复核,
-- 绝不把“某月列/某周块”猜成具体日。
CREATE TABLE IF NOT EXISTS edu_payment_fact (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  class_id uuid NOT NULL REFERENCES edu_class(id) ON DELETE CASCADE,
  enrollment_id uuid REFERENCES edu_enrollment(id) ON DELETE SET NULL,
  source_id uuid NOT NULL REFERENCES company_history_source(id) ON DELETE CASCADE,
  source_sheet varchar(120) NOT NULL,
  source_row_no integer NOT NULL,
  fee_category varchar(50) NOT NULL,
  fee_item varchar(100) NOT NULL,
  amount numeric(12,2) NOT NULL,
  occurred_on date,
  date_precision varchar(20) NOT NULL DEFAULT 'day',
  raw_date_text varchar(120),
  raw_amount_text varchar(120),
  confidence numeric(4,3) NOT NULL DEFAULT 1.000,
  review_status varchar(20) NOT NULL DEFAULT 'accepted',
  remark text,
  fingerprint varchar(64) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT edu_payment_fact_fingerprint_uidx UNIQUE (fingerprint)
);

CREATE INDEX IF NOT EXISTS edu_payment_fact_student_idx
  ON edu_payment_fact (student_id, occurred_on DESC);
CREATE INDEX IF NOT EXISTS edu_payment_fact_class_idx
  ON edu_payment_fact (class_id, occurred_on DESC);
CREATE INDEX IF NOT EXISTS edu_payment_fact_review_idx
  ON edu_payment_fact (review_status, confidence);

COMMENT ON TABLE edu_payment_fact IS '历史缴费事实: 最小可核对单元, 含原文日期/金额和来源行号';
COMMENT ON COLUMN edu_payment_fact.date_precision IS 'day/month/unknown; month 表示只知道月份, occurred_on 取当月 1 日仅用于排序';

-- 出勤事实: 一条 = 一个学生某天的一条可确认状态。
CREATE TABLE IF NOT EXISTS edu_attendance_fact (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  class_id uuid NOT NULL REFERENCES edu_class(id) ON DELETE CASCADE,
  source_id uuid NOT NULL REFERENCES company_history_source(id) ON DELETE CASCADE,
  source_sheet varchar(120) NOT NULL,
  source_row_no integer NOT NULL,
  date date NOT NULL,
  status varchar(20) NOT NULL,
  raw_status varchar(120) NOT NULL,
  remark text,
  confidence numeric(4,3) NOT NULL DEFAULT 1.000,
  review_status varchar(20) NOT NULL DEFAULT 'accepted',
  fingerprint varchar(64) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT edu_attendance_fact_fingerprint_uidx UNIQUE (fingerprint)
);

CREATE INDEX IF NOT EXISTS edu_attendance_fact_student_date_idx
  ON edu_attendance_fact (student_id, date);
CREATE INDEX IF NOT EXISTS edu_attendance_fact_class_date_idx
  ON edu_attendance_fact (class_id, date);

COMMENT ON TABLE edu_attendance_fact IS '历史出勤事实: 学生某天的 present/absent/leave, 休息日不生成记录';

-- 食谱模板: 原表没有具体日期, 只能按“第几周 + 星期几 + 餐次”存模板。
-- 不写进 edu_meal_recipe 的 date 字段, 避免把模板伪装成某天的实际菜单。
CREATE TABLE IF NOT EXISTS edu_meal_template (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  source_id uuid NOT NULL REFERENCES company_history_source(id) ON DELETE CASCADE,
  week_index integer NOT NULL DEFAULT 1,
  day_of_week integer NOT NULL,
  meal_type varchar(20) NOT NULL,
  dish_name varchar(200) NOT NULL,
  position integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT edu_meal_template_slot_uidx UNIQUE (source_id, week_index, day_of_week, meal_type, position)
);

CREATE INDEX IF NOT EXISTS edu_meal_template_day_idx
  ON edu_meal_template (week_index, day_of_week, meal_type, position);

COMMENT ON TABLE edu_meal_template IS '幼儿园食谱周模板: 第几周/星期几/餐次/第几道菜';

-- 导入问题: 原文缺日期、金额是算式、姓名匹配不到等, 统一进这里待复核。
CREATE TABLE IF NOT EXISTS edu_import_issue (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  batch_id uuid REFERENCES company_history_batch(id) ON DELETE SET NULL,
  source_id uuid REFERENCES company_history_source(id) ON DELETE CASCADE,
  source_sheet varchar(120),
  source_row_no integer,
  entity varchar(50) NOT NULL,
  severity varchar(20) NOT NULL DEFAULT 'warning',
  code varchar(60) NOT NULL,
  message text NOT NULL,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  status varchar(20) NOT NULL DEFAULT 'open',
  resolved_by uuid REFERENCES users(id) ON DELETE SET NULL,
  resolved_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS edu_import_issue_status_idx
  ON edu_import_issue (status, severity, created_at DESC);
CREATE INDEX IF NOT EXISTS edu_import_issue_source_idx
  ON edu_import_issue (source_id, source_row_no);

COMMENT ON TABLE edu_import_issue IS '历史数据导入待复核问题: 不阻断已确认数据入库';
-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
