-- Base: permissões

REVOKE ALL ON SCHEMA app, sec, audit, staging, archive FROM PUBLIC;

REVOKE EXECUTE ON ALL FUNCTIONS IN SCHEMA app, sec, audit FROM PUBLIC;

GRANT USAGE ON SCHEMA app, sec, audit TO ph_api, ph_backoffice;

GRANT USAGE ON SCHEMA staging TO ph_etl;

GRANT USAGE ON SCHEMA app TO ph_etl, ph_dw_export;

GRANT EXECUTE ON FUNCTION app.current_account_id(), app.is_point_open(uuid, timestamptz),
  app.point_effective_hours(uuid, date), app.is_staff_of_point(uuid),
  app.owns_occurrence(uuid, timestamptz), app.is_recipient_of(uuid, timestamptz),
  app.new_public_id(), sec.rotate_refresh_token(bytea, bytea, bytea, interval, interval),
  audit.log(audit.actor_type, uuid, text, text, text, text, jsonb)
  TO ph_api;

GRANT EXECUTE ON FUNCTION app.current_admin_id(), sec.admin_has_permission(uuid, text),
  sec.read_occurrence_report(uuid, timestamptz, bytea, text),
  audit.log(audit.actor_type, uuid, text, text, text, text, jsonb) TO ph_backoffice;

-- ETL: escreve no staging e publica só em official_service_units.
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA staging TO ph_etl;
