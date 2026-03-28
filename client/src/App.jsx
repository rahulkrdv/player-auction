import { useEffect, useMemo, useState } from "react";
import API from "./api";
import socket from "./socket";
import AdminLogin from "./AdminLogin";
import "./App.css";

const BID_INCREMENT = 50000;
const SPORTS = ["Cricket", "Football", "Volleyball"];
const SPORT_ROLES = {
  Cricket: ["Batsman", "Bowler", "All-Rounder", "Wicketkeeper"],
  Football: ["Striker", "Midfielder", "Defender", "Goalkeeper"],
  Volleyball: ["Setter", "Outside Hitter", "Middle Blocker", "Libero"],
};

const initialTeamForm = {
  team_code: "",
  name: "",
  sport: "Cricket",
  total_budget: "",
  username: "",
  password: "",
};

const initialPlayerRegistration = {
  reg_no: "",
  username: "",
  password: "",
  name: "",
  mobile_no: "",
  email: "",
  branch: "",
  participations: [{ sport: "Cricket", role: "Batsman", base_price: "" }],
};

const money = (value) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(Number(value || 0));

const prettyDate = new Intl.DateTimeFormat("en-IN", { day: "2-digit", month: "short", year: "numeric" }).format(new Date());

const teamBudgetValue = (team) => Number(team.remaining ?? team.budget ?? team.total_budget ?? 0);
const teamSpentValue = (team) => {
  if (team.spent !== undefined) return Number(team.spent || 0);
  if (team.remaining !== undefined && (team.budget ?? team.total_budget) !== undefined) {
    return Number(team.budget ?? team.total_budget) - Number(team.remaining);
  }
  return 0;
};
const teamSpendRatio = (team) => {
  const total = Number(team.budget ?? team.total_budget ?? 0);
  return total ? Math.min(100, Math.round((teamSpentValue(team) / total) * 100)) : 0;
};
const teamNameFromAuction = (teams, auction) =>
  !auction?.highest_team_id ? "No bids yet" : teams.find((t) => Number(t.id) === Number(auction.highest_team_id))?.name || "Team confirmed";

const sidebarItems = [
  { id: "overview", label: "Overview" },
  { id: "auction", label: "Auction" },
  { id: "teams", label: "Teams" },
  { id: "players", label: "Players" },
  { id: "registration", label: "Registration" },
];

