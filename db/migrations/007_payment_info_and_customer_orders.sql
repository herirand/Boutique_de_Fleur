-- NOUVEAU : coordonnées MVola configurables pour les instructions de paiement.
ALTER TABLE site_settings
  ADD COLUMN IF NOT EXISTS mvola_number text,
  ADD COLUMN IF NOT EXISTS mvola_name text;
