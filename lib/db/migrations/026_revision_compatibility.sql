ALTER TABLE drafts ADD COLUMN access_price_usd NUMERIC(10,6)
  CHECK (access_price_usd IS NULL OR access_price_usd > 0);

-- Legacy writers use ON CONFLICT ("userId"). Keep explicit registry claims
-- separate so the same immutable binding can be recorded in both registries.
CREATE TABLE libro_registry_handle_claims (
  LIKE libro_handle_claims INCLUDING DEFAULTS INCLUDING IDENTITY INCLUDING INDEXES,
  FOREIGN KEY ("userId") REFERENCES users(id) ON DELETE CASCADE
);
ALTER TABLE libro_registry_handle_claims ALTER COLUMN registry_address SET NOT NULL;
WITH scoped AS (
  DELETE FROM libro_handle_claims WHERE registry_address IS NOT NULL RETURNING *
)
INSERT INTO libro_registry_handle_claims SELECT * FROM scoped;
ALTER TABLE libro_handle_claims ADD UNIQUE ("userId"),
  ADD CHECK (registry_address IS NULL);
