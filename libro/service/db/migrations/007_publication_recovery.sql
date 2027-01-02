-- Historic signed payloads cannot be shortened during recovery or import.
ALTER TABLE libro_publications ALTER COLUMN title TYPE TEXT, ALTER COLUMN subtitle TYPE TEXT;
CREATE INDEX libro_service_events_publication ON libro_service_events(aggregate_id)
  WHERE event_type = 'publication.finalized';
