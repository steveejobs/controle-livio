-- Revocation is scoped to the operational organization membership. A refreshed
-- JWT retains its original Supabase session ID and cannot move past the cutoff.
BEGIN;

DO $$
BEGIN
  IF to_regclass('auth.sessions') IS NULL
     OR to_regprocedure('auth.jwt()') IS NULL
     OR NOT has_table_privilege(current_user, 'auth.sessions', 'SELECT') THEN
    RAISE EXCEPTION 'Session revocation requires readable Supabase Auth sessions';
  END IF;
END $$;

ALTER TABLE public.organization_members
  ADD COLUMN sessions_valid_after timestamptz(6);

-- Prior administrative status changes already have an immutable audit record.
-- Keep unaffected memberships eligible and recover the last known cutoff.
UPDATE public.organization_members AS member
SET sessions_valid_after = history.changed_at
FROM (
  SELECT organization_id, resource_id, max(created_at) AS changed_at
  FROM public.audit_logs
  WHERE resource = 'user' AND action = 'UPDATE'
    AND "before" ->> 'status' IS DISTINCT FROM "after" ->> 'status'
    AND "before" ->> 'status' IN ('ACTIVE', 'INVITED', 'SUSPENDED', 'ARCHIVED')
    AND "after" ->> 'status' IN ('ACTIVE', 'INVITED', 'SUSPENDED', 'ARCHIVED')
  GROUP BY organization_id, resource_id
) AS history
WHERE history.organization_id = member.organization_id
  AND history.resource_id = member.user_id;

CREATE FUNCTION public.livio_advance_membership_session_cutoff()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog
AS $$
BEGIN
  -- Reactivation also advances the cutoff: a session created while suspended
  -- must never become eligible merely because the membership becomes active.
  IF (NEW.status, NEW.profile_id, NEW.user_id, NEW.organization_id, NEW.client_id)
       IS DISTINCT FROM
     (OLD.status, OLD.profile_id, OLD.user_id, OLD.organization_id, OLD.client_id) THEN
    NEW.sessions_valid_after := greatest(OLD.sessions_valid_after, clock_timestamp());
  ELSE
    NEW.sessions_valid_after := OLD.sessions_valid_after;
  END IF;
  RETURN NEW;
END
$$;

REVOKE ALL ON FUNCTION public.livio_advance_membership_session_cutoff()
  FROM PUBLIC, anon, authenticated, service_role;

CREATE TRIGGER livio_advance_membership_session_cutoff
BEFORE UPDATE OF status, profile_id, user_id, organization_id, client_id, sessions_valid_after
ON public.organization_members
FOR EACH ROW EXECUTE FUNCTION public.livio_advance_membership_session_cutoff();

-- The privileged API invokes this only after authenticating the JWT claims.
-- Its arbitrary profile/session arguments are never available to browser roles.
CREATE FUNCTION public.livio_authorized_session_memberships(
  target_profile_id uuid, target_session_id uuid, target_organization_id uuid
)
RETURNS TABLE(membership_id uuid)
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = pg_catalog
AS $$
  SELECT member.id
  FROM auth.sessions AS auth_session
  JOIN public.organization_members AS member ON member.profile_id = auth_session.user_id
  JOIN public.users AS app_user
    ON app_user.id = member.user_id AND app_user.organization_id = member.organization_id
  JOIN public.organizations AS organization ON organization.id = member.organization_id
  WHERE auth_session.id = target_session_id AND auth_session.user_id = target_profile_id
    AND auth_session.created_at IS NOT NULL
    AND (auth_session.not_after IS NULL OR auth_session.not_after > statement_timestamp())
    AND (member.sessions_valid_after IS NULL OR auth_session.created_at > member.sessions_valid_after)
    AND (target_organization_id IS NULL OR member.organization_id = target_organization_id)
    AND member.status = 'ACTIVE' AND organization.status = 'ACTIVE'
    AND app_user.status = 'ACTIVE' AND app_user.deleted_at IS NULL
$$;

REVOKE ALL ON FUNCTION public.livio_authorized_session_memberships(uuid, uuid, uuid)
  FROM PUBLIC, anon, authenticated, service_role;

-- Only these JWT-derived claims are usable under PostgREST and Storage RLS.
CREATE FUNCTION public.livio_current_session_membership_ids()
RETURNS SETOF uuid
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = pg_catalog
AS $$
  SELECT membership_id
  FROM public.livio_authorized_session_memberships(
    auth.uid(),
    CASE WHEN auth.jwt() ->> 'session_id' ~* '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$'
      THEN (auth.jwt() ->> 'session_id')::uuid END,
    NULL::uuid
  )
