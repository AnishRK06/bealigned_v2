-- =====================================================
-- Setup Cron Jobs for Notification Processing
-- =====================================================

-- Enable pg_cron extension (if not already enabled)
CREATE EXTENSION IF NOT EXISTS pg_cron WITH SCHEMA extensions;

-- Grant necessary permissions to postgres role
GRANT USAGE ON SCHEMA cron TO postgres;
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA cron TO postgres;

-- =====================================================
-- CRON JOB: Process Recurring Notifications
-- Runs every 5 minutes to check for due notifications
-- =====================================================

-- Note: Cron jobs are configured for local development with hardcoded URLs
-- In production, update these URLs to match your production Supabase URL

SELECT cron.schedule(
  'process-recurring-notifications',  -- job name
  '*/5 * * * *',                      -- every 5 minutes
  $$
  SELECT
    net.http_post(
      url := 'http://127.0.0.1:54321/functions/v1/process-recurring-notifications',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'Authorization', 'Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZS1kZW1vIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImV4cCI6MTk4MzgxMjk5Nn0.EGIM96RAZx35lJzdJsyH-qQwv8Hdp7fsn3W0YpN81IU'
      ),
      body := '{}'::jsonb
    ) AS request_id;
  $$
);

-- =====================================================
-- VIEW CRON JOBS
-- =====================================================

COMMENT ON EXTENSION pg_cron IS 'Cron-based job scheduler for PostgreSQL';

-- To view all cron jobs:
-- SELECT * FROM cron.job;

-- To manually unschedule a job:
-- SELECT cron.unschedule('process-recurring-notifications');

-- To view job run history:
-- SELECT * FROM cron.job_run_details ORDER BY start_time DESC LIMIT 10;

-- =====================================================
-- CRON JOB: Process Notification Queue
-- Runs every minute to deliver queued notifications
-- =====================================================

SELECT cron.schedule(
  'process-notification-queue',       -- job name
  '* * * * *',                        -- every minute
  $$
  SELECT
    net.http_post(
      url := 'http://127.0.0.1:54321/functions/v1/process-notification-queue',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'Authorization', 'Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZS1kZW1vIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImV4cCI6MTk4MzgxMjk5Nn0.EGIM96RAZx35lJzdJsyH-qQwv8Hdp7fsn3W0YpN81IU'
      ),
      body := '{}'::jsonb
    ) AS request_id;
  $$
);
