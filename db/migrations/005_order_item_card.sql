-- NOUVEAU : message de carte personnalisée attaché à une ligne de commande.
ALTER TABLE order_items
  ADD COLUMN card_message text;

ALTER TABLE order_items
  ADD CONSTRAINT order_items_card_message_check
    CHECK (card_message IS NULL OR char_length(card_message) <= 300);
