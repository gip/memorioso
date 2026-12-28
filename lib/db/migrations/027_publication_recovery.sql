-- Preserve the exact signed metadata even when recovering an older broadcast.
ALTER TABLE publications ALTER COLUMN title TYPE TEXT, ALTER COLUMN subtitle TYPE TEXT;

ALTER TABLE drafts ADD COLUMN edit_version INTEGER NOT NULL DEFAULT 0;
CREATE FUNCTION bump_draft_edit_version() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  NEW.edit_version := OLD.edit_version + 1;
  RETURN NEW;
END;
$$;
CREATE TRIGGER draft_edit_version BEFORE UPDATE ON drafts
  FOR EACH ROW EXECUTE FUNCTION bump_draft_edit_version();

ALTER TABLE pending_libro_publications ADD COLUMN draft_version INTEGER;
ALTER TABLE world_id_publish_challenges ADD COLUMN draft_version INTEGER,
  ADD COLUMN draft_access VARCHAR(16), ADD COLUMN draft_price NUMERIC(10,6);

-- A later edit of the same draft can publish a successor. Keep older
-- unversioned registrations in a single uniqueness group.
ALTER TABLE libro_publish_registrations ADD COLUMN draft_version INTEGER;
CREATE UNIQUE INDEX idx_libro_finalized_draft_version
  ON libro_publish_registrations ("draftId", draft_version) NULLS NOT DISTINCT
  WHERE finalized_at IS NOT NULL;
DROP INDEX idx_libro_publish_registrations_one_finalized_draft;