function Icon({ name, className = "" }) {
  const icons = {
    overview: (
      <path d="M4 12h7V4H4zm9 8h7v-5h-7zm0-7h7V4h-7zM4 20h7v-6H4z" />
    ),
    auction: (
      <path d="M14 3l7 7-2 2-2-2-4 4 2 2-2 2-7-7 2-2 2 2 4-4-2-2zM3 21l6-1-5-5-1 6z" />
    ),
    teams: (
      <path d="M16 11c1.66 0 2.99-1.57 2.99-3.5S17.66 4 16 4s-3 1.57-3 3.5 1.34 3.5 3 3.5zm-8 0c1.66 0 2.99-1.57 2.99-3.5S9.66 4 8 4 5 5.57 5 7.5 6.34 11 8 11zm0 2c-2.33 0-7 1.17-7 3.5V20h14v-3.5C15 14.17 10.33 13 8 13zm8 0c-.29 0-.62.02-.97.05 1.16.84 1.97 1.96 1.97 3.45V20h6v-3.5c0-2.33-4.67-3.5-7-3.5z" />
    ),
    players: (
      <path d="M12 12c2.21 0 4-2.24 4-5s-1.79-5-4-5-4 2.24-4 5 1.79 5 4 5zm0 2c-3.31 0-10 1.79-10 5v3h20v-3c0-3.21-6.69-5-10-5z" />
    ),
    registration: (
      <path d="M19 3H5c-1.1 0-2 .9-2 2v14a2 2 0 002 2h14a2 2 0 002-2V5c0-1.1-.9-2-2-2zm-1 10h-4v4h-2v-4H8v-2h4V7h2v4h4v2z" />
    ),
    role: (
      <path d="M12 12c2.76 0 5-2.46 5-5.5S14.76 1 12 1 7 3.46 7 6.5 9.24 12 12 12zm0 2c-4.42 0-8 2.24-8 5v3h16v-3c0-2.76-3.58-5-8-5z" />
    ),
    sport: (
      <path d="M6.92 5.01A8.96 8.96 0 0012 3c1.96 0 3.78.63 5.26 1.7l-2.1 2.1a4 4 0 00-5.32 0L6.92 5.01zM3 12c0-1.96.63-3.78 1.7-5.26l2.1 2.1a4 4 0 000 5.32l-2.09 2.09A8.96 8.96 0 013 12zm9 9a8.96 8.96 0 01-5.26-1.7l2.1-2.1a4 4 0 005.32 0l2.09 2.09A8.96 8.96 0 0112 21zm7.3-4.74l-2.1-2.1a4 4 0 000-5.32l2.09-2.09A8.96 8.96 0 0121 12c0 1.96-.63 3.78-1.7 5.26z" />
    ),
    date: (
      <path d="M19 4h-1V2h-2v2H8V2H6v2H5a2 2 0 00-2 2v13a2 2 0 002 2h14a2 2 0 002-2V6a2 2 0 00-2-2zm0 15H5V9h14zm-2-7H7v5h10z" />
    ),
    theme: (
      <path d="M12 3a9 9 0 000 18 9 9 0 005.66-2A7 7 0 0112 3z" />
    ),
    cricket: (
      <path d="M7 14l7-7m-5.5 8.5l7-7M5 19l4-1-3-3-1 4zm10-15l4 4" />
    ),
    football: (
      <path d="M12 2l3 2 4 1 1 4 2 3-2 3-1 4-4 1-3 2-3-2-4-1-1-4-2-3 2-3 1-4 4-1 3-2zm0 6l-2 1-1 2 1 2 2 1 2-1 1-2-1-2-2-1z" />
    ),
    volleyball: (
      <path d="M12 3a9 9 0 019 9h-4a5 5 0 00-5-5V3zM5 12a7 7 0 017-7v4a3 3 0 00-3 3H5zm7 9a9 9 0 01-9-9h4a5 5 0 005 5v4zm9-9a9 9 0 01-9 9v-4a5 5 0 005-5h4z" />
    ),
    reg: (
      <path d="M5 4h14v16H5zM8 8h8M8 12h8M8 16h5" />
    ),
    branch: (
      <path d="M12 2l8 4v6c0 5-3.4 9.74-8 11-4.6-1.26-8-6-8-11V6l8-4zm0 5l-3 6h6l-3-6z" />
    ),
    badge: (
      <path d="M12 2l2.4 4.86 5.36.78-3.88 3.78.92 5.34L12 14.77 7.2 16.76l.92-5.34L4.24 7.64l5.36-.78L12 2z" />
    ),
  };

  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={`ui-icon ${className}`}>
      {icons[name] || <circle cx="12" cy="12" r="8" />}
    </svg>
  );
}

function SectionHeader({ eyebrow, title, detail }) {
  return (
    <div className="section-header">
      <div>
        <span>{eyebrow}</span>
        <h2>{title}</h2>
        {detail ? <p>{detail}</p> : null}
      </div>
    </div>
  );
}

