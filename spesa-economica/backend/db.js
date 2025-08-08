const { Pool } = require('pg');

const pool = new Pool({
  user: 'user',
  host: 'db',        // il nome del servizio nel docker-compose
  database: 'spesa_economica',
  password: 'pass', // metti la password corretta
  port: 5432,
});

module.exports = {
  query: (text, params) => pool.query(text, params),
};

