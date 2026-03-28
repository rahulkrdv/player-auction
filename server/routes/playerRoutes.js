const express = require("express");
const bcrypt = require("bcryptjs");
const auth = require("../middleware/auth");

const router = express.Router();

function normalizeSport(value) {
  const cleaned = String(value || "").trim().toLowerCase();
  if (cleaned === "cricket") return "Cricket";
  if (cleaned === "football") return "Football";
  if (cleaned === "volleyball" || cleaned === "vollyball") return "Volleyball";
  return value;
}

function normalizeParticipations(participations = []) {
  return participations
    .map((entry) => ({
      sport: normalizeSport(entry?.sport),
      role: String(entry?.role || "").trim(),
      base_price: Number(entry?.base_price || 0),
    }))
    .filter((entry) => entry.sport && entry.role && entry.base_price > 0);
}

router.post("/add", async (req, res) => {
  const pool = req.app.get("db");
  const { reg_no, name, mobile_no, email, branch, sport, role, base_price, state } = req.body;

  if (!reg_no || !name || !mobile_no || !email || !branch || !sport || !role || !base_price || !state) {
    return res.status(400).json({
      error: "reg_no, name, mobile_no, email, branch, sport, role, base_price, and state are required",
    });
  }

  try {
    const normalizedSport = normalizeSport(sport);
    const result = await pool.query(
      `INSERT INTO players (reg_no, name, mobile_no, email, branch, sport, role, base_price, state)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       RETURNING *`,
      [reg_no, name, mobile_no, email, branch, normalizedSport, role, Number(base_price), state],
    );

    res.status(201).json({
      message: "Player registered successfully",
      player: result.rows[0],
    });
  } catch (error) {
    console.error(error);

    if (error.code === "23505") {
      return res.status(409).json({
        error: "Duplicate registration number for this sport. Player already exists.",
      });
    }

    res.status(500).json({
      error: "Server error while adding player",
    });
  }
});

router.post("/self-register", async (req, res) => {
  const pool = req.app.get("db");
  const {
    reg_no,
    username,
    password,
    name,
    mobile_no,
    email,
    branch,
    participations,
  } = req.body;

  const normalizedParticipations = normalizeParticipations(participations);

  if (!reg_no || !username || !password || !name || !mobile_no || !email || !branch || !normalizedParticipations.length) {
    return res.status(400).json({
      error: "reg_no, username, password, name, mobile_no, email, branch, and at least one sport entry are required",
    });
  }

  if (password.length < 8) {
    return res.status(400).json({ error: "Password must be at least 8 characters long" });
  }

  try {
    await pool.query("BEGIN");
    let account;
    const existingAccountRes = await pool.query(
      `SELECT id, reg_no, username, name, mobile_no, email, branch, created_at
       FROM player_accounts
       WHERE reg_no = $1 OR username = $2 OR email = $3
       LIMIT 1`,
      [reg_no, username, email],
    );

    if (existingAccountRes.rows.length) {
      account = existingAccountRes.rows[0];

      if (account.reg_no !== reg_no || account.username !== username || account.email !== email) {
        throw new Error("Registration number, username, or email already belongs to another player account");
      }
    } else {
      const hashedPassword = await bcrypt.hash(password, 10);

      const accountRes = await pool.query(
        `INSERT INTO player_accounts (reg_no, username, name, mobile_no, email, branch, password)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         RETURNING id, reg_no, username, name, mobile_no, email, branch, created_at`,
        [reg_no, username, name, mobile_no, email, branch, hashedPassword],
      );

      account = accountRes.rows[0];
    }

    const createdEntries = [];

    for (const entry of normalizedParticipations) {
      const existingEntryRes = await pool.query(
        `SELECT id
         FROM players
         WHERE reg_no = $1 AND sport = $2
         LIMIT 1`,
        [reg_no, entry.sport],
      );

      if (existingEntryRes.rows.length) {
        continue;
      }

      const playerRes = await pool.query(
        `INSERT INTO players (account_id, reg_no, name, mobile_no, email, branch, sport, role, base_price, state)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'Available')
         RETURNING id, reg_no, name, mobile_no, email, branch, sport, role, base_price, state, created_at`,
        [
          account.id,
          reg_no,
          name,
          mobile_no,
          email,
          branch,
          entry.sport,
          entry.role,
          entry.base_price,
        ],
      );

      createdEntries.push(playerRes.rows[0]);
    }

    if (!createdEntries.length) {
      throw new Error("This player is already registered in the selected sport entries");
    }

    await pool.query("COMMIT");

    res.status(201).json({
      message: "Player account created successfully",
      account,
      entries: createdEntries,
    });
  } catch (error) {
    await pool.query("ROLLBACK");
    console.error(error);

    if (error.code === "23505") {
      return res.status(409).json({
        error: "Registration number, username, email, or selected sport entry already exists",
      });
    }

    res.status(500).json({
      error: "Server error while creating player account",
    });
  }
});

router.get("/me", auth("player"), async (req, res) => {
  const pool = req.app.get("db");

  try {
    const accountRes = await pool.query(
      `SELECT id, reg_no, username, name, mobile_no, email, branch, created_at
       FROM player_accounts
       WHERE id = $1`,
      [req.user.id],
    );

    if (!accountRes.rows.length) {
      return res.status(404).json({ error: "Player account not found" });
    }

    const entriesRes = await pool.query(
      `
      SELECT
        p.id,
        p.reg_no,
        p.name,
        p.mobile_no,
        p.email,
        p.branch,
        p.sport,
        p.role,
        p.base_price,
        p.state,
        COALESCE(p.is_sold, false) AS is_sold,
        p.created_at,
        tp.sold_price,
        sold_team.name AS sold_to_team,
        a.id AS live_auction_id,
        a.current_price AS live_current_price,
        COALESCE(a.paused, false) AS live_paused,
        lead_team.name AS highest_bidder
      FROM players p
      LEFT JOIN team_players tp ON tp.player_id = p.id
      LEFT JOIN teams sold_team ON sold_team.id = tp.team_id
      LEFT JOIN auctions a ON a.player_id = p.id AND a.status = 'LIVE'
      LEFT JOIN teams lead_team ON lead_team.id = a.highest_team_id
      WHERE p.account_id = $1
      ORDER BY p.created_at DESC, p.id DESC
      `,
      [req.user.id],
    );

    res.json({
      account: accountRes.rows[0],
      entries: entriesRes.rows.map((entry) => ({
        ...entry,
        status_label: entry.is_sold
          ? "Sold"
          : entry.live_auction_id
            ? entry.live_paused
              ? "Auction paused"
              : "Live in auction"
            : entry.state || "Available",
      })),
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Server error while fetching player profile" });
  }
});

router.get("/all", async (req, res) => {
  const pool = req.app.get("db");

  try {
    const result = await pool.query(`
      SELECT
        p.id,
        p.account_id,
        p.reg_no,
        p.name,
        p.mobile_no,
        p.email,
        p.branch,
        p.sport,
        p.role,
        p.base_price,
        p.state,
        COALESCE(p.is_sold, false) AS is_sold,
        p.created_at,
        tp.sold_price,
        t.name AS sold_to_team
      FROM players p
      LEFT JOIN team_players tp ON tp.player_id = p.id
      LEFT JOIN teams t ON t.id = tp.team_id
      ORDER BY p.id DESC
    `);

    res.json({
      count: result.rows.length,
      players: result.rows,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Server error while fetching players" });
  }
});

module.exports = router;
