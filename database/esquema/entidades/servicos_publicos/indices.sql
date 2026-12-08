-- Serviços públicos da rede: índices

CREATE INDEX official_units_location_gix ON app.official_service_units USING gist (location) WHERE active;
