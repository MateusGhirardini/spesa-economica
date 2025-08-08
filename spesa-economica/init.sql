CREATE TABLE IF NOT EXISTS prodotti (
  id SERIAL PRIMARY KEY,
  nome VARCHAR(100) NOT NULL,
  marca VARCHAR(100),
  prezzo NUMERIC(10, 2) NOT NULL,
  foto TEXT,
  dettagli TEXT
);

CREATE TABLE IF NOT EXISTS utenti (
  id SERIAL PRIMARY KEY,
  email VARCHAR(100) UNIQUE NOT NULL,
  password TEXT NOT NULL,
  ruolo VARCHAR(50) DEFAULT 'user'
);

CREATE TABLE IF NOT EXISTS carrello (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL,
  prodotto_id INTEGER NOT NULL,
  quantita INTEGER NOT NULL DEFAULT 1,
  FOREIGN KEY (user_id) REFERENCES utenti(id),
  FOREIGN KEY (prodotto_id) REFERENCES prodotti(id)
);

CREATE TABLE IF NOT EXISTS ordini (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL,
  data_ordine TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  stato VARCHAR(50) DEFAULT 'in elaborazione',
  FOREIGN KEY (user_id) REFERENCES utenti(id)
);

CREATE TABLE IF NOT EXISTS ordini_prodotti (
  id SERIAL PRIMARY KEY,
  ordine_id INTEGER NOT NULL,
  prodotto_id INTEGER NOT NULL,
  quantita INTEGER NOT NULL,
  FOREIGN KEY (ordine_id) REFERENCES ordini(id),
  FOREIGN KEY (prodotto_id) REFERENCES prodotti(id)
);

