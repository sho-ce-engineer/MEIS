ALTER TABLE "issues" RENAME COLUMN "reported_date" TO "responded_at";--> statement-breakpoint
-- PostgreSQL 18以降は、NOT NULLの制約の名前に前の列の名前が残るので、付け直す
ALTER TABLE "issues" ALTER COLUMN "responded_at" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "issues" ALTER COLUMN "responded_at" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "issues" ALTER COLUMN "equipment_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "issues" ADD COLUMN "equipment_serial_number" varchar(100);--> statement-breakpoint
-- 今ある行の報告した日時は、わからないので空のまま残す。既定値と同時に足すと、適用した日時が入ってしまう
ALTER TABLE "issues" ADD COLUMN "created_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "issues" ALTER COLUMN "created_at" SET DEFAULT CURRENT_TIMESTAMP;--> statement-breakpoint
ALTER TABLE "issues" ADD COLUMN "reporter_user_id" varchar(50);--> statement-breakpoint
-- 報告者の名前を、同じ施設のユーザーのIDに置き換える。1人に決まらない行は空のまま残し、次のNOT NULLで全体を取り消す
UPDATE "issues" SET "reporter_user_id" = (
  SELECT MIN(u."user_id") FROM "users" u
  WHERE u."facility_code" = "issues"."facility_code" AND u."user_name" = "issues"."reporter"
  HAVING COUNT(*) = 1
);--> statement-breakpoint
ALTER TABLE "issues" ALTER COLUMN "reporter_user_id" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "issues" ADD CONSTRAINT "issues_reporter_user_id_facility_code_fkey" FOREIGN KEY ("reporter_user_id","facility_code") REFERENCES "public"."users"("user_id","facility_code") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "issues" DROP COLUMN "reporter";
