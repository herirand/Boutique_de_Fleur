-- NOUVEAU : options "Couleur" / "Forme" des cartes produit et choix enregistrés sur les lignes de commande.
CREATE TABLE product_choice_options (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  kind text NOT NULL CHECK (kind IN ('color', 'shape')),
  label_fr text NOT NULL,
  label_en text,
  sort_order integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (kind, label_fr)
);

INSERT INTO product_choice_options (kind, label_fr, sort_order) VALUES
  ('color', 'Chaudes (ocre / jaune / orange)', 1),
  ('color', 'Froides (violet / bleu)', 2),
  ('color', 'Mélangées (chaud et froid)', 3),
  ('color', 'Neutres (rose / blanc)', 4),
  ('shape', 'Rond', 1),
  ('shape', 'Structuré', 2),
  ('shape', 'Piqué sur mousse', 3);

ALTER TABLE order_items
  ADD COLUMN color_choice text,
  ADD COLUMN shape_choice text;

CREATE TRIGGER product_choice_options_set_updated_at
  BEFORE UPDATE ON product_choice_options
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();
