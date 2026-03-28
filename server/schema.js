async function ensureAuctionSchema(pool) {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS admins (
      id SERIAL PRIMARY KEY,
      username VARCHAR(100) UNIQUE NOT NULL,
      password TEXT NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS teams (
      id SERIAL PRIMARY KEY,
      team_code VARCHAR(50) UNIQUE NOT NULL,
      name VARCHAR(150) NOT NULL,
      sport VARCHAR(100) NOT NULL,
      total_budget NUMERIC DEFAULT 0,
      budget NUMERIC DEFAULT 0,
      username VARCHAR(100) UNIQUE,
      password TEXT,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS player_accounts (
      id SERIAL PRIMARY KEY,
      reg_no VARCHAR(50) UNIQUE NOT NULL,
      username VARCHAR(100) UNIQUE NOT NULL,
      name VARCHAR(150) NOT NULL,
      mobile_no VARCHAR(20) NOT NULL,
      email VARCHAR(150) UNIQUE NOT NULL,
      branch VARCHAR(120) NOT NULL,
      password TEXT NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS players (
      id SERIAL PRIMARY KEY,
      account_id INTEGER REFERENCES player_accounts(id) ON DELETE SET NULL,
      reg_no VARCHAR(50) NOT NULL,
      name VARCHAR(150) NOT NULL,
      mobile_no VARCHAR(20),
      email VARCHAR(150),
      branch VARCHAR(120),
      sport VARCHAR(100) NOT NULL,
      role VARCHAR(100) NOT NULL,
      base_price NUMERIC NOT NULL,
      state VARCHAR(100) NOT NULL,
      is_sold BOOLEAN DEFAULT false,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS auctions (
      id SERIAL PRIMARY KEY,
      player_id INTEGER NOT NULL REFERENCES players(id) ON DELETE CASCADE,
      current_price NUMERIC NOT NULL,
      highest_team_id INTEGER REFERENCES teams(id) ON DELETE SET NULL,
      status VARCHAR(30) NOT NULL DEFAULT 'LIVE',
      paused BOOLEAN DEFAULT false,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS team_players (
      id SERIAL PRIMARY KEY,
      team_id INTEGER NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
      player_id INTEGER NOT NULL REFERENCES players(id) ON DELETE CASCADE,
      sold_price NUMERIC NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      UNIQUE (player_id)
    )
  `);

  await pool.query(`
    ALTER TABLE teams
    ADD COLUMN IF NOT EXISTS username VARCHAR(100)
  `);

  await pool.query(`
    ALTER TABLE teams
    ADD COLUMN IF NOT EXISTS password TEXT
  `);

  await pool.query(`
    ALTER TABLE teams
    ADD COLUMN IF NOT EXISTS total_budget NUMERIC DEFAULT 0
  `);

  await pool.query(`
    ALTER TABLE teams
    ADD COLUMN IF NOT EXISTS budget NUMERIC DEFAULT 0
  `);

  await pool.query(`
    ALTER TABLE players
    ADD COLUMN IF NOT EXISTS account_id INTEGER REFERENCES player_accounts(id) ON DELETE SET NULL
  `);

  await pool.query(`
    ALTER TABLE players
    ADD COLUMN IF NOT EXISTS is_sold BOOLEAN DEFAULT false
  `);

  await pool.query(`
    ALTER TABLE players
    ADD COLUMN IF NOT EXISTS mobile_no VARCHAR(20)
  `);

  await pool.query(`
    ALTER TABLE players
    ADD COLUMN IF NOT EXISTS email VARCHAR(150)
  `);

  await pool.query(`
    ALTER TABLE players
    ADD COLUMN IF NOT EXISTS branch VARCHAR(120)
  `);

  await pool.query(`
    ALTER TABLE player_accounts
    ADD COLUMN IF NOT EXISTS username VARCHAR(100)
  `);

  await pool.query(`
    ALTER TABLE player_accounts
    ADD COLUMN IF NOT EXISTS mobile_no VARCHAR(20)
  `);

  await pool.query(`
    ALTER TABLE player_accounts
    ADD COLUMN IF NOT EXISTS email VARCHAR(150)
  `);

  await pool.query(`
    ALTER TABLE player_accounts
    ADD COLUMN IF NOT EXISTS branch VARCHAR(120)
  `);

  await pool.query(`
    ALTER TABLE player_accounts
    ADD COLUMN IF NOT EXISTS password TEXT
  `);

  await pool.query(`
    ALTER TABLE auctions
    ADD COLUMN IF NOT EXISTS highest_team_id INTEGER REFERENCES teams(id) ON DELETE SET NULL
  `);

  await pool.query(`
    ALTER TABLE auctions
    ADD COLUMN IF NOT EXISTS paused BOOLEAN DEFAULT false
  `);

  await pool.query(`
    UPDATE teams
    SET total_budget = COALESCE(total_budget, budget, 0),
        budget = COALESCE(total_budget, budget, 0)
  `);

  await pool.query(`
    ALTER TABLE players
    DROP CONSTRAINT IF EXISTS players_reg_no_key
  `);

  await pool.query(`
    CREATE UNIQUE INDEX IF NOT EXISTS teams_username_unique_idx
    ON teams (username)
    WHERE username IS NOT NULL
  `);

  await pool.query(`
    CREATE UNIQUE INDEX IF NOT EXISTS players_reg_no_sport_unique_idx
    ON players (reg_no, sport)
  `);

  await pool.query(`
    CREATE UNIQUE INDEX IF NOT EXISTS player_accounts_username_unique_idx
    ON player_accounts (username)
    WHERE username IS NOT NULL
  `);

  await pool.query(`
    CREATE UNIQUE INDEX IF NOT EXISTS player_accounts_email_unique_idx
    ON player_accounts (email)
    WHERE email IS NOT NULL
  `);
}

module.exports = { ensureAuctionSchema };
