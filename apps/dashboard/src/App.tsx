import { FormEvent, ReactNode, useCallback, useEffect, useMemo, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import {
  Activity, Bot, CheckCircle2, Clapperboard, FileText, LayoutDashboard,
  LogOut, LockKeyhole, Mail, Mic2, Search, Settings, ShieldCheck,
  Sparkles, Youtube, AlertCircle, LoaderCircle, Plus, RefreshCw, Send,
  BookOpen, Video, CalendarDays, ClipboardCheck, WandSparkles, ExternalLink
} from "lucide-react";
import { isSupabaseConfigured, supabase } from "./lib/supabase";

type Profile = { id: string; display_name: string | null; role: "owner" | "member" };
type Agent = { id: string; agent_key: string; name: string; purpose: string; status: "planned" | "ready" | "paused" };
type Project = { id: string; title: string; description: string | null; status: string; created_at: string };
type Script = { id: string; project_id: string; title: string; content: string; version: number; status: string; created_at: string };
type VideoRow = { id: string; title: string; description: string | null; production_status: string; privacy_status: string; content_revision: number; revision_sha256: string | null; created_at: string };
type Meeting = { id: string; title: string; status: string; transcript: string | null; created_at: string };
type Approval = { id: string; video_id: string; revision: number; decision: string; decision_note: string | null; requested_at: string; videos?: { title: string } | null };

const pages = ["Overview", "AI Agents", "Stories & Scripts", "Video Studio", "Approvals", "Meetings", "Research", "Settings"];
const icons = [LayoutDashboard, Bot, FileText, Clapperboard, ShieldCheck, Mic2, Search, Settings];
const apiBase = import.meta.env.VITE_API_BASE_URL || "http://localhost:4000";

function Notice({ children, kind = "info" }: { children: ReactNode; kind?: "info" | "error" | "success" }) {
  return <div className={`notice ${kind === "error" ? "data-warning" : kind === "success" ? "success-notice" : ""}`}>{children}</div>;
}
function Field({ label, value, onChange, placeholder, multiline = false }: { label: string; value: string; onChange: (v: string) => void; placeholder?: string; multiline?: boolean }) {
  return <label className="form-field"><span>{label}</span>{multiline ? <textarea value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder} rows={5}/> : <input value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder}/>}</label>;
}

