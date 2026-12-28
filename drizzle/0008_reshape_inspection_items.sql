ALTER TABLE "inspection_items" ADD COLUMN "deleted_at" timestamp with time zone;--> statement-breakpoint
-- 画面の文言と部品の名前で保存していた値を、決まった値に置き換える。下の対応に無い値は変えない
UPDATE "inspection_items" SET "inspection_component_type" = CASE "inspection_component_type"
  WHEN 'InspectionCustomCheck' THEN 'check'
  WHEN 'InspectionCustomNumber' THEN 'number'
  WHEN 'InspectionCustomDate' THEN 'date'
END WHERE "inspection_component_type" IN ('InspectionCustomCheck', 'InspectionCustomNumber', 'InspectionCustomDate');--> statement-breakpoint
UPDATE "inspection_items" SET "inspection_item_category" = CASE "inspection_item_category"
  WHEN '外装点検' THEN 'exterior'
  WHEN '機能点検' THEN 'function'
  WHEN '実測点検' THEN 'measurement'
  WHEN '警報点検' THEN 'alarm'
END WHERE "inspection_item_category" IN ('外装点検', '機能点検', '実測点検', '警報点検');--> statement-breakpoint
UPDATE "inspection_items" SET "inspection_type" = CASE "inspection_type"
  WHEN '日常点検' THEN 'daily'
  WHEN '定期点検' THEN 'periodic'
END WHERE "inspection_type" IN ('日常点検', '定期点検');
