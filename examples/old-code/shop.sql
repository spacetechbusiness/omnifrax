-- A shop's tables, in ordinary SQL.
CREATE TABLE products (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(80) NOT NULL UNIQUE,
  price DECIMAL(8, 2) NOT NULL,
  in_stock BOOLEAN DEFAULT TRUE,
  added_on DATE
);

CREATE TABLE orders (
  id INT AUTO_INCREMENT PRIMARY KEY,
  customer_name VARCHAR(100) NOT NULL,
  email VARCHAR(200),
  product_id INT REFERENCES products(id),
  quantity INT DEFAULT 1,
  status ENUM('new', 'packed', 'sent') DEFAULT 'new',
  UNIQUE (customer_name, product_id)
);

INSERT INTO products (name, price, in_stock, added_on) VALUES
  ('Tea', 120.50, TRUE, '2026-01-05'),
  ('Farmer''s rice', 60, FALSE, NULL);
