-- NOUVEAU : schéma initial PostgreSQL 16 pour la boutique i.fleur.
-- Les prix sont stockés en Ariary sous forme d'entiers, jamais en flottants.
CREATE EXTENSION IF NOT EXISTS citext;

CREATE SEQUENCE IF NOT EXISTS order_number_seq;

CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE TABLE admin_users (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  email citext NOT NULL UNIQUE,
  password_hash text NOT NULL,
  display_name text NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  last_login_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE admin_sessions (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  admin_user_id bigint NOT NULL REFERENCES admin_users(id) ON DELETE CASCADE,
  refresh_token_hash text NOT NULL UNIQUE,
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz,
  user_agent text,
  ip inet,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX admin_sessions_admin_idx ON admin_sessions (admin_user_id);
CREATE INDEX admin_sessions_active_idx ON admin_sessions (expires_at) WHERE revoked_at IS NULL;

CREATE TABLE categories (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  label_fr text NOT NULL,
  label_en text,
  description_fr text,
  description_en text,
  sort_order integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE products (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  category_id bigint NOT NULL REFERENCES categories(id) ON DELETE RESTRICT,
  slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  name_fr text NOT NULL,
  name_en text,
  description_fr text,
  description_en text,
  is_active boolean NOT NULL DEFAULT true,
  is_featured boolean NOT NULL DEFAULT false,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX products_category_idx ON products (category_id);
CREATE INDEX products_public_idx ON products (is_active, sort_order);

CREATE TABLE product_variants (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  product_id bigint NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  code text NOT NULL,
  label_fr text NOT NULL,
  label_en text,
  price_ariary integer NOT NULL CHECK (price_ariary >= 0),
  stock_quantity integer CHECK (stock_quantity IS NULL OR stock_quantity >= 0),
  is_active boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (product_id, code)
);

CREATE INDEX product_variants_product_idx ON product_variants (product_id);
CREATE INDEX product_variants_public_idx ON product_variants (is_active);

CREATE TABLE media (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  storage_path text NOT NULL UNIQUE,
  original_filename text,
  mime_type text NOT NULL,
  width integer CHECK (width IS NULL OR width > 0),
  height integer CHECK (height IS NULL OR height > 0),
  byte_size bigint CHECK (byte_size IS NULL OR byte_size >= 0),
  alt_fr text,
  alt_en text,
  caption_fr text,
  caption_en text,
  created_by bigint REFERENCES admin_users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE product_images (
  product_id bigint NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  media_id bigint NOT NULL REFERENCES media(id) ON DELETE RESTRICT,
  is_primary boolean NOT NULL DEFAULT false,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (product_id, media_id)
);

CREATE UNIQUE INDEX product_images_one_primary
  ON product_images (product_id)
  WHERE is_primary;

CREATE INDEX product_images_product_idx ON product_images (product_id, sort_order);

CREATE TABLE gallery_images (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  media_id bigint NOT NULL REFERENCES media(id) ON DELETE RESTRICT,
  placement text NOT NULL CHECK (placement IN ('hero', 'home_preview', 'gallery', 'about')),
  sort_order integer NOT NULL DEFAULT 0,
  is_published boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (media_id, placement)
);

CREATE INDEX gallery_images_public_idx ON gallery_images (placement, is_published, sort_order);

CREATE TABLE seasonal_products (
  season text NOT NULL CHECK (season IN ('printemps', 'ete', 'automne', 'hiver')),
  product_id bigint NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (season, product_id)
);

CREATE INDEX seasonal_products_season_idx ON seasonal_products (season, sort_order);

CREATE TABLE site_settings (
  id smallint PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  shop_name text NOT NULL,
  address text NOT NULL,
  hours_fr text,
  hours_en text,
  instagram text,
  facebook text,
  whatsapp_number text,
  currency char(3) NOT NULL DEFAULT 'MGA',
  vase_price_ariary integer NOT NULL DEFAULT 0 CHECK (vase_price_ariary >= 0),
  sur_mesure_min_ariary integer NOT NULL DEFAULT 0 CHECK (sur_mesure_min_ariary >= 0),
  pickup_free boolean NOT NULL DEFAULT true,
  default_locale text NOT NULL DEFAULT 'fr' CHECK (default_locale IN ('fr', 'en')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE faqs (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  question_fr text NOT NULL,
  question_en text,
  answer_fr text NOT NULL,
  answer_en text,
  sort_order integer NOT NULL DEFAULT 0,
  is_published boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX faqs_public_idx ON faqs (is_published, sort_order);

CREATE TABLE contact_event_types (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  label_fr text NOT NULL,
  label_en text,
  sort_order integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE contact_services (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  label_fr text NOT NULL,
  label_en text,
  sort_order integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE content_pages (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  title_fr text NOT NULL,
  title_en text,
  body_fr text NOT NULL,
  body_en text,
  is_published boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE delivery_zones (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  name_fr text NOT NULL,
  name_en text,
  fee_ariary integer CHECK (fee_ariary IS NULL OR fee_ariary >= 0),
  is_active boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE delivery_neighborhoods (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  zone_id bigint NOT NULL REFERENCES delivery_zones(id) ON DELETE CASCADE,
  name text NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (zone_id, name)
);

CREATE INDEX delivery_neighborhoods_zone_idx ON delivery_neighborhoods (zone_id, sort_order);

CREATE TABLE orders (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  order_number text NOT NULL UNIQUE,
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'confirmed', 'preparing', 'delivered', 'cancelled')),
  payment_status text NOT NULL DEFAULT 'pending'
    CHECK (payment_status IN ('pending', 'paid', 'failed', 'refunded')),
  payment_method text,
  payment_reference text,
  paid_at timestamptz,
  customer_first_name text NOT NULL,
  customer_last_name text NOT NULL,
  customer_email citext NOT NULL,
  customer_phone text NOT NULL,
  recipient_first_name text NOT NULL,
  recipient_last_name text NOT NULL,
  recipient_phone text NOT NULL,
  delivery_method text NOT NULL CHECK (delivery_method IN ('delivery', 'pickup')),
  delivery_zone_id bigint REFERENCES delivery_zones(id) ON DELETE SET NULL,
  delivery_neighborhood_id bigint REFERENCES delivery_neighborhoods(id) ON DELETE SET NULL,
  delivery_zone_name text,
  delivery_neighborhood_name text,
  delivery_address text,
  postal_code text,
  city text,
  note text,
  subtotal_ariary integer NOT NULL CHECK (subtotal_ariary >= 0),
  delivery_fee_ariary integer CHECK (delivery_fee_ariary IS NULL OR delivery_fee_ariary >= 0),
  total_ariary integer NOT NULL CHECK (total_ariary >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT orders_total_check
    CHECK (total_ariary = subtotal_ariary + COALESCE(delivery_fee_ariary, 0))
);

CREATE INDEX orders_status_idx ON orders (status, created_at DESC);
CREATE INDEX orders_created_idx ON orders (created_at DESC);
CREATE INDEX orders_customer_email_idx ON orders (customer_email);
CREATE INDEX orders_customer_phone_idx ON orders (customer_phone);
CREATE INDEX orders_zone_idx ON orders (delivery_zone_id);

CREATE TABLE order_items (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  order_id bigint NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id bigint REFERENCES products(id) ON DELETE SET NULL,
  variant_id bigint REFERENCES product_variants(id) ON DELETE SET NULL,
  product_name text NOT NULL,
  variant_label text NOT NULL,
  unit_price_ariary integer NOT NULL CHECK (unit_price_ariary >= 0),
  quantity integer NOT NULL CHECK (quantity > 0),
  line_total_ariary integer NOT NULL CHECK (line_total_ariary >= 0),
  image_path text,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT order_items_line_total_check
    CHECK (line_total_ariary = unit_price_ariary * quantity)
);

CREATE INDEX order_items_order_idx ON order_items (order_id);
CREATE INDEX order_items_product_idx ON order_items (product_id);

CREATE TABLE order_status_events (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  order_id bigint NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  status text NOT NULL
    CHECK (status IN ('pending', 'confirmed', 'preparing', 'delivered', 'cancelled')),
  note text,
  admin_user_id bigint REFERENCES admin_users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX order_status_events_order_idx ON order_status_events (order_id, created_at);

DO $$
DECLARE
  table_name text;
BEGIN
  FOREACH table_name IN ARRAY ARRAY[
    'admin_users',
    'categories',
    'products',
    'product_variants',
    'media',
    'gallery_images',
    'site_settings',
    'faqs',
    'contact_event_types',
    'contact_services',
    'content_pages',
    'delivery_zones',
    'delivery_neighborhoods',
    'orders'
  ]
  LOOP
    EXECUTE format(
      'CREATE TRIGGER %I BEFORE UPDATE ON %I FOR EACH ROW EXECUTE FUNCTION set_updated_at()',
      table_name || '_set_updated_at',
      table_name
    );
  END LOOP;
END;
$$;

INSERT INTO site_settings (id, shop_name, address)
VALUES (1, 'i.fleur', 'Antananarivo, Madagascar')
ON CONFLICT (id) DO NOTHING;
