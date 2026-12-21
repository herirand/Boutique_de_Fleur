-- NOUVEAU : options "Couleur" / "Forme" personnalisées par produit (surcharges).
-- La table product_choice_options (004) reste la source des valeurs par défaut globales.
CREATE TABLE product_choices (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  product_id bigint NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('color', 'shape')),
  label_fr text NOT NULL,
  label_en text,
  sort_order integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (product_id, kind, label_fr)
);

-- NOUVEAU : lecture ordonnée des options d'un produit par type.
CREATE INDEX product_choices_product_idx ON product_choices (product_id, kind, sort_order);

-- NOUVEAU : migration des options globales actuelles vers chaque produit existant.
-- Les produits deviennent autonomes ; les nouveaux produits héritent des globales.
INSERT INTO product_choices (product_id, kind, label_fr, label_en, sort_order, is_active)
SELECT p.id, o.kind, o.label_fr, o.label_en, o.sort_order, true
FROM products p
CROSS JOIN product_choice_options o
WHERE o.is_active = true
ON CONFLICT (product_id, kind, label_fr) DO NOTHING;

CREATE TRIGGER product_choices_set_updated_at
  BEFORE UPDATE ON product_choices
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();
