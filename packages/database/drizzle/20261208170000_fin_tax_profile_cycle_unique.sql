-- 同一税种允许季度预缴与年度汇算并存（如 CIT quarterly + CIT annual）。
DROP INDEX IF EXISTS "uq_fin_tax_profile_active";
CREATE UNIQUE INDEX "uq_fin_tax_profile_active"
  ON "fin_tax_profile" ("client_id", "tax_type", "filing_cycle")
  WHERE "deleted_at" IS NULL AND "status" = 'active';
