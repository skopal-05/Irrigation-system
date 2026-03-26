import { useState, useEffect, useCallback, useRef } from "react";
import irrigationData from "./data/irrigationData.json";
import { LineChart, Line, AreaChart, Area, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend } from "recharts";

// ─── Simulated Data Seed ───────────────────────────────────────────────
const ZONES = [
  { id: 1, name: "Zone A", crop: "Wheat", area: "2.4 ha", color: "#4ade80", priority: "High" },
  { id: 2, name: "Zone B", crop: "Rice", area: "1.8 ha", color: "#22d3ee", priority: "High" },
  { id: 3, name: "Zone C", crop: "Maize", area: "3.1 ha", color: "#f59e0b", priority: "Medium" },
  { id: 4, name: "Zone D", crop: "Soybean", area: "1.2 ha", color: "#a78bfa", priority: "Medium" },
  { id: 5, name: "Zone E", crop: "Sugarcane", area: "2.9 ha", color: "#fb7185", priority: "Low" },
  { id: 6, name: "Zone F", crop: "Vegetables", area: "0.8 ha", color: "#fbbf24", priority: "Low" },
];

const WEATHER_CONDITIONS = ["Sunny", "Partly Cloudy", "Cloudy", "Drizzle", "Clear"];
const WEATHER_ICONS = { "Sunny": "☀️", "Partly Cloudy": "⛅", "Cloudy": "☁️", "Drizzle": "🌦️", "Clear": "🌙" };

function genHistory(base, variance, points = 24) {
  return Array.from({ length: points }, (_, i) => ({
    time: `${String(i).padStart(2, "0")}:00`,
    value: Math.max(0, Math.min(100, base + (Math.random() - 0.5) * variance * 2)),
  }));
}

function initZone(z) {
  return {
    ...z,
    moisture: 45 + Math.random() * 30,
    temperature: 24 + Math.random() * 12,
    humidity: 50 + Math.random() * 30,
    flowRate: 2 + Math.random() * 3,
    status: Math.random() > 0.3 ? "Active" : "Idle",
    nextIrrigation: `${String(Math.floor(Math.random() * 12 + 6)).padStart(2, "0")}:${Math.random() > 0.5 ? "00" : "30"}`,
    waterAllocated: 30 + Math.random() * 50,
    moistureHistory: genHistory(55, 20),
    tempHistory: genHistory(30, 8),
  };
}

const ALERTS_SEED = [
  { id: 1, type: "warning", zone: "Zone C", msg: "Soil moisture critically low (18%)", time: "2 min ago", read: false },
  { id: 2, type: "info", zone: "Zone A", msg: "Irrigation schedule updated", time: "15 min ago", read: false },
  { id: 3, type: "error", zone: "Zone E", msg: "Sensor data transmission lost", time: "1 hr ago", read: true },
  { id: 4, type: "success", zone: "Zone B", msg: "Irrigation completed – 340L used", time: "2 hr ago", read: true },
  { id: 5, type: "warning", zone: "Zone F", msg: "Water tank level below 25%", time: "3 hr ago", read: true },
];

const SCHEDULE_SEED = [
  { zone: "Zone A", crop: "Wheat", time: "06:00", duration: "45 min", water: "120 L", status: "Completed", day: "Today" },
  { zone: "Zone B", crop: "Rice", time: "08:30", duration: "60 min", water: "200 L", status: "Active", day: "Today" },
  { zone: "Zone C", crop: "Maize", time: "11:00", duration: "30 min", water: "80 L", status: "Scheduled", day: "Today" },
  { zone: "Zone D", crop: "Soybean", time: "14:00", duration: "25 min", water: "60 L", status: "Scheduled", day: "Today" },
  { zone: "Zone E", crop: "Sugarcane", time: "16:30", duration: "50 min", water: "180 L", status: "Scheduled", day: "Today" },
  { zone: "Zone F", crop: "Vegetables", time: "18:00", duration: "20 min", water: "40 L", status: "Scheduled", day: "Today" },
  { zone: "Zone A", crop: "Wheat", time: "06:00", duration: "45 min", water: "120 L", status: "Scheduled", day: "Tomorrow" },
  { zone: "Zone C", crop: "Maize", time: "09:00", duration: "35 min", water: "90 L", status: "Scheduled", day: "Tomorrow" },
];

