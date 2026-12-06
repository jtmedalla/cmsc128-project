ALTER TABLE "report" ALTER COLUMN "is_proxy" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "report" ALTER COLUMN "is_proxy" DROP NOT NULL;