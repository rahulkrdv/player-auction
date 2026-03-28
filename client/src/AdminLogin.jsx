import { useState } from "react";
import API from "./api";

export default function AdminLogin({
  onLogin,
  themePreference,
  setThemePreference,
  initialPlayerRegistration,
  sportRoles,
  sports,
}) {
  const [mode, setMode] = useState("admin");
  const [playerScreen, setPlayerScreen] = useState("login");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [playerForm, setPlayerForm] = useState(initialPlayerRegistration);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(false);

  const login = async () => {
    setLoading(true);
    setError("");
    setNotice("");

    try {
      const endpoint =
        mode === "admin"
          ? "/auth/admin/login"
          : mode === "team"
            ? "/auth/team/login"
            : "/auth/player/login";

      const res = await API.post(endpoint, {
        username,
        password,
      });

      localStorage.setItem("token", res.data.token);
      localStorage.setItem("role", res.data.role);

      if (res.data.team_id) {
        localStorage.setItem("team_id", res.data.team_id);
      } else {
        localStorage.removeItem("team_id");
      }

      onLogin({
        role: res.data.role,
        teamId: res.data.team_id,
      });
    } catch {
      setError("Invalid credentials. Use the account created for this event.");
    } finally {
      setLoading(false);
    }
  };

  const updateParticipation = (index, field, value) => {
    setPlayerForm((current) => ({
      ...current,
      participations: current.participations.map((entry, entryIndex) => {
        if (entryIndex !== index) return entry;
        const nextEntry = { ...entry, [field]: value };
        if (field === "sport") {
          nextEntry.role = sportRoles[value][0];
        }
        return nextEntry;
      }),
    }));
  };

  const addParticipation = () => {
    setPlayerForm((current) => ({
      ...current,
      participations: [...current.participations, { sport: "Cricket", role: sportRoles.Cricket[0], base_price: "" }],
    }));
  };

  const removeParticipation = (index) => {
    setPlayerForm((current) => ({
      ...current,
      participations: current.participations.filter((_, entryIndex) => entryIndex !== index),
    }));
  };

  const registerPlayer = async () => {
    setLoading(true);
    setError("");
    setNotice("");

    try {
      const res = await API.post("/player/self-register", {
        ...playerForm,
        participations: playerForm.participations.map((entry) => ({
          ...entry,
          base_price: Number(entry.base_price),
        })),
      });

      setNotice(res.data.message || "Player account created.");
      setPlayerScreen("login");
      setUsername(playerForm.username);
      setPassword(playerForm.password);
      setPlayerForm(initialPlayerRegistration);
    } catch (err) {
      setError(err.response?.data?.error || "Could not create player account.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="login-shell login-shell-redesign">
      <section className="login-stage">
        <div className="login-showcase">
          <p className="eyebrow">Campus Auction Studio</p>
          <h1>Run the auction desk, let teams bid live, and let players register themselves.</h1>
          <p>
            One login surface now supports admins, teams, and players. Players can join more than one sport and track whether they are live, sold, or still waiting.
          </p>

          <div className="showcase-grid">
            <article>
              <strong>Player self-registration</strong>
              <span>Create one profile and enter multiple sports for the same event.</span>
            </article>
            <article>
              <strong>Live player tracking</strong>
              <span>Players can see current bidding and sold team updates from their own page.</span>
            </article>
            <article>
              <strong>Same auction flow</strong>
              <span>Admins and teams keep using the same auction controls you already have.</span>
            </article>
          </div>
        </div>

        <div className="login-card login-card-redesign">
          <div className="theme-switch login-theme-switch" role="tablist" aria-label="Theme switch">
            <button className={themePreference === "light" ? "theme-active" : ""} onClick={() => setThemePreference("light")}>Light</button>
            <button className={themePreference === "dark" ? "theme-active" : ""} onClick={() => setThemePreference("dark")}>Dark</button>
            <button className={themePreference === "system" ? "theme-active" : ""} onClick={() => setThemePreference("system")}>System</button>
          </div>

          <div className="mode-switch">
            <button className={mode === "admin" ? "mode-active" : ""} onClick={() => setMode("admin")}>Admin</button>
            <button className={mode === "team" ? "mode-active" : ""} onClick={() => setMode("team")}>Team</button>
            <button className={mode === "player" ? "mode-active" : ""} onClick={() => setMode("player")}>Player</button>
          </div>

          {mode === "player" ? (
            <div className="mode-switch">
              <button className={playerScreen === "login" ? "mode-active" : ""} onClick={() => setPlayerScreen("login")}>Login</button>
              <button className={playerScreen === "register" ? "mode-active" : ""} onClick={() => setPlayerScreen("register")}>Register</button>
            </div>
          ) : null}

          <div className="login-title">
            <span>
              {mode === "admin"
                ? "Auction control room"
                : mode === "team"
                  ? "Team bidding desk"
                  : playerScreen === "register"
                    ? "Player registration"
                    : "Player profile login"}
            </span>
            <h2>
              {mode === "admin"
                ? "Manage the floor"
                : mode === "team"
                  ? "Join the live bidding"
                  : playerScreen === "register"
                    ? "Create your player profile"
                    : "Open your player page"}
            </h2>
          </div>

          {error ? <div className="banner banner-error">{error}</div> : null}
          {notice ? <div className="banner banner-info">{notice}</div> : null}

          {mode !== "player" || playerScreen === "login" ? (
            <>
              <label htmlFor="username">Username</label>
              <input
                id="username"
                placeholder={mode === "admin" ? "Admin username" : mode === "team" ? "Team username" : "Player username"}
                value={username}
                onChange={(event) => setUsername(event.target.value)}
              />

              <label htmlFor="password">Password</label>
              <input
                id="password"
                type="password"
                placeholder="Password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />

              <button className="primary-button login-button" onClick={login} disabled={loading}>
                {loading ? "Signing in..." : mode === "admin" ? "Enter Admin Desk" : mode === "team" ? "Enter Team Desk" : "Open Player Profile"}
              </button>
            </>
          ) : (
            <div className="player-registration-stack">
              <label htmlFor="player-name">Player name</label>
              <input id="player-name" value={playerForm.name} onChange={(event) => setPlayerForm((current) => ({ ...current, name: event.target.value }))} placeholder="Enter full name" />

              <label htmlFor="player-reg">Registration number</label>
              <input id="player-reg" value={playerForm.reg_no} onChange={(event) => setPlayerForm((current) => ({ ...current, reg_no: event.target.value }))} placeholder="College registration number" />

              <label htmlFor="player-username">Username</label>
              <input id="player-username" value={playerForm.username} onChange={(event) => setPlayerForm((current) => ({ ...current, username: event.target.value }))} placeholder="Choose login username" />

              <label htmlFor="player-password">Password</label>
              <input id="player-password" type="password" value={playerForm.password} onChange={(event) => setPlayerForm((current) => ({ ...current, password: event.target.value }))} placeholder="Minimum 8 characters" />

              <label htmlFor="player-mobile">Mobile number</label>
              <input id="player-mobile" value={playerForm.mobile_no} onChange={(event) => setPlayerForm((current) => ({ ...current, mobile_no: event.target.value }))} placeholder="10-digit mobile number" />

              <label htmlFor="player-email">Email ID</label>
              <input id="player-email" type="email" value={playerForm.email} onChange={(event) => setPlayerForm((current) => ({ ...current, email: event.target.value }))} placeholder="student@email.com" />

              <label htmlFor="player-branch">Branch</label>
              <input id="player-branch" value={playerForm.branch} onChange={(event) => setPlayerForm((current) => ({ ...current, branch: event.target.value }))} placeholder="CSE / ECE / Mechanical" />

              <div className="registration-entry-list">
                {playerForm.participations.map((entry, index) => (
                  <div key={`${entry.sport}-${index}`} className="registration-entry-card">
                    <div className="registration-entry-head">
                      <strong>Sport Entry {index + 1}</strong>
                      {playerForm.participations.length > 1 ? <button className="ghost-button" onClick={() => removeParticipation(index)}>Remove</button> : null}
                    </div>
                    <label>Sport</label>
                    <select value={entry.sport} onChange={(event) => updateParticipation(index, "sport", event.target.value)}>
                      {sports.map((sport) => <option key={sport} value={sport}>{sport}</option>)}
                    </select>
                    <label>Player type</label>
                    <select value={entry.role} onChange={(event) => updateParticipation(index, "role", event.target.value)}>
                      {sportRoles[entry.sport].map((roleOption) => <option key={roleOption} value={roleOption}>{roleOption}</option>)}
                    </select>
                    <label>Base price</label>
                    <input type="number" value={entry.base_price} onChange={(event) => updateParticipation(index, "base_price", event.target.value)} placeholder="Enter base price" />
                  </div>
                ))}
              </div>

              <button className="secondary-button" onClick={addParticipation}>Add Another Sport</button>
              <button className="primary-button login-button" onClick={registerPlayer} disabled={loading}>
                {loading ? "Creating..." : "Create Player Account"}
              </button>
            </div>
          )}

          <p className="login-note">
            Use different browser windows when you want admin, team, and player sessions open at the same time.
          </p>
        </div>
      </section>
    </main>
  );
}
