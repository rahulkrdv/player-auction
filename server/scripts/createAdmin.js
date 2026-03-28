require("dotenv").config({ path: require("path").join(__dirname, "..", ".env") });
const bcrypt = require("bcryptjs");
const readline = require("readline");
const pool = require("../db");

function ask(question, rl) {
  return new Promise((resolve) => {
    rl.question(question, (answer) => resolve(answer.trim()));
  });
}

async function ensureAdminsTable() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS admins (
      id SERIAL PRIMARY KEY,
      username VARCHAR(100) UNIQUE NOT NULL,
      password TEXT NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);
}

async function createAdmin() {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  try {
    await ensureAdminsTable();

    const username = await ask("Enter admin username: ", rl);
    const password = await ask("Enter admin password: ", rl);

    if (!username || !password) {
      throw new Error("Username and password are required.");
    }

    if (password.length < 8) {
      throw new Error("Password must be at least 8 characters long.");
    }

    const existing = await pool.query(
      "SELECT id FROM admins WHERE username = $1",
      [username],
    );

    if (existing.rows.length) {
      throw new Error("That admin username already exists.");
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    await pool.query(
      "INSERT INTO admins (username, password) VALUES ($1, $2)",
      [username, hashedPassword],
    );

    console.log(`Admin "${username}" created successfully.`);
  } catch (error) {
    console.error("Admin creation failed:", error.message);
    process.exitCode = 1;
  } finally {
    rl.close();
    await pool.end();
  }
}

createAdmin();
