CREATE TYPE "public"."barangay_land_type" AS ENUM('coastal', 'upland');--> statement-breakpoint
ALTER TABLE "broadcast" ADD COLUMN "target_hazards" "hazard_type"[] DEFAULT '{}' NOT NULL;--> statement-breakpoint
ALTER TABLE "broadcast" ADD COLUMN "target_land_types" "barangay_land_type"[] DEFAULT '{}' NOT NULL;--> statement-breakpoint
ALTER TABLE "broadcast" ADD COLUMN "target_incident_type_id" uuid;--> statement-breakpoint
ALTER TABLE "broadcast" ADD CONSTRAINT "broadcast_target_incident_type_id_incident_type_id_fk" FOREIGN KEY ("target_incident_type_id") REFERENCES "public"."incident_type"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "broadcast_target_incident_type_id_idx" ON "broadcast" USING btree ("target_incident_type_id");