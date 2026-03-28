const express = require("express");
const bcrypt = require("bcryptjs");

const router = express.Router();

function normalizeSport(value) {
  const cleaned = String(value || "").trim().toLowerCase();
  if (cleaned === "cricket") return "Cricket";
  if (cleaned === "football") return "Football";
  if (cleaned === "volleyball" || cleaned === "vollyball") return "Volleyball";
  return value;
}

async function ensureTeamPlayersTable(pool) {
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
}

router.post("/add", async (req, res) => {
  const pool = req.app.get("db");
  const { team_code, name, sport, total_budget, username, password } = req.body;

  if (!team_code || !name || !sport || !total_budget || !username || !password) {
    return res.status(400).json({
      error: "team_code, name, sport, total_budget, username, and password are required",
    });
  }

  try {
    const normalizedSport = normalizeSport(sport);
    const hashedPassword = await bcrypt.hash(password, 10);

    const result = await pool.query(
      `INSERT INTO teams (team_code, name, sport, total_budget, username, password)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id, team_code, name, sport, total_budget, username`,
      [team_code, name, normalizedSport, Number(total_budget), username, hashedPassword],
    );

    res.status(201).json({
      message: "Team created successfully",
      team: result.rows[0],
    });
  } catch (error) {
    console.error(error);

    if (error.code === "23505") {
      return res.status(409).json({
        error: "Duplicate team code or username is not allowed",
      });
    }

    res.status(500).json({
      error: "Server error while creating team",
    });
  }
});

router.get("/all", async (req, res) => {
  const pool = req.app.get("db");

  try {
    await ensureTeamPlayersTable(pool);

    const result = await pool.query(`
      SELECT
        t.id,
        t.team_code,
        t.name,
        t.sport,
        t.username,
        COALESCE(t.total_budget, t.budget) AS total_budget,
        COALESCE(SUM(tp.sold_price), 0) AS spent
      FROM teams t
      LEFT JOIN team_players tp ON tp.team_id = t.id
      GROUP BY t.id, t.team_code, t.name, t.sport, t.username, t.total_budget, t.budget
      ORDER BY t.id DESC
    `);

    const teams = result.rows.map((team) => {
      const totalBudget = Number(team.total_budget || 0);
      const spent = Number(team.spent || 0);

      return {
        ...team,
        total_budget: totalBudget,
        budget: totalBudget,
        spent,
        remaining: totalBudget - spent,
      };
    });

    res.json({
      count: teams.length,
      teams,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({
      error: "Server error while fetching teams",
    });
  }
});

router.get("/:teamId/squad", async (req, res) => {
  const pool = req.app.get("db");
  const { teamId } = req.params;

  try {
    await ensureTeamPlayersTable(pool);

    const teamRes = await pool.query(
      `SELECT id, name, team_code, sport, COALESCE(total_budget, budget) AS total_budget
       FROM teams
       WHERE id = $1`,
      [teamId],
    );

    if (!teamRes.rows.length) {
      return res.status(404).json({ error: "Team not found" });
    }

    const team = teamRes.rows[0];

    const squadRes = await pool.query(
      `
      SELECT
        p.id,
        p.reg_no,
        p.name,
        p.role,
        p.state,
        tp.sold_price,
        tp.created_at
      FROM team_players tp
      JOIN players p ON p.id = tp.player_id
      WHERE tp.team_id = $1
      ORDER BY tp.created_at DESC
      `,
      [teamId],
    );

    const spentRes = await pool.query(
      `
      SELECT COALESCE(SUM(sold_price), 0) AS spent
      FROM team_players
      WHERE team_id = $1
      `,
      [teamId],
    );

    const totalBudget = Number(team.total_budget || 0);
    const spent = Number(spentRes.rows[0].spent || 0);

    res.json({
      team: {
        id: team.id,
        name: team.name,
        team_code: team.team_code,
        sport: team.sport,
        total_budget: totalBudget,
        spent,
        remaining: totalBudget - spent,
      },
      squad: squadRes.rows,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Server error fetching squad" });
  }
});

module.exports = router;
