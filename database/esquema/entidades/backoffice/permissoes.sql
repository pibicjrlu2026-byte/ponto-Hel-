-- Backoffice e RBAC: permissões

GRANT SELECT ON sec.admin_users, sec.roles, sec.permissions, sec.role_permissions,
  sec.admin_user_roles TO ph_backoffice;
