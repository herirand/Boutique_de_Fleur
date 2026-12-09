-- NOUVEAU : prix multiples par prestation de contact.
-- Chaque prestation (contact_services) peut proposer plusieurs montants au choix.
CREATE TABLE contact_service_price_options (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  service_id bigint NOT NULL REFERENCES contact_services(id) ON DELETE CASCADE,
  price_ariary integer NOT NULL CHECK (price_ariary >= 0),
  sort_order integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX contact_service_price_options_service_idx
  ON contact_service_price_options (service_id, sort_order);

CREATE TRIGGER contact_service_price_options_set_updated_at
  BEFORE UPDATE ON contact_service_price_options
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();
