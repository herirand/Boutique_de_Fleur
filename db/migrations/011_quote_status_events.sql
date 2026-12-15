-- NOUVEAU : historique des statuts/notes des demandes de devis.
CREATE TABLE IF NOT EXISTS quote_status_events (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  quote_request_id BIGINT NOT NULL REFERENCES quote_requests(id) ON DELETE CASCADE,
  status TEXT NOT NULL CHECK (status IN ('new', 'read', 'quoted', 'won', 'lost', 'archived')),
  note TEXT,
  admin_user_id BIGINT REFERENCES admin_users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS quote_status_events_quote_idx
  ON quote_status_events (quote_request_id, created_at DESC, id DESC);

INSERT INTO quote_status_events (quote_request_id, status, note, admin_user_id, created_at)
SELECT q.id, q.status, q.admin_note, NULL, q.created_at
FROM quote_requests q
WHERE NOT EXISTS (SELECT 1 FROM quote_status_events e WHERE e.quote_request_id = q.id);
