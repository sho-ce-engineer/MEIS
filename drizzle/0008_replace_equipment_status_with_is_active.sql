ALTER TABLE "equipment_ledger" ADD COLUMN "equipment_is_active" boolean DEFAULT true NOT NULL;--> statement-breakpoint
-- inactive（もう使用しない機器）だけをfalseにする。空はactiveと同じ扱いなので、既定のtrueのままにする
UPDATE "equipment_ledger" SET "equipment_is_active" = false WHERE lower(btrim("equipment_status")) = 'inactive';--> statement-breakpoint
ALTER TABLE "equipment_ledger" DROP COLUMN "equipment_status";