$$;

REVOKE ALL ON FUNCTION public.livio_current_session_membership_ids()
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.livio_current_session_membership_ids() TO authenticated;

-- Preserve the existing DEF-018 rules and function ACLs. The active session
-- membership is an extra requirement on each authority-bearing helper.
CREATE OR REPLACE FUNCTION public.has_permission(
  target_organization_id uuid, target_resource text, target_action text
)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public, auth
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.organization_members om
    JOIN public.users u ON u.id = om.user_id AND u.organization_id = om.organization_id
    JOIN public.organizations o ON o.id = om.organization_id
    JOIN public.organization_member_roles omr
      ON omr.organization_id = om.organization_id AND omr.membership_id = om.id
    JOIN public.roles r ON r.id = omr.role_id AND r.organization_id = om.organization_id
    JOIN public.role_permissions rp ON rp.role_id = r.id AND rp.organization_id = r.organization_id
    JOIN public.permissions p ON p.id = rp.permission_id AND p.organization_id = rp.organization_id
    WHERE om.profile_id = auth.uid() AND om.organization_id = target_organization_id
      AND om.status = 'ACTIVE' AND o.status = 'ACTIVE'
      AND u.status = 'ACTIVE' AND u.deleted_at IS NULL
      AND om.id IN (SELECT public.livio_current_session_membership_ids())
      AND NOT EXISTS (
        SELECT 1 FROM public.organization_member_roles mr
        LEFT JOIN public.roles rk ON rk.id = mr.role_id
        WHERE mr.membership_id = om.id AND (mr.organization_id <> om.organization_id
          OR rk.organization_id IS DISTINCT FROM om.organization_id)
      )
      AND p.resource = target_resource AND p.action = target_action
      AND (om.client_id IS NULL OR EXISTS (
        SELECT 1 FROM public.clients c WHERE c.id = om.client_id
          AND c.organization_id = om.organization_id AND c.deleted_at IS NULL
      ))
      AND (
        NOT EXISTS (
          SELECT 1 FROM public.organization_member_roles cr
          JOIN public.roles rk ON rk.id = cr.role_id AND rk.organization_id = cr.organization_id
          WHERE cr.membership_id = om.id AND cr.organization_id = om.organization_id AND rk.key = 'client'
        )
        OR EXISTS (
          SELECT 1 FROM public.organization_member_roles sr
          JOIN public.roles rk ON rk.id = sr.role_id AND rk.organization_id = sr.organization_id
          WHERE sr.membership_id = om.id AND sr.organization_id = om.organization_id
            AND rk.key IN ('administrator', 'lawyer', 'secretary', 'finance')
        )
        OR om.client_id IS NOT NULL
      )
  )
$$;

CREATE OR REPLACE FUNCTION public.current_client_id(target_organization_id uuid)
RETURNS uuid
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public, auth
AS $$
  SELECT CASE WHEN EXISTS (
    SELECT 1 FROM public.organization_member_roles cr
    JOIN public.roles rk ON rk.id = cr.role_id AND rk.organization_id = cr.organization_id
    WHERE cr.membership_id = om.id AND cr.organization_id = om.organization_id AND rk.key = 'client'
  ) AND NOT EXISTS (
    SELECT 1 FROM public.organization_member_roles sr
    JOIN public.roles rk ON rk.id = sr.role_id AND rk.organization_id = sr.organization_id
    WHERE sr.membership_id = om.id AND sr.organization_id = om.organization_id
      AND rk.key IN ('administrator', 'lawyer', 'secretary', 'finance')
  ) THEN om.client_id ELSE NULL END
  FROM public.organization_members om
  JOIN public.users u ON u.id = om.user_id AND u.organization_id = om.organization_id
  JOIN public.organizations o ON o.id = om.organization_id
  WHERE om.profile_id = auth.uid() AND om.organization_id = target_organization_id
    AND om.status = 'ACTIVE' AND o.status = 'ACTIVE'
    AND u.status = 'ACTIVE' AND u.deleted_at IS NULL
    AND om.id IN (SELECT public.livio_current_session_membership_ids())
    AND NOT EXISTS (
      SELECT 1 FROM public.organization_member_roles mr
      LEFT JOIN public.roles rk ON rk.id = mr.role_id
      WHERE mr.membership_id = om.id AND (mr.organization_id <> om.organization_id
        OR rk.organization_id IS DISTINCT FROM om.organization_id)
    )
    AND (om.client_id IS NULL OR EXISTS (
      SELECT 1 FROM public.clients c WHERE c.id = om.client_id
        AND c.organization_id = om.organization_id AND c.deleted_at IS NULL
    ))
  LIMIT 1