export default function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [profileLoading, setProfileLoading] = useState(false);
  const [page, setPage] = useState("Overview");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [authBusy, setAuthBusy] = useState(false);
  const [authMessage, setAuthMessage] = useState("");
  const [authMessageType, setAuthMessageType] = useState<"error" | "success">("error");
  const [agents, setAgents] = useState<Agent[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [scripts, setScripts] = useState<Script[]>([]);
  const [videos, setVideos] = useState<VideoRow[]>([]);
  const [meetings, setMeetings] = useState<Meeting[]>([]);
  const [approvals, setApprovals] = useState<Approval[]>([]);
  const [dataMessage, setDataMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [projectTitle, setProjectTitle] = useState("");
  const [projectDescription, setProjectDescription] = useState("");
  const [scriptProject, setScriptProject] = useState("");
  const [scriptTitle, setScriptTitle] = useState("");
  const [scriptContent, setScriptContent] = useState("");
  const [videoTitle, setVideoTitle] = useState("");
  const [videoDescription, setVideoDescription] = useState("");
  const [videoHash, setVideoHash] = useState("");
  const [meetingTitle, setMeetingTitle] = useState("");
  const [meetingText, setMeetingText] = useState("");
  const [researchTitle, setResearchTitle] = useState("");
  const [researchNotes, setResearchNotes] = useState("");
  const [ollamaStatus, setOllamaStatus] = useState("Checking local AI…");
  const [ollamaPrompt, setOllamaPrompt] = useState("Write an original Hindi children's adventure story idea with a clear moral and 5 scenes.");
  const [ollamaOutput, setOllamaOutput] = useState("");

  useEffect(() => {
    if (!supabase) { setAuthReady(true); return; }
    let alive = true;
    supabase.auth.getSession().then(({ data, error }) => {
      if (!alive) return;
      if (error) { setAuthMessage(error.message); setAuthMessageType("error"); }
      setSession(data.session); setAuthReady(true);
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!alive) return;
      setSession(nextSession);
      if (nextSession) setAuthMessage("");
    });
    return () => { alive = false; subscription.unsubscribe(); };
  }, []);

  useEffect(() => {
    if (!supabase || !session?.user) { setProfile(null); setProfileLoading(false); return; }
    let alive = true; setProfileLoading(true);
    supabase!.from("profiles").select("id,display_name,role").eq("id", session.user.id).maybeSingle().then(async ({ data, error }) => {
      if (!alive) return;
      if (error || !data) {
        setProfile(null); setAuthMessage(error?.message || "Owner profile missing. Run the owner bootstrap SQL in docs/OWNER-SETUP.md."); setAuthMessageType("error"); await supabase!.auth.signOut(); return;
      }
      if (data.role !== "owner") {
        setProfile(null); setAuthMessage("This account does not have KathaWorld HQ owner access."); setAuthMessageType("error"); await supabase!.auth.signOut(); return;
      }
      setProfile(data as Profile);
    }).then(() => { if (alive) setProfileLoading(false); }, () => { if (alive) setProfileLoading(false); });
    return () => { alive = false; };
  }, [session?.user.id]);

  const refreshWorkspace = useCallback(async () => {
    if (!supabase || !session?.user || profile?.role !== "owner") return;
    setBusy(true);
    const [a,p,s,v,m,ap] = await Promise.all([
      supabase!.from("agents").select("id,agent_key,name,purpose,status").order("name"),
      supabase!.from("projects").select("id,title,description,status,created_at").order("created_at",{ascending:false}).limit(50),
      supabase!.from("scripts").select("id,project_id,title,content,version,status,created_at").order("created_at",{ascending:false}).limit(50),
      supabase!.from("videos").select("id,title,description,production_status,privacy_status,content_revision,revision_sha256,created_at").order("created_at",{ascending:false}).limit(50),
      supabase!.from("meetings").select("id,title,status,transcript,created_at").order("created_at",{ascending:false}).limit(30),
      supabase!.from("approvals").select("id,video_id,revision,decision,decision_note,requested_at,videos(title)").order("requested_at",{ascending:false}).limit(50)
    ]);
    const error = a.error || p.error || s.error || v.error || m.error || ap.error;
    if (error) setDataMessage(`Supabase query issue: ${error.message}`);
    else { setDataMessage(""); setAgents((a.data || []) as Agent[]); setProjects((p.data || []) as Project[]); setScripts((s.data || []) as Script[]); setVideos((v.data || []) as VideoRow[]); setMeetings((m.data || []) as Meeting[]); setApprovals(((ap.data || []) as any[]).map(row => ({ ...row, videos: Array.isArray(row.videos) ? (row.videos[0] ?? null) : (row.videos ?? null) })) as Approval[]); }
    setBusy(false);
  }, [session?.user.id, profile?.role]);
  useEffect(() => { void refreshWorkspace(); }, [refreshWorkspace]);

  useEffect(() => { fetch(`${apiBase}/api/v1/ollama/status`).then(r=>r.json()).then(d=>setOllamaStatus(d.available ? `Connected · ${d.model}` : "Not connected · start Ollama locally")).catch(()=>setOllamaStatus("API unavailable")); }, []);

  const handleLogin = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); if (!supabase) return; setAuthBusy(true); setAuthMessage("");
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    if (error) { setAuthMessage(error.message); setAuthMessageType("error"); }
    setAuthBusy(false);
  };
  const handleLogout = async () => { if (!supabase) return; await supabase.auth.signOut(); setProfile(null); setPassword(""); setPage("Overview"); };
  const userLabel = useMemo(() => profile?.display_name || "KathaWorld Owner", [profile?.display_name]);
  const runAction = async (action: () => PromiseLike<{ error: { message: string } | null }>, success: string) => {
    setBusy(true); const result = await action(); setBusy(false);
    if (result.error) setDataMessage(result.error.message); else { setDataMessage(success); await refreshWorkspace(); }
  };

  if (!isSupabaseConfigured || !supabase) return <div className="auth-shell"><div className="auth-card"><div className="auth-brand"><Sparkles/><div><b>KathaWorld HQ</b><small>OWNER COMMAND CENTER</small></div></div><div className="auth-icon"><LockKeyhole/></div><h1>Connect your workspace</h1><p>Add <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_PUBLISHABLE_KEY</code> to root .env.local, then restart.</p></div></div>;
  if (!authReady || (session && profileLoading)) return <div className="auth-shell"><div className="auth-card auth-loading"><LoaderCircle className="spin"/><p>Connecting securely…</p></div></div>;
  if (!session || !profile) return <div className="auth-shell"><div className="auth-card"><div className="auth-brand"><Sparkles/><div><b>KathaWorld HQ</b><small>OWNER COMMAND CENTER</small></div></div><div className="auth-icon"><ShieldCheck/></div><small className="eyebrow">PRIVATE WORKSPACE</small><h1>Welcome back, Owner.</h1><p className="auth-subtitle">Sign in to manage stories, agents and production.</p><form onSubmit={handleLogin} className="login-form"><label htmlFor="email">Email address</label><div className="field"><Mail size={17}/><input id="email" type="email" autoComplete="username" value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@example.com" required/></div><label htmlFor="password">Password</label><div className="field"><LockKeyhole size={17}/><input id="password" type="password" autoComplete="current-password" value={password} onChange={e=>setPassword(e.target.value)} placeholder="Your password" required/></div>{authMessage&&<div className={`auth-message ${authMessageType}`}><AlertCircle size={16}/>{authMessage}</div>}<button className="login-button" type="submit" disabled={authBusy}>{authBusy?<><LoaderCircle className="spin" size={17}/> Signing in…</>:"Sign in to workspace →"}</button></form><div className="auth-foot"><ShieldCheck size={14}/> Owner-only access · No public sign-up</div></div></div>;

  const addProject = async (e: FormEvent) => { e.preventDefault(); if(!projectTitle.trim())return; await runAction(()=>supabase!.from("projects").insert({title:projectTitle.trim(),description:projectDescription,created_by:session.user.id}),"Project created."); setProjectTitle("");setProjectDescription(""); };
  const addScript = async (e: FormEvent) => { e.preventDefault(); if(!scriptProject||!scriptTitle.trim()||!scriptContent.trim())return; const current=scripts.filter(x=>x.project_id===scriptProject).reduce((n,x)=>Math.max(n,x.version),0); await runAction(()=>supabase!.from("scripts").insert({project_id:scriptProject,title:scriptTitle.trim(),content:scriptContent,version:current+1,created_by:session.user.id}),"Script saved."); setScriptTitle("");setScriptContent(""); };
  const addVideo = async (e: FormEvent) => { e.preventDefault(); if(!videoTitle.trim())return; await runAction(()=>supabase!.from("videos").insert({title:videoTitle.trim(),description:videoDescription,created_by:session.user.id,privacy_status:"private",production_status:"draft",made_for_kids:true,revision_sha256:videoHash.trim()||null}),"Video project created as a private draft.");setVideoTitle("");setVideoDescription("");setVideoHash(""); };
  const addMeeting = async (e: FormEvent) => { e.preventDefault(); if(!meetingTitle.trim())return; await runAction(()=>supabase!.from("meetings").insert({title:meetingTitle.trim(),status:"completed",transcript:meetingText,created_by:session.user.id,started_at:new Date().toISOString(),ended_at:new Date().toISOString()}),"Meeting notes saved.");setMeetingTitle("");setMeetingText(""); };
  const addResearch = async (e: FormEvent) => { e.preventDefault(); if(!researchTitle.trim())return; const agent=agents.find(a=>a.agent_key==="researcher"); if(!agent){setDataMessage("Researcher agent record missing.");return;} const run=await supabase!.from("agent_runs").insert({agent_id:agent.id,task_type:"manual_research_note",input_data:{title:researchTitle},output_data:{notes:researchNotes},status:"succeeded",created_by:session.user.id}).select("id").single(); if(run.error){setDataMessage(run.error.message);return;} const result=await supabase!.from("research_reports").insert({agent_run_id:run.data.id,title:researchTitle,findings:[{note:researchNotes}],sources:[],confidence:null}); setDataMessage(result.error?.message||"Research note saved. Add source links before treating it as verified research.");setResearchTitle("");setResearchNotes(""); };
  const requestApproval = async (video: VideoRow) => { if(!video.revision_sha256){setDataMessage("Approval blocked: add a SHA-256 checksum for this exact final video revision first.");return;} await runAction(()=>supabase!.from("approvals").insert({video_id:video.id,revision:video.content_revision,revision_sha256:video.revision_sha256,decision:"pending"}),"Owner approval request created."); };
  const decideApproval = async (approval: Approval, decision: "approved"|"rejected") => { await runAction(()=>supabase!.from("approvals").update({decision,decided_by:session.user.id,decided_at:new Date().toISOString()}).eq("id",approval.id).eq("decision","pending"),`Approval ${decision}. This records the decision only; it does not publish to YouTube.`); };
  const generateLocal = async () => { setBusy(true);setOllamaOutput("");try{const r=await fetch(`${apiBase}/api/v1/ollama/chat`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({prompt:ollamaPrompt})});const d=await r.json();if(!r.ok)throw new Error(d.error||"Local model request failed");setOllamaOutput(d.response||"No response");}catch(e){setOllamaOutput(e instanceof Error?e.message:String(e));}finally{setBusy(false);} };

  return <div className="shell"><aside><div className="brand"><Sparkles/><div><b>KathaWorld</b><small>HQ · CREATOR CONSOLE</small></div></div><label>WORKSPACE</label>{pages.map((p,i)=>{const Icon=icons[i];return <button className={page===p?"nav active":"nav"} onClick={()=>setPage(p)} key={p}><Icon size={17}/>{p}</button>})}<div className="owner"><b>{userLabel}</b><small>{session.user.email}</small><button className="logout-button" onClick={handleLogout}><LogOut size={14}/> Sign out</button></div><small className="version">LOCAL-FIRST · FREE AI</small></aside>
    <main><header>KathaWorld HQ / {page}<span><i className="online-dot"/> SECURE OWNER SESSION</span></header><div className="content"><div className="intro"><div><small>OWNER COMMAND CENTER</small><h1>{page}<em>.</em></h1><p>Your creative operations, in one place. You stay in control.</p></div><b className="pill"><ShieldCheck size={15}/> OWNER ACCESS VERIFIED</b></div>
      {dataMessage&&<Notice kind={dataMessage.toLowerCase().includes("error")||dataMessage.toLowerCase().includes("blocked")?"error":"success"}>{dataMessage}</Notice>}
      {page==="Overview"&&<><section className="hero"><div><small>✦ YOUR STORY UNIVERSE</small><h2>Every story starts<br/>with a little <em>magic.</em></h2><p>Four agents, one production workflow and owner-controlled publishing.</p><button onClick={()=>setPage("AI Agents")}>Explore your agents →</button></div><div className="planet">KW</div></section><h3>Workspace snapshot</h3><div className="stats">{[[Bot,"AI AGENTS",agents.length,"Registered specialist roles"],[Activity,"PROJECTS",projects.length,"Saved projects"],[ShieldCheck,"PENDING APPROVAL",approvals.filter(a=>a.decision==="pending").length,"Owner decisions"],[Youtube,"VIDEO DRAFTS",videos.length,"YouTube not connected"]].map(([I,t,v,s]:any)=><article key={t}><div>{t}<I size={17}/></div><strong>{v}</strong><small>{s}</small></article>)}</div><div className="bottom"><article><h3>Production pipeline</h3><p>Brief → Script → Scene assets → Edit → QC → Private upload → Manual owner approval → Publish</p></article><article><h3>Local AI</h3><p>{ollamaStatus}</p><button className="secondary-button" onClick={()=>setPage("AI Agents")}><RefreshCw size={14}/> Manage agents</button></article></div></>}
      {page==="AI Agents"&&<><Notice>Agent roles are stored in Supabase. Local model execution uses your Ollama installation. Researcher results must include sources; no live web crawler is enabled in this local build.</Notice><div className="agents">{agents.map(a=><article className="agent" key={a.agent_key}><b className="agent-icon">{a.name.slice(0,2).toUpperCase()}</b><div><strong>{a.name}</strong><small>{a.purpose}</small></div><span className={`agent-status ${a.status}`}>{a.status}</span></article>)}</div><section className="panel"><h3><WandSparkles size={17}/> Local AI playground · Ollama</h3><p className="muted">{ollamaStatus}. Runs locally; no paid API.</p><Field label="Prompt" value={ollamaPrompt} onChange={setOllamaPrompt} multiline/><button disabled={busy} onClick={generateLocal}>{busy?<LoaderCircle className="spin" size={15}/>:<Send size={15}/>} Generate with local model</button>{ollamaOutput&&<pre className="output">{ollamaOutput}</pre>}</section></>}
      {page==="Stories & Scripts"&&<><section className="panel"><h3><BookOpen size={17}/> Create project</h3><form onSubmit={addProject} className="form-grid"><Field label="Project / story title" value={projectTitle} onChange={setProjectTitle} placeholder="The Mystery of the Blue Bell"/><Field label="Description" value={projectDescription} onChange={setProjectDescription} placeholder="Short story premise"/><button disabled={busy}><Plus size={15}/> Save project</button></form></section><section className="panel"><h3><FileText size={17}/> Save script version</h3><form onSubmit={addScript} className="form-grid"><label className="form-field"><span>Project</span><select value={scriptProject} onChange={e=>setScriptProject(e.target.value)} required><option value="">Choose project</option>{projects.map(p=><option key={p.id} value={p.id}>{p.title}</option>)}</select></label><Field label="Script title" value={scriptTitle} onChange={setScriptTitle} placeholder="Episode 1"/><Field label="Hindi script / scenes" value={scriptContent} onChange={setScriptContent} multiline placeholder="Write story, dialogues and scene breakdown…"/><button disabled={busy||!projects.length}><Plus size={15}/> Save new version</button></form></section><h3>Projects ({projects.length})</h3><div className="record-list">{projects.map(p=><article key={p.id}><div><b>{p.title}</b><small>{p.description||"No description"} · {p.status}</small></div><span>{new Date(p.created_at).toLocaleDateString()}</span></article>)}</div><h3>Scripts ({scripts.length})</h3><div className="record-list">{scripts.map(s=><details key={s.id}><summary><b>{s.title}</b><small>Version {s.version} · {s.status}</small></summary><pre className="output">{s.content}</pre></details>)}</div></>}
      {page==="Video Studio"&&<><section className="panel"><h3><Video size={17}/> Create video production record</h3><form onSubmit={addVideo} className="form-grid"><Field label="Video title" value={videoTitle} onChange={setVideoTitle} placeholder="The Mystery of the Blue Bell"/><Field label="Description" value={videoDescription} onChange={setVideoDescription} placeholder="Video description"/><Field label="Final file SHA-256 (optional; approval requires it)" value={videoHash} onChange={setVideoHash} placeholder="Paste checksum for this exact video revision"/><button disabled={busy}><Plus size={15}/> Create private draft</button></form></section><Notice>Video records and approval tracking work here. Actual animation generation, voice synthesis, timeline rendering and YouTube upload require separate local tools/OAuth and are not falsely marked as complete.</Notice><h3>Video projects ({videos.length})</h3><div className="record-list">{videos.map(v=><article key={v.id}><div><b>{v.title}</b><small>Revision {v.content_revision} · {v.production_status} · {v.privacy_status}</small></div><button className="secondary-button" onClick={()=>requestApproval(v)}>Request approval</button></article>)}</div></>}
      {page==="Approvals"&&<><Notice>Approval is revision-bound. A missing checksum blocks approval. Approving here records your decision only; public publishing is not connected or triggered.</Notice><h3>Approval queue ({approvals.length})</h3><div className="record-list">{approvals.map(a=><article key={a.id}><div><b>{a.videos?.title||`Video ${a.video_id.slice(0,8)}`}</b><small>Revision {a.revision} · {a.decision} · {new Date(a.requested_at).toLocaleString()}</small></div>{a.decision==="pending"&&<div className="button-row"><button onClick={()=>decideApproval(a,"approved")}>Approve</button><button className="danger-button" onClick={()=>decideApproval(a,"rejected")}>Reject</button></div>}</article>)}</div></>}
      {page==="Meetings"&&<><section className="panel"><h3><Mic2 size={17}/> Meeting notes</h3><form onSubmit={addMeeting} className="form-grid"><Field label="Meeting title" value={meetingTitle} onChange={setMeetingTitle} placeholder="Weekly creative review"/><Field label="Transcript / notes" value={meetingText} onChange={setMeetingText} multiline placeholder="Record the discussion, decisions and action items…"/><button disabled={busy}><Plus size={15}/> Save meeting</button></form></section><Notice>Meeting records and transcripts are saved. Multi-agent live voice, interruption and speaker queue are planned integrations, not active yet.</Notice><div className="record-list">{meetings.map(m=><details key={m.id}><summary><b>{m.title}</b><small>{m.status} · {new Date(m.created_at).toLocaleString()}</small></summary><pre className="output">{m.transcript||"No transcript saved."}</pre></details>)}</div></>}
      {page==="Research"&&<><section className="panel"><h3><Search size={17}/> Research notes & source log</h3><form onSubmit={addResearch} className="form-grid"><Field label="Report title" value={researchTitle} onChange={setResearchTitle} placeholder="Hindi animation story trends"/><Field label="Findings and source URLs" value={researchNotes} onChange={setResearchNotes} multiline placeholder="Add findings and the original URLs used to verify them…"/><button disabled={busy}><Plus size={15}/> Save research report</button></form></section><Notice>Research notes are stored with provenance fields. Automated live trend collection and competitor crawling are not enabled; verify every source before using findings.</Notice></>}
      {page==="Settings"&&<><section className="panel"><h3><Settings size={17}/> Workspace configuration</h3><div className="settings-grid"><p><b>AI provider</b><span>Ollama · local only</span></p><p><b>Publishing</b><span>Manual owner approval</span></p><p><b>Hosting</b><span>Local PC + Supabase backend</span></p><p><b>API endpoint</b><span>{apiBase}</span></p><p><b>Ollama</b><span>{ollamaStatus}</span></p><p><b>Session</b><span>Authenticated owner</span></p></div><button className="secondary-button" onClick={()=>void refreshWorkspace()}><RefreshCw size={14}/> Refresh workspace data</button></section><section className="panel"><h3><ShieldCheck size={17}/> Security rules</h3><p>Owner-only dashboard · Supabase RLS · no public sign-up · service-role key stays server-side · public YouTube publishing is never automatic.</p></section></>}
      <footer>© 2026 KATHAWORLD HQ <span>BUILT FOR STORIES. CONTROLLED BY YOU.</span></footer>
    </div></main></div>;
}
