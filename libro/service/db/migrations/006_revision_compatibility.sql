-- Legacy writers use ON CONFLICT (identity_id). Keep explicit registry claims
-- separate so the same immutable binding can be recorded in both registries.
CREATE TABLE libro_registry_handle_claims (
  LIKE libro_handle_claims INCLUDING DEFAULTS INCLUDING IDENTITY INCLUDING INDEXES,
  FOREIGN KEY (identity_id) REFERENCES libro_identities(id) ON DELETE RESTRICT
);
ALTER TABLE libro_registry_handle_claims ALTER COLUMN registry_address SET NOT NULL;
WITH scoped AS (
  DELETE FROM libro_handle_claims WHERE registry_address IS NOT NULL RETURNING *
)
INSERT INTO libro_registry_handle_claims OVERRIDING SYSTEM VALUE SELECT * FROM scoped;
SELECT setval(pg_get_serial_sequence('libro_registry_handle_claims','id'),
  COALESCE(MAX(id), 1), COUNT(*) > 0) FROM libro_registry_handle_claims;
ALTER TABLE libro_handle_claims ADD UNIQUE (identity_id),
  ADD CHECK (registry_address IS NULL);
