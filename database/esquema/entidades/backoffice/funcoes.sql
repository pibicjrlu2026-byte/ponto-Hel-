-- Backoffice e RBAC: funções

CREATE FUNCTION sec.admin_has_permission(p_admin_id uuid, p_permission text) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
  SELECT EXISTS (
    SELECT 1
    FROM sec.admin_users a
    JOIN sec.admin_user_roles ur ON ur.admin_user_id = a.id
    JOIN sec.role_permissions rp ON rp.role_code = ur.role_code
    WHERE a.id = p_admin_id
      AND a.status = 'ativa'
      AND (ur.expires_at IS NULL OR ur.expires_at > now())
      AND rp.permission_code = p_permission)
$$;