$$;

-- Organization metadata must not remain a fallback path for an invalid scope.
CREATE OR REPLACE FUNCTION public.current_organization_ids()
RETURNS SETOF uuid
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public, auth
AS $$
  SELECT om.organization_id
  FROM public.organization_members om
  JOIN public.users u ON u.id = om.user_id AND u.organization_id = om.organization_id
  JOIN public.organizations o ON o.id = om.organization_id
  WHERE om.profile_id = auth.uid() AND om.status = 'ACTIVE' AND o.status = 'ACTIVE'
    AND u.status = 'ACTIVE' AND u.deleted_at IS NULL
    AND om.id IN (SELECT public.livio_current_session_membership_ids())
    AND NOT EXISTS (
      SELECT 1 FROM public.organization_member_roles mr
      LEFT JOIN public.roles rk ON rk.id = mr.role_id
      WHERE mr.membership_id = om.id AND (mr.organization_id <> om.organization_id
        OR rk.organization_id IS DISTINCT FROM om.organization_id)
    )
    AND EXISTS (
      SELECT 1 FROM public.organization_member_roles mr
      JOIN public.roles rk ON rk.id = mr.role_id AND rk.organization_id = mr.organization_id
      WHERE mr.membership_id = om.id AND mr.organization_id = om.organization_id
    )
    AND (om.client_id IS NULL OR EXISTS (
      SELECT 1 FROM public.clients c WHERE c.id = om.client_id
        AND c.organization_id = om.organization_id AND c.deleted_at IS NULL
    ))
    AND (
      NOT EXISTS (
        SELECT 1 FROM public.organization_member_roles cr
        JOIN public.roles rk ON rk.id = cr.role_id AND rk.organization_id = cr.organization_id
        WHERE cr.membership_id = om.id AND cr.organization_id = om.organization_id AND rk.key = 'client'
      )
      OR EXISTS (
        SELECT 1 FROM public.organization_member_roles sr
        JOIN public.roles rk ON rk.id = sr.role_id AND rk.organization_id = sr.organization_id
        WHERE sr.membership_id = om.id AND sr.organization_id = om.organization_id
          AND rk.key IN ('administrator', 'lawyer', 'secretary', 'finance')
      )
      OR om.client_id IS NOT NULL
    )
$$;

-- Existing permissive self-access policies must also require a current session.
CREATE POLICY profiles_current_session ON public.profiles AS RESTRICTIVE FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.livio_current_session_membership_ids()))
  WITH CHECK (EXISTS (SELECT 1 FROM public.livio_current_session_membership_ids()));

CREATE POLICY users_current_session ON public.users AS RESTRICTIVE FOR ALL TO authenticated
  USING (organization_id IN (SELECT public.current_organization_ids()))
  WITH CHECK (organization_id IN (SELECT public.current_organization_ids()));

CREATE POLICY memberships_current_session ON public.organization_members AS RESTRICTIVE FOR ALL TO authenticated
  USING (organization_id IN (SELECT public.current_organization_ids()))
  WITH CHECK (organization_id IN (SELECT public.current_organization_ids()));

CREATE POLICY member_roles_current_session ON public.organization_member_roles AS RESTRICTIVE FOR ALL TO authenticated
  USING (organization_id IN (SELECT public.current_organization_ids()))
  WITH CHECK (organization_id IN (SELECT public.current_organization_ids()));

DO $$
BEGIN
  IF has_function_privilege('anon', 'public.livio_authorized_session_memberships(uuid,uuid,uuid)', 'EXECUTE')
     OR has_function_privilege('authenticated', 'public.livio_authorized_session_memberships(uuid,uuid,uuid)', 'EXECUTE')
     OR has_function_privilege('service_role', 'public.livio_authorized_session_memberships(uuid,uuid,uuid)', 'EXECUTE')
     OR has_function_privilege('anon', 'public.livio_current_session_membership_ids()', 'EXECUTE')
     OR NOT has_function_privilege('authenticated', 'public.livio_current_session_membership_ids()', 'EXECUTE') THEN
    RAISE EXCEPTION 'Unexpected session authorization EXECUTE privileges';
  END IF;
END $$;

COMMIT;
