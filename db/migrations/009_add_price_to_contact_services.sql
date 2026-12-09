-- NOUVEAU : ajouter le prix aux services de contact
ALTER TABLE contact_services ADD COLUMN price_ariary integer NOT NULL DEFAULT 0 CHECK (price_ariary >= 0);