// ─── Main App ────────────────────────────────────────────────────────────
export default function App() {
  const [page, setPage] = useState("dashboard");
  const [zones, setZones] = useState(() => {
    const saved = localStorage.getItem("zones");
    return saved ? JSON.parse(saved) : ZONES.map(initZone);
  });
  const [alerts, setAlerts] = useState(ALERTS_SEED);
  const [tankLevel, setTankLevel] = useState(72);
  const [weather, setWeather] = useState({ condition: "Sunny", temp: 31, humidity: 62, wind: 14, forecast: [] });
  const [totalWaterToday, setTotalWaterToday] = useState(1240);
  const [weeklyData, setWeeklyData] = useState([]);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [selectedZone, setSelectedZone] = useState(null);
  const [ticker, setTicker] = useState(0);
  const [loginDone, setLoginDone] = useState(false);
  const [loginUser, setLoginUser] = useState("");
  const [loginPass, setLoginPass] = useState("");
  const [loginErr, setLoginErr] = useState("");
  const [notification, setNotification] = useState(null);
  const indexRef = useRef(0);
  const toggleIrrigation = (id) => {
    setZones(prev =>
      prev.map(z =>
        z.id === id
          ? { ...z, status: z.status === "Active" ? "Idle" : "Active" }
          : z
      )
    );
  };
  const getIrrigationDecision = (z, weather) => {
    if (z.moisture < 50) return "START";
    if (z.moisture > 70) return "STOP";
    if (weather.forecast[0]?.rain > 60) return "DELAY";
    return "OPTIMAL";
  };

  // Generate weekly chart data
  useEffect(() => {
    const days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
    setWeeklyData(days.map(d => ({
      day: d,
      used: Math.floor(800 + Math.random() * 600),
      optimal: Math.floor(900 + Math.random() * 200),
      saved: Math.floor(100 + Math.random() * 300),
    })));
    const fc = [0, 1, 2, 3, 4].map(i => ({
      day: ["Today", "Mon", "Tue", "Wed", "Thu"][i],
      icon: WEATHER_ICONS[WEATHER_CONDITIONS[Math.floor(Math.random() * WEATHER_CONDITIONS.length)]],
      temp: Math.floor(28 + Math.random() * 8),
      rain: Math.floor(Math.random() * 80),
    }));
    setWeather(w => ({ ...w, forecast: fc }));
  }, []);

  // Simulate live sensor data
  useEffect(() => {
    const interval = setInterval(() => {
      const d = irrigationData[indexRef.current % irrigationData.length];

      setZones(prev => {
        const updatedZones = prev.map(z => {
          // ✅ FIX: average moisture from dataset
          const avgMoisture =
            (
              Number(d.moisture0 || 0) +
              Number(d.moisture1 || 0) +
              Number(d.moisture2 || 0) +
              Number(d.moisture3 || 0) +
              Number(d.moisture4 || 0)
            ) / 5 * 100;

          const decision = getIrrigationDecision(
            { ...z, moisture: avgMoisture },
            weather
          );

          return {
            ...z,
            moisture: avgMoisture,
            temperature: 25 + Math.random() * 5,
            humidity: 50 + Math.random() * 20,
            status: decision === "START" ? "Active" : "Idle"
          };
        });

        // ✅ FIX: alerts should use UPDATED zones (not old 'zones')
        setAlerts(prevAlerts => {
          const newAlerts = [];

          updatedZones.forEach(z => {
            if (z.moisture < 20) {
              newAlerts.push({
                id: Date.now() + Math.random(),
                type: "warning",
                zone: z.name,
                msg: "⚠ Critical low soil moisture!",
                time: "now",
                read: false
              });
            }

            if (z.moisture > 80 && z.status === "Active") {
              newAlerts.push({
                id: Date.now() + Math.random(),
                type: "warning",
                zone: z.name,
                msg: "⚠ Over-irrigation detected!",
                time: "now",
                read: false
              });
            }
          });

          return [...newAlerts, ...prevAlerts];
        });

        return updatedZones;
      });

      indexRef.current++;
    }, 2000);

    return () => clearInterval(interval);
  }, []);
  useEffect(() => {
    localStorage.setItem("zones", JSON.stringify(zones));
  }, [zones]);
  const unreadCount = alerts.filter(a => !a.read).length;

  if (!loginDone) return (
    <LoginPage
      user={loginUser} pass={loginPass} err={loginErr}
      setUser={setLoginUser} setPass={setLoginPass}
      onLogin={() => {
        if (loginUser === "admin" && loginPass === "admin123") { setLoginDone(true); }
        else if (loginUser && loginPass) { setLoginDone(true); }
        else setLoginErr("Please enter credentials (try admin / admin123)");
      }}
    />
  );

  return (
    <div style={{ display: "flex", height: "100vh", fontFamily: "'DM Sans', sans-serif", background: "#0a1628", color: "#e2e8f0", overflow: "hidden" }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@300;400;500;600&family=DM+Mono:wght@400;500&family=Fraunces:ital,wght@0,700;1,400&display=swap');
        ::-webkit-scrollbar { width:4px; } ::-webkit-scrollbar-track { background:#0f1e35; } ::-webkit-scrollbar-thumb { background:#1e4d6e; border-radius:2px; }
        * { box-sizing:border-box; margin:0; padding:0; }
        .nav-item { display:flex; align-items:center; gap:10px; padding:10px 16px; border-radius:10px; cursor:pointer; transition:all 0.2s; color:#94a3b8; font-size:14px; font-weight:500; }
        .nav-item:hover { background:rgba(16,185,129,0.1); color:#4ade80; }
        .nav-item.active { background:linear-gradient(135deg,rgba(16,185,129,0.2),rgba(34,211,238,0.1)); color:#4ade80; border-left:3px solid #4ade80; }
        .card { background:linear-gradient(135deg,#0f1e35,#0d1a2e); border:1px solid rgba(255,255,255,0.07); border-radius:16px; padding:20px; }
        .btn-primary { background:linear-gradient(135deg,#10b981,#059669); color:white; border:none; padding:8px 18px; border-radius:8px; cursor:pointer; font-size:13px; font-weight:600; transition:all 0.2s; }
        .btn-primary:hover { transform:translateY(-1px); box-shadow:0 4px 15px rgba(16,185,129,0.4); }
        .btn-ghost { background:rgba(255,255,255,0.05); color:#94a3b8; border:1px solid rgba(255,255,255,0.1); padding:7px 14px; border-radius:8px; cursor:pointer; font-size:13px; transition:all 0.2s; }
        .btn-ghost:hover { background:rgba(255,255,255,0.1); color:#e2e8f0; }
        .badge { display:inline-block; padding:2px 8px; border-radius:20px; font-size:11px; font-weight:600; }
        .pulse { animation: pulse 2s infinite; }
        @keyframes pulse { 0%,100%{opacity:1} 50%{opacity:0.5} }
        .slide-in { animation: slideIn 0.3s ease; }
        @keyframes slideIn { from{transform:translateY(-10px);opacity:0} to{transform:none;opacity:1} }
        .stat-card { background:linear-gradient(135deg,#0f1e35,#0d1a2e); border:1px solid rgba(255,255,255,0.07); border-radius:16px; padding:18px; transition:all 0.3s; }
        .stat-card:hover { transform:translateY(-2px); border-color:rgba(74,222,128,0.2); }
        .progress-bar { height:6px; border-radius:3px; background:rgba(255,255,255,0.1); overflow:hidden; }
        .progress-fill { height:100%; border-radius:3px; transition:width 0.8s ease; }
        input[type=range] { -webkit-appearance:none; width:100%; height:4px; border-radius:2px; background:rgba(255,255,255,0.15); outline:none; }
        input[type=range]::-webkit-slider-thumb { -webkit-appearance:none; width:14px; height:14px; border-radius:50%; background:#4ade80; cursor:pointer; }
        .toast { position:fixed; top:20px; right:20px; background:linear-gradient(135deg,#064e3b,#065f46); border:1px solid #10b981; color:#6ee7b7; padding:12px 18px; border-radius:10px; font-size:13px; z-index:9999; max-width:300px; box-shadow:0 8px 24px rgba(0,0,0,0.4); }
      `}</style>

      {/* Toast */}
      {notification && <div className="toast slide-in">🌱 {notification}</div>}

      {/* Sidebar */}
      <Sidebar page={page} setPage={setPage} open={sidebarOpen} unread={unreadCount} />

      {/* Main */}
      <div style={{ flex: 1, overflow: "auto", display: "flex", flexDirection: "column" }}>
        <Header page={page} setSidebarOpen={setSidebarOpen} sidebarOpen={sidebarOpen} weather={weather} unread={unreadCount} loginUser={loginUser || "Admin"} />

        <div style={{ flex: 1, padding: "0 24px 24px", overflow: "auto" }}>
          {page === "dashboard" && <Dashboard zones={zones} tankLevel={tankLevel} totalWaterToday={totalWaterToday} weather={weather} weeklyData={weeklyData} alerts={alerts} setPage={setPage} />}
          {page === "sensors" && <SensorPage zones={zones} selectedZone={selectedZone} setSelectedZone={setSelectedZone} toggleIrrigation={toggleIrrigation} />}
          {page === "schedule" && <SchedulePage />}
          {page === "allocation" && <AllocationPage zones={zones} totalWaterToday={totalWaterToday} tankLevel={tankLevel} />}
          {page === "reports" && <ReportsPage weeklyData={weeklyData} zones={zones} />}
          {page === "alerts" && <AlertsPage alerts={alerts} setAlerts={setAlerts} />}
        </div>
      </div>
    </div>
  );
}

// ─── Login ───────────────────────────────────────────────────────────────
function LoginPage({ user, pass, err, setUser, setPass, onLogin }) {
  return (
    <div style={{ height: "100vh", background: "linear-gradient(135deg,#020d1a 0%,#041524 50%,#061a2e 100%)", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "'DM Sans',sans-serif", position: "relative", overflow: "hidden" }}>
      <style>{`@import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@300;400;500;600&family=Fraunces:ital,wght@0,700;1,400&display=swap'); *{box-sizing:border-box;margin:0;padding:0;} input{outline:none;} .lbtn{background:linear-gradient(135deg,#10b981,#059669);color:white;border:none;width:100%;padding:13px;border-radius:10px;cursor:pointer;font-size:15px;font-weight:600;transition:all 0.2s;font-family:inherit;} .lbtn:hover{transform:translateY(-1px);box-shadow:0 6px 20px rgba(16,185,129,0.5);}`}</style>
      {/* BG dots */}
      <div style={{ position: "absolute", inset: 0, backgroundImage: "radial-gradient(circle, rgba(16,185,129,0.08) 1px, transparent 1px)", backgroundSize: "40px 40px" }} />
      {/* Glow */}
      <div style={{ position: "absolute", top: "20%", left: "30%", width: 400, height: 400, background: "radial-gradient(circle,rgba(16,185,129,0.06),transparent 70%)", borderRadius: "50%" }} />

      <div style={{ position: "relative", width: 420, background: "linear-gradient(135deg,rgba(15,30,53,0.95),rgba(13,26,46,0.95))", border: "1px solid rgba(255,255,255,0.08)", borderRadius: 24, padding: "48px 40px", backdropFilter: "blur(20px)", boxShadow: "0 40px 80px rgba(0,0,0,0.6)" }}>
        {/* Logo */}
        <div style={{ textAlign: "center", marginBottom: 36 }}>
          <div style={{ width: 60, height: 60, background: "linear-gradient(135deg,#10b981,#0891b2)", borderRadius: 16, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 28, margin: "0 auto 16px" }}>💧</div>
          <div style={{ fontFamily: "'Fraunces',serif", fontSize: 26, fontWeight: 700, color: "#e2e8f0", lineHeight: 1.2 }}>AquaSmart</div>
          <div style={{ color: "#64748b", fontSize: 13, marginTop: 4 }}>Smart Irrigation & Water Optimization</div>
        </div>

        <div style={{ marginBottom: 16 }}>
          <label style={{ display: "block", color: "#94a3b8", fontSize: 12, fontWeight: 600, marginBottom: 6, letterSpacing: "0.05em" }}>USERNAME</label>
          <input value={user} onChange={e => setUser(e.target.value)} placeholder="admin" style={{ width: "100%", background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 10, padding: "11px 14px", color: "#e2e8f0", fontSize: 14, fontFamily: "inherit" }} />
        </div>
        <div style={{ marginBottom: 24 }}>
          <label style={{ display: "block", color: "#94a3b8", fontSize: 12, fontWeight: 600, marginBottom: 6, letterSpacing: "0.05em" }}>PASSWORD</label>
          <input type="password" value={pass} onChange={e => setPass(e.target.value)} placeholder="••••••••" onKeyDown={e => e.key === "Enter" && onLogin()} style={{ width: "100%", background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 10, padding: "11px 14px", color: "#e2e8f0", fontSize: 14, fontFamily: "inherit" }} />
        </div>
        {err && <div style={{ color: "#fb7185", fontSize: 12, marginBottom: 12, textAlign: "center" }}>{err}</div>}
        <button className="lbtn" onClick={onLogin}>Sign In →</button>
        <div style={{ textAlign: "center", marginTop: 16, color: "#475569", fontSize: 12 }}>Demo: <span style={{ color: "#4ade80" }}>admin</span> / <span style={{ color: "#4ade80" }}>admin123</span> &nbsp;or any credentials</div>
      </div>
    </div>
  );
}

// ─── Sidebar ─────────────────────────────────────────────────────────────
function Sidebar({ page, setPage, open, unread }) {
  const nav = [
    { id: "dashboard", icon: "⬡", label: "Dashboard" },
    { id: "sensors", icon: "📡", label: "Sensor Monitor" },
    { id: "schedule", icon: "📅", label: "Irrigation Schedule" },
    { id: "allocation", icon: "💧", label: "Water Allocation" },
    { id: "reports", icon: "📊", label: "Reports & Analytics" },
    { id: "alerts", icon: "🔔", label: "Alerts", badge: unread },
  ];
  return (
    <div style={{ width: open ? 220 : 0, minWidth: open ? 220 : 0, overflow: "hidden", background: "#080f1e", borderRight: "1px solid rgba(255,255,255,0.05)", display: "flex", flexDirection: "column", transition: "all 0.3s", zIndex: 10 }}>
      <div style={{ padding: "24px 16px 16px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 32 }}>
          <div style={{ width: 34, height: 34, background: "linear-gradient(135deg,#10b981,#0891b2)", borderRadius: 9, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 16, flexShrink: 0 }}>💧</div>
          <div>
            <div style={{ fontFamily: "'Fraunces',serif", fontSize: 15, fontWeight: 700, color: "#e2e8f0" }}>AquaSmart</div>
            <div style={{ fontSize: 10, color: "#475569" }}>v1.0 · VIT Vellore</div>
          </div>
        </div>
        <div style={{ fontSize: 10, color: "#334155", fontWeight: 700, letterSpacing: "0.1em", marginBottom: 8, paddingLeft: 4 }}>MAIN MENU</div>
        {nav.map(n => (
          <div key={n.id} className={`nav-item ${page === n.id ? "active" : ""}`} onClick={() => setPage(n.id)}>
            <span style={{ fontSize: 15 }}>{n.icon}</span>
            <span style={{ flex: 1 }}>{n.label}</span>
            {n.badge > 0 && <span style={{ background: "#ef4444", color: "white", borderRadius: 10, fontSize: 10, padding: "1px 6px", fontWeight: 700 }}>{n.badge}</span>}
          </div>
        ))}
      </div>
      <div style={{ marginTop: "auto", padding: "16px", borderTop: "1px solid rgba(255,255,255,0.05)" }}>
        <div style={{ fontSize: 11, color: "#334155" }}>System Status</div>
        <div style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 4 }}>
          <div style={{ width: 7, height: 7, borderRadius: "50%", background: "#4ade80" }} className="pulse" />
          <span style={{ fontSize: 12, color: "#4ade80", fontWeight: 500 }}>All Systems Online</span>
        </div>
      </div>
    </div>
  );
}

// ─── Header ──────────────────────────────────────────────────────────────
function Header({ page, setSidebarOpen, sidebarOpen, weather, unread, loginUser }) {
  const titles = { dashboard: "Dashboard", sensors: "Sensor Monitor", schedule: "Irrigation Schedule", allocation: "Water Allocation", reports: "Reports & Analytics", alerts: "Alerts & Notifications" };
  const now = new Date();
  const timeStr = now.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" });
  const dateStr = now.toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" });

  return (
    <div style={{ padding: "20px 24px 0", display: "flex", alignItems: "center", gap: 16, marginBottom: 20 }}>
      <button onClick={() => setSidebarOpen(s => !s)} style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.08)", borderRadius: 8, padding: "6px 10px", color: "#94a3b8", cursor: "pointer", fontSize: 16 }}>☰</button>
      <div style={{ flex: 1 }}>
        <div style={{ fontFamily: "'Fraunces',serif", fontSize: 22, fontWeight: 700, color: "#e2e8f0" }}>{titles[page]}</div>
        <div style={{ fontSize: 12, color: "#475569" }}>{dateStr} · {timeStr}</div>
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 8, background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.07)", borderRadius: 10, padding: "8px 14px", fontSize: 13, color: "#94a3b8" }}>
        <span>{WEATHER_ICONS[weather.condition] || "☀️"}</span>
        <span style={{ color: "#e2e8f0", fontWeight: 600 }}>{weather.temp}°C</span>
        <span>{weather.condition}</span>
      </div>
      <div style={{ width: 34, height: 34, borderRadius: "50%", background: "linear-gradient(135deg,#1e40af,#0891b2)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 14, fontWeight: 700, color: "white" }}>
        {(loginUser || "A")[0].toUpperCase()}
      </div>
    </div>
  );
}

// ─── Dashboard ───────────────────────────────────────────────────────────
function Dashboard({ zones, tankLevel, totalWaterToday, weather, weeklyData, alerts, setPage }) {
  const avgMoisture = (zones.reduce((s, z) => s + z.moisture, 0) / zones.length).toFixed(1);
  const activeZones = zones.filter(z => z.status === "Active").length;

  return (
    <div style={{ display: "grid", gap: 16 }}>
      {/* KPI row */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: 16 }}>
        {[
          { label: "Avg Soil Moisture", value: `${avgMoisture}%`, icon: "🌱", color: "#4ade80", sub: "Across all zones", trend: "+2.3%" },
          { label: "Water Used Today", value: `${(totalWaterToday / 1000).toFixed(2)} m³`, icon: "💧", color: "#22d3ee", sub: `${totalWaterToday} litres`, trend: "-8% vs yesterday" },
          { label: "Active Zones", value: `${activeZones}/${zones.length}`, icon: "⚡", color: "#f59e0b", sub: "Irrigating now", trend: `${zones.length - activeZones} idle` },
          { label: "Tank Level", value: `${tankLevel.toFixed(0)}%`, icon: "🏗️", color: tankLevel < 30 ? "#ef4444" : "#a78bfa", sub: `${(tankLevel * 50).toFixed(0)} L remaining`, trend: tankLevel < 30 ? "⚠ Low" : "Healthy" },
        ].map(k => (
          <div key={k.label} className="stat-card">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
              <div>
                <div style={{ fontSize: 11, color: "#475569", fontWeight: 600, letterSpacing: "0.05em", marginBottom: 6 }}>{k.label.toUpperCase()}</div>
                <div style={{ fontSize: 26, fontWeight: 700, color: k.color, fontFamily: "'DM Mono',monospace", lineHeight: 1 }}>{k.value}</div>
                <div style={{ fontSize: 11, color: "#64748b", marginTop: 4 }}>{k.sub}</div>
              </div>
              <div style={{ fontSize: 22, opacity: 0.8 }}>{k.icon}</div>
            </div>
            <div style={{ marginTop: 10, fontSize: 11, color: "#4ade80" }}>{k.trend}</div>
            <div className="progress-bar" style={{ marginTop: 8 }}>
              <div className="progress-fill" style={{ width: k.label === "Tank Level" ? `${tankLevel}%` : k.label === "Active Zones" ? `${(activeZones / zones.length) * 100}%` : k.label === "Avg Soil Moisture" ? `${avgMoisture}%` : "68%", background: `linear-gradient(90deg,${k.color}88,${k.color})` }} />
            </div>
          </div>
        ))}
      </div>

      {/* Charts row */}
      <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr", gap: 16 }}>
        <div className="card">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
            <div style={{ fontSize: 14, fontWeight: 600, color: "#e2e8f0" }}>Weekly Water Usage</div>
            <span style={{ fontSize: 11, color: "#4ade80", background: "rgba(74,222,128,0.1)", padding: "3px 8px", borderRadius: 6 }}>Last 7 days</span>
          </div>
          <ResponsiveContainer width="100%" height={180}>
            <AreaChart data={weeklyData}>
              <defs>
                <linearGradient id="gUsed" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#10b981" stopOpacity={0.3} /><stop offset="95%" stopColor="#10b981" stopOpacity={0} /></linearGradient>
                <linearGradient id="gOpt" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#22d3ee" stopOpacity={0.2} /><stop offset="95%" stopColor="#22d3ee" stopOpacity={0} /></linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />
              <XAxis dataKey="day" tick={{ fill: "#64748b", fontSize: 11 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fill: "#64748b", fontSize: 11 }} axisLine={false} tickLine={false} />
              <Tooltip contentStyle={{ background: "#0f1e35", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 8, fontSize: 12, color: "#e2e8f0" }} />
              <Area type="monotone" dataKey="used" name="Used (L)" stroke="#10b981" fill="url(#gUsed)" strokeWidth={2} />
              <Area type="monotone" dataKey="optimal" name="Optimal (L)" stroke="#22d3ee" fill="url(#gOpt)" strokeWidth={2} strokeDasharray="4 4" />
            </AreaChart>
          </ResponsiveContainer>
        </div>
        <div className="card">
          <div style={{ fontSize: 14, fontWeight: 600, color: "#e2e8f0", marginBottom: 4 }}>5-Day Forecast</div>
          <div style={{ fontSize: 11, color: "#475569", marginBottom: 14 }}>Weather-based irrigation adjustments</div>
          {weather.forecast.map((f, i) => (
            <div key={i} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "8px 0", borderBottom: i < 4 ? "1px solid rgba(255,255,255,0.04)" : undefined }}>
              <span style={{ fontSize: 12, color: "#94a3b8", width: 50 }}>{f.day}</span>
              <span style={{ fontSize: 18 }}>{f.icon}</span>
              <span style={{ fontSize: 13, fontWeight: 600, color: "#e2e8f0", fontFamily: "'DM Mono'" }}>{f.temp}°C</span>
              <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
                <span style={{ fontSize: 10 }}>💧</span>
                <span style={{ fontSize: 11, color: "#22d3ee" }}>{f.rain}%</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Zone grid */}
      <div className="card">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
          <div style={{ fontSize: 14, fontWeight: 600, color: "#e2e8f0" }}>Zone Status Overview</div>
          <button className="btn-ghost" onClick={() => setPage("sensors")}>Manage Zones</button>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 12 }}>
          {zones.map(z => (
            <div key={z.id} style={{ background: "rgba(255,255,255,0.03)", border: `1px solid ${z.status === "Active" ? `${z.color}40` : "rgba(255,255,255,0.06)"}`, borderRadius: 12, padding: 14, transition: "all 0.3s", cursor: "pointer" }}
              onClick={() => { setSelectedZone(z.id); setPage("sensors"); }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 10 }}>
                <div>
                  <div style={{ fontWeight: 600, color: "#e2e8f0", fontSize: 13 }}>{z.name}</div>
                  <div style={{ fontSize: 11, color: "#64748b" }}>{z.crop} · {z.area}</div>
                </div>
                <span style={{ fontSize: 10, padding: "3px 8px", borderRadius: 20, background: z.status === "Active" ? "rgba(74,222,128,0.15)" : "rgba(255,255,255,0.06)", color: z.status === "Active" ? "#4ade80" : "#94a3b8", fontWeight: 600 }}>{z.status}</span>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                <MiniStat label="Moisture" value={`${z.moisture.toFixed(0)}%`} color={z.moisture < 50 ? "#ef4444" : z.moisture > 70 ? "#22d3ee" : "#4ade80"} />
                <MiniStat label="Temp" value={`${z.temperature.toFixed(1)}°C`} color="#f59e0b" />
              </div>
              <div style={{ marginTop: 10 }}>
                <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
                  <span style={{ fontSize: 10, color: "#64748b" }}>Soil Moisture</span>
                  <span style={{ fontSize: 10, color: "#94a3b8", fontFamily: "'DM Mono'" }}>{z.moisture.toFixed(0)}%</span>
                </div>
                <div className="progress-bar">
                  <div className="progress-fill" style={{ width: `${z.moisture}%`, background: `linear-gradient(90deg,${z.color}88,${z.color})` }} />
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Recent alerts */}
      <div className="card">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
          <div style={{ fontSize: 14, fontWeight: 600, color: "#e2e8f0" }}>Recent Alerts</div>
          <button className="btn-ghost" onClick={() => setPage("alerts")}>View All</button>
        </div>
        {alerts.slice(0, 4).map(a => (
          <div key={a.id} style={{ display: "flex", gap: 12, padding: "10px 0", borderBottom: "1px solid rgba(255,255,255,0.04)", alignItems: "flex-start" }}>
            <span style={{ fontSize: 16, marginTop: 1 }}>{{ warning: "⚠️", info: "ℹ️", error: "🔴", success: "✅" }[a.type]}</span>
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 13, color: a.read ? "#64748b" : "#e2e8f0", fontWeight: a.read ? 400 : 500 }}>{a.msg}</div>
              <div style={{ fontSize: 11, color: "#475569", marginTop: 2 }}>{a.zone} · {a.time}</div>
            </div>
            {!a.read && <div style={{ width: 7, height: 7, borderRadius: "50%", background: "#4ade80", marginTop: 4 }} className="pulse" />}
          </div>
        ))}
      </div>
    </div>
  );
}

function MiniStat({ label, value, color }) {
  return (
    <div style={{ background: "rgba(0,0,0,0.2)", borderRadius: 8, padding: "6px 10px" }}>
      <div style={{ fontSize: 10, color: "#475569" }}>{label}</div>
      <div style={{ fontSize: 14, fontWeight: 700, color, fontFamily: "'DM Mono'" }}>{value}</div>
    </div>
  );
}

// ─── Sensor Page ──────────────────────────────────────────────────────────
function SensorPage({ zones, selectedZone, setSelectedZone, toggleIrrigation }) {
  const getSuggestion = (z) => {
    if (z.moisture < 25) return "💧 Irrigate immediately";
    if (z.temperature > 35) return "🔥 High temp - increase water";
    if (z.humidity < 40) return "🌬️ Dry air detected";
    return "✅ Conditions optimal";
  };
  const sel = selectedZone != null ? zones.find(z => z.id === selectedZone) : zones[0];
  return (
    <div style={{ display: "grid", gridTemplateColumns: "280px 1fr", gap: 16 }}>
      {/* List */}
      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        {zones.map(z => (
          <div key={z.id} onClick={() => setSelectedZone(z.id)}
            style={{ background: (selectedZone || 1) === z.id ? "linear-gradient(135deg,rgba(16,185,129,0.15),rgba(34,211,238,0.08))" : "rgba(255,255,255,0.03)", border: `1px solid ${(selectedZone || 1) === z.id ? `${z.color}50` : "rgba(255,255,255,0.07)"}`, borderRadius: 12, padding: 14, cursor: "pointer", transition: "all 0.2s" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
              <div style={{ fontWeight: 600, color: "#e2e8f0", fontSize: 13 }}>{z.name} – {z.crop}</div>
              <div style={{ width: 8, height: 8, borderRadius: "50%", background: z.status === "Active" ? "#4ade80" : "#475569" }} className={z.status === "Active" ? "pulse" : ""} />
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 6 }}>
              {[["💧", `${z.moisture.toFixed(0)}%`, "#22d3ee"], [" 🌡", `${z.temperature.toFixed(0)}°`, "#f59e0b"], ["💨", `${z.humidity.toFixed(0)}%`, "#a78bfa"]].map(([ic, v, c]) => (
                <div key={ic} style={{ textAlign: "center", background: "rgba(0,0,0,0.2)", borderRadius: 6, padding: "4px" }}>
                  <div style={{ fontSize: 13 }}>{ic}</div>
                  <div style={{ fontSize: 12, color: c, fontFamily: "'DM Mono'", fontWeight: 600 }}>{v}</div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>

      {/* Detail */}
      <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        <div className="card">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
            <div>
              <div style={{ fontFamily: "'Fraunces',serif", fontSize: 20, color: "#e2e8f0" }}>{sel.name} – {sel.crop}</div>
              <div style={{ fontSize: 12, color: "#64748b" }}>Area: {sel.area} · Priority: <span style={{ color: sel.priority === "High" ? "#ef4444" : sel.priority === "Medium" ? "#f59e0b" : "#4ade80" }}>{sel.priority}</span></div>
            </div>
            <span style={{ padding: "5px 12px", borderRadius: 20, background: sel.status === "Active" ? "rgba(74,222,128,0.15)" : "rgba(255,255,255,0.05)", color: sel.status === "Active" ? "#4ade80" : "#94a3b8", fontSize: 12, fontWeight: 600 }}>{sel.status}</span>
            <button
              className="btn-primary"
              style={{ marginTop: 10 }}
              onClick={() => toggleIrrigation(sel.id)}
            >
              {sel.status === "Active" ? "Stop Irrigation" : "Start Irrigation"}
            </button>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: 12 }}>
            {[
              { label: "Soil Moisture", value: `${sel.moisture.toFixed(1)}%`, icon: "🌱", color: "#22d3ee", target: "40–70%" },
              { label: "Temperature", value: `${sel.temperature.toFixed(1)}°C`, icon: "🌡️", color: "#f59e0b", target: "20–35°C" },
              { label: "Humidity", value: `${sel.humidity.toFixed(1)}%`, icon: "💨", color: "#a78bfa", target: "50–80%" },
              { label: "Flow Rate", value: `${sel.flowRate.toFixed(2)} L/min`, icon: "⚙️", color: "#4ade80", target: "2–5 L/min" },
            ].map(s => (
              <div key={s.label} style={{ background: "rgba(0,0,0,0.2)", borderRadius: 12, padding: 14, textAlign: "center" }}>
                <div style={{ fontSize: 22, marginBottom: 6 }}>{s.icon}</div>
                <div style={{ fontSize: 20, fontWeight: 700, color: s.color, fontFamily: "'DM Mono'" }}>{s.value}</div>
                <div style={{ fontSize: 11, color: "#64748b", marginTop: 2 }}>{s.label}</div>
                <div style={{ fontSize: 10, color: "#334155", marginTop: 2 }}>Target: {s.target}</div>
              </div>
            ))}
          </div>
          <div style={{ marginTop: 12, color: "#4ade80", fontSize: 13 }}>
            {getSuggestion(sel)}
          </div>
        </div>

        <div className="card">
          <div style={{ fontSize: 14, fontWeight: 600, color: "#e2e8f0", marginBottom: 14 }}>24h Soil Moisture Trend</div>
          <ResponsiveContainer width="100%" height={160}>
            <AreaChart data={sel.moistureHistory}>
              <defs>
                <linearGradient id="gMoist" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#22d3ee" stopOpacity={0.3} /><stop offset="95%" stopColor="#22d3ee" stopOpacity={0} /></linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />
              <XAxis dataKey="time" tick={{ fill: "#64748b", fontSize: 10 }} axisLine={false} tickLine={false} interval={3} />
              <YAxis domain={[0, 100]} tick={{ fill: "#64748b", fontSize: 10 }} axisLine={false} tickLine={false} />
              <Tooltip contentStyle={{ background: "#0f1e35", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 8, fontSize: 12, color: "#e2e8f0" }} />
              <Area type="monotone" dataKey="value" name="Moisture %" stroke="#22d3ee" fill="url(#gMoist)" strokeWidth={2} dot={false} />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        <div className="card">
          <div style={{ fontSize: 14, fontWeight: 600, color: "#e2e8f0", marginBottom: 14 }}>Temperature History (°C)</div>
          <ResponsiveContainer width="100%" height={140}>
            <LineChart data={sel.tempHistory}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />
              <XAxis dataKey="time" tick={{ fill: "#64748b", fontSize: 10 }} axisLine={false} tickLine={false} interval={3} />
              <YAxis domain={[15, 45]} tick={{ fill: "#64748b", fontSize: 10 }} axisLine={false} tickLine={false} />
              <Tooltip contentStyle={{ background: "#0f1e35", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 8, fontSize: 12, color: "#e2e8f0" }} />
              <Line type="monotone" dataKey="value" name="Temp °C" stroke="#f59e0b" strokeWidth={2} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}

// ─── Schedule Page ────────────────────────────────────────────────────────
function SchedulePage() {
  const [day, setDay] = useState("Today");
  const schedule = SCHEDULE_SEED.filter(s => s.day === day);
  const hours = Array.from({ length: 24 }, (_, i) => i);

  return (
    <div style={{ display: "grid", gap: 16 }}>
      <div className="card">
        <div style={{ display: "flex", gap: 8, marginBottom: 20 }}>
          {["Today", "Tomorrow"].map(d => (
            <button key={d} onClick={() => setDay(d)} style={{ padding: "7px 18px", borderRadius: 8, border: "none", cursor: "pointer", fontWeight: 600, fontSize: 13, background: day === d ? "linear-gradient(135deg,#10b981,#059669)" : "rgba(255,255,255,0.06)", color: day === d ? "white" : "#94a3b8" }}>{d}</button>
          ))}
          <button className="btn-primary" style={{ marginLeft: "auto" }} onClick={() => alert("Add Schedule feature coming soon")}>+ New Schedule</button>
        </div>

        {/* Timeline view */}
        <div style={{ overflowX: "auto", paddingBottom: 8 }}>
          <div style={{ minWidth: 900 }}>
            {/* Hour markers */}
            <div style={{ display: "flex", borderBottom: "1px solid rgba(255,255,255,0.05)", paddingBottom: 6, marginBottom: 8 }}>
              <div style={{ width: 120, flexShrink: 0 }} />
              {[6, 8, 10, 12, 14, 16, 18, 20].map(h => (
                <div key={h} style={{ flex: 1, textAlign: "center", fontSize: 11, color: "#475569" }}>{String(h).padStart(2, "0")}:00</div>
              ))}
            </div>
            {ZONES.map(z => {
              const zSchedules = schedule.filter(s => s.zone === z.name);
              return (
                <div key={z.id} style={{ display: "flex", alignItems: "center", marginBottom: 10, height: 42 }}>
                  <div style={{ width: 120, flexShrink: 0, fontSize: 12, color: "#94a3b8" }}>
                    <span style={{ fontWeight: 600 }}>{z.name}</span>
                    <span style={{ color: "#475569", marginLeft: 4, fontSize: 11 }}>{z.crop}</span>
                  </div>
                  <div style={{ flex: 1, position: "relative", height: 36, background: "rgba(255,255,255,0.02)", borderRadius: 6 }}>
                    {zSchedules.map((s, i) => {
                      const [hh, mm] = s.time.split(":").map(Number);
                      const durMins = parseInt(s.duration);
                      const startPct = ((hh - 6) * 60 + mm) / (14 * 60) * 100;
                      const widthPct = durMins / (14 * 60) * 100;
                      return (
                        <div key={i} style={{ position: "absolute", left: `${startPct}%`, width: `${widthPct}%`, height: "100%", background: `linear-gradient(135deg,${z.color}40,${z.color}20)`, border: `1px solid ${z.color}60`, borderRadius: 6, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", transition: "all 0.2s" }}>
                          <span style={{ fontSize: 10, color: z.color, fontWeight: 600, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", padding: "0 4px" }}>{s.time} · {s.water}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Schedule list */}
      <div className="card">
        <div style={{ fontSize: 14, fontWeight: 600, color: "#e2e8f0", marginBottom: 14 }}>Schedule Details – {day}</div>
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead>
            <tr style={{ borderBottom: "1px solid rgba(255,255,255,0.06)" }}>
              {["Zone", "Crop", "Time", "Duration", "Water", "Status", "Action"].map(h => (
                <th key={h} style={{ textAlign: "left", padding: "8px 12px", fontSize: 11, color: "#475569", fontWeight: 600, letterSpacing: "0.05em" }}>{h.toUpperCase()}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {schedule.map((s, i) => {
              const zColor = ZONES.find(z => z.name === s.zone)?.color || "#4ade80";
              const statusColors = { Completed: "#64748b", Active: "#4ade80", Scheduled: "#22d3ee" };
              return (
                <tr key={i} style={{ borderBottom: "1px solid rgba(255,255,255,0.04)" }}>
                  <td style={{ padding: "12px", fontSize: 13 }}><span style={{ color: zColor, fontWeight: 600 }}>{s.zone}</span></td>
                  <td style={{ padding: "12px", fontSize: 13, color: "#94a3b8" }}>{s.crop}</td>
                  <td style={{ padding: "12px", fontSize: 13, fontFamily: "'DM Mono'", color: "#e2e8f0" }}>{s.time}</td>
                  <td style={{ padding: "12px", fontSize: 13, color: "#94a3b8" }}>{s.duration}</td>
                  <td style={{ padding: "12px", fontSize: 13, color: "#22d3ee", fontFamily: "'DM Mono'" }}>{s.water}</td>
                  <td style={{ padding: "12px" }}><span style={{ fontSize: 11, padding: "3px 10px", borderRadius: 20, background: `${statusColors[s.status]}20`, color: statusColors[s.status], fontWeight: 600 }}>{s.status}</span></td>
                  <td style={{ padding: "12px" }}>
                    {s.status === "Scheduled" && <button className="btn-ghost" style={{ fontSize: 11, padding: "4px 10px" }} onClick={() => alert("Edit feature coming soon")}> Edit</button>}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ─── Allocation Page ──────────────────────────────────────────────────────
function AllocationPage({ zones, totalWaterToday, tankLevel }) {
  const totalAllocated = zones.reduce((s, z) => s + z.waterAllocated, 0);
  const pieData = zones.map(z => ({ name: `${z.name}`, value: Math.round(z.waterAllocated), color: z.color }));

  return (
    <div style={{ display: "grid", gap: 16 }}>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 16 }}>
        {[
          { label: "Total Available", value: `${(tankLevel * 50).toFixed(0)} L`, icon: "🏗️", color: "#a78bfa" },
          { label: "Allocated Today", value: `${Math.round(totalAllocated)} L`, icon: "📋", color: "#22d3ee" },
          { label: "Efficiency Score", value: "87%", icon: "⭐", color: "#4ade80" },
        ].map(k => (
          <div key={k.label} className="stat-card">
            <div style={{ fontSize: 11, color: "#475569", fontWeight: 600, letterSpacing: "0.05em", marginBottom: 6 }}>{k.label.toUpperCase()}</div>
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <span style={{ fontSize: 24 }}>{k.icon}</span>
              <span style={{ fontSize: 28, fontWeight: 700, color: k.color, fontFamily: "'DM Mono'" }}>{k.value}</span>
            </div>
          </div>
        ))}
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1.2fr 1fr", gap: 16 }}>
        <div className="card">
          <div style={{ fontSize: 14, fontWeight: 600, color: "#e2e8f0", marginBottom: 16 }}>Zone Water Allocation</div>
          {zones.map(z => (
            <div key={z.id} style={{ marginBottom: 14 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 5 }}>
                <div>
                  <span style={{ fontSize: 13, fontWeight: 600, color: z.color }}>{z.name}</span>
                  <span style={{ fontSize: 12, color: "#64748b", marginLeft: 8 }}>{z.crop} · {z.area}</span>
                </div>
                <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                  <span style={{ fontSize: 12, color: "#e2e8f0", fontFamily: "'DM Mono'" }}>{z.waterAllocated.toFixed(0)} L</span>
                  <span style={{ fontSize: 10, padding: "2px 7px", borderRadius: 10, background: `rgba(${z.priority === "High" ? "239,68,68" : z.priority === "Medium" ? "245,158,11" : "74,222,128"},0.15)`, color: z.priority === "High" ? "#ef4444" : z.priority === "Medium" ? "#f59e0b" : "#4ade80" }}>{z.priority}</span>
                </div>
              </div>
              <div className="progress-bar">
                <div className="progress-fill" style={{ width: `${(z.waterAllocated / totalAllocated) * 100}%`, background: `linear-gradient(90deg,${z.color}88,${z.color})` }} />
              </div>
              <div style={{ fontSize: 10, color: "#475569", marginTop: 3 }}>{((z.waterAllocated / totalAllocated) * 100).toFixed(1)}% of total allocation</div>
            </div>
          ))}
        </div>

        <div className="card" style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ fontSize: 14, fontWeight: 600, color: "#e2e8f0", marginBottom: 10 }}>Allocation Distribution</div>
          <ResponsiveContainer width="100%" height={200}>
            <PieChart>
              <Pie data={pieData} cx="50%" cy="50%" innerRadius={50} outerRadius={80} paddingAngle={3} dataKey="value">
                {pieData.map((e, i) => <Cell key={i} fill={e.color} opacity={0.85} />)}
              </Pie>
              <Tooltip contentStyle={{ background: "#0f1e35", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 8, fontSize: 12, color: "#e2e8f0" }} />
            </PieChart>
          </ResponsiveContainer>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6, marginTop: 8 }}>
            {pieData.map(d => (
              <div key={d.name} style={{ display: "flex", alignItems: "center", gap: 6 }}>
                <div style={{ width: 8, height: 8, borderRadius: 2, background: d.color, flexShrink: 0 }} />
                <span style={{ fontSize: 11, color: "#94a3b8" }}>{d.name}: <span style={{ color: "#e2e8f0", fontFamily: "'DM Mono'" }}>{d.value}L</span></span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Reports Page ─────────────────────────────────────────────────────────
function ReportsPage({ weeklyData, zones }) {
  const efficiency = zones.map(z => ({ zone: z.name, efficiency: Math.floor(70 + Math.random() * 28), saved: Math.floor(50 + Math.random() * 150) }));
  return (
    <div style={{ display: "grid", gap: 16 }}>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
        <div className="card">
          <div style={{ fontSize: 14, fontWeight: 600, color: "#e2e8f0", marginBottom: 14 }}>Weekly Water Used vs Optimal</div>
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={weeklyData} barGap={2}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />
              <XAxis dataKey="day" tick={{ fill: "#64748b", fontSize: 11 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fill: "#64748b", fontSize: 11 }} axisLine={false} tickLine={false} />
              <Tooltip contentStyle={{ background: "#0f1e35", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 8, fontSize: 12, color: "#e2e8f0" }} />
              <Bar dataKey="used" name="Used (L)" fill="#10b981" radius={[4, 4, 0, 0]} opacity={0.8} />
              <Bar dataKey="optimal" name="Optimal (L)" fill="#22d3ee" radius={[4, 4, 0, 0]} opacity={0.5} />
            </BarChart>
          </ResponsiveContainer>
        </div>
        <div className="card">
          <div style={{ fontSize: 14, fontWeight: 600, color: "#e2e8f0", marginBottom: 14 }}>Water Savings per Zone (L)</div>
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={efficiency} layout="vertical">
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />
              <XAxis type="number" tick={{ fill: "#64748b", fontSize: 11 }} axisLine={false} tickLine={false} />
              <YAxis dataKey="zone" type="category" tick={{ fill: "#94a3b8", fontSize: 11 }} axisLine={false} tickLine={false} width={50} />
              <Tooltip contentStyle={{ background: "#0f1e35", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 8, fontSize: 12, color: "#e2e8f0" }} />
              <Bar dataKey="saved" name="Water Saved (L)" fill="#4ade80" radius={[0, 4, 4, 0]} opacity={0.8} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="card">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
          <div style={{ fontSize: 14, fontWeight: 600, color: "#e2e8f0" }}>Zone Efficiency Report</div>
          <button
            className="btn-primary"
            onClick={() => window.print()}
          >
            ⬇ Export PDF
          </button>
        </div>
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead>
            <tr style={{ borderBottom: "1px solid rgba(255,255,255,0.06)" }}>
              {["Zone", "Crop", "Efficiency", "Water Saved", "Status"].map(h => (
                <th key={h} style={{ textAlign: "left", padding: "8px 12px", fontSize: 11, color: "#475569", fontWeight: 600 }}>{h.toUpperCase()}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {zones.map((z, i) => (
              <tr key={z.id} style={{ borderBottom: "1px solid rgba(255,255,255,0.04)" }}>
                <td style={{ padding: "12px", fontSize: 13, color: z.color, fontWeight: 600 }}>{z.name}</td>
                <td style={{ padding: "12px", fontSize: 13, color: "#94a3b8" }}>{z.crop}</td>
                <td style={{ padding: "12px" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <div className="progress-bar" style={{ width: 80 }}>
                      <div className="progress-fill" style={{ width: `${efficiency[i]?.efficiency || 80}%`, background: "linear-gradient(90deg,#10b981,#4ade80)" }} />
                    </div>
                    <span style={{ fontSize: 12, fontFamily: "'DM Mono'", color: "#4ade80" }}>{efficiency[i]?.efficiency || 80}%</span>
                  </div>
                </td>
                <td style={{ padding: "12px", fontSize: 13, color: "#22d3ee", fontFamily: "'DM Mono'" }}>{efficiency[i]?.saved || 100} L</td>
                <td style={{ padding: "12px" }}><span style={{ fontSize: 11, padding: "3px 10px", borderRadius: 20, background: "rgba(74,222,128,0.12)", color: "#4ade80", fontWeight: 600 }}>Optimal</span></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ─── Alerts Page ──────────────────────────────────────────────────────────
function AlertsPage({ alerts, setAlerts }) {
  const markAll = () => setAlerts(a => a.map(x => ({ ...x, read: true })));
  const typeColor = { warning: "#f59e0b", info: "#22d3ee", error: "#ef4444", success: "#4ade80" };
  const typeIcon = { warning: "⚠️", info: "ℹ️", error: "🔴", success: "✅" };

  return (
    <div style={{ display: "grid", gap: 16 }}>
      <div className="card">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
          <div>
            <div style={{ fontSize: 14, fontWeight: 600, color: "#e2e8f0" }}>All Notifications</div>
            <div style={{ fontSize: 12, color: "#64748b", marginTop: 2 }}>{alerts.filter(a => !a.read).length} unread</div>
          </div>
          <button className="btn-ghost" onClick={markAll}>Mark all as read</button>
        </div>
        {alerts.map((a, i) => (
          <div key={a.id} className="slide-in" style={{ display: "flex", gap: 14, padding: "14px 0", borderBottom: i < alerts.length - 1 ? "1px solid rgba(255,255,255,0.04)" : undefined, opacity: a.read ? 0.6 : 1, transition: "opacity 0.3s" }}>
            <div style={{ width: 36, height: 36, borderRadius: 10, background: `${typeColor[a.type]}18`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 18, flexShrink: 0 }}>{typeIcon[a.type]}</div>
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 13, color: a.read ? "#64748b" : "#e2e8f0", fontWeight: a.read ? 400 : 500 }}>{a.msg}</div>
              <div style={{ display: "flex", gap: 10, marginTop: 4 }}>
                <span style={{ fontSize: 11, color: typeColor[a.type], background: `${typeColor[a.type]}15`, padding: "2px 8px", borderRadius: 10 }}>{a.zone}</span>
                <span style={{ fontSize: 11, color: "#475569" }}>{a.time}</span>
              </div>
            </div>
            {!a.read && <button onClick={() => setAlerts(al => al.map(x => x.id === a.id ? { ...x, read: true } : x))} style={{ background: "none", border: "none", color: "#4ade80", cursor: "pointer", fontSize: 18 }}>✓</button>}
          </div>
        ))}
      </div>

      {/* Alert threshold settings */}
      <div className="card">
        <div style={{ fontSize: 14, fontWeight: 600, color: "#e2e8f0", marginBottom: 16 }}>Alert Thresholds</div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
          {[
            { label: "Minimum Soil Moisture Alert", unit: "%", default: 25, color: "#22d3ee" },
            { label: "Maximum Temperature Alert", unit: "°C", default: 38, color: "#f59e0b" },
            { label: "Low Tank Level Warning", unit: "%", default: 20, color: "#a78bfa" },
            { label: "Max Daily Water Usage", unit: "L", default: 2000, color: "#4ade80" },
          ].map(t => (
            <ThresholdControl key={t.label} {...t} />
          ))}
        </div>
      </div>
    </div>
  );
}

function ThresholdControl({ label, unit, default: def, color }) {
  const [val, setVal] = useState(def);
  return (
    <div style={{ background: "rgba(0,0,0,0.2)", borderRadius: 10, padding: 14 }}>
      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}>
        <span style={{ fontSize: 12, color: "#94a3b8" }}>{label}</span>
        <span style={{ fontSize: 14, fontWeight: 700, color, fontFamily: "'DM Mono'" }}>{val}{unit}</span>
      </div>
      <input type="range" min={unit === "°C" ? 15 : unit === "L" ? 500 : 5} max={unit === "°C" ? 50 : unit === "L" ? 5000 : 100} value={val} onChange={e => setVal(Number(e.target.value))} />
    </div>
  );
}
