-- 制約に合わない既読の記録を片付ける。消えるのは下の3種類だけで、お知らせは消さない
-- 1. 既読になっていない記録（記録が無いのと同じ「未読」の意味。残すと、記録があるために既読にできなくなる）
DELETE FROM "user_notifications" WHERE "is_viewed" IS NOT TRUE;--> statement-breakpoint
-- 2. 存在しないお知らせの記録
DELETE FROM "user_notifications" n WHERE NOT EXISTS (SELECT 1 FROM "announcements" a WHERE a."id" = n."announcement_id");--> statement-breakpoint
-- 3. 同じユーザー・同じお知らせの重なり（既読にした日時がいちばん早い1行を残す）
DELETE FROM "user_notifications" WHERE "id" IN (
  SELECT "id" FROM (
    SELECT "id", ROW_NUMBER() OVER (PARTITION BY "user_id", "announcement_id" ORDER BY "viewed_at", "id") AS "position"
    FROM "user_notifications"
    WHERE "user_id" IS NOT NULL
  ) AS "ranked"
  WHERE "position" > 1
);--> statement-breakpoint
ALTER TABLE "user_notifications" ADD CONSTRAINT "user_notifications_announcement_id_fkey" FOREIGN KEY ("announcement_id") REFERENCES "public"."announcements"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_notifications" ADD CONSTRAINT "user_notifications_user_id_announcement_id_key" UNIQUE("user_id","announcement_id");--> statement-breakpoint
ALTER TABLE "announcements" ADD CONSTRAINT "announcements_importance_level_check" CHECK (importance_level IN ('low', 'normal', 'high'));