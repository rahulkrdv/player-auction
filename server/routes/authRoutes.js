const express = require("express");
const jwt = require("jsonwebtoken");
const bcrypt = require("bcryptjs");
const router = express.Router();

router.post("/admin/login", async (req, res) => {
  const { username, password } = req.body;
  const pool = req.app.get("db");

  const result = await pool.query(
    "SELECT * FROM admins WHERE username=$1",
    [username]
  );

  if (!result.rows.length) {
    return res.status(401).json({ error: "Invalid credentials" });
  }

  const admin = result.rows[0];
  const match = await bcrypt.compare(password, admin.password);

  if (!match) {
    return res.status(401).json({ error: "Invalid credentials" });
  }

  const token = jwt.sign(
    { id: admin.id, role: "admin" },
    process.env.JWT_SECRET,
    { expiresIn: "8h" }
  );

  res.json({ token, role: "admin" });
});

router.post("/team/login", async (req, res) => {
  const { username, password } = req.body;
  const pool = req.app.get("db");

  const result = await pool.query(
    "SELECT * FROM teams WHERE username=$1",
    [username]
  );

  if (!result.rows.length) {
    return res.status(401).json({ error: "Invalid credentials" });
  }

  const team = result.rows[0];
  const match = await bcrypt.compare(password, team.password);

  if (!match) {
    return res.status(401).json({ error: "Invalid credentials" });
  }

  const token = jwt.sign(
    { id: team.id, role: "team" },
    process.env.JWT_SECRET,
    { expiresIn: "8h" }
  );

  res.json({ token, role: "team", team_id: team.id });
});

router.post("/player/login", async (req, res) => {
  const { username, password } = req.body;
  const pool = req.app.get("db");

  const result = await pool.query(
    "SELECT * FROM player_accounts WHERE username = $1",
    [username],
  );

  if (!result.rows.length) {
    return res.status(401).json({ error: "Invalid credentials" });
  }

  const player = result.rows[0];
  const match = await bcrypt.compare(password, player.password);

  if (!match) {
    return res.status(401).json({ error: "Invalid credentials" });
  }

  const token = jwt.sign(
    { id: player.id, role: "player" },
    process.env.JWT_SECRET,
    { expiresIn: "8h" },
  );

  res.json({
    token,
    role: "player",
    player_account_id: player.id,
    player_name: player.name,
  });
});

module.exports = router;
