-- Zero-PII daily aggregate engagement counters.
-- Stores only UTC day, allowlisted event name, sanitized dimension, count, and total dwell ms.
CREATE TABLE IF NOT EXISTS "DailyTelemetry" (
    "day" TEXT NOT NULL,
    "eventName" TEXT NOT NULL,
    "dimension" TEXT NOT NULL DEFAULT 'none',
    "count" INTEGER NOT NULL DEFAULT 0,
    "totalDurationMs" INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY ("day", "eventName", "dimension")
);

CREATE INDEX IF NOT EXISTS "DailyTelemetry_eventName_day_idx"
    ON "DailyTelemetry"("eventName", "day" DESC);
