-- Staging do ETL: índices

-- Staging
CREATE INDEX official_units_clean_gix ON staging.official_units_clean USING gist (location);
