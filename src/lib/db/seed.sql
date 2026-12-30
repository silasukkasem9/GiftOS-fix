-- GiftOS Seed Data
-- SYSTEM CONFIGURATION ONLY - no business records

-- Default roles
INSERT OR IGNORE INTO roles (name, display_name, permissions) VALUES
  ('owner', 'Owner', '["*"]'),
  ('manager', 'Manager', '["dashboard","pos","products","categories","inventory","wrapping","orders","customers","membership","employees","suppliers","finance","reports","devices","settings"]'),
  ('cashier', 'Cashier', '["dashboard","pos","orders","customers"]'),
  ('stock_clerk', 'Stock Clerk', '["dashboard","products","inventory","suppliers"]');

-- Default store settings
INSERT OR IGNORE INTO settings (key, value) VALUES
  ('store_name', '"GiftOS Store"'),
  ('currency', '"THB"'),
  ('currency_symbol', '"฿"'),
  ('timezone', '"Asia/Bangkok"'),
  ('language', '"th"'),
  ('tax_enabled', 'false'),
  ('tax_rate', '0'),
  ('tax_inclusive', 'false'),
  ('receipt_footer', '"Thank you for shopping with us!"'),
  ('receipt_show_logo', 'true'),
  ('low_stock_alert', 'true'),
  ('order_number_prefix', '"ORD"'),
  ('order_number_next', '1');
