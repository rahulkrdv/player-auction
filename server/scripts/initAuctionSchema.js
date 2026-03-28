require("dotenv").config({ path: require("path").join(__dirname, "..", ".env") });
const pool = require("../db");
const { ensureAuctionSchema } = require("../schema");

async function initSchema() {
  try {
    await ensureAuctionSchema(pool);
    console.log("Auction database schema is ready.");
  } catch (error) {
    console.error("Schema initialization failed:", error.message);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}

initSchema();
