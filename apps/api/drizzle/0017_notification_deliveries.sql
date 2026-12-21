CREATE TABLE "admin"."notification_deliveries" (
	"batch_id" uuid NOT NULL,
	"election_id" uuid NOT NULL,
	"voter_record_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"status" text NOT NULL,
	"error" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "notification_deliveries_batch_id_voter_record_id_pk" PRIMARY KEY("batch_id","voter_record_id")
);
--> statement-breakpoint
ALTER TABLE "admin"."notification_deliveries" ADD CONSTRAINT "notification_deliveries_batch_id_notification_batches_id_fk" FOREIGN KEY ("batch_id") REFERENCES "admin"."notification_batches"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "notification_deliveries_election_kind" ON "admin"."notification_deliveries" USING btree ("election_id","kind");