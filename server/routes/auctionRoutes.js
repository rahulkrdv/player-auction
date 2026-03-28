const express = require("express");
const router = express.Router();
const auth = require("../middleware/auth");

const MIN_INCREMENT = 50000;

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

router.get("/live", async (req, res) => {
  const pool = req.app.get("db");

  try {
    const result = await pool.query(`
      SELECT
        a.id,
        a.player_id,
        a.current_price,
        a.status,
        a.highest_team_id,
        COALESCE(a.paused, false) AS paused,
        p.name,
        p.reg_no,
        p.branch,
        p.sport,
        p.role,
        p.base_price
      FROM auctions a
      JOIN players p ON p.id = a.player_id
      WHERE a.status = 'LIVE'
      ORDER BY a.id DESC
      LIMIT 1
    `);

    if (!result.rows.length) {
      return res.json(null);
    }

    res.json(result.rows[0]);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Could not fetch live auction" });
  }
});

router.post("/start", auth("admin"), async (req, res) => {
  const pool = req.app.get("db");
  const io = req.app.get("io");
  const { player_id } = req.body;

  try {
    const playerRes = await pool.query(
      "SELECT id, name, sport, base_price, is_sold FROM players WHERE id = $1",
      [player_id],
    );

    if (!playerRes.rows.length) {
      return res.status(404).json({ error: "Player not found" });
    }

    if (playerRes.rows[0].is_sold) {
      return res.status(400).json({ error: "Player already sold" });
    }

    const liveAuction = await pool.query(
      "SELECT 1 FROM auctions WHERE status = 'LIVE' LIMIT 1",
    );

    if (liveAuction.rows.length) {
      return res.status(400).json({ error: "Another auction is already live" });
    }

    const auctionRes = await pool.query(
      `INSERT INTO auctions (player_id, current_price, status, paused)
       VALUES ($1, $2, 'LIVE', false)
       RETURNING id, player_id, current_price, status, highest_team_id, paused`,
      [player_id, playerRes.rows[0].base_price],
    );

    io.emit("auction:start", {
      ...auctionRes.rows[0],
      name: playerRes.rows[0].name,
      sport: playerRes.rows[0].sport,
    });

    res.json({ message: "Auction started successfully", auction: auctionRes.rows[0] });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Could not start auction" });
  }
});

router.post("/bid", auth("team"), async (req, res) => {
  const pool = req.app.get("db");
  const io = req.app.get("io");
  const team_id = req.user.id;
  const { auction_id, bid_amount } = req.body;

  try {
    await ensureTeamPlayersTable(pool);
    await pool.query("BEGIN");

    const auctionRes = await pool.query(
      `SELECT a.*, p.sport AS player_sport
       FROM auctions a
       JOIN players p ON p.id = a.player_id
       WHERE a.id = $1
       FOR UPDATE`,
      [auction_id],
    );

    if (!auctionRes.rows.length) {
      throw new Error("Auction not found");
    }

    const auction = auctionRes.rows[0];

    if (auction.status !== "LIVE") {
      throw new Error("Auction is not live");
    }

    if (auction.paused) {
      throw new Error("Auction is paused");
    }

    if (Number(bid_amount) < Number(auction.current_price) + MIN_INCREMENT) {
      throw new Error(`Minimum increment is INR ${MIN_INCREMENT}`);
    }

    if (Number(auction.highest_team_id) === Number(team_id)) {
      throw new Error("Your team already has the highest bid");
    }

    const teamRes = await pool.query(
      `SELECT id, name, sport, COALESCE(total_budget, budget) AS total_budget
       FROM teams
       WHERE id = $1`,
      [team_id],
    );

    if (!teamRes.rows.length) {
      throw new Error("Team not found");
    }

    if (teamRes.rows[0].sport !== auction.player_sport) {
      throw new Error(`Only ${auction.player_sport} teams can bid on this player`);
    }

    const spentRes = await pool.query(
      `SELECT COALESCE(SUM(sold_price), 0) AS spent
       FROM team_players
       WHERE team_id = $1`,
      [team_id],
    );

    const totalBudget = Number(teamRes.rows[0].total_budget || 0);
    const spent = Number(spentRes.rows[0]?.spent || 0);
    const remaining = totalBudget - spent;

    if (Number(bid_amount) > remaining) {
      throw new Error("Insufficient budget");
    }

    await pool.query(
      `UPDATE auctions
       SET current_price = $1, highest_team_id = $2
       WHERE id = $3`,
      [Number(bid_amount), team_id, auction_id],
    );

    await pool.query("COMMIT");

    io.emit("auction:update", {
      auction_id,
      current_price: Number(bid_amount),
      team_id,
      team_name: teamRes.rows[0].name,
    });

    res.json({ message: "Bid accepted" });
  } catch (error) {
    await pool.query("ROLLBACK");
    res.status(400).json({ error: error.message });
  }
});

