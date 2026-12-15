-- © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
-- Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
-- [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

-- 单位社保业务台(2026-12-14)
-- 覆盖官方「社保费管理客户端」的人(职工档案)、钱(工资申报/申报/缴款)、票(证明与记录)。
-- 凭证类只收官方原件(source='official'),本库不放自造票据。

CREATE TABLE IF NOT EXISTS "social_insurance_employee" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "unit_no" varchar(40) NOT NULL DEFAULT '',
  "employee_no" varchar(40) NOT NULL DEFAULT '',
  "name" varchar(60) NOT NULL,
  "id_card" varchar(32) NOT NULL DEFAULT '',
  "phone" varchar(20) NOT NULL DEFAULT '',
  "group_name" varchar(40) NOT NULL DEFAULT '',
  "social_org" varchar(80) NOT NULL DEFAULT '',
  "insurance_types" jsonb NOT NULL DEFAULT '[]'::jsonb,
  "status" varchar(20) NOT NULL DEFAULT 'active',
  "joined_month" varchar(7),
  "left_month" varchar(7),
  "wage_base" numeric(12, 2) NOT NULL DEFAULT '0',
  "wage_effective_month" varchar(7),
  "note" varchar(500),
  "enabled" boolean NOT NULL DEFAULT true,
  "created_by" uuid REFERENCES "users"("id") ON DELETE SET NULL,
  "created_at" timestamptz NOT NULL DEFAULT now(),
  "updated_at" timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS "uq_social_ins_employee_no" ON "social_insurance_employee" ("unit_no", "employee_no");
CREATE INDEX IF NOT EXISTS "ix_social_ins_employee_status" ON "social_insurance_employee" ("status");
CREATE INDEX IF NOT EXISTS "ix_social_ins_employee_group" ON "social_insurance_employee" ("group_name");

CREATE TABLE IF NOT EXISTS "social_insurance_wage_declaration" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "period_month" varchar(7) NOT NULL,
  "kind" varchar(20) NOT NULL DEFAULT 'annual',
  "status" varchar(20) NOT NULL DEFAULT 'draft',
  "item_count" integer NOT NULL DEFAULT 0,
  "official_ref" varchar(120),
  "message" varchar(500),
  "submitted_at" timestamptz,
  "created_by" uuid REFERENCES "users"("id") ON DELETE SET NULL,
  "created_at" timestamptz NOT NULL DEFAULT now(),
  "updated_at" timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS "ix_social_ins_wage_decl_period" ON "social_insurance_wage_declaration" ("period_month");
CREATE INDEX IF NOT EXISTS "ix_social_ins_wage_decl_status" ON "social_insurance_wage_declaration" ("status");

CREATE TABLE IF NOT EXISTS "social_insurance_wage_item" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "declaration_id" uuid NOT NULL REFERENCES "social_insurance_wage_declaration"("id") ON DELETE CASCADE,
  "employee_id" uuid REFERENCES "social_insurance_employee"("id") ON DELETE SET NULL,
  "employee_name" varchar(60) NOT NULL DEFAULT '',
  "employee_no" varchar(40) NOT NULL DEFAULT '',
  "wage_base" numeric(12, 2) NOT NULL DEFAULT '0',
  "previous_wage" numeric(12, 2),
  "effective_month" varchar(7),
  "created_at" timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS "ix_social_ins_wage_item_decl" ON "social_insurance_wage_item" ("declaration_id");

CREATE TABLE IF NOT EXISTS "social_insurance_declaration" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "period_month" varchar(7) NOT NULL,
  "kind" varchar(20) NOT NULL DEFAULT 'daily',
  "status" varchar(20) NOT NULL DEFAULT 'draft',
  "person_count" integer NOT NULL DEFAULT 0,
  "pension_amount" numeric(12, 2) NOT NULL DEFAULT '0',
  "medical_amount" numeric(12, 2) NOT NULL DEFAULT '0',
  "injury_amount" numeric(12, 2) NOT NULL DEFAULT '0',
  "unemployment_amount" numeric(12, 2) NOT NULL DEFAULT '0',
  "maternity_amount" numeric(12, 2) NOT NULL DEFAULT '0',
  "total_amount" numeric(12, 2) NOT NULL DEFAULT '0',
  "official_ref" varchar(120),
  "declared_at" timestamptz,
  "note" varchar(500),
  "created_by" uuid REFERENCES "users"("id") ON DELETE SET NULL,
  "created_at" timestamptz NOT NULL DEFAULT now(),
  "updated_at" timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS "uq_social_ins_decl_period_kind" ON "social_insurance_declaration" ("period_month", "kind");
CREATE INDEX IF NOT EXISTS "ix_social_ins_decl_status" ON "social_insurance_declaration" ("status");

CREATE TABLE IF NOT EXISTS "social_insurance_payment_order" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "declaration_id" uuid REFERENCES "social_insurance_declaration"("id") ON DELETE SET NULL,
  "period_month" varchar(7) NOT NULL,
  "method" varchar(20) NOT NULL DEFAULT 'agreement',
  "status" varchar(20) NOT NULL DEFAULT 'pending',
  "amount" numeric(12, 2) NOT NULL DEFAULT '0',
  "serial_no" varchar(120),
  "paid_at" timestamptz,
  "message" varchar(500),
  "created_by" uuid REFERENCES "users"("id") ON DELETE SET NULL,
  "created_at" timestamptz NOT NULL DEFAULT now(),
  "updated_at" timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS "ix_social_ins_pay_order_period" ON "social_insurance_payment_order" ("period_month");
CREATE INDEX IF NOT EXISTS "ix_social_ins_pay_order_status" ON "social_insurance_payment_order" ("status");

CREATE TABLE IF NOT EXISTS "social_insurance_bank_voucher" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "payment_order_id" uuid REFERENCES "social_insurance_payment_order"("id") ON DELETE CASCADE,
  "status" varchar(20) NOT NULL DEFAULT 'unpaid',
  "printed_at" timestamptz NOT NULL DEFAULT now(),
  "void_reason" varchar(300),
  "created_at" timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS "ix_social_ins_bank_voucher_order" ON "social_insurance_bank_voucher" ("payment_order_id");

CREATE TABLE IF NOT EXISTS "social_insurance_certificate" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "period_month" varchar(7),
  "kind" varchar(24) NOT NULL DEFAULT 'tax_proof',
  "source" varchar(20) NOT NULL DEFAULT 'official',
  "employee_id" uuid REFERENCES "social_insurance_employee"("id") ON DELETE SET NULL,
  "employee_name" varchar(60),
  "file_path" text,
  "sha256" varchar(64),
  "source_url" text,
  "issued_at" timestamptz,
  "note" varchar(500),
  "created_by" uuid REFERENCES "users"("id") ON DELETE SET NULL,
  "created_at" timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS "ix_social_ins_cert_period" ON "social_insurance_certificate" ("period_month");
CREATE INDEX IF NOT EXISTS "ix_social_ins_cert_kind" ON "social_insurance_certificate" ("kind");

CREATE TABLE IF NOT EXISTS "social_insurance_agreement" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "unit_no" varchar(40) NOT NULL DEFAULT '',
  "bank_name" varchar(80) NOT NULL,
  "account_name" varchar(80) NOT NULL DEFAULT '',
  "account_no" varchar(64) NOT NULL DEFAULT '',
  "tax_org" varchar(80) NOT NULL DEFAULT '',
  "status" varchar(20) NOT NULL DEFAULT 'pending',
  "signed_at" date,
  "note" varchar(500),
  "created_by" uuid REFERENCES "users"("id") ON DELETE SET NULL,
  "created_at" timestamptz NOT NULL DEFAULT now(),
  "updated_at" timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS "ix_social_ins_agreement_status" ON "social_insurance_agreement" ("status");
-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
