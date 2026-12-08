-- © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
-- Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
-- [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
-- 2026-11-30: 个人中枢批次 0.5 —— 把 Python 侧裸 DDL 建出来的 work_admission_tickets 收编进迁移账本。
--
-- 形状唯一的来源是 apps/ai-service/app/services/work_admission.py 的 `_CREATE_TICKETS`
-- (15 列 text/smallint + seq identity)。这里逐字对齐它的列序、类型、可空性、默认值,
-- 一个字都不"优化":线上已经由 Python 建出来的那份不会因为本迁移而变形,
-- 而新库无论谁先到,建出来的都是同一张表。
--
-- 三条纪律:
--  1. 只用 CREATE ... IF NOT EXISTS,不做任何 ALTER —— 表已存在时整条空转,不重复加约束。
--  2. UNIQUE 写在建表语句里(inline),不拆成独立的 ADD CONSTRAINT:拆出去就会在
--     "Python 已建、迁移后来"的库上多出一条重复唯一约束。
--  3. 索引名原样沿用 Python 的 `idx_work_admission_tickets_open`,不改成 drizzle 惯用的
--     `<table>_<col>_idx` —— 名字不同就会在同一列上长出第二份索引。

CREATE TABLE IF NOT EXISTS "work_admission_tickets" (
	"ticket_id" text PRIMARY KEY NOT NULL,
	"trigger_id" text NOT NULL UNIQUE,
	"policy_version" text NOT NULL,
	"scope" text NOT NULL,
	"strength" text NOT NULL,
	"matched_rule_ids" text NOT NULL,
	"actor_id" text NOT NULL,
	"source" text NOT NULL,
	"is_open" smallint NOT NULL,
	"stopped_by_person" smallint NOT NULL,
	"assignment" text NOT NULL,
	"allowed_actors" text NOT NULL,
	"last_report" text,
	"simulation" smallint DEFAULT 0 NOT NULL,
	"seq" bigint GENERATED ALWAYS AS IDENTITY
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_work_admission_tickets_open" ON "work_admission_tickets" USING btree ("is_open");
