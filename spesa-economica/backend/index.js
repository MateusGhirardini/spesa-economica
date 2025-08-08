const express = require('express');
const db = require('./db');

const app = express();
const port = 8000;

app.use(express.json());

app.get('/prodotti', async (req, res) => {
  try {
    const result = await db.query('SELECT * FROM prodotti');
    res.json(result.rows);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Errore nel recupero prodotti' });
  }
});

app.post('/prodotti', async (req, res) => {
  const { nome, marca, prezzo, foto, dettagli } = req.body;

  // Validazione base
  if (!nome || !prezzo) {
    return res.status(400).json({ error: 'Nome e prezzo sono obbligatori' });
  }

  try {
    const result = await db.query(
      'INSERT INTO prodotti (nome, marca, prezzo, foto, dettagli) VALUES ($1, $2, $3, $4, $5) RETURNING *',
      [nome, marca, prezzo, foto, dettagli]
    );
    res.status(201).json(result.rows[0]);
  } catch (error) {
    console.error('Errore nell\'inserimento:', error.message);
    res.status(500).json({ error: 'Errore nell\'inserimento del prodotto' });
  }
});

const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const SECRET_KEY = 'tua_chiave_super_segreta'; // cambia questa chiave
////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
// Registrazione
app.post('/register', async (req, res) => {
  const { email, password, ruolo } = req.body;

  if (!email || !password) {
    return res.status(400).json({ error: 'Email e password sono obbligatorie' });
  }

  try {
    const hashedPassword = await bcrypt.hash(password, 10);
    const result = await db.query(
      'INSERT INTO utenti (email, password, ruolo) VALUES ($1, $2, $3) RETURNING id, email, ruolo',
      [email, hashedPassword, ruolo || 'user']
    );
    res.status(201).json(result.rows[0]);
  } catch (error) {
    console.error('Errore nella registrazione:', error.message);
    res.status(500).json({ error: 'Errore nella registrazione' });
  }
});

// Login
app.post('/login', async (req, res) => {
  const { email, password } = req.body;

  try {
    const result = await db.query('SELECT * FROM utenti WHERE email = $1', [email]);
    const user = result.rows[0];

    if (!user || !(await bcrypt.compare(password, user.password))) {
      return res.status(401).json({ error: 'Credenziali non valide' });
    }

    const token = jwt.sign(
      { id: user.id, email: user.email, ruolo: user.ruolo },
      SECRET_KEY,
      { expiresIn: '2h' }
    );

    res.json({ token });
  } catch (error) {
    console.error('Errore nel login:', error.message);
    res.status(500).json({ error: 'Errore nel login' });
  }
});

function authMiddleware(req, res, next) {
  const token = req.headers.authorization?.split(' ')[1]; // Bearer <token>

  if (!token) return res.status(401).json({ error: 'Token mancante' });

  try {
    const decoded = jwt.verify(token, SECRET_KEY);
    req.user = decoded;
    next();
  } catch {
    return res.status(403).json({ error: 'Token non valido' });
  }
}

app.get('/me', authMiddleware, (req, res) => {
  res.json({ user: req.user });
});

/////////////////////////////////////////////////////////////

function authenticateToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];
  if (!token) return res.status(401).json({ error: 'Token mancante' });

  jwt.verify(token, SECRET_KEY, (err, user) => {
    if (err) return res.status(403).json({ error: 'Token non valido' });
    req.user = user;
    next();
  });
}


app.post('/carrello', authenticateToken, async (req, res) => {
  const userId = req.user.id;
  const { prodotto_id, quantita } = req.body;

  if (!prodotto_id || !quantita) {
    return res.status(400).json({ error: 'prodotto_id e quantita sono obbligatori' });
  }

  try {
    // Controlla se prodotto già nel carrello
    const existing = await db.query(
      'SELECT * FROM carrello WHERE user_id = $1 AND prodotto_id = $2',
      [userId, prodotto_id]
    );

    if (existing.rows.length > 0) {
      // Aggiorna quantità
      await db.query(
        'UPDATE carrello SET quantita = quantita + $1 WHERE user_id = $2 AND prodotto_id = $3',
        [quantita, userId, prodotto_id]
      );
    } else {
      // Inserisci nuovo prodotto nel carrello
      await db.query(
        'INSERT INTO carrello (user_id, prodotto_id, quantita) VALUES ($1, $2, $3)',
        [userId, prodotto_id, quantita]
      );
    }

    res.json({ message: 'Prodotto aggiunto al carrello' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Errore nell\'aggiunta al carrello' });
  }
});

app.get('/carrello', authenticateToken, async (req, res) => {
  const userId = req.user.id;

  try {
    const result = await db.query(`
      SELECT c.id, p.nome, p.marca, p.foto, c.quantita
      FROM carrello c
      JOIN prodotti p ON c.prodotto_id = p.id
      WHERE c.user_id = $1
    `, [userId]);

    res.json(result.rows);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Errore nel recupero del carrello' });
  }
});

app.delete('/carrello/:id', authenticateToken, async (req, res) => {
  const userId = req.user.id;
  const carrelloId = req.params.id;

  try {
    await db.query('DELETE FROM carrello WHERE id = $1 AND user_id = $2', [carrelloId, userId]);
    res.json({ message: 'Prodotto rimosso dal carrello' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Errore nella rimozione dal carrello' });
  }
});

app.post('/ordini', authenticateToken, async (req, res) => {
  const userId = req.user.id;

  try {
    // Prendi prodotti dal carrello
    const carrello = await db.query('SELECT * FROM carrello WHERE user_id = $1', [userId]);
    if (carrello.rows.length === 0) {
      return res.status(400).json({ error: 'Carrello vuoto' });
    }

    // Crea ordine
    const ordineResult = await db.query(
      'INSERT INTO ordini (user_id) VALUES ($1) RETURNING id',
      [userId]
    );

    const ordineId = ordineResult.rows[0].id;

    // Inserisci prodotti nell'ordine
    for (const item of carrello.rows) {
      await db.query(
        'INSERT INTO ordini_prodotti (ordine_id, prodotto_id, quantita) VALUES ($1, $2, $3)',
        [ordineId, item.prodotto_id, item.quantita]
      );
    }

    // Pulisci carrello
    await db.query('DELETE FROM carrello WHERE user_id = $1', [userId]);

    res.json({ message: 'Ordine creato', ordine_id: ordineId });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Errore nella creazione dell\'ordine' });
  }
});


/////////////////////////////////////////////////////////////

app.listen(port, () => {
  console.log(`Backend server listening on port ${port}`);
});

