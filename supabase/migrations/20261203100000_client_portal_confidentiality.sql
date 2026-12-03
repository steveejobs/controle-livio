-- Alinha as leituras diretas aos limites dos processos e compromissos do portal.
ALTER POLICY tenant_select ON public.matters
  USING (
    public.can_access_client_resource(organization_id, client_id, 'matters', 'view')
    AND (
      public.current_client_id(organization_id) IS NULL
      OR (deleted_at IS NULL AND NOT confidential)
    )
  );

ALTER POLICY tenant_select ON public.calendar_events
  USING (
    public.has_permission(organization_id, 'calendar', 'view')
    AND (
      public.current_client_id(organization_id) IS NULL
      OR (
        client_id = public.current_client_id(organization_id)
        AND (
          matter_id IS NULL
          OR EXISTS (
            SELECT 1 FROM public.matters AS matter
            WHERE matter.id = calendar_events.matter_id
              AND matter.organization_id = calendar_events.organization_id
              AND matter.client_id = calendar_events.client_id
              AND matter.deleted_at IS NULL
              AND NOT matter.confidential
          )
        )
      )
    )
  );
