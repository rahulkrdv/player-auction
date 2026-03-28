require("dotenv").config({ path: require("path").join(__dirname, ".env") });
const { Pool } = require("pg");

const pool = new Pool({
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  host: process.env.DB_HOST,
  port: process.env.DB_PORT,
  database: process.env.DB_NAME,
});

pool.connect()
  .then(() => console.log("Database Connected Successfully"))
  .catch((err) => console.error("DB Connection Error:", err));

module.exports = pool;
