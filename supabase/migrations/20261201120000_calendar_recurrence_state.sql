BEGIN;

ALTER TABLE public.calendar_events
  ADD COLUMN recurrence_state jsonb,
  ADD CONSTRAINT calendar_events_recurrence_state_object_check
    CHECK (recurrence_state IS NULL OR jsonb_typeof(recurrence_state) = 'object');

COMMIT;
