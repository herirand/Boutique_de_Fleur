-- NOUVEAU : initialise le numéro MVola avec la valeur déjà publiée dans la FAQ,
-- sans écraser un réglage saisi par l'admin.
UPDATE site_settings
SET mvola_number = '034 04 764 14'
WHERE id = 1
  AND mvola_number IS NULL;