router.post("/end", auth("admin"), async (req, res) => {
  const pool = req.app.get("db");
  const io = req.app.get("io");
  const { auction_id } = req.body;

  try {
    await pool.query("BEGIN");
    await ensureTeamPlayersTable(pool);

    const auctionRes = await pool.query(
      `SELECT a.*, p.name
       FROM auctions a
       JOIN players p ON p.id = a.player_id
       WHERE a.id = $1
       FOR UPDATE`,
      [auction_id],
    );

    if (!auctionRes.rows.length) {
      throw new Error("Auction not found");
    }

    const auction = auctionRes.rows[0];

    if (auction.status !== "LIVE") {
      throw new Error("Auction is not live");
    }

    if (!auction.highest_team_id) {
      await pool.query(
        "UPDATE auctions SET status = 'UNSOLD', paused = false WHERE id = $1",
        [auction_id],
      );
      await pool.query("COMMIT");
      io.emit("auction:end", {
        auction_id,
        result: "UNSOLD",
        player_id: auction.player_id,
        player_name: auction.name,
      });
      return res.json({ message: "Player marked UNSOLD" });
    }

    await pool.query(
      "UPDATE players SET is_sold = true WHERE id = $1",
      [auction.player_id],
    );

    await pool.query(
      `UPDATE auctions
       SET status = 'FINISHED', paused = false
       WHERE id = $1`,
      [auction_id],
    );

    await pool.query(
      `INSERT INTO team_players (team_id, player_id, sold_price)
       VALUES ($1, $2, $3)
       ON CONFLICT (player_id)
       DO UPDATE SET
         team_id = EXCLUDED.team_id,
         sold_price = EXCLUDED.sold_price`,
      [auction.highest_team_id, auction.player_id, auction.current_price],
    );

    await pool.query("COMMIT");

    io.emit("auction:end", {
      auction_id,
      result: "SOLD",
      player_id: auction.player_id,
      player_name: auction.name,
      team_id: auction.highest_team_id,
      team_name: (
        await pool.query("SELECT name FROM teams WHERE id = $1", [auction.highest_team_id])
      ).rows[0]?.name,
      sold_price: Number(auction.current_price),
    });

    res.json({ message: "Player sold successfully" });
  } catch (error) {
    await pool.query("ROLLBACK");
    res.status(400).json({ error: error.message });
  }
});

router.post("/pause", auth("admin"), async (req, res) => {
  const pool = req.app.get("db");
  const io = req.app.get("io");
  const { auction_id } = req.body;

  try {
    await pool.query(
      "UPDATE auctions SET paused = true WHERE id = $1 AND status = 'LIVE'",
      [auction_id],
    );

    io.emit("auction:paused", { auction_id });
    res.json({ message: "Auction paused" });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Could not pause auction" });
  }
});

router.post("/resume", auth("admin"), async (req, res) => {
  const pool = req.app.get("db");
  const io = req.app.get("io");
  const { auction_id } = req.body;

  try {
    await pool.query(
      "UPDATE auctions SET paused = false WHERE id = $1 AND status = 'LIVE'",
      [auction_id],
    );

    io.emit("auction:resumed", { auction_id });
    res.json({ message: "Auction resumed" });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Could not resume auction" });
  }
});

router.post("/cancel", auth("admin"), async (req, res) => {
  const pool = req.app.get("db");
  const io = req.app.get("io");
  const { auction_id } = req.body;

  try {
    await pool.query(
      "UPDATE auctions SET status = 'CANCELLED', paused = false WHERE id = $1",
      [auction_id],
    );

    io.emit("auction:cancelled", { auction_id });
    res.json({ message: "Auction cancelled" });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Could not cancel auction" });
  }
});

module.exports = router;
