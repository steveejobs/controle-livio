BEGIN;

-- The database clock is authoritative. An explicit cutoff update can revoke
-- earlier sessions, but cannot move the cutoff backwards or supply a date.
CREATE OR REPLACE FUNCTION public.livio_advance_membership_session_cutoff()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog
AS $$
BEGIN
  IF (NEW.status, NEW.profile_id, NEW.user_id, NEW.organization_id, NEW.client_id)
       IS DISTINCT FROM
     (OLD.status, OLD.profile_id, OLD.user_id, OLD.organization_id, OLD.client_id)
     OR NEW.sessions_valid_after IS DISTINCT FROM OLD.sessions_valid_after THEN
    NEW.sessions_valid_after := greatest(OLD.sessions_valid_after, clock_timestamp());
  END IF;
  RETURN NEW;
END
$$;

-- Portal memberships linked to this record must authenticate again, including
-- sessions created during the archive period. Other tenants stay untouched.
CREATE FUNCTION public.livio_revoke_archived_client_sessions()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog
AS $$
BEGIN
  UPDATE public.organization_members
  SET sessions_valid_after = clock_timestamp()
  WHERE organization_id = NEW.organization_id AND client_id = NEW.id;
  RETURN NEW;
END
$$;

REVOKE ALL ON FUNCTION public.livio_revoke_archived_client_sessions()
  FROM PUBLIC, anon, authenticated, service_role;

CREATE TRIGGER livio_revoke_archived_client_sessions
AFTER UPDATE OF deleted_at ON public.clients
FOR EACH ROW WHEN (OLD.deleted_at IS DISTINCT FROM NEW.deleted_at)
EXECUTE FUNCTION public.livio_revoke_archived_client_sessions();

COMMIT;
