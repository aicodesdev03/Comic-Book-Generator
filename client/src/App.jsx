import React, { useState, useEffect, useRef } from "react";
import {
  BookOpen,
  Film,
  Upload,
  LogOut,
  FolderGit2,
  Plus,
  Move,
  Play,
  ArrowLeft,
  User,
  Database,
  Save,
  Trash2,
  Sparkles,
  Sliders,
  ChevronLeft,
  ChevronRight,
  Zap,
  Layers,
  Eye,
  Shield,
  ArrowRight,
  Lock,
} from "lucide-react";

/* ── Colour helpers ───────────────────────────────────── */
function charColor(name) {
  const n = name ? name.toLowerCase() : "";
  if (n.includes("llm"))      return "#00f0ff"; // Cyan
  if (n.includes("rag"))      return "#ff0055"; // Pink
  if (n.includes("vector"))   return "#39ff14"; // Green
  if (n.includes("engineer")) return "#ffaa00"; // Orange
  return "#ffffff";
}

function charAvatar(name) {
  const n = name ? name.toLowerCase() : "";
  if (n.includes("llm"))    return "/assets/characters/llm.png";
  if (n.includes("rag"))    return "/assets/characters/rag.png";
  if (n.includes("vector")) return "/assets/characters/vector_db.png";
  return "/assets/characters/engineer.png";
}

/* ── Default character list (used when server is offline) */
const DEFAULT_CHARS = [
  { id: 1, name: "LLM",       role: "Overconfident Genius",   visual_desc: "Spiky white hair, glowing cyan eyes, smug smirk.",          personality: "Confident, verbose, sweats when wrong.",         color: "#00f0ff" },
  { id: 2, name: "RAG",       role: "Quiet Fact-Checker",     visual_desc: "Black hair, glasses, deadpan, holding holographic book.",   personality: "Literal, calm, documentation addict.",           color: "#ff007f" },
  { id: 3, name: "Vector DB", role: "Memory Whisperer",       visual_desc: "Grey hoodie, neon-green matrix symbols glowing on cloth.",  personality: "Mysterious, talks in dimensions, searches vibes.", color: "#39ff14" },
  { id: 4, name: "Engineer",  role: "Stressed Developer",     visual_desc: "Messy hair, coffee mug, eye twitching, error holograms.",   personality: "Straight-man, keeps the service from exploding.", color: "#ffaa00" },
];

