-- Eventos de acesso do login central já recebidos (webhook).
CREATE TABLE "access_events_applied" (
    "event_id" UUID NOT NULL,
    "identity_id" TEXT NOT NULL,
    "occurred_at" TIMESTAMP(3) NOT NULL,
    "applied_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "access_events_applied_pkey" PRIMARY KEY ("event_id")
);

CREATE INDEX "access_events_applied_identity_id_occurred_at_idx" ON "access_events_applied"("identity_id", "occurred_at");
