-- Contas, perfil e consentimento: permissões

-- API do app
GRANT SELECT, INSERT, UPDATE ON sec.accounts, sec.account_pii, sec.legacy_credentials TO ph_api;

GRANT DELETE ON sec.legacy_credentials TO ph_api;

GRANT SELECT, INSERT, UPDATE, DELETE ON
  app.user_profiles, app.privacy_preferences, app.trusted_contacts, app.contact_invites,
  app.devices, app.point_reviews, app.support_point_hours, app.support_point_hour_exceptions,
  app.support_point_types, app.last_known_locations
  TO ph_api;

GRANT SELECT, INSERT ON app.user_consents, app.occurrence_idempotency, app.occurrence_locations,
  app.occurrence_attachments TO ph_api;

GRANT SELECT ON app.consent_terms, app.support_types, app.holidays, app.official_service_units,
  app.v_current_consents, app.v_point_review_summary, app.occurrence_status_history TO ph_api;