export default function App() {
  /* Auth State */
  const [token, setToken] = useState(null);
  const [username, setUsername] = useState("");
  const [authView, setAuthView] = useState("login");
  const [emailIn, setEmailIn] = useState("");
  const [passIn, setPassIn] = useState("");
  const [userIn, setUserIn] = useState("");
  const [authErr, setAuthErr] = useState("");

  /* Navigation */
  const [view, setView] = useState("home"); // home, auth, dashboard, studio, reel, lore
  const [authMode, setAuthMode] = useState("login"); // which auth tab is active

  /* Workspace & Comic Data */
  const [projects, setProjects] = useState([]);
  const [selProject, setSelProject] = useState(null);
  const [selComic, setSelComic] = useState(null);

  /* Upload & Generator Swarm States */
  const [titleIn, setTitleIn] = useState("");
  const [fileIn, setFileIn] = useState(null);
  const [textInput, setTextInput] = useState("");
  const [uploading, setUploading] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [genStep, setGenStep] = useState(0);
  const [agentLogs, setAgentLogs] = useState([]);
  const [isDragOver, setIsDragOver] = useState(false);

  /* Speech Bubble & Panel Editor */
  const [selPanel, setSelPanel] = useState(null);
  const [selBubble, setSelBubble] = useState(null);
  const [bubbleText, setBubbleText] = useState("");
  const [bubbleChar, setBubbleChar] = useState("LLM");
  const [savingComic, setSavingComic] = useState(false);

  /* Short-form Reel synchronisation */
  const [playing, setPlaying] = useState(false);
  const [reelTime, setReelTime] = useState(0);
  const [activeSub, setActiveSub] = useState(null);
  const videoRef = useRef(null);

  /* Qdrant Technical Lore Index */
  const [characters, setCharacters] = useState(DEFAULT_CHARS);
  const [loreList, setLoreList] = useState([]);
  const [searchQ, setSearchQ] = useState("");
  const [vecResults, setVecResults] = useState(null);
  const [loreLoad, setLoreLoad] = useState(false);
  const [newConcept, setNewConcept] = useState("");
  const [newExplanation, setNewExplanation] = useState("");
  const [addingLore, setAddingLore] = useState(false);

  /* Responsive styling injection */
  useEffect(() => {
    const style = document.createElement("style");
    style.textContent = `
      @media (min-width: 1024px) {
        .dashboard-grid  { grid-template-columns: 2fr 1fr !important; }
        .studio-split    { grid-template-columns: 2fr 1fr !important; }
        .reel-split      { grid-template-columns: 1fr 2fr !important; }
      }
      @media (min-width: 768px) {
        .char-grid       { grid-template-columns: repeat(2,1fr) !important; }
      }
      @media print {
        body { background: white !important; color: black !important; }
        nav, footer, .cyber-btn, .studio-split > :nth-child(2), .no-print { display: none !important; }
        .manga-grid { border: 4px solid #000 !important; background: white !important; gap: 20px !important; }
        .manga-panel { border: 2px solid #000 !important; page-break-inside: avoid; }
      }
    `;
    document.head.appendChild(style);
    return () => document.head.removeChild(style);
  }, []);

  /* Restore Authentication state */
  useEffect(() => {
    const t = localStorage.getItem("token");
    const u = localStorage.getItem("username");
    if (t && u) {
      setToken(t);
      setUsername(u);
      setView("dashboard");
    }
    loadCharacters();
  }, []);

  /* Reload workspaces when logged in */
  useEffect(() => {
    if (token) {
      loadProjects();
      loadLore();
    }
  }, [token]);

  /* Load bubble info on selection */
  useEffect(() => {
    if (selPanel && selBubble !== null) {
      const bubble = selPanel.bubbles[selBubble];
      if (bubble) {
        setBubbleText(bubble.text);
        setBubbleChar(bubble.char);
      }
    }
  }, [selPanel, selBubble]);

  const authHeader = () => ({ "Authorization": `Bearer ${token}` });

  /* API Actions */
  const loadCharacters = async () => {
    try {
      const r = await fetch("/api/characters");
      if (r.ok) setCharacters(await r.json());
    } catch { /* offline fallback to DEFAULT_CHARS */ }
  };

  const loadProjects = async () => {
    try {
      const r = await fetch("/api/projects", { headers: authHeader() });
      if (r.ok) setProjects(await r.json());
    } catch { console.error("Error fetching projects"); }
  };

  const loadLore = async (q = "") => {
    try {
      const url = q ? `/api/lore?query=${encodeURIComponent(q)}` : "/api/lore";
      const r = await fetch(url);
      if (r.ok) {
        if (q) {
          setVecResults(await r.json());
        } else {
          setLoreList(await r.json());
        }
      }
    } catch { /* server offline */ }
  };

  /* Authentication */
  const handleAuth = async (e) => {
    e.preventDefault();
    setAuthErr("");
    const endpoint = authView === "login" ? "login" : "register";
    const body = authView === "login"
      ? { email: emailIn, password: passIn }
      : { username: userIn, email: emailIn, password: passIn };

    try {
      const r = await fetch(`/api/auth/${endpoint}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || "Auth request failed");
      localStorage.setItem("token", d.token);
      localStorage.setItem("username", d.username);
      setToken(d.token);
      setUsername(d.username);
      setView("dashboard");
    } catch (err) {
      setAuthErr(err.message);
    }
  };

  const logout = () => {
    localStorage.clear();
    setToken(null);
    setUsername("");
    setView("home");
  };

  /* Navigate to auth and set desired tab */
  const goToAuth = (mode = "login") => {
    setAuthMode(mode);
    setAuthView(mode);
    setAuthErr("");
    setView("auth");
  };

  /* Document Uploading */
  const handleUpload = async (e) => {
    if (e) e.preventDefault();
    if (!fileIn && !textInput.trim()) {
      return alert("Please select a document file or write manual text context first.");
    }
    
    setUploading(true);
    const fd = new FormData();
    if (fileIn) {
      fd.append("file", fileIn);
    } else {
      // Create a virtual text file
      const blob = new Blob([textInput], { type: "text/plain" });
      fd.append("file", blob, `${titleIn.replace(/\s+/g, "_") || "notes"}.txt`);
    }
    fd.append("title", titleIn || (fileIn ? fileIn.name.split(".")[0] : "AI Story Note"));

    try {
      const r = await fetch("/api/projects/upload", {
        method: "POST",
        headers: authHeader(),
        body: fd
      });
      if (r.ok) {
        setTitleIn("");
        setFileIn(null);
        setTextInput("");
        loadProjects();
      } else {
        const err = await r.json();
        alert(`Upload error: ${err.error}`);
      }
    } catch (err) {
      alert("Failed to upload document.");
    } finally {
      setUploading(false);
    }
  };

  /* CrewAI / JavaScript Agent Swarm Workflow Orchestrator */
  const SWARM_STEPS = [
    { label: "Document Analyzer Agent", text: "Analyzing raw text segments & extracting core concepts..." },
    { label: "Story Writer Agent", text: "Converting document insights into comedy office dialogues..." },
    { label: "Scene Planner Agent", text: "Mapping script panels to dynamic skewed layout configurations..." },
    { label: "Character Generator Agent", text: "Configuring visual traits to ensure character styling consistency..." },
    { label: "Prompt Engineering Agent", text: "Compiling high-fidelity text prompts for Animagine XL diffusion model..." },
    { label: "Comic Panel Generator Agent", text: "Invoking Replicate image synthesis nodes..." },
    { label: "Narration Agent", text: "Aligning timings for video reels & generating subtitles synchronisation..." }
  ];

  const triggerAgentSwarm = async (proj) => {
    setGenerating(true);
    setSelProject(proj);
    setGenStep(0);
    setAgentLogs([`[SYSTEM] Spawning intelligent CrewAI Agent swarm for project: "${proj.title}"`]);

    const logTimer = setInterval(() => {
      setGenStep(prev => {
        const next = prev + 1;
        if (next < SWARM_STEPS.length) {
          setAgentLogs(logs => [
            ...logs,
            `[ACTIVE] ${SWARM_STEPS[next].label}: ${SWARM_STEPS[next].text}`
          ]);
          return next;
        }
        clearInterval(logTimer);
        return prev;
      });
    }, 2800);

    try {
      const r = await fetch("/api/comics/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeader() },
        body: JSON.stringify({ projectId: proj.id }),
      });
      
      if (r.ok) {
        // Poll for completed comic status
        const checkStatus = async () => {
          try {
            const getComicRes = await fetch(`/api/comics/${proj.id}`, { headers: authHeader() });
            if (getComicRes.ok) {
              const comic = await getComicRes.json();
              clearInterval(logTimer);
              setAgentLogs(l => [
                ...l,
                "[SYSTEM] Replicate graphics rendering completed.",
                "[SYSTEM] Qdrant semantic coordinates mapped.",
                "[DONE] Comic book compiled successfully!"
              ]);
              setTimeout(() => {
                setSelComic(comic);
                setView("studio");
                setGenerating(false);
                setAgentLogs([]);
                loadProjects();
              }, 1200);
            } else {
              // Re-check after 3 seconds
              setTimeout(checkStatus, 3000);
            }
          } catch {
            setTimeout(checkStatus, 3000);
          }
        };
        setTimeout(checkStatus, 3000);
      } else {
        clearInterval(logTimer);
        setGenerating(false);
        alert("Failed to spawn agent swarm.");
      }
    } catch {
      clearInterval(logTimer);
      setGenerating(false);
    }
  };

  const openComicStudio = async (proj) => {
    setSelProject(proj);
    try {
      const r = await fetch(`/api/comics/${proj.id}`, { headers: authHeader() });
      if (r.ok) {
        setSelComic(await r.json());
        setView("studio");
      } else {
        triggerAgentSwarm(proj);
      }
    } catch {
      triggerAgentSwarm(proj);
    }
  };

  /* Bubble repositioning and content updates */
  const moveBubble = (direction) => {
    if (!selComic || !selPanel || selBubble === null) return;
    const updated = JSON.parse(JSON.stringify(selComic));
    for (const page of updated.pages) {
      const p = page.panels.find(p => p.panelId === selPanel.panelId);
      if (!p) continue;
      const b = p.bubbles[selBubble];
      
      const step = 5;
      if (direction === "left")  b.x = Math.max(0, b.x - step);
      if (direction === "right") b.x = Math.min(100, b.x + step);
      if (direction === "up")    b.y = Math.max(0, b.y - step);
      if (direction === "down")  b.y = Math.min(100, b.y + step);
      
      setSelPanel({ ...p });
    }
    setSelComic(updated);
  };

  const updateBubbleContent = () => {
    if (!selComic || !selPanel || selBubble === null) return;
    const updated = JSON.parse(JSON.stringify(selComic));
    for (const page of updated.pages) {
      const p = page.panels.find(p => p.panelId === selPanel.panelId);
      if (!p) continue;
      p.bubbles[selBubble].text = bubbleText;
      p.bubbles[selBubble].char = bubbleChar;
      setSelPanel({ ...p });
    }
    setSelComic(updated);
  };

  const deleteBubble = () => {
    if (!selComic || !selPanel || selBubble === null) return;
    if (!confirm("Delete this dialogue bubble?")) return;
    
    const updated = JSON.parse(JSON.stringify(selComic));
    for (const page of updated.pages) {
      const p = page.panels.find(p => p.panelId === selPanel.panelId);
      if (!p) continue;
      p.bubbles.splice(selBubble, 1);
      setSelPanel({ ...p });
    }
    setSelComic(updated);
    setSelBubble(null);
  };

  const addBubble = () => {
    if (!selComic || !selPanel) return;
    const updated = JSON.parse(JSON.stringify(selComic));
    for (const page of updated.pages) {
      const p = page.panels.find(p => p.panelId === selPanel.panelId);
      if (!p) continue;
      p.bubbles.push({
        char: "Engineer",
        text: "New dialogue bubble...",
        x: 40,
        y: 40
      });
      setSelPanel({ ...p });
      setSelBubble(p.bubbles.length - 1);
    }
    setSelComic(updated);
  };

  const saveComicLayout = async () => {
    if (!selComic || !selProject) return;
    setSavingComic(true);
    try {
      const r = await fetch("/api/comics/save", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeader() },
        body: JSON.stringify({ projectId: selProject.id, comic: selComic }),
      });
      if (r.ok) {
        const saved = await r.json();
        setSelComic(saved);
        alert("Comic changes saved successfully!");
      } else {
        alert("Failed to save comic changes.");
      }
    } catch {
      alert("Error saving comic layout.");
    } finally {
      setSavingComic(false);
    }
  };

  /* Subtitle sync playback triggers */
  const onTimeUpdate = () => {
    if (!videoRef.current || !selComic) return;
    const time = videoRef.current.currentTime;
    setReelTime(time);
    const sub = selComic.subtitles.find(s => time >= s.start && time <= s.end);
    setActiveSub(sub || null);
  };

  const toggleReelPlayback = () => {
    if (!videoRef.current) return;
    if (playing) {
      videoRef.current.pause();
    } else {
      videoRef.current.play().catch(() => {});
    }
    setPlaying(!playing);
  };

  /* Qdrant Lore Form submission */
  const handleAddLore = async (e) => {
    e.preventDefault();
    if (!newConcept.trim() || !newExplanation.trim()) return;
    setAddingLore(true);
    try {
      const r = await fetch("/api/lore/add", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeader() },
        body: JSON.stringify({ concept: newConcept, explanation: newExplanation })
      });
      if (r.ok) {
        setNewConcept("");
        setNewExplanation("");
        loadLore();
        alert("Semantic concept saved into Qdrant index!");
      }
    } catch {
      alert("Failed to add concept.");
    } finally {
      setAddingLore(false);
    }
  };

  /* Drag-and-drop triggers */
  const handleDragOver = (e) => {
    e.preventDefault();
    setIsDragOver(true);
  };

  const handleDragLeave = () => {
    setIsDragOver(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragOver(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      setFileIn(e.dataTransfer.files[0]);
    }
  };

  const inputStyle = {
    background: "#F9FAFB",
    border: "1px solid #E5E7EB",
    borderRadius: 8,
    color: "#1F2937",
    padding: "12px",
    fontSize: 14,
    width: "100%",
    fontFamily: "inherit",
    outline: "none"
  };

  /* ─────────────────────────────────────────────────────── */
  /*  COMMON NAVBAR COMPONENT                                */
  /* ─────────────────────────────────────────────────────── */
  const renderNavbar = () => (
    <nav style={{
      position: "sticky", top: 0, zIndex: 100,
      borderBottom: "1px solid var(--border-color)",
      background: "rgba(255, 255, 255, 0.9)", backdropFilter: "blur(16px)",
      padding: "16px 24px",
    }}>
      <div style={{ maxWidth: 1280, margin: "0 auto", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        {/* Brand Logo */}
        <div style={{ display: "flex", alignItems: "center", gap: 12, cursor: "pointer" }} onClick={() => setView("home")}>
          <div style={{ width: 32, height: 32, background: "var(--primary)", borderRadius: 8, display: "flex", justifyContent: "center", alignItems: "center", color: "#fff" }}>
            <Zap size={18} />
          </div>
          <h1 style={{ fontSize: 22, fontWeight: 900, fontFamily: "var(--font-display)", color: "var(--text-heading)", letterSpacing: "-0.5px", margin: 0 }}>ComicMind AI</h1>
        </div>
        
        {/* Center Links */}
        <div style={{ display: "flex", gap: 32, alignItems: "center" }} className="nav-links">
          <a href="#" onClick={(e) => { e.preventDefault(); setView("home"); }} style={{ fontSize: 14, fontWeight: 600, color: "var(--text-muted)", textDecoration: "none", cursor: "pointer" }}>Home</a>
          <a href="#" onClick={(e) => { e.preventDefault(); setView("upload"); }} style={{ fontSize: 14, fontWeight: 600, color: "var(--text-muted)", textDecoration: "none", cursor: "pointer" }}>Upload</a>
          <a href="#" onClick={(e) => { e.preventDefault(); setView("contact"); }} style={{ fontSize: 14, fontWeight: 600, color: "var(--text-muted)", textDecoration: "none", cursor: "pointer" }}>Contact</a>
        </div>

        {/* Right Actions */}
        <div style={{ display: "flex", alignItems: "center", gap: 12 }} className="no-print">
          {token ? (
            <>
              {view !== "home" && (
                <button className={`cyber-btn secondary ${view === "lore" ? "active" : ""}`}
                  style={{ padding: "8px 14px", fontSize: 13, borderRadius: 8, borderColor: "var(--border-color)", color: "var(--text-muted)", fontWeight: 600, marginRight: 8 }}
                  onClick={() => setView(view === "lore" ? "dashboard" : "lore")}>
                  <Database size={14} style={{ marginRight: 6 }} />
                  Qdrant Lore Memory
                </button>
              )}
              {view === "home" && (
                <button className="cyber-btn" style={{ padding: "10px 20px", fontSize: 13, borderRadius: 8 }} onClick={() => setView("dashboard")}>
                  Studio Dashboard
                </button>
              )}
              {view !== "home" && (
                <div style={{ display: "flex", alignItems: "center", gap: 8, color: "var(--text-heading)", fontSize: 13, fontWeight: 600, background: "var(--bg-input)", border: "1px solid var(--border-color)", padding: "7px 12px", borderRadius: 8 }}>
                  <User size={14} style={{ color: "var(--primary)" }} /> {username}
                </div>
              )}
              <button onClick={logout} title="Sign Out"
                style={{ background: "#F3F4F6", border: "1px solid var(--border-color)", color: "var(--text-muted)", padding: 8, borderRadius: 8, cursor: "pointer", display: "flex", alignItems: "center" }}>
                <LogOut size={16} />
              </button>
            </>
          ) : (
            <>
              {view === "auth" && authMode === "register" && (
                <button style={{ background: "transparent", border: "none", color: "var(--text-muted)", padding: "10px 20px", fontSize: 14, fontWeight: 600, cursor: "pointer" }} onClick={() => goToAuth("login")}>
                  Log in
                </button>
              )}
              {view === "auth" && authMode === "login" && (
                <button className="cyber-btn" style={{ padding: "10px 20px", fontSize: 13, borderRadius: 8 }} onClick={() => goToAuth("register")}>
                  Start Creating Free
                </button>
              )}
              {view !== "auth" && (
                <>
                  <button style={{ background: "transparent", border: "none", color: "var(--text-muted)", padding: "10px 20px", fontSize: 14, fontWeight: 600, cursor: "pointer" }} onClick={() => goToAuth("login")}>
                    Log in
                  </button>
                  <button className="cyber-btn" style={{ padding: "10px 20px", fontSize: 13, borderRadius: 8 }} onClick={() => goToAuth("register")}>
                    Start Creating Free
                  </button>
                </>
              )}
            </>
          )}
        </div>
      </div>
    </nav>
  );

  /* ─────────────────────────────────────────────────────── */
  /*  USE CASES & CAPABILITIES FOR HOME PAGE                 */
  /* ─────────────────────────────────────────────────────── */
  const useCases = [
    { icon: <BookOpen size={28} />, title: "For Writers & Authors", desc: "Storyboard your novels instantly. Transform chapters and lore bibles into visual manga pitches to attract publishers and fans." },
    { icon: <Zap size={28} />, title: "For Marketers", desc: "Create engaging, thumb-stopping social media comic ads from dry product specs or campaign briefs in seconds." },
    { icon: <User size={28} />, title: "For Educators", desc: "Turn boring study notes and historical texts into visually engaging comic summaries that students actually want to read." },
    { icon: <Sparkles size={28} />, title: "For Fans & Hobbyists", desc: "Bring your fan-fiction and original characters to life without needing to spend years learning how to draw." },
  ];

  const capabilities = [
    { icon: <Eye size={24} />, title: "Consistent Characters", desc: "Our AI remembers your character designs, ensuring they look exactly the same across every single panel." },
    { icon: <Layers size={24} />, title: "Auto-Layout Generation", desc: "Dynamic manga panel sizing and slanted borders are automatically generated based on the pacing of the dialogue." },
    { icon: <Film size={24} />, title: "Cinematic Reel Export", desc: "Export your comic directly as a short-form vertical video with timed subtitle syncs for TikTok or Reels." },
  ];

  const workflowSteps = [
    { num: "01", label: "Upload", desc: "Feed PDF, TXT, or raw notes into the synthesizer" },
    { num: "02", label: "Orchestrate", desc: "CrewAI spawns 7 specialised agents in a swarm" },
    { num: "03", label: "Generate", desc: "Anime panels rendered via Animagine XL diffusion" },
    { num: "04", label: "Edit & Export", desc: "Fine-tune bubbles, export PDF or animated reels" },
  ];

  /* ─────────────────────────────────────────────────────── */
  /*  HOME PAGE (Landing — shown to everyone)                */
  /* ─────────────────────────────────────────────────────── */
  if (view === "home") return (
    <div style={{ minHeight: "100vh", display: "flex", flexDirection: "column" }}>

      {/* ── Navbar ─────────────────────────────── */}
      {renderNavbar()}

      {/* ── Hero Section ──────────────────────── */}
      <section style={{
        position: "relative",
        minHeight: "85vh",
        display: "flex",
        alignItems: "center",
        padding: "80px 24px",
        overflow: "hidden"
      }}>
        {/* Background Image with Overlay */}
        <div style={{
          position: "absolute", inset: 0, zIndex: 0,
          backgroundImage: "url('/assets/hero_bg.png')",
          backgroundSize: "cover",
          backgroundPosition: "center",
        }} />
        <div style={{
          position: "absolute", inset: 0, zIndex: 1,
          background: "linear-gradient(90deg, rgba(255,255,255,0.95) 0%, rgba(255,255,255,0.8) 50%, rgba(255,255,255,0.1) 100%)",
        }} />

        <div style={{ position: "relative", zIndex: 2, maxWidth: 1280, margin: "0 auto", width: "100%", display: "flex", gap: 40, alignItems: "center" }}>
          
          {/* Left Text Content */}
          <div style={{ maxWidth: 640 }}>
            <div style={{ display: "inline-flex", alignItems: "center", gap: 8, marginBottom: 24, padding: "8px 16px", borderRadius: 20, background: "var(--primary-soft)", border: "1px solid var(--primary-glow)" }}>
              <Zap size={14} style={{ color: "var(--primary)" }} />
              <span style={{ fontSize: 13, color: "var(--primary)", fontWeight: 700, letterSpacing: 0.5 }}>AI-Powered Comic Studio</span>
            </div>

            <h1 style={{
              fontSize: "clamp(42px, 6vw, 76px)", fontWeight: 900, lineHeight: 1.05,
              fontFamily: "var(--font-display)", letterSpacing: "-1px", marginBottom: 24,
              color: "var(--text-heading)",
            }}>
              Turn Your Ideas Into <span className="hero-gradient-text">Anime Comics</span> Instantly
            </h1>

            <p style={{ fontSize: "clamp(16px, 2vw, 20px)", color: "var(--text-muted)", lineHeight: 1.6, marginBottom: 40, maxWidth: 540 }}>
              No drawing skills required. Upload your story, script, or technical document and let our AI agents generate a complete multi-panel manga in seconds.
            </p>

            <div style={{ display: "flex", gap: 16, flexWrap: "wrap" }}>
              <button className="cyber-btn" style={{ padding: "18px 36px", fontSize: 15, borderRadius: 12 }} onClick={() => token ? setView("dashboard") : goToAuth("register")}>
                <Sparkles size={18} style={{ marginRight: 8 }} /> Create Free Comic
              </button>
              <button className="cyber-btn secondary" style={{ padding: "18px 36px", fontSize: 15, borderRadius: 12 }} onClick={() => document.getElementById("how-it-works")?.scrollIntoView({ behavior: "smooth" })}>
                See How It Works
              </button>
            </div>
            
            <div style={{ marginTop: 32, display: "flex", alignItems: "center", gap: 16 }}>
              <div style={{ display: "flex", gap: -10 }}>
                <div style={{ width: 36, height: 36, borderRadius: "50%", background: "#E5E7EB", border: "2px solid #fff" }} />
                <div style={{ width: 36, height: 36, borderRadius: "50%", background: "#D1D5DB", border: "2px solid #fff", marginLeft: -12 }} />
                <div style={{ width: 36, height: 36, borderRadius: "50%", background: "#9CA3AF", border: "2px solid #fff", marginLeft: -12 }} />
              </div>
              <span style={{ fontSize: 13, color: "var(--text-muted)", fontWeight: 500 }}>Join 10,000+ creators and storytellers</span>
            </div>
          </div>
        </div>
      </section>

      {/* ── How It Works (Split Layout) ────────── */}
      <section id="how-it-works" style={{ padding: "100px 24px", background: "var(--bg-warm)" }}>
        <div style={{ maxWidth: 1280, margin: "0 auto", width: "100%" }}>
          <div style={{ textAlign: "center", marginBottom: 60 }}>
            <h2 style={{ fontFamily: "var(--font-display)", fontWeight: 900, fontSize: "clamp(28px, 4vw, 42px)", color: "var(--text-heading)", marginBottom: 12 }}>
              From Document to Masterpiece
            </h2>
            <p style={{ fontSize: 16, color: "var(--text-muted)", maxWidth: 600, margin: "0 auto", lineHeight: 1.6 }}>
              Our multi-agent workflow automates the entire creative process, so you can focus on the story. Perfect for marketers, educators, and authors.
            </p>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(400px, 1fr))", gap: 60, alignItems: "center" }}>
            {/* Left: Illustration */}
            <div style={{ position: "relative" }}>
              <div style={{ position: "absolute", inset: -20, background: "var(--primary-glow)", borderRadius: 40, filter: "blur(40px)", zIndex: 0 }} />
              <img 
                src="/assets/how_it_works_ill.png" 
                alt="AI generating a comic"
                style={{ width: "100%", borderRadius: 24, boxShadow: "var(--shadow-xl)", position: "relative", zIndex: 1, border: "1px solid var(--border-color)" }}
              />
            </div>

            {/* Right: Steps */}
            <div style={{ display: "flex", flexDirection: "column", gap: 32 }}>
              {workflowSteps.map((step, i) => (
                <div key={i} style={{ display: "flex", gap: 20 }}>
                  <div style={{
                    width: 48, height: 48, borderRadius: 16, flexShrink: 0,
                    background: "var(--bg-dark)", border: "1px solid var(--border-color)",
                    display: "flex", justifyContent: "center", alignItems: "center",
                    fontFamily: "var(--font-display)", fontWeight: 800, fontSize: 18,
                    color: "var(--primary)", boxShadow: "var(--shadow-sm)"
                  }}>
                    {step.num}
                  </div>
                  <div>
                    <h4 style={{ fontFamily: "var(--font-display)", fontWeight: 800, fontSize: 18, color: "var(--text-heading)", marginBottom: 6 }}>{step.label}</h4>
                    <p style={{ fontSize: 15, color: "var(--text-muted)", lineHeight: 1.6 }}>{step.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ── Use Cases Grid ─────────────────────── */}
      <section id="use-cases" style={{ padding: "100px 24px", maxWidth: 1280, margin: "0 auto", width: "100%" }}>
        <div style={{ textAlign: "center", marginBottom: 60 }}>
          <h2 style={{ fontFamily: "var(--font-display)", fontWeight: 900, fontSize: "clamp(24px, 3.5vw, 36px)", color: "var(--text-heading)", marginBottom: 12 }}>
            Who is ComicMind For?
          </h2>
          <p style={{ fontSize: 16, color: "var(--text-muted)", maxWidth: 550, margin: "0 auto", lineHeight: 1.6 }}>
            Unlock visual storytelling for any industry. No drawing tablet required.
          </p>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: 24 }}>
          {useCases.map((uc, i) => (
            <div key={i} className="cyber-panel" style={{ padding: "32px 24px" }}>
              <div className={`feature-icon-box ${i % 2 === 0 ? '' : (i % 3 === 0 ? 'green' : 'blue')}`} style={{ marginBottom: 20 }}>
                {uc.icon}
              </div>
              <h3 style={{ fontFamily: "var(--font-display)", fontWeight: 800, fontSize: 18, color: "var(--text-heading)", marginBottom: 10 }}>
                {uc.title}
              </h3>
              <p style={{ fontSize: 14, color: "var(--text-muted)", lineHeight: 1.6 }}>
                {uc.desc}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* ── Capabilities Section (New) ─────────── */}
      <section id="capabilities" style={{ padding: "100px 24px", background: "var(--bg-warm)", borderTop: "1px solid var(--border-color)", borderBottom: "1px solid var(--border-color)" }}>
        <div style={{ maxWidth: 1280, margin: "0 auto", width: "100%", display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(350px, 1fr))", gap: 60, alignItems: "center" }}>
          
          <div>
            <div style={{ display: "inline-flex", alignItems: "center", gap: 8, marginBottom: 16, padding: "6px 12px", borderRadius: 20, background: "var(--secondary-soft)", color: "var(--secondary)", fontSize: 12, fontWeight: 700, border: "1px solid rgba(59, 130, 246, 0.2)" }}>
              <Shield size={12} /> ENTERPRISE-GRADE AI
            </div>
            <h2 style={{ fontFamily: "var(--font-display)", fontWeight: 900, fontSize: "clamp(28px, 4vw, 42px)", color: "var(--text-heading)", marginBottom: 20, lineHeight: 1.1 }}>
              Why Choose ComicMind Studio?
            </h2>
            <p style={{ fontSize: 16, color: "var(--text-muted)", lineHeight: 1.6, marginBottom: 40 }}>
              Stop wrestling with generic image generators that produce inconsistent characters and messy layouts. Our specialized comic engine handles the complexity for you.
            </p>

            <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
              {capabilities.map((cap, i) => (
                <div key={i} style={{ display: "flex", gap: 16 }}>
                  <div style={{ color: "var(--secondary)", marginTop: 2 }}>{cap.icon}</div>
                  <div>
                    <h4 style={{ fontFamily: "var(--font-display)", fontWeight: 800, fontSize: 16, color: "var(--text-heading)", marginBottom: 4 }}>{cap.title}</h4>
                    <p style={{ fontSize: 14, color: "var(--text-muted)", lineHeight: 1.5 }}>{cap.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
          
          <div style={{ position: "relative" }}>
            <div style={{ position: "absolute", inset: -20, background: "var(--secondary-glow)", borderRadius: 40, filter: "blur(40px)", zIndex: 0 }} />
            <div className="manga-grid" style={{ position: "relative", zIndex: 1, boxShadow: "var(--shadow-xl)" }}>
              <div className="manga-panel slanted-right wide">
                <div className="manga-img-container">
                  <img src="/assets/panel1.png" alt="preview" className="manga-img" />
                  <div className="manga-caption">SCENE 01</div>
                  <div className="speech-bubble" style={{ top: "20%", left: "10%", borderColor: "var(--primary)" }}>
                    <span className="bubble-char-tag" style={{ background: "var(--primary)", color: "#fff" }}>AI</span>
                    Character consistency maintained across all panels!
                  </div>
                </div>
              </div>
              <div className="manga-panel">
                <div className="manga-img-container">
                  <img src="/assets/panel2.png" alt="preview" className="manga-img" />
                </div>
              </div>
              <div className="manga-panel slanted-left">
                <div className="manga-img-container">
                  <img src="/assets/panel3.png" alt="preview" className="manga-img" />
                  <div className="speech-bubble" style={{ top: "10%", left: "5%", borderColor: "var(--secondary)" }}>
                    <span className="bubble-char-tag" style={{ background: "var(--secondary)", color: "#fff" }}>USER</span>
                    Perfect auto-layout.
                  </div>
                </div>
              </div>
            </div>
          </div>

        </div>
      </section>

      {/* ── CTA Banner ─────────────────────────── */}
      <section style={{ padding: "80px 24px", background: "var(--bg-warmest)", borderTop: "1px solid var(--border-color)" }}>
        <div style={{
          maxWidth: 900, margin: "0 auto", textAlign: "center",
          background: "linear-gradient(135deg, #FFFFFF, #FFF0F0)",
          padding: "60px 40px", borderRadius: 32,
          boxShadow: "var(--shadow-lg)", border: "1px solid rgba(255,69,69,0.1)"
        }}>
          <h2 style={{ fontFamily: "var(--font-display)", fontWeight: 900, fontSize: "clamp(26px, 4vw, 42px)", color: "var(--text-heading)", marginBottom: 16 }}>
            Ready to Build Your First Comic?
          </h2>
          <p style={{ color: "var(--text-muted)", fontSize: 16, lineHeight: 1.6, marginBottom: 36, maxWidth: 600, margin: "0 auto 36px" }}>
            Join thousands of creators using AI-powered workflows to turn documents and ideas into professional manga art instantly.
          </p>
          <button className="cyber-btn" style={{ padding: "18px 48px", fontSize: 16, borderRadius: 12 }} onClick={() => token ? setView("dashboard") : goToAuth("register")}>
            <Zap size={18} style={{ marginRight: 8 }} /> Launch Studio Now
          </button>
        </div>
      </section>

      {/* ── Footer ─────────────────────────────── */}
      <footer style={{
        background: "var(--bg-dark)",
        padding: "80px 24px 40px",
        borderTop: "1px solid var(--border-color)",
      }}>
        <div style={{ maxWidth: 1280, margin: "0 auto" }}>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 40, marginBottom: 60 }}>
            {/* Brand Col */}
            <div style={{ gridColumn: "1 / -1", '@media(minWidth: 768px)': { gridColumn: "span 2" }, maxWidth: 320 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 16 }}>
                <div style={{ width: 28, height: 28, background: "var(--primary)", borderRadius: 6, display: "flex", justifyContent: "center", alignItems: "center", color: "#fff" }}><Zap size={14} /></div>
                <span style={{ fontSize: 20, fontWeight: 900, color: "var(--text-heading)", fontFamily: "var(--font-display)", letterSpacing: "-0.5px" }}>ComicMind AI</span>
              </div>
              <p style={{ fontSize: 14, color: "var(--text-muted)", lineHeight: 1.6, marginBottom: 24 }}>
                The world's most advanced multi-agent comic generation studio. Turn any text document into a cinematic manga in minutes.
              </p>
              <div style={{ display: "flex", gap: 12, color: "var(--text-muted)" }}>
                <div style={{ width: 36, height: 36, borderRadius: "50%", background: "#fff", border: "1px solid var(--border-color)", display: "flex", justifyContent: "center", alignItems: "center", cursor: "pointer" }}>X</div>
                <div style={{ width: 36, height: 36, borderRadius: "50%", background: "#fff", border: "1px solid var(--border-color)", display: "flex", justifyContent: "center", alignItems: "center", cursor: "pointer", fontWeight: 700 }}>in</div>
                <div style={{ width: 36, height: 36, borderRadius: "50%", background: "#fff", border: "1px solid var(--border-color)", display: "flex", justifyContent: "center", alignItems: "center", cursor: "pointer" }}>IG</div>
              </div>
            </div>

            {/* Links Cols */}
            <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
              <h4 style={{ fontSize: 15, fontWeight: 800, color: "var(--text-heading)", margin: 0 }}>Product</h4>
              <a href="#" style={{ fontSize: 14, color: "var(--text-muted)", textDecoration: "none", cursor: "pointer" }}>AI Studio</a>
              <a href="#" style={{ fontSize: 14, color: "var(--text-muted)", textDecoration: "none", cursor: "pointer" }}>Animagine Engine</a>
              <a href="#" style={{ fontSize: 14, color: "var(--text-muted)", textDecoration: "none", cursor: "pointer" }}>Pricing</a>
              <a href="#" style={{ fontSize: 14, color: "var(--text-muted)", textDecoration: "none", cursor: "pointer" }}>Case Studies</a>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
              <h4 style={{ fontSize: 15, fontWeight: 800, color: "var(--text-heading)", margin: 0 }}>Resources</h4>
              <a href="#" style={{ fontSize: 14, color: "var(--text-muted)", textDecoration: "none", cursor: "pointer" }}>Documentation</a>
              <a href="#" style={{ fontSize: 14, color: "var(--text-muted)", textDecoration: "none", cursor: "pointer" }}>API Reference</a>
              <a href="#" style={{ fontSize: 14, color: "var(--text-muted)", textDecoration: "none", cursor: "pointer" }}>Community Forum</a>
              <a href="#" style={{ fontSize: 14, color: "var(--text-muted)", textDecoration: "none", cursor: "pointer" }}>Blog</a>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
              <h4 style={{ fontSize: 15, fontWeight: 800, color: "var(--text-heading)", margin: 0 }}>Company</h4>
              <a href="#" style={{ fontSize: 14, color: "var(--text-muted)", textDecoration: "none", cursor: "pointer" }}>About Us</a>
              <a href="#" style={{ fontSize: 14, color: "var(--text-muted)", textDecoration: "none", cursor: "pointer" }}>Careers</a>
              <a href="#" style={{ fontSize: 14, color: "var(--text-muted)", textDecoration: "none", cursor: "pointer" }}>Privacy Policy</a>
              <a href="#" style={{ fontSize: 14, color: "var(--text-muted)", textDecoration: "none", cursor: "pointer" }}>Terms of Service</a>
            </div>
          </div>

          <div style={{ borderTop: "1px solid var(--border-color)", paddingTop: 32, display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 16 }}>
            <p style={{ fontSize: 13, color: "var(--text-muted)", margin: 0 }}>
              © 2026 ComicMind AI Studio. All rights reserved.
            </p>
            <div style={{ display: "flex", gap: 24 }}>
              <span style={{ fontSize: 13, color: "var(--text-muted)", cursor: "pointer", fontWeight: 500 }}>Privacy</span>
              <span style={{ fontSize: 13, color: "var(--text-muted)", cursor: "pointer", fontWeight: 500 }}>Terms</span>
              <span style={{ fontSize: 13, color: "var(--text-muted)", cursor: "pointer", fontWeight: 500 }}>Cookies</span>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );

  /* ─────────────────────────────────────────────────────── */
  /*  CONTACT VIEW                                           */
  /* ─────────────────────────────────────────────────────── */
  if (view === "contact") return (
    <div style={{ minHeight: "100vh", display: "flex", flexDirection: "column", background: "var(--bg-warm)" }}>
      {renderNavbar()}
      <div style={{ flexGrow: 1, display: "flex", alignItems: "center", justifyContent: "center", padding: "40px 24px" }}>
        <div style={{ background: "#fff", padding: "60px 48px", borderRadius: 32, boxShadow: "var(--shadow-lg)", maxWidth: 600, width: "100%", border: "1px solid var(--border-color)" }}>
          <h2 style={{ fontSize: 36, fontWeight: 900, color: "var(--text-heading)", fontFamily: "var(--font-display)", marginBottom: 16 }}>Contact Us</h2>
          <p style={{ fontSize: 16, color: "var(--text-muted)", marginBottom: 32 }}>We'd love to hear from you. Please fill out the form below.</p>
          <form style={{ display: "flex", flexDirection: "column", gap: 20 }}>
            <div>
              <label style={{ fontSize: 12, fontWeight: 700, color: "var(--text-heading)", marginBottom: 8, display: "block" }}>NAME</label>
              <input type="text" style={{ ...inputStyle, padding: "14px 16px", borderRadius: 12, background: "var(--bg-input)", border: "none", width: "100%" }} placeholder="Your name" />
            </div>
            <div>
              <label style={{ fontSize: 12, fontWeight: 700, color: "var(--text-heading)", marginBottom: 8, display: "block" }}>EMAIL</label>
              <input type="email" style={{ ...inputStyle, padding: "14px 16px", borderRadius: 12, background: "var(--bg-input)", border: "none", width: "100%" }} placeholder="Your email address" />
            </div>
            <div>
              <label style={{ fontSize: 12, fontWeight: 700, color: "var(--text-heading)", marginBottom: 8, display: "block" }}>MESSAGE</label>
              <textarea style={{ ...inputStyle, padding: "16px", borderRadius: 12, background: "var(--bg-input)", border: "none", width: "100%", minHeight: 120 }} placeholder="How can we help?" />
            </div>
            <button className="cyber-btn" type="button" style={{ padding: "16px", fontSize: 16, borderRadius: 12, marginTop: 8 }}>
              Send Message
            </button>
          </form>
        </div>
      </div>
    </div>
  );

  /* ─────────────────────────────────────────────────────── */
  /*  UPLOAD VIEW                                            */
  /* ─────────────────────────────────────────────────────── */
  if (view === "upload") return (
    <div style={{ minHeight: "100vh", display: "flex", flexDirection: "column", background: "var(--bg-warm)" }}>
      {renderNavbar()}
      <div style={{ flexGrow: 1, display: "flex", alignItems: "center", justifyContent: "center", padding: "40px 24px" }}>
        <div style={{ background: "#fff", padding: "60px 48px", borderRadius: 32, boxShadow: "var(--shadow-lg)", maxWidth: 600, width: "100%", border: "1px solid var(--border-color)" }}>
          <h2 style={{ fontSize: 36, fontWeight: 900, color: "var(--text-heading)", fontFamily: "var(--font-display)", marginBottom: 16 }}>Upload Document</h2>
          <p style={{ fontSize: 16, color: "var(--text-muted)", marginBottom: 32 }}>Upload your script or outline to get started.</p>
          <form onSubmit={(e) => { e.preventDefault(); if(token) setView("dashboard"); else { setAuthView("login"); setView("auth"); } }} style={{ display: "flex", flexDirection: "column", gap: 20 }}>
            <div>
              <label style={{ fontSize: 12, fontWeight: 700, color: "var(--text-heading)", marginBottom: 8, display: "block" }}>PROJECT NAME</label>
              <input type="text" style={{ ...inputStyle, padding: "14px 16px", borderRadius: 12, background: "var(--bg-input)", border: "none", width: "100%" }} placeholder="My Awesome Comic" />
            </div>
            <div style={{ 
              border: "2px dashed var(--border-color)", 
              borderRadius: 16, 
              padding: "40px 24px", 
              textAlign: "center", 
              background: "var(--bg-input)", 
              cursor: "pointer",
              position: "relative"
            }}>
              <input type="file" style={{ position: "absolute", inset: 0, opacity: 0, cursor: "pointer" }} />
              <div style={{ width: 56, height: 56, background: "#fff", borderRadius: "50%", display: "flex", justifyContent: "center", alignItems: "center", margin: "0 auto 16px", boxShadow: "var(--shadow-sm)", border: "1px solid var(--border-color)", color: "var(--primary)" }}>
                <Upload size={24} />
              </div>
              <div style={{ fontSize: 15, fontWeight: "700", color: "var(--text-heading)", marginBottom: 6 }}>Drag & Drop File Here</div>
              <span style={{ fontSize: 13, color: "var(--text-muted)" }}>or click to browse files</span>
            </div>
            <button className="cyber-btn" type="submit" style={{ padding: "16px", fontSize: 16, borderRadius: 12, marginTop: 8 }}>
              Continue to Studio
            </button>
          </form>
        </div>
      </div>
    </div>
  );

  /* ─────────────────────────────────────────────────────── */
  /*  AUTH VIEWS (Login / Register)                          */
  /* ─────────────────────────────────────────────────────── */
  if (view === "auth" && !token) return (
    <div style={{ minHeight: "100vh", display: "flex", flexDirection: "column" }}>
      {/* Navbar */}
      {renderNavbar()}

      <div className="auth-split">
        {/* Left Side: Auth Form */}
        <div className="auth-form-col" style={{ background: "var(--bg-dark)", alignItems: "flex-start", paddingTop: "8vh" }}>
          <div style={{ width: "100%", maxWidth: 420, margin: "0 auto" }}>
            
            <h2 style={{ fontSize: 28, fontWeight: 900, color: "var(--text-heading)", fontFamily: "var(--font-display)", letterSpacing: "-0.5px", marginBottom: 8, textTransform: "uppercase", textAlign: "center" }}>
              {authView === "login" ? "Login" : "Register"}
            </h2>
            <p style={{ color: "var(--text-muted)", fontSize: 14, marginBottom: 32, textAlign: "center" }}>
              {authView === "login" ? "How to i get started lorem ipsum dolor at?" : "Create an account to start generating manga."}
            </p>

            <form onSubmit={(e) => {
              handleAuth(e);
            }} style={{ display: "flex", flexDirection: "column", gap: 16 }}>
              {authView === "register" && (
                <div style={{ position: "relative" }}>
                  <User size={18} style={{ position: "absolute", left: 16, top: 15, color: "var(--text-muted)" }} />
                  <input style={{...inputStyle, padding: "14px 16px 14px 44px", borderRadius: 12, background: "var(--bg-input)", border: "none"}} type="text" placeholder="Username" value={userIn}
                    onChange={e => setUserIn(e.target.value)} required />
                </div>
              )}
              <div style={{ position: "relative" }}>
                <User size={18} style={{ position: "absolute", left: 16, top: 15, color: "var(--text-muted)" }} />
                <input style={{...inputStyle, padding: "14px 16px 14px 44px", borderRadius: 12, background: "var(--bg-input)", border: "none"}} type="email" placeholder="Email Address" value={emailIn}
                  onChange={e => setEmailIn(e.target.value)} required />
              </div>
              <div style={{ position: "relative" }}>
                <Lock size={18} style={{ position: "absolute", left: 16, top: 15, color: "var(--text-muted)" }} />
                <input style={{...inputStyle, padding: "14px 16px 14px 44px", borderRadius: 12, background: "var(--bg-input)", border: "none"}} type="password" placeholder="Password" value={passIn}
                  onChange={e => setPassIn(e.target.value)} required />
              </div>
              
              {authErr && <div style={{ background: "var(--primary-soft)", color: "var(--primary)", padding: "10px 14px", borderRadius: 8, fontSize: 13, textAlign: "center", fontWeight: "600", border: "1px solid rgba(255,69,69,0.2)" }}>{authErr}</div>}
              
              <button className="cyber-btn" style={{ width: "100%", marginTop: 8, padding: 16, fontSize: 15, borderRadius: 12, display: "flex", justifyContent: "center" }} type="submit">
                {authView === "login" ? "Login Now" : "Register Now"}
              </button>
            </form>

            <div style={{ display: "flex", alignItems: "center", margin: "32px 0", gap: 16 }}>
              <div style={{ flex: 1, height: 1, background: "var(--border-color)" }} />
              <span style={{ fontSize: 12, color: "var(--text-muted)", fontWeight: 600 }}>Login with Others</span>
              <div style={{ flex: 1, height: 1, background: "var(--border-color)" }} />
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <button style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 12, width: "100%", padding: 14, borderRadius: 12, border: "1px solid var(--border-color)", background: "#fff", cursor: "pointer", fontSize: 14, fontWeight: 600, color: "var(--text-heading)", boxShadow: "var(--shadow-xs)" }} type="button">
                 <div style={{ width: 20, height: 20, borderRadius: "50%", background: "#EA4335", display: "flex", justifyContent: "center", alignItems: "center", color: "#fff", fontSize: 12, fontWeight: "bold" }}>G</div>
                 Login with Google
              </button>
              <button style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 12, width: "100%", padding: 14, borderRadius: 12, border: "1px solid var(--border-color)", background: "#fff", cursor: "pointer", fontSize: 14, fontWeight: 600, color: "var(--text-heading)", boxShadow: "var(--shadow-xs)" }} type="button">
                 <div style={{ width: 20, height: 20, borderRadius: "50%", background: "#1877F2", display: "flex", justifyContent: "center", alignItems: "center", color: "#fff", fontSize: 12, fontWeight: "bold" }}>f</div>
                 Login with Facebook
              </button>
            </div>

            <p style={{ marginTop: 32, textAlign: "center", fontSize: 14, color: "var(--text-muted)" }}>
              {authView === "login" ? "First time creating?" : "Already have an account?"}{" "}
              <button
                style={{ background: "transparent", border: "none", color: "var(--primary)", cursor: "pointer", fontWeight: "700", display: "inline" }}
                onClick={() => { setAuthView(authView === "login" ? "register" : "login"); setAuthErr(""); }}
              >
                {authView === "login" ? "Sign up" : "Log in"}
              </button>
            </p>
          </div>
        </div>

        {/* Right Side: Showcase Image */}
        <div className="auth-image-col" style={{ 
          background: "linear-gradient(135deg, var(--primary), #FF8C42)", 
          display: "flex", 
          justifyContent: "center", 
          alignItems: "center",
          position: "relative",
          overflow: "hidden" 
        }}>
          {/* Subtle Background Waves */}
          <svg style={{ position: "absolute", inset: 0, opacity: 0.15, width: "100%", height: "100%" }} viewBox="0 0 100 100" preserveAspectRatio="none">
            <path d="M0,40 Q25,10 50,40 T100,40 L100,100 L0,100 Z" fill="#fff" />
            <path d="M0,60 Q30,30 60,60 T100,60 L100,100 L0,100 Z" fill="#fff" />
            <path d="M0,80 Q40,50 80,80 T100,80 L100,100 L0,100 Z" fill="#fff" />
          </svg>

          {/* Floating Image Box */}
          <div style={{ 
            position: "relative", 
            width: "60%", 
            aspectRatio: "3/4", 
            borderRadius: 32, 
            overflow: "hidden", 
            boxShadow: "0 24px 48px rgba(0,0,0,0.2)",
            border: "4px solid rgba(255,255,255,0.2)",
            zIndex: 2
          }}>
            <img src="/assets/comic_reader.png" alt="Comic Reader" style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: "center" }} />
          </div>

          {/* Floating Badge */}
          <div style={{
            position: "absolute",
            left: "15%",
            top: "50%",
            transform: "translateY(-50%)",
            width: 72,
            height: 72,
            background: "#fff",
            borderRadius: "50%",
            display: "flex",
            justifyContent: "center",
            alignItems: "center",
            boxShadow: "0 12px 32px rgba(0,0,0,0.15)",
            zIndex: 3
          }}>
            <Zap size={32} color="var(--primary)" />
          </div>
        </div>
      </div>
    </div>
  );

  /* Redirect to home if not authenticated and trying to access protected views */
  if (!token && view !== "home") {
    setView("home");
    return null;
  }

  /* ─────────────────────────────────────────────────────── */
  /*  MAIN STUDIO DASHBOARD                                  */
  /* ─────────────────────────────────────────────────────── */
  return (
    <div style={{ minHeight: "100vh", display: "flex", flexDirection: "column" }}>

      {/* Navbar Banner */}
      {renderNavbar()}

      {/* Main Workspace Window */}
      <div style={{ flexGrow: 1, maxWidth: 1280, width: "100%", margin: "0 auto", padding: "30px 20px" }}>

        {/* ==================== VIEW 1: DASHBOARD ==================== */}
        {view === "dashboard" && (
          <div style={{ display: "flex", flexDirection: "column", gap: 32 }}>
            


            <div className="dashboard-grid" style={{ display: "grid", gap: 32 }}>

              {/* Left Column: Project workspaces catalog */}
              <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
                <h3 style={{ color: "var(--text-heading)", display: "flex", alignItems: "center", gap: 12, fontSize: 20, fontWeight: 800, fontFamily: "var(--font-display)" }}>
                  <div style={{ width: 36, height: 36, borderRadius: 10, background: "var(--primary)", display: "flex", justifyContent: "center", alignItems: "center", color: "#fff", boxShadow: "0 4px 12px rgba(255,69,69,0.3)" }}>
                    <FolderGit2 size={18} />
                  </div>
                  Projects Workspace Manager
                </h3>

                {projects.length === 0 ? (
                  <div style={{
                    position: "relative", padding: "80px 40px", textAlign: "center",
                    background: "linear-gradient(to bottom, #ffffff, var(--bg-warmest))",
                    borderRadius: 24, border: "1px solid var(--border-color)",
                    boxShadow: "var(--shadow-sm)", overflow: "hidden"
                  }}>
                    <div style={{ position: "absolute", left: "50%", top: 0, transform: "translateX(-50%)", width: "100%", height: "100%", background: "radial-gradient(circle at top, var(--primary-soft) 0%, transparent 70%)", pointerEvents: "none" }} />
                    <div style={{ width: 80, height: 80, background: "#fff", borderRadius: 24, display: "flex", justifyContent: "center", alignItems: "center", margin: "0 auto 24px", boxShadow: "0 12px 32px rgba(255,69,69,0.15)", border: "1px solid rgba(255,69,69,0.1)", position: "relative", zIndex: 1, transform: "rotate(-3deg)" }}>
                      <FolderGit2 size={36} style={{ color: "var(--primary)" }} />
                    </div>
                    <h4 style={{ color: "var(--text-heading)", fontSize: 22, fontWeight: 800, marginBottom: 12, fontFamily: "var(--font-display)", position: "relative", zIndex: 1 }}>Your Workspace is Empty</h4>
                    <p style={{ maxWidth: 380, margin: "0 auto", lineHeight: 1.6, color: "var(--text-muted)", fontSize: 15, position: "relative", zIndex: 1 }}>Feed your raw documents or outline notes to the New Project Synthesizer on the right to ignite the swarm.</p>
                  </div>
                ) : (
                  <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                    {projects.map(proj => (
                      <div key={proj.id} className="cyber-panel" style={{ borderRadius: 20 }}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "start", marginBottom: 12 }}>
                          <div>
                            <h4 style={{ fontSize: 20, color: "var(--text-heading)", fontWeight: 800, fontFamily: "var(--font-display)" }}>{proj.title}</h4>
                            <span style={{ fontSize: 12, color: "var(--text-muted)", display: "inline-block", marginTop: 4, fontWeight: 500 }}>
                              📄 Document Context: {proj.documentName}
                            </span>
                          </div>
                          <span className={`cyber-badge ${proj.status === "completed" ? "green" : proj.status === "generating" ? "cyan" : "pink"}`} style={{ padding: "6px 12px", borderRadius: 12, fontWeight: 700 }}>
                            {proj.status}
                          </span>
                        </div>
                        <p style={{ color: "var(--text-muted)", fontSize: 14, lineHeight: 1.6, marginBottom: 20 }}>
                          {proj.summary}
                        </p>
                        <button className="cyber-btn" style={{ borderRadius: 10, padding: "12px 20px" }} onClick={() => openComicStudio(proj)}>
                          <BookOpen size={16} style={{ marginRight: 8 }} />
                          {proj.status === "completed" ? "Launch Editor Canvas" : "Orchestrate Agent Swarm"}
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

            {/* Right Column: Upload / Wizard & Generation Logs Terminal */}
            <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
              
              {/* Wizard Form */}
              <div style={{ 
                background: "#fff", 
                borderRadius: 24, 
                padding: "36px 40px",
                border: "1px solid var(--border-color)",
                boxShadow: "var(--shadow-lg)",
                position: "relative",
                overflow: "hidden"
              }}>
                <div style={{ position: "absolute", right: 0, top: 0, width: 6, height: 120, background: "var(--primary)", borderBottomLeftRadius: 8 }} />
                
                <div style={{ marginBottom: 32 }}>
                  <h3 style={{ fontSize: 22, fontWeight: 900, color: "var(--text-heading)", fontFamily: "var(--font-display)", letterSpacing: "-0.5px" }}>New Project Synthesizer</h3>
                  <p style={{ color: "var(--text-muted)", fontSize: 14, marginTop: 8, lineHeight: 1.6 }}>
                    Feed raw document materials (PDF, TXT) or type outline notes to generate full anime-style comic dialogues.
                  </p>
                </div>

                <form onSubmit={handleUpload} style={{ display: "flex", flexDirection: "column", gap: 24 }}>
                  <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                    <label style={{ fontSize: 12, color: "var(--text-heading)", fontWeight: "700" }}>
                      MANGA SERIES TITLE
                    </label>
                    <input style={{...inputStyle, padding: "14px 16px", borderRadius: 12, background: "var(--bg-input)", border: "none", boxShadow: "inset 0 2px 4px rgba(0,0,0,0.02)"}} type="text" placeholder="e.g. Prompt Engineering Basics"
                      value={titleIn} onChange={e => setTitleIn(e.target.value)} required />
                  </div>

                  {/* Toggle: Drag-and-drop or Textbox context */}
                  <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                    <label style={{ fontSize: 12, color: "var(--text-heading)", fontWeight: "700" }}>
                      INPUT CONTEXT METHOD
                    </label>
                    
                    {/* Drag Zone */}
                    <div
                      onDragOver={handleDragOver}
                      onDragLeave={handleDragLeave}
                      onDrop={handleDrop}
                      style={{
                        border: isDragOver ? "2px dashed var(--primary)" : "2px dashed var(--border-color)",
                        borderRadius: 16,
                        padding: "40px 24px",
                        textAlign: "center",
                        background: isDragOver ? "var(--primary-soft)" : "var(--bg-input)",
                        cursor: "pointer",
                        position: "relative",
                        transition: "all 0.3s cubic-bezier(0.4, 0, 0.2, 1)",
                        transform: isDragOver ? "scale(1.02)" : "scale(1)"
                      }}
                    >
                      <input
                        type="file"
                        accept=".txt,.pdf"
                        onChange={e => setFileIn(e.target.files ? e.target.files[0] : null)}
                        style={{ position: "absolute", inset: 0, opacity: 0, cursor: "pointer" }}
                      />
                      <div style={{ 
                        width: 56, height: 56, background: isDragOver ? "var(--primary)" : "#fff", 
                        borderRadius: "50%", display: "flex", justifyContent: "center", alignItems: "center", 
                        margin: "0 auto 16px", boxShadow: "var(--shadow-sm)", border: "1px solid var(--border-color)",
                        transition: "all 0.3s ease", color: isDragOver ? "#fff" : "var(--primary)"
                      }}>
                        <Upload size={24} />
                      </div>
                      <div style={{ fontSize: 15, fontWeight: "700", color: "var(--text-heading)", marginBottom: 6 }}>
                        {fileIn ? fileIn.name : "Drag & Drop PDF/TXT File"}
                      </div>
                      <span style={{ fontSize: 13, color: "var(--text-muted)", display: "block" }}>
                        or click to browse files (10MB limit)
                      </span>
                    </div>

                    <div style={{ textAlign: "center", fontSize: 12, color: "var(--text-muted)", fontWeight: 700, margin: "8px 0" }}>— OR —</div>

                    {/* TextArea */}
                    <textarea
                      placeholder="Type or paste your narrative notes, study material, code summaries, or company specs here..."
                      style={{ ...inputStyle, minHeight: 120, resize: "vertical", padding: "16px", borderRadius: 12, background: "var(--bg-input)", border: "none", boxShadow: "inset 0 2px 4px rgba(0,0,0,0.02)" }}
                      value={textInput}
                      onChange={e => setTextInput(e.target.value)}
                      disabled={!!fileIn}
                    />
                  </div>

                  <button className="cyber-btn" type="submit" disabled={uploading} style={{ padding: "16px", fontSize: 16, borderRadius: 12, marginTop: 8 }}>
                    {uploading ? "Parsing input contents..." : "Synthesize Project Outline"}
                  </button>
                </form>
              </div>

              {/* Swarm Logging Monitor Terminal */}
              {generating && (
                <div className="cyber-panel" style={{
                  background: "#F9FAFB",
                  borderColor: "var(--border-color)",
                }}>
                  <div className="cyber-header" style={{ borderBottomColor: "var(--border-color)" }}>
                    <h4 style={{ color: "var(--secondary)", fontSize: 11, display: "flex", alignItems: "center", gap: 8, fontFamily: "var(--font-display)", fontWeight: "bold" }}>
                      <span style={{ display: "inline-block", width: 6, height: 6, borderRadius: "50%", background: "var(--secondary)", boxShadow: "0 0 8px var(--secondary)" }} />
                      CrewAI Agent Swarm Status
                    </h4>
                  </div>
                  
                  {/* Step Indicators */}
                  <div style={{ display: "flex", flexDirection: "column", gap: 12, fontFamily: "monospace", fontSize: 11 }}>
                    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                      {SWARM_STEPS.map((step, idx) => (
                        <div key={idx} style={{
                          color: idx === genStep ? "#fff" : idx < genStep ? "var(--accent)" : "#444",
                          display: "flex", gap: 8
                        }}>
                          <span>{idx < genStep ? "✓" : idx === genStep ? "▶" : "○"}</span>
                          <div>
                            <strong>{step.label}</strong>
                            <div style={{ fontSize: 9, color: idx === genStep ? "var(--text-muted)" : "inherit" }}>{step.text}</div>
                          </div>
                        </div>
                      ))}
                    </div>

                    <hr style={{ border: "none", borderTop: "1px solid rgba(255,255,255,0.05)", margin: "4px 0" }} />
                    
                    {/* Live log entries */}
                    <div style={{
                      background: "#FFFFFF",
                      border: "1px solid var(--border-color)",
                      padding: 10,
                      borderRadius: 4,
                      maxHeight: 110,
                      overflowY: "auto",
                      color: "var(--accent)",
                      fontSize: 10,
                      display: "flex",
                      flexDirection: "column",
                      gap: 4
                    }}>
                      {agentLogs.map((log, i) => (
                        <div key={i}>{log}</div>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>

            </div>
          </div>
        )}

        {/* ==================== VIEW 2: COMIC STUDIO CANVAS ==================== */}
        {view === "studio" && selComic && (
          <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
            
            {/* Action Bar */}
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }} className="no-print">
              <button className="cyber-btn secondary" onClick={() => setView("dashboard")}>
                <ArrowLeft size={13} style={{ marginRight: 6 }} /> Workspaces
              </button>
              
              <div style={{ display: "flex", gap: 12 }}>
                <button className="cyber-btn secondary" onClick={() => setView("reel")}>
                  <Film size={13} style={{ marginRight: 6 }} /> Watch Animated Reel
                </button>
                <button className="cyber-btn secondary" onClick={() => window.print()}>
                  Export PDF
                </button>
                <button className="cyber-btn" onClick={saveComicLayout} disabled={savingComic}>
                  <Save size={13} style={{ marginRight: 6 }} />
                  {savingComic ? "Saving layout..." : "Save Layout"}
                </button>
              </div>
            </div>

            {/* Title Banner */}
            <div className="cyber-panel">
              <h2 style={{ fontSize: 24, fontWeight: 900, color: "var(--secondary)" }}>{selComic.title}</h2>
              <p style={{ color: "var(--text-muted)", fontSize: 13, marginTop: 4, lineHeight: 1.5 }}>
                {selComic.desc}
              </p>
            </div>

            {/* Studio Split Layout */}
            <div className="studio-split" style={{ display: "grid", gap: 24 }}>

              {/* Left Canvas: Manga Board Preview */}
              <div>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
                  <h3 style={{ color: "var(--secondary)", fontSize: 16, fontWeight: 800 }}>Manga Layout Boards</h3>
                  <span style={{ fontSize: 11, color: "var(--text-muted)" }}>Click a panel to open speech bubble tools</span>
                </div>

                {selComic.pages.map(page => (
                  <div key={page.pageNumber} style={{ marginBottom: 30 }}>
                    <div style={{ fontSize: 11, fontWeight: "900", color: "var(--text-muted)", letterSpacing: 1, marginBottom: 8 }}>
                      PAGE {page.pageNumber} · LAYOUT: {page.layout.toUpperCase()}
                    </div>
                    
                    <div className="manga-grid">
                      {page.panels.map(panel => (
                        <div
                          key={panel.panelId}
                          className={`manga-panel ${page.layout}`}
                          onClick={() => {
                            setSelPanel(panel);
                            setSelBubble(null);
                          }}
                          style={{
                            outline: selPanel?.panelId === panel.panelId ? "4px solid var(--secondary)" : "none",
                            boxShadow: selPanel?.panelId === panel.panelId ? "0 0 15px var(--secondary-glow)" : "none"
                          }}
                        >
                          <div className="manga-img-container">
                            <img
                              src={panel.image}
                              alt={panel.prompt}
                              className="manga-img"
                              onError={e => { e.target.src = "/assets/office_bg.png"; }}
                            />
                            <div className="manga-caption">{panel.caption}</div>

                            {/* Speeches overlays */}
                            {panel.bubbles.map((b, bi) => (
                              <div
                                key={bi}
                                className="speech-bubble"
                                style={{
                                  top: `${b.y}%`,
                                  left: `${b.x}%`,
                                  borderColor: charColor(b.char),
                                  boxShadow: selBubble === bi && selPanel?.panelId === panel.panelId
                                    ? `0 0 14px ${charColor(b.char)}` : "none"
                                }}
                                onClick={e => {
                                  e.stopPropagation();
                                  setSelPanel(panel);
                                  setSelBubble(bi);
                                }}
                              >
                                <span className="bubble-char-tag" style={{
                                  backgroundColor: charColor(b.char),
                                  color: "#000"
                                }}>
                                  {b.char}
                                </span>
                                {b.text}
                              </div>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>

              {/* Right Canvas: Bubble Manipulator & Text editor */}
              <div className="no-print" style={{ display: "flex", flexDirection: "column", gap: 20 }}>
                
                {/* Bubble repositioning panel */}
                <div className="cyber-panel" style={{ minHeight: 380 }}>
                  <div className="cyber-header">
                    <h3>Bubble Manipulator</h3>
                  </div>

                  {selPanel ? (
                    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
                      
                      {/* Active Panel meta */}
                      <div style={{ fontSize: 13 }}>
                        <span style={{ color: "var(--text-muted)" }}>Panel Focus: </span>
                        <strong style={{ color: "var(--secondary)" }}>{selPanel.focus}</strong>
                        <div style={{ fontSize: 11, color: "var(--text-muted)", marginTop: 4 }}>
                          Caption: "{selPanel.caption}"
                        </div>
                      </div>

                      {/* Bubbles List */}
                      <div>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                          <h4 style={{ color: "var(--secondary)", fontSize: 10, fontWeight: "800", letterSpacing: 0.5 }}>
                            PANEL DIALOGUE LINES
                          </h4>
                          <button className="cyber-btn secondary" style={{ padding: "4px 8px", fontSize: 10 }} onClick={addBubble}>
                            <Plus size={10} style={{ marginRight: 2 }} /> Add Bubble
                          </button>
                        </div>

                        {selPanel.bubbles.length === 0 ? (
                          <div style={{ padding: 12, textAlign: "center", color: "var(--text-muted)", fontSize: 11 }}>
                            No dialogue bubbles. Click "Add Bubble" to create one.
                          </div>
                        ) : (
                          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                            {selPanel.bubbles.map((b, idx) => (
                              <button key={idx}
                                onClick={() => setSelBubble(idx)}
                                style={{
                                  width: "100%", textAlign: "left",
                                  background: selBubble === idx ? "var(--primary-glow)" : "#F9FAFB",
                                  border: selBubble === idx ? "1px solid var(--primary)" : "1px solid var(--border-color)",
                                  color: selBubble === idx ? "var(--secondary)" : "var(--text-main)",
                                  padding: 10, borderRadius: 6, fontSize: 12, cursor: "pointer",
                                  transition: "all 0.15s ease"
                                }}>
                                <strong style={{ color: charColor(b.char) }}>{b.char}:</strong> {b.text.slice(0, 45)}{b.text.length > 45 ? "..." : ""}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* Bubble positioning pad & content Editor */}
                      {selBubble !== null && selPanel.bubbles[selBubble] && (
                        <div style={{ display: "flex", flexDirection: "column", gap: 14, borderTop: "1px solid rgba(255,255,255,0.05)", paddingTop: 14 }}>
                          
                          {/* Position Controller */}
                          <div>
                            <h4 style={{ color: "var(--secondary)", fontSize: 10, fontWeight: "800", letterSpacing: 0.5, marginBottom: 8 }}>
                              POSITION CONTROLLER
                            </h4>
                            
                            <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 6, maxWidth: 120, margin: "0 auto" }}>
                              <span />
                              <button className="cyber-btn secondary" style={{ padding: 6 }} onClick={() => moveBubble("up")}>▲</button>
                              <span />
                              <button className="cyber-btn secondary" style={{ padding: 6 }} onClick={() => moveBubble("left")}>◀</button>
                              <div style={{ display: "flex", justifyContent: "center", alignItems: "center" }}><Move size={14} style={{ color: "var(--secondary)" }} /></div>
                              <button className="cyber-btn secondary" style={{ padding: 6 }} onClick={() => moveBubble("right")}>▶</button>
                              <span />
                              <button className="cyber-btn secondary" style={{ padding: 6 }} onClick={() => moveBubble("down")}>▼</button>
                              <span />
                            </div>
                            
                            <div style={{ fontSize: 9, color: "var(--text-muted)", textAlign: "center", marginTop: 6 }}>
                              Offset coordinates: X: {selPanel.bubbles[selBubble].x}% · Y: {selPanel.bubbles[selBubble].y}%
                            </div>
                          </div>

                          {/* Bubble Text & Char */}
                          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                            <h4 style={{ color: "var(--secondary)", fontSize: 10, fontWeight: "800", letterSpacing: 0.5 }}>
                              EDIT TEXT & CHARACTER
                            </h4>
                            
                            <div style={{ display: "flex", gap: 8 }}>
                              <select
                                style={{ ...inputStyle, padding: 8, width: "35%" }}
                                value={bubbleChar}
                                onChange={e => {
                                  setBubbleChar(e.target.value);
                                  // Update state immediately
                                  const updated = JSON.parse(JSON.stringify(selComic));
                                  for (const page of updated.pages) {
                                    const p = page.panels.find(p => p.panelId === selPanel.panelId);
                                    if (p) p.bubbles[selBubble].char = e.target.value;
                                  }
                                  setSelComic(updated);
                                }}
                              >
                                <option value="LLM">LLM</option>
                                <option value="RAG">RAG</option>
                                <option value="Vector DB">Vector DB</option>
                                <option value="Engineer">Engineer</option>
                              </select>

                              <input
                                style={{ ...inputStyle, padding: 8, flexGrow: 1 }}
                                type="text"
                                value={bubbleText}
                                onChange={e => {
                                  setBubbleText(e.target.value);
                                  // Update state immediately
                                  const updated = JSON.parse(JSON.stringify(selComic));
                                  for (const page of updated.pages) {
                                    const p = page.panels.find(p => p.panelId === selPanel.panelId);
                                    if (p) p.bubbles[selBubble].text = e.target.value;
                                  }
                                  setSelComic(updated);
                                }}
                              />
                            </div>

                            <button className="cyber-btn secondary" style={{ width: "100%", color: "var(--primary)", borderColor: "rgba(255, 0, 85, 0.2)" }} onClick={deleteBubble}>
                              <Trash2 size={12} style={{ marginRight: 6 }} /> Delete Bubble
                            </button>
                          </div>

                        </div>
                      )}
                    </div>
                  ) : (
                    <div style={{ color: "var(--text-muted)", fontSize: 13, textAlign: "center", paddingTop: 80 }}>
                      Click on any manga panel, then select a speech bubble to modify coordinates, dialogue texts, or delete elements.
                    </div>
                  )}
                </div>

                {/* Prompt inspector */}
                {selPanel && (
                  <div className="cyber-panel">
                    <div className="cyber-header">
                      <h3 style={{ fontSize: 12 }}>Diffusion Generator Prompt</h3>
                    </div>
                    <div style={{
                      fontFamily: "monospace", fontSize: 12, color: "var(--text-main)",
                      background: "#F9FAFB", padding: 12, borderRadius: 6, lineHeight: 1.5, border: "1px solid var(--border-color)"
                    }}>
                      {selPanel.prompt}
                    </div>
                  </div>
                )}
              </div>

            </div>
          </div>
        )}

        {/* ==================== VIEW 3: CINEMATIC REEL PLAYER ==================== */}
        {view === "reel" && selComic && (
          <div style={{ display: "flex", flexDirection: "column", gap: 24 }} className="no-print">
            <button className="cyber-btn secondary" style={{ width: "fit-content" }} onClick={() => setView("studio")}>
              <ArrowLeft size={13} style={{ marginRight: 6 }} /> Comic Studio Canvas
            </button>

            <div className="reel-split" style={{ display: "grid", gap: 30 }}>
              
              {/* Vertical Reel Player */}
              <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
                <div className="reel-preview-container">
                  <video
                    ref={videoRef}
                    src={selComic.video_url}
                    className="reel-video"
                    loop
                    muted
                    onTimeUpdate={onTimeUpdate}
                    onClick={toggleReelPlayback}
                  />

                  {/* Backdrop overlay for aesthetic synchronization */}
                  <div style={{
                    position: "absolute", inset: 0,
                    backgroundImage: "url('/assets/office_bg.png')",
                    backgroundSize: "cover", backgroundPosition: "center",
                    display: "flex", flexDirection: "column",
                    justifyContent: "center", alignItems: "center",
                    pointerEvents: "none"
                  }}>
                    <div style={{ position: "absolute", inset: 0, background: playing ? "rgba(0,0,0,0.5)" : "rgba(0,0,0,0.75)" }} />

                    {playing && activeSub ? (
                      <div style={{ zIndex: 2, display: "flex", flexDirection: "column", alignItems: "center", animation: "popIn 0.2s ease" }}>
                        <div style={{
                          width: 100, height: 100, borderRadius: "50%",
                          border: `4px solid ${charColor(activeSub.char)}`,
                          boxShadow: `0 0 20px ${charColor(activeSub.char)}`,
                          overflow: "hidden", background: "#000"
                        }}>
                          <img
                            src={charAvatar(activeSub.char)}
                            alt={activeSub.char}
                            style={{ width: "100%", height: "100%", objectFit: "cover" }}
                            onError={e => { e.target.src = "/assets/office_bg.png"; }}
                          />
                        </div>
                        <span style={{ color: charColor(activeSub.char), fontWeight: "900", letterSpacing: 0.5, marginTop: 8, textShadow: "0 0 4px #000" }}>
                          {activeSub.char}
                        </span>
                      </div>
                    ) : !playing ? (
                      <button onClick={toggleReelPlayback} style={{
                        zIndex: 2, pointerEvents: "all",
                        background: "var(--primary)", border: "none",
                        width: 60, height: 60, borderRadius: "50%", cursor: "pointer",
                        display: "flex", justifyContent: "center", alignItems: "center",
                        color: "#fff", boxShadow: "0 0 15px var(--primary-glow)",
                        transition: "all 0.15s ease"
                      }}>
                        <Play size={24} fill="#fff" />
                      </button>
                    ) : null}
                  </div>

                  {/* Synced Subtitles */}
                  {activeSub && (
                    <div className="reel-subtitles-overlay">
                      <div className="subtitle-block" style={{ borderColor: charColor(activeSub.char) }}>
                        <strong style={{ color: charColor(activeSub.char) }}>{activeSub.char}: </strong>
                        {activeSub.text}
                      </div>
                    </div>
                  )}

                  {/* Playback Controls Overlay */}
                  <div style={{
                    position: "absolute", bottom: 10, left: 10, right: 10, zIndex: 20,
                    display: "flex", alignItems: "center", gap: 8,
                    background: "rgba(0,0,0,0.65)", padding: "6px 12px", borderRadius: 8,
                    border: "1px solid rgba(255,255,255,0.05)"
                  }}>
                    <button onClick={toggleReelPlayback}
                      style={{ background: "transparent", border: "none", color: "#fff", cursor: "pointer", fontSize: 13 }}>
                      {playing ? "⏸" : "▶"}
                    </button>
                    <div style={{ flexGrow: 1, height: 3, background: "#333", borderRadius: 2 }}>
                      <div style={{
                        height: "100%", borderRadius: 2, background: "var(--primary)",
                        width: `${videoRef.current ? (reelTime / (videoRef.current.duration || 1)) * 100 : 0}%`,
                      }} />
                    </div>
                    <span style={{ fontSize: 9, color: "#fff", fontFamily: "monospace" }}>
                      {reelTime.toFixed(1)}s
                    </span>
                  </div>
                </div>
              </div>

              {/* Timed subtitle blocks editor */}
              <div className="cyber-panel">
                <div className="cyber-header">
                  <h3>Motion Subtitle Timings</h3>
                </div>
                <p style={{ color: "var(--text-muted)", fontSize: 13, marginBottom: 20, lineHeight: 1.5 }}>
                  Subtitles sync timelines for short-video exporting configurations.
                </p>

                <div style={{ display: "flex", flexDirection: "column", gap: 10, maxHeight: 420, overflowY: "auto" }}>
                  {selComic.subtitles.map((sub, idx) => (
                    <div key={idx} style={{
                      display: "grid", gridTemplateColumns: "100px 70px 70px 1fr",
                      gap: 12, padding: "10px 14px",
                      borderLeft: `4px solid ${charColor(sub.char)}`,
                      background: "rgba(255,255,255,0.01)", borderRadius: "0 8px 8px 0",
                      alignItems: "center"
                    }}>
                      <strong style={{ fontSize: 12, color: charColor(sub.char) }}>{sub.char}</strong>
                      <span style={{ fontSize: 10, color: "var(--text-muted)", fontFamily: "monospace" }}>▶ {sub.start.toFixed(1)}s</span>
                      <span style={{ fontSize: 10, color: "var(--text-muted)", fontFamily: "monospace" }}>⏹ {sub.end.toFixed(1)}s</span>
                      <span style={{ fontSize: 12, color: "var(--text-main)" }}>{sub.text}</span>
                    </div>
                  ))}
                </div>
              </div>

            </div>
          </div>
        )}

        {/* ==================== VIEW 4: QDRANT LORE INDEX ==================== */}
        {view === "lore" && (
          <div style={{ display: "flex", flexDirection: "column", gap: 30 }} className="no-print">
            
            {/* Action Header */}
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <button className="cyber-btn secondary" onClick={() => setView("dashboard")}>
                <ArrowLeft size={13} style={{ marginRight: 6 }} /> Dashboard Workspace
              </button>
              <span className="cyber-badge green">Qdrant Vector Server Mode - ACTIVE</span>
            </div>

            {/* Cast roster */}
            <div>
              <h3 style={{ color: "var(--secondary)", fontSize: 16, fontWeight: 800, marginBottom: 16 }}>
                Synthesized Characters Coherence Directory
              </h3>
              
              <div className="char-grid" style={{ display: "grid", gap: 16 }}>
                {characters.map(char => (
                  <div key={char.id} className="char-card" style={{ borderColor: char.color }}>
                    <div className="char-avatar" style={{ borderColor: char.color }}>
                      <img
                        src={charAvatar(char.name)}
                        alt={char.name}
                        onError={e => { e.target.src = "/assets/office_bg.png"; }}
                      />
                    </div>
                    <div>
                      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
                        <h4 style={{ color: char.color, fontSize: 16, fontWeight: 700 }}>{char.name}</h4>
                        <span className="cyber-badge" style={{ fontSize: 8, padding: "2px 4px" }}>{char.role}</span>
                      </div>
                      <p style={{ fontSize: 12, color: "var(--text-muted)", lineHeight: 1.4 }}>{char.visual_desc}</p>
                      <p style={{ fontSize: 11, color: "var(--text-muted)", fontStyle: "italic", marginTop: 4 }}>
                        Personality: {char.personality}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Semantic Search query & Addition form */}
            <div style={{ display: "grid", gridTemplateColumns: "1fr", gap: 24, contentVisibility: "auto" }} className="studio-split">
              
              {/* Lore semantic lookups */}
              <div className="cyber-panel">
                <div className="cyber-header">
                  <h3>Cosine Similarity Memory Query</h3>
                </div>
                
                <form onSubmit={async e => {
                  e.preventDefault();
                  setLoreLoad(true);
                  setVecResults(null);
                  await loadLore(searchQ);
                  setLoreLoad(false);
                }} style={{ display: "flex", gap: 8, marginBottom: 18 }}>
                  <input
                    style={{ ...inputStyle, flexGrow: 1 }}
                    type="text"
                    placeholder="Search past technical explanations semantic concepts (e.g. How does RAG check vectors?)..."
                    value={searchQ}
                    onChange={e => setSearchQ(e.target.value)}
                  />
                  <button className="cyber-btn secondary" type="submit">Query Index</button>
                  <button className="cyber-btn" type="button" onClick={() => { setVecResults(null); setSearchQ(""); }}>
                    Clear
                  </button>
                </form>

                {loreLoad ? (
                  <div style={{ color: "var(--secondary)", textAlign: "center", padding: 20 }}>
                    Scanning high-dimensional vector clusters...
                  </div>
                ) : (
                  <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                    {(vecResults || loreList).map((lore, idx) => (
                      <div key={idx} style={{
                        borderLeft: `4px solid ${vecResults ? "var(--secondary)" : "var(--border-color)"}`,
                        background: vecResults ? "var(--secondary-glow)" : "#F9FAFB",
                        padding: "12px 16px", borderRadius: "0 8px 8px 0"
                      }}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                          <strong style={{ color: vecResults ? "var(--secondary)" : "var(--warning)", fontSize: 14 }}>
                            {lore.concept}
                          </strong>
                          {lore.score !== undefined && (
                            <span style={{ fontSize: 10, fontFamily: "monospace", color: "var(--accent)" }}>
                              Cosine Distance: {lore.score.toFixed(3)}
                            </span>
                          )}
                        </div>
                        <p style={{ color: "var(--text-muted)", fontSize: 12, marginTop: 4, lineHeight: 1.5 }}>
                          {lore.explanation}
                        </p>
                      </div>
                    ))}
                    {(vecResults || loreList).length === 0 && (
                      <div style={{ textAlign: "center", color: "var(--text-muted)", padding: 20, fontSize: 13 }}>
                        No semantic memory points indexed.
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Add Custom concept to Qdrant memory */}
              <div className="cyber-panel">
                <div className="cyber-header">
                  <h3>Seed High-Dim Concept</h3>
                </div>
                
                <form onSubmit={handleAddLore} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                  <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                    <label style={{ fontSize: 10, color: "var(--secondary)", fontWeight: "800" }}>CONCEPT TERM</label>
                    <input style={inputStyle} type="text" placeholder="e.g. Temperature"
                      value={newConcept} onChange={e => setNewConcept(e.target.value)} required />
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                    <label style={{ fontSize: 10, color: "var(--secondary)", fontWeight: "800" }}>EXPLANATION DEFINITION</label>
                    <textarea
                      style={{ ...inputStyle, minHeight: 80, resize: "vertical" }}
                      placeholder="Enter details explaining this term..."
                      value={newExplanation} onChange={e => setNewExplanation(e.target.value)} required
                    />
                  </div>
                  <button className="cyber-btn" type="submit" disabled={addingLore}>
                    {addingLore ? "Hashing embedding..." : "Write Concept Embedding"}
                  </button>
                </form>
              </div>

            </div>
          </div>
        )}

      </div>

      {/* Cyber Footer */}
      <footer style={{
        borderTop: "1px solid var(--border-color)",
        padding: "20px 24px",
        textAlign: "center",
        color: "var(--text-muted)",
        fontSize: 11,
        background: "var(--panel-bg)"
      }}>
        © 2026 ComicMind AI Studio · MERN Stack · CrewAI Swarm · Qdrant Vector Memory
      </footer>
    </div>
  );
}