export default function App() {
  const [players, setPlayers] = useState([]);
  const [teams, setTeams] = useState([]);
  const [auction, setAuction] = useState(null);
  const [bidAmount, setBidAmount] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(true);
  const [role, setRole] = useState(localStorage.getItem("role"));
  const [teamId, setTeamId] = useState(localStorage.getItem("team_id"));
  const [activeSport, setActiveSport] = useState("Cricket");
  const [actionLoading, setActionLoading] = useState("");
  const [lastResult, setLastResult] = useState(null);
  const [playerProfile, setPlayerProfile] = useState(null);
  const [teamForm, setTeamForm] = useState(initialTeamForm);
  const [themePreference, setThemePreference] = useState(localStorage.getItem("theme_preference") || "system");
  const [systemTheme, setSystemTheme] = useState(() =>
    window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light",
  );
  const [activeSection, setActiveSection] = useState("overview");

  const handleLogin = (session) => {
    setRole(session.role);
    setTeamId(session.teamId || "");
  };

  const handleLogout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("role");
    localStorage.removeItem("team_id");
    setRole(null);
    setTeamId("");
    setNotice("");
    setError("");
  };

  const loadPlayers = async () => setPlayers((await API.get("/player/all")).data.players || []);
  const loadTeams = async () => setTeams((await API.get("/team/all")).data.teams || []);
  const loadLiveAuction = async () => setAuction((await API.get("/auction/live")).data);
  const loadPlayerProfile = async () => setPlayerProfile((await API.get("/player/me")).data);

  useEffect(() => {
    if (!role) return undefined;
    const loadData = async () => {
      setLoading(true);
      setError("");
      try {
        if (role === "player") {
          await loadPlayerProfile();
        } else {
          await Promise.all([loadPlayers(), loadTeams(), loadLiveAuction()]);
        }
      } catch {
        setError("The auction server could not be reached. Check if the backend is running.");
      } finally {
        setLoading(false);
      }
    };
    loadData();

    const handleAuctionUpdate = (data) => {
      if (role !== "player") {
        setAuction((prev) => (prev ? { ...prev, current_price: data.current_price, highest_team_id: data.team_id } : prev));
      }
      setLastResult(null);
      setNotice(`${data.team_name || "A team"} placed a fresh bid.`);
      if (role === "player") loadPlayerProfile().catch(() => {});
    };
    const handleAuctionStart = async () => {
      setLastResult(null);
      setNotice("A fresh player is now on the block.");
      if (role === "player") {
        await loadPlayerProfile();
        return;
      }
      await Promise.all([loadLiveAuction(), loadPlayers(), loadTeams()]);
    };
    const handleAuctionEnd = async (data) => {
      if (role !== "player") setAuction(null);
      setLastResult(data);
      setNotice(data?.result === "SOLD" ? "Auction closed and player sold." : "Auction closed without a sale.");
      if (role === "player") {
        await loadPlayerProfile();
        return;
      }
      await Promise.all([loadPlayers(), loadTeams()]);
    };
    const handleAuctionPaused = async () => {
      setNotice("Auction paused by the event desk.");
      if (role === "player") {
        await loadPlayerProfile();
        return;
      }
      await loadLiveAuction();
    };
    const handleAuctionResumed = async () => {
      setNotice("Auction resumed. Teams can bid again.");
      if (role === "player") {
        await loadPlayerProfile();
        return;
      }
      await loadLiveAuction();
    };
    const handleAuctionCancelled = async () => {
      if (role !== "player") setAuction(null);
      setLastResult(null);
      setNotice("The current auction was cancelled.");
      if (role === "player") {
        await loadPlayerProfile();
        return;
      }
      await Promise.all([loadPlayers(), loadTeams()]);
    };

    socket.on("auction:update", handleAuctionUpdate);
    socket.on("auction:start", handleAuctionStart);
    socket.on("auction:end", handleAuctionEnd);
    socket.on("auction:paused", handleAuctionPaused);
    socket.on("auction:resumed", handleAuctionResumed);
    socket.on("auction:cancelled", handleAuctionCancelled);
    return () => {
      socket.off("auction:update", handleAuctionUpdate);
      socket.off("auction:start", handleAuctionStart);
      socket.off("auction:end", handleAuctionEnd);
      socket.off("auction:paused", handleAuctionPaused);
      socket.off("auction:resumed", handleAuctionResumed);
      socket.off("auction:cancelled", handleAuctionCancelled);
    };
  }, [role]);

  useEffect(() => {
    setTeamForm((current) => ({ ...current, sport: activeSport }));
  }, [activeSport]);

  const filteredPlayers = useMemo(() => players.filter((p) => p.sport === activeSport), [players, activeSport]);
  const filteredTeams = useMemo(() => teams.filter((t) => t.sport === activeSport), [teams, activeSport]);
  const sportSummary = useMemo(
    () =>
      SPORTS.map((sport) => ({
        sport,
        teams: teams.filter((team) => team.sport === sport).length,
        players: players.filter((player) => player.sport === sport).length,
      })),
    [players, teams],
  );
  const availablePlayers = filteredPlayers.filter((p) => !p.is_sold);
  const soldPlayers = filteredPlayers.filter((p) => p.is_sold);
  const currentTeam = role === "team" ? teams.find((t) => Number(t.id) === Number(teamId)) : null;
  const topBudgetTeam = useMemo(() => (!filteredTeams.length ? null : [...filteredTeams].sort((a, b) => teamBudgetValue(b) - teamBudgetValue(a))[0]), [filteredTeams]);
  const sportAuction = auction?.sport === activeSport ? auction : null;
  const auctionLeader = teamNameFromAuction(filteredTeams, sportAuction);
  const nextBidValue = Number(sportAuction?.current_price || 0) + BID_INCREMENT;
  const pageTitle = role === "admin" ? "Hello Admin" : role === "player" ? playerProfile?.account?.name || "Hello Player" : currentTeam?.name || "Hello Team";
  const theme = themePreference === "system" ? systemTheme : themePreference;

  useEffect(() => {
    const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");
    const updateSystemTheme = (event) => setSystemTheme(event.matches ? "dark" : "light");
    mediaQuery.addEventListener("change", updateSystemTheme);
    return () => mediaQuery.removeEventListener("change", updateSystemTheme);
  }, []);

  useEffect(() => {
    localStorage.setItem("theme_preference", themePreference);
  }, [themePreference]);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  const toggleTheme = () => {
    setThemePreference((current) => {
      if (current === "system") return "light";
      if (current === "light") return "dark";
      return "system";
    });
  };

  const goToSection = (sectionId) => {
    setActiveSection(sectionId);
    document.getElementById(sectionId)?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  useEffect(() => {
    if (role === "team" && sportAuction && !sportAuction.paused) setBidAmount(String(nextBidValue));
  }, [sportAuction?.id, sportAuction?.current_price, sportAuction?.paused, role, nextBidValue]);

  const startAuction = async (playerId) => {
    setActionLoading(`start-${playerId}`);
    try {
      const res = await API.post("/auction/start", { player_id: playerId });
      setNotice(res.data.message);
      setError("");
      setLastResult(null);
      await Promise.all([loadLiveAuction(), loadPlayers(), loadTeams()]);
    } catch (err) {
      setError(err.response?.data?.error || "Could not start the auction.");
    } finally {
      setActionLoading("");
    }
  };

  const placeBid = async () => {
    if (!sportAuction) return setError("There is no live auction right now.");
    if (!bidAmount) return setError("Enter your bid amount before submitting.");
    setActionLoading("bid");
    try {
      const res = await API.post("/auction/bid", { auction_id: sportAuction.id, bid_amount: Number(bidAmount) });
      setNotice(res.data.message);
      setError("");
      setBidAmount("");
      await Promise.all([loadLiveAuction(), loadTeams()]);
    } catch (err) {
      setError(err.response?.data?.error || "Bid failed.");
    } finally {
      setActionLoading("");
    }
  };

  const runAdminAction = async (endpoint) => {
    if (!sportAuction) return;
    setActionLoading(endpoint);
    try {
      const res = await API.post(endpoint, { auction_id: sportAuction.id });
      setNotice(res.data.message || "Action completed.");
      setError("");
      await Promise.all([loadLiveAuction(), loadPlayers(), loadTeams()]);
    } catch (err) {
      setError(err.response?.data?.error || "Action failed.");
    } finally {
      setActionLoading("");
    }
  };

  const submitTeamProfile = async (event) => {
    event.preventDefault();
    setActionLoading("create-team");
    try {
      const res = await API.post("/team/add", { ...teamForm, total_budget: Number(teamForm.total_budget) });
      setNotice(res.data.message || "Team created successfully.");
      setError("");
      setTeamForm({ ...initialTeamForm, sport: activeSport });
      await loadTeams();
    } catch (err) {
      setError(err.response?.data?.error || "Could not create team profile.");
    } finally {
      setActionLoading("");
    }
  };

  const onTeamChange = (e) => setTeamForm((c) => ({ ...c, [e.target.name]: e.target.value }));

  if (!role) return <AdminLogin onLogin={handleLogin} themePreference={themePreference} setThemePreference={setThemePreference} initialPlayerRegistration={initialPlayerRegistration} sportRoles={SPORT_ROLES} sports={SPORTS} />;

  if (role === "player") {
    return (
      <main className="app-shell app-shell-redesign">
        <header className="topbar">
          <div className="topbar-brand">
            <div className="brand-mark">AU</div>
            <div><p>Player portal</p><h1>My Profile</h1></div>
          </div>
          <nav className="sidebar-nav">
            {[{ id: "overview", label: "Profile" }, { id: "players", label: "Entries" }].map((item) => (
              <button key={item.id} className={`sidebar-link ${activeSection === item.id ? "sidebar-link-active" : ""}`} onClick={() => goToSection(item.id)}>
                <span className="sidebar-icon"><Icon name={item.id === "overview" ? "players" : "registration"} /></span>
                <span>{item.label}</span>
              </button>
            ))}
          </nav>
          <button className="ghost-button sidebar-logout" onClick={handleLogout}>Logout</button>
        </header>

        <section id="overview" className="dashboard-header">
          <div className="stage-copy">
            <p className="eyebrow">Player Dashboard</p>
            <h2>{playerProfile?.account?.name || "My Auction Profile"}</h2>
            <p className="hero-text">Track your registrations, live bidding status, and sold team updates in one place.</p>
          </div>
          <div className="header-meta-strip">
            <div className="topbar-meta">
              <div className="meta-chip"><span><Icon name="role" className="chip-icon" />Registration</span><strong>{playerProfile?.account?.reg_no || "-"}</strong></div>
              <div className="meta-chip"><span><Icon name="sport" className="chip-icon" />Sports</span><strong>{playerProfile?.entries?.length || 0}</strong></div>
              <div className="meta-chip"><span><Icon name="date" className="chip-icon" />Branch</span><strong>{playerProfile?.account?.branch || "-"}</strong></div>
            </div>
            <button className="theme-toggle-button" onClick={toggleTheme}>
              <Icon name="theme" className="button-icon" />
              Theme: {themePreference === "system" ? `System (${theme})` : theme}
            </button>
          </div>
          <div className="dashboard-toolbar">
            <div className="toolbar-status-card">
              <span className="eyebrow">Account</span>
              <strong>{playerProfile?.account?.username || "Player"}</strong>
            </div>
          </div>
        </section>

        {error ? <div className="banner banner-error">{error}</div> : null}
        {notice ? <div className="banner banner-info">{notice}</div> : null}

        <section id="players" className="panel board-panel">
          <SectionHeader eyebrow="My Entries" title="Registered auction sports" detail="Each sport entry gets its own auction lane and sold status." />
          <div className="player-grid player-grid-redesign">
            {loading ? <p className="empty-state">Loading your entries...</p> : playerProfile?.entries?.length ? playerProfile.entries.map((entry) => (
              <div key={entry.id} className={`player-card player-card-redesign ${entry.is_sold ? "player-card-sold" : ""}`}>
                <div className="player-card-head">
                  <div><p>{entry.sport}</p><h3>{entry.name}</h3></div>
                  <span>{entry.role}</span>
                </div>
                <div className="player-identity">
                  <div><span>Reg. no</span><strong>{entry.reg_no}</strong></div>
                  <div><span>Status</span><strong>{entry.status_label}</strong></div>
                </div>
                <div className="player-card-body">
                  <div><span>Base price</span><strong>{money(entry.base_price)}</strong></div>
                  <div><span>Current bid</span><strong>{entry.live_current_price ? money(entry.live_current_price) : entry.sold_price ? money(entry.sold_price) : "Not live"}</strong></div>
                </div>
                <div className="player-contact">
                  <span>{entry.email}</span>
                  <span>{entry.mobile_no}</span>
                </div>
                {entry.live_auction_id ? (
                  <div className="sold-details">
                    <span>Live bidding</span>
                    <strong>{entry.highest_bidder || "Waiting for first team bid"}</strong>
                    <p>{entry.live_paused ? "Auction is paused right now." : "Your auction is currently live."}</p>
                  </div>
                ) : null}
                {entry.is_sold ? (
                  <div className="sold-details">
                    <span>Sold to</span>
                    <strong>{entry.sold_to_team || "Team assigned"}</strong>
                    <p>{entry.sold_price ? `Winning bid ${money(entry.sold_price)}` : "Winning bid recorded"}</p>
                  </div>
                ) : null}
              </div>
            )) : <p className="empty-state">No player entries found yet.</p>}
          </div>
        </section>
      </main>
    );
  }

  return (
    <main className="app-shell app-shell-redesign">
      <header className="topbar">
        <div className="topbar-brand">
          <div className="brand-mark">AU</div>
          <div><p>Sports auction</p><h1>Dashboard</h1></div>
        </div>
        <nav className="sidebar-nav">
          {sidebarItems.filter((item) => role === "admin" || item.id !== "registration").map((item) => (
            <button
              key={item.id}
              className={`sidebar-link ${activeSection === item.id ? "sidebar-link-active" : ""}`}
              onClick={() => goToSection(item.id)}
            >
              <span className="sidebar-icon"><Icon name={item.id} /></span>
              <span>{item.label}</span>
            </button>
          ))}
        </nav>
        <button className="ghost-button sidebar-logout" onClick={handleLogout}>Logout</button>
      </header>

      <section id="overview" className="dashboard-header">
        <div className="stage-copy">
          <p className="eyebrow">{activeSport}</p>
          <h2>{pageTitle}</h2>
          <p className="hero-text">Manage teams, players, and live bidding in one place.</p>
        </div>
        <div className="header-meta-strip">
          <div className="topbar-meta">
            <div className="meta-chip"><span><Icon name="role" className="chip-icon" />Role</span><strong>{role === "admin" ? "Admin" : currentTeam?.name || "Team"}</strong></div>
            <div className="meta-chip"><span><Icon name="sport" className="chip-icon" />Sport</span><strong>{activeSport}</strong></div>
            <div className="meta-chip"><span><Icon name="date" className="chip-icon" />Date</span><strong>{prettyDate}</strong></div>
          </div>
          <button className="theme-toggle-button" onClick={toggleTheme}>
            <Icon name="theme" className="button-icon" />
            Theme: {themePreference === "system" ? `System (${theme})` : theme}
          </button>
        </div>
        <div className="dashboard-toolbar">
          <div className="toolbar-status-card">
            <span className="eyebrow">Auction lane</span>
            <strong>{sportAuction ? "Live round" : "Ready for next round"}</strong>
          </div>
          <div className="sport-switcher">
            {SPORTS.map((sport) => (
              <button key={sport} className={`sport-tab ${activeSport === sport ? "sport-tab-active" : ""}`} onClick={() => setActiveSport(sport)}>
                <Icon name={sport.toLowerCase()} className="button-icon" />
                {sport}
              </button>
            ))}
          </div>
        </div>
      </section>

      <section className="stage-hero">
        <div className="stage-copy stage-copy-compact">
          <div className="headline-strip">
            <div className="headline-card"><span>{activeSport} teams</span><strong>{filteredTeams.length}</strong></div>
            <div className="headline-card"><span>{activeSport} players</span><strong>{availablePlayers.length}</strong></div>
            <div className="headline-card"><span>Sold in {activeSport}</span><strong>{soldPlayers.length}</strong></div>
            <div className="headline-card"><span>Budget leader</span><strong>{topBudgetTeam?.name || "Waiting"}</strong></div>
          </div>
        </div>
        <div className="stage-callout">
          <div className="callout-panel"><span className="callout-label">Live</span><h3>{sportAuction ? "Auction Running" : "Desk Ready"}</h3><p>{sportAuction ? `${auctionLeader} leads at ${money(sportAuction.current_price)}.` : "Start a player to open the next round."}</p></div>
          <div className="callout-panel"><span className="callout-label">Rule</span><h3>Sport locked</h3><p>Only matching teams can bid in this lane.</p></div>
        </div>
      </section>

      {error ? <div className="banner banner-error">{error}</div> : null}
      {notice ? <div className="banner banner-info">{notice}</div> : null}

      <section id="auction" className="command-grid">
        <article className="panel live-stage-panel">
          <SectionHeader eyebrow="Live Arena" title={sportAuction ? `${activeSport} player on the block` : `${activeSport} board idle`} />
          {loading ? <p className="empty-state">Loading the auction room...</p> : sportAuction ? (
            <>
              <div className="arena-card">
                <div className="arena-primary">
                  <p className="player-tag">{sportAuction.paused ? "Auction paused" : "Now on the block"}</p>
                  <h3>{sportAuction.name}</h3>
                  <div className="arena-tags">
                    <span><Icon name="reg" className="tag-icon" />{sportAuction.reg_no}</span>
                    <span><Icon name="branch" className="tag-icon" />{sportAuction.branch || "Branch pending"}</span>
                    <span><Icon name="badge" className="tag-icon" />{sportAuction.role || "Athlete"}</span>
                  </div>
                </div>
                <div className="arena-price">
                  <div className="price-pill">{money(sportAuction.current_price)}</div>
                  <span className={`auction-indicator ${sportAuction.paused ? "auction-paused" : ""}`}>{sportAuction.paused ? "Paused" : "Live"}</span>
                </div>
              </div>
              <div className="data-band">
                <div className="metric-card"><span>Highest bidder</span><strong>{auctionLeader}</strong></div>
                <div className="metric-card"><span>Next legal bid</span><strong>{money(nextBidValue)}</strong></div>
                <div className="metric-card"><span>Base price</span><strong>{money(sportAuction.base_price)}</strong></div>
              </div>
              {role === "team" ? (
                currentTeam?.sport === activeSport ? (
                  <div className="bid-workbench">
                    <div className="bid-toolbar"><span>{activeSport} bid console</span><button className="ghost-button" onClick={() => setBidAmount(String(nextBidValue))} disabled={sportAuction.paused || actionLoading === "bid"}>Use Minimum Bid</button></div>
                    <div className="bid-row">
                      <input type="number" min={nextBidValue} placeholder="Enter amount" value={bidAmount} disabled={sportAuction.paused || actionLoading === "bid"} onChange={(e) => setBidAmount(e.target.value)} />
                      <button className="primary-button" onClick={placeBid} disabled={sportAuction.paused || actionLoading === "bid"}>{actionLoading === "bid" ? "Submitting..." : "Submit Bid"}</button>
                    </div>
                    <p className="helper-text">Minimum next bid is {money(nextBidValue)}. {currentTeam ? `Remaining budget: ${money(teamBudgetValue(currentTeam))}.` : ""}</p>
                  </div>
                ) : <div className="empty-state-box"><p>Your team is not in this sport lane.</p><span>Switch to the {currentTeam?.sport || "correct"} tab to join your team's auction.</span></div>
              ) : (
                <div className="admin-workbench">
                  <div className="control-strip">
                    <button className="secondary-button" onClick={() => runAdminAction("/auction/pause")} disabled={sportAuction.paused || Boolean(actionLoading)}>{actionLoading === "/auction/pause" ? "Pausing..." : "Pause"}</button>
                    <button className="secondary-button" onClick={() => runAdminAction("/auction/resume")} disabled={!sportAuction.paused || Boolean(actionLoading)}>{actionLoading === "/auction/resume" ? "Resuming..." : "Resume"}</button>
                    <button className="primary-button" onClick={() => runAdminAction("/auction/end")} disabled={!sportAuction.highest_team_id || Boolean(actionLoading)}>{actionLoading === "/auction/end" ? "Closing..." : "Sell To Highest Bidder"}</button>
                    <button className="danger-button" onClick={() => runAdminAction("/auction/end")} disabled={Boolean(sportAuction.highest_team_id) || Boolean(actionLoading)}>{actionLoading === "/auction/end" ? "Closing..." : "Mark Unsold"}</button>
                    <button className="ghost-button" onClick={() => runAdminAction("/auction/cancel")} disabled={Boolean(actionLoading)}>{actionLoading === "/auction/cancel" ? "Cancelling..." : "Cancel Round"}</button>
                  </div>
                  <p className="helper-text">{sportAuction.highest_team_id ? `Ready to sell this ${activeSport.toLowerCase()} lot to ${auctionLeader} at ${money(sportAuction.current_price)}.` : `No valid ${activeSport.toLowerCase()} bid yet. Wait or close this lot as unsold.`}</p>
                </div>
              )}
            </>
          ) : <div className="empty-state-box"><p>No live {activeSport.toLowerCase()} auction right now.</p><span>{auction ? `${auction.sport} is active now.` : `Select a ${activeSport.toLowerCase()} player below to launch the next round.`}</span></div>}
        </article>

        <aside className="side-rail">
          <article className="panel rail-panel">
            <SectionHeader eyebrow="Round Result" title={`${activeSport} latest outcome`} />
            <div className="result-card result-card-large">
              {lastResult ? <>
                <span className={`result-badge ${lastResult.result === "SOLD" ? "result-sold" : "result-unsold"}`}>{lastResult.result}</span>
                <h3>{lastResult.player_name || "Latest player"}</h3>
                <p>{lastResult.result === "SOLD" ? `Sold to ${lastResult.team_name || "winning team"} for ${money(lastResult.sold_price)}` : "This lot closed without a winning bid."}</p>
              </> : <>
                <span className="result-badge">Standby</span><h3>No completed round yet</h3><p>The next completed result in this sport will appear here.</p>
              </>}
            </div>
          </article>
          <article className="panel rail-panel">
            <SectionHeader eyebrow="Team Radar" title={`${activeSport} budget board`} />
            <div className="mini-team-list">
              {filteredTeams.length ? filteredTeams.map((team) => (
                <div key={team.id} className={`mini-team-card ${sportAuction && Number(team.id) === Number(sportAuction.highest_team_id) ? "mini-team-card-lead" : ""}`}>
                  <div className="mini-team-top"><strong>{team.name}</strong><span>{money(teamBudgetValue(team))}</span></div>
                  <div className="budget-meter"><div style={{ width: `${teamSpendRatio(team)}%` }} /></div>
                </div>
              )) : <p className="empty-state">No {activeSport.toLowerCase()} teams created yet.</p>}
            </div>
          </article>
        </aside>
      </section>

      {role === "admin" ? (
        <>
          <section id="registration" className="panel board-panel">
            <SectionHeader eyebrow="Registration Setup" title="Choose sport" />
            <div className="sport-choice-grid">
              {sportSummary.map((item) => (
                <button
                  key={item.sport}
                  className={`sport-choice-card ${activeSport === item.sport ? "sport-choice-card-active" : ""}`}
                  onClick={() => setActiveSport(item.sport)}
                  type="button"
                >
                  <div className="sport-choice-top">
                    <span>{item.sport}</span>
                    <strong>{item.teams}</strong>
                  </div>
                  <div className="sport-choice-meta">
                    <p>{item.players} players</p>
                    <small>{item.teams} teams</small>
                  </div>
                </button>
              ))}
            </div>
          </section>

          <section className="panel board-panel">
            <SectionHeader eyebrow="Team Registration" title="Create team" />
            <form className="player-form-grid" onSubmit={submitTeamProfile}>
              <label className="field-group"><span>Team code</span><input name="team_code" value={teamForm.team_code} onChange={onTeamChange} placeholder="CSE-CR / CIVIL-FB" /></label>
              <label className="field-group"><span>Team name</span><input name="name" value={teamForm.name} onChange={onTeamChange} placeholder="Enter team name" /></label>
              <label className="field-group"><span>Sport</span><select name="sport" value={teamForm.sport} onChange={onTeamChange}>{SPORTS.map((sport) => <option key={sport} value={sport}>{sport}</option>)}</select></label>
              <label className="field-group"><span>Total budget</span><input name="total_budget" type="number" value={teamForm.total_budget} onChange={onTeamChange} placeholder="Enter total budget" /></label>
              <label className="field-group"><span>Username</span><input name="username" value={teamForm.username} onChange={onTeamChange} placeholder="Login username" /></label>
              <label className="field-group"><span>Password</span><input name="password" type="password" value={teamForm.password} onChange={onTeamChange} placeholder="Create password" /></label>
              <div className="player-form-actions"><button className="primary-button" type="submit" disabled={actionLoading === "create-team"}>{actionLoading === "create-team" ? "Creating..." : "Create Team"}</button></div>
            </form>
          </section>
        </>
      ) : null}

      <section id="teams" className="panel board-panel">
        <SectionHeader eyebrow="Team Board" title={`${activeSport} teams`} />
        <div className="team-grid-redesign">
          {filteredTeams.length ? filteredTeams.map((team) => (
            <div key={team.id} className={`team-panel-card ${Number(team.id) === Number(teamId) ? "team-panel-card-active" : ""}`}>
              <div className="team-panel-header"><div><p>{team.team_code || `T-${team.id}`}</p><h3>{team.name}</h3></div>{sportAuction && Number(team.id) === Number(sportAuction.highest_team_id) ? <span className="leader-pill">Leading</span> : null}</div>
              <div className="team-finance-row"><div><span>Remaining</span><strong>{money(teamBudgetValue(team))}</strong></div><div><span>Spent</span><strong>{money(teamSpentValue(team))}</strong></div></div>
              <div className="budget-meter budget-meter-large"><div style={{ width: `${teamSpendRatio(team)}%` }} /></div>
            </div>
          )) : <p className="empty-state">No {activeSport.toLowerCase()} teams added yet.</p>}
        </div>
      </section>

      <section id="players" className="panel board-panel">
        <SectionHeader eyebrow="Auction Roster" title={`${activeSport} player lots`} />
        <div className="player-grid player-grid-redesign">
          {filteredPlayers.length ? filteredPlayers.map((player) => {
            const isLive = sportAuction && Number(sportAuction.player_id) === Number(player.id);
            return (
              <div key={player.id} className={`player-card player-card-redesign ${player.is_sold ? "player-card-sold" : ""}`}>
                <div className="player-card-head"><div><p>{player.sport}</p><h3>{player.name}</h3></div><span>{player.role || "Athlete"}</span></div>
                <div className="player-identity"><div><span>Reg. no</span><strong>{player.reg_no}</strong></div><div><span>Branch</span><strong>{player.branch || "Not added"}</strong></div></div>
                <div className="player-card-body"><div><span>Base price</span><strong>{money(player.base_price)}</strong></div><div><span>Status</span><strong>{player.is_sold ? "Sold" : isLive ? "Live now" : player.state || "Open"}</strong></div></div>
                <div className="player-contact"><span>{player.mobile_no}</span><span>{player.email}</span></div>
                {player.is_sold ? <div className="sold-details"><span>Sold to</span><strong>{player.sold_to_team || "Team assigned"}</strong><p>{player.sold_price ? `Winning bid ${money(player.sold_price)}` : "Winning bid recorded"}</p></div> : null}
                <div className="player-card-footer">
                  {player.is_sold ? <span className="status-chip status-sold">Sold</span> : isLive ? <span className="status-chip status-live">Live now</span> : role === "admin" ? <button className="secondary-button" onClick={() => startAuction(player.id)} disabled={Boolean(auction) || actionLoading === `start-${player.id}`}>{actionLoading === `start-${player.id}` ? "Starting..." : `Start ${activeSport} Auction`}</button> : <span className="status-chip status-ready">Available</span>}
                </div>
              </div>
            );
          }) : <p className="empty-state">No {activeSport.toLowerCase()} players registered yet.</p>}
        </div>
      </section>
    </main>
  );
}
