-- NOUVEAU : demandes de devis/contact et fichiers joints.
CREATE SEQUENCE IF NOT EXISTS quote_reference_seq;

CREATE TABLE quote_requests (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  reference text NOT NULL UNIQUE,
  status text NOT NULL DEFAULT 'new'
    CHECK (status IN ('new', 'read', 'quoted', 'won', 'lost', 'archived')),
  customer_name text NOT NULL,
  company text,
  email citext NOT NULL,
  phone text NOT NULL,
  event_type text,
  event_date date,
  location text,
  guest_count integer CHECK (guest_count IS NULL OR guest_count >= 0),
  budget text,
  services text[] NOT NULL DEFAULT '{}',
  message text NOT NULL,
  consent boolean NOT NULL DEFAULT false,
  admin_note text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX quote_requests_status_idx ON quote_requests (status, created_at DESC);
CREATE INDEX quote_requests_created_idx ON quote_requests (created_at DESC);

CREATE TABLE quote_request_files (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  quote_request_id bigint NOT NULL REFERENCES quote_requests(id) ON DELETE CASCADE,
  storage_path text NOT NULL,
  original_filename text,
  mime_type text NOT NULL,
  byte_size bigint,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX quote_request_files_request_idx ON quote_request_files (quote_request_id);

CREATE TRIGGER quote_requests_set_updated_at
  BEFORE UPDATE ON quote_requests
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();
