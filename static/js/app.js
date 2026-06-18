/*  ============================================================
    StudyMind AI Study Planner — app.js
    All data is fetched from Flask/SQLite backend via REST API.
    AI features use the Anthropic API directly from the browser.
    ============================================================ */

// ─── CONFIG ──────────────────────────────────────────────────
const API_BASE = "";   // Flask runs on same origin (http://127.0.0.1:5000)

// ─── STATE ───────────────────────────────────────────────────
let chatHistory   = [];
let currentNoteId = null;
let allSubjects   = [];
let allTasks      = [];

// ─── HELPERS ─────────────────────────────────────────────────
const today = () => new Date().toISOString().split("T")[0];

function getTodayDay() {
  return ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"][new Date().getDay()];
}

async function apiFetch(path, method = "GET", body = null) {
  const opts = { method, headers: { "Content-Type": "application/json" } };
  if (body) opts.body = JSON.stringify(body);
  const res = await fetch(API_BASE + path, opts);
  return res.json();
}

// All AI calls go through Flask backend — API key lives only on the server
async function claudeAPI(messages, system = "") {
  let res, data;
  try {
    res  = await fetch("/api/ai", {
      method:  "POST",
      headers: { "Content-Type": "application/json" },
      body:    JSON.stringify({ messages, system })
    });
    data = await res.json();
  } catch (networkErr) {
    throw new Error("Cannot reach Flask server. Is 'python app.py' running?");
  }
  if (data.error) throw new Error(data.error);
  return data.text || "";
}

// ─── NAVIGATION ──────────────────────────────────────────────
function showPage(name, btn) {
  document.querySelectorAll(".page").forEach(p => p.classList.remove("active"));
  document.querySelectorAll(".nav-btn").forEach(b => b.classList.remove("active"));
  document.getElementById("page-" + name).classList.add("active");
  btn.classList.add("active");

  const titles = {
    dashboard:  ["Dashboard",       "Welcome back! Here's your study overview."],
    "ai-planner":["AI Planner",     "Generate a personalized study plan powered by AI."],
    schedule:   ["Weekly Schedule", "Manage your study sessions across the week."],
    subjects:   ["Subjects",        "Track progress across all your study subjects."],
    "ai-chat":  ["AI Tutor Chat",   "Ask questions, get explanations, and learn faster."],
    notes:      ["Smart Notes",     "Write, organise, and summarise your study notes."],
    progress:   ["Progress",        "Track your study habits and achievements."],
  };

  const [title, sub] = titles[name] || ["StudyMind", ""];
  document.getElementById("page-title").textContent = title;
  document.getElementById("page-sub").textContent   = sub;

  if (name === "dashboard")  renderDashboard();
  if (name === "schedule")   renderSchedule();
  if (name === "subjects")   renderSubjects();
  if (name === "notes")      renderNotes();
  if (name === "progress")   renderProgress();
}

// ─── DASHBOARD ───────────────────────────────────────────────
async function renderDashboard() {
  [allSubjects, allTasks] = await Promise.all([
    apiFetch("/api/subjects"),
    apiFetch("/api/tasks")
  ]);
  renderTodayTasks();
  renderDeadlines();
  document.getElementById("stat-subjects").textContent = allSubjects.length;
}

function renderTodayTasks() {
  const todayTasks = allTasks.filter(t => t.due_date === today());
  const done  = todayTasks.filter(t => t.done).length;
  const total = todayTasks.length;

  document.getElementById("stat-tasks").textContent     = `${done}/${total}`;
  document.getElementById("stat-tasks-sub").textContent = `${total - done} remaining`;
  document.getElementById("page-sub").textContent       = `Welcome back! You have ${total - done} tasks remaining today.`;

  const pColorMap = { high: "pink", medium: "yellow", low: "green" };

  const container = document.getElementById("today-tasks-list");
  if (!todayTasks.length) {
    container.innerHTML = `<div class="empty-state"><div class="empty-icon">🎉</div><p>No tasks for today!</p></div>`;
    return;
  }

  container.innerHTML = todayTasks.map(t => `
    <div class="task-item">
      <div class="task-check ${t.done ? "done" : ""}" onclick="toggleTask(${t.id})"></div>
      <div class="task-info">
        <div class="task-name ${t.done ? "done" : ""}">${t.name}</div>
        <div class="task-meta">${t.subject || "—"} · ${t.duration} min</div>
      </div>
      <span class="tag tag-${pColorMap[t.priority] || "blue"}">${t.priority}</span>
    </div>
  `).join("");
}

function renderDeadlines() {
  const upcoming = allTasks
    .filter(t => !t.done && t.due_date >= today())
    .sort((a, b) => a.due_date.localeCompare(b.due_date))
    .slice(0, 4);

  const container = document.getElementById("deadlines-list");
  if (!upcoming.length) {
    container.innerHTML = `<div class="empty-state"><div class="empty-icon">✅</div><p>All caught up!</p></div>`;
    return;
  }

  container.innerHTML = upcoming.map(t => {
    const daysLeft = Math.ceil((new Date(t.due_date) - new Date(today())) / 86400000);
    const urgency  = daysLeft === 0 ? "pink" : daysLeft <= 2 ? "yellow" : "green";
    const label    = daysLeft === 0 ? "Today" : daysLeft === 1 ? "Tomorrow" : `${daysLeft}d`;
    return `
      <div style="display:flex;align-items:center;gap:12px;padding:10px 14px;background:var(--surface2);border-radius:10px;border:1px solid var(--border);">
        <span style="font-size:1.1rem;">📌</span>
        <div style="flex:1;">
          <div style="font-size:0.82rem;">${t.name}</div>
          <div style="font-size:0.68rem;color:var(--muted);margin-top:2px;">${t.subject || "—"}</div>
        </div>
        <span class="tag tag-${urgency}">${label}</span>
      </div>`;
  }).join("");
}

async function toggleTask(id) {
  await apiFetch(`/api/tasks/${id}/toggle`, "POST");
  allTasks = await apiFetch("/api/tasks");
  renderTodayTasks();
  renderDeadlines();
  showToast("✅ Task updated!");
}

// ─── SUBJECTS ────────────────────────────────────────────────
async function renderSubjects() {
  allSubjects = await apiFetch("/api/subjects");
  const colorMap = { accent:"#7c6af7", accent2:"#f76a8a", accent3:"#6af7c8", yellow:"#f7d06a" };

  document.getElementById("subjects-grid").innerHTML = allSubjects.map(s => `
    <div class="subject-card">
      <div class="sub-icon">${s.icon}</div>
      <div class="sub-name">${s.name}</div>
      <div class="sub-hours">${s.logged_hours}h / ${s.target_hours}h target</div>
      <div class="sub-bar">
        <div class="sub-bar-fill" style="width:${s.progress}%;background:${colorMap[s.color]};"></div>
      </div>
      <div class="sub-actions">
        <span class="tag tag-blue">${s.progress}%</span>
        <button class="btn btn-ghost" style="padding:3px 10px;font-size:0.65rem;margin-left:auto;" onclick="logHour(${s.id})">+1h</button>
        <button class="btn btn-danger" style="padding:3px 10px;font-size:0.65rem;" onclick="deleteSubject(${s.id})">✕</button>
      </div>
    </div>
  `).join("");

  populateSubjectSelects();
}

async function logHour(id) {
  await apiFetch(`/api/subjects/${id}/log`, "POST");
  showToast("⏱ +1 hour logged!");
  renderSubjects();
}

async function deleteSubject(id) {
  if (!confirm("Delete this subject?")) return;
  await apiFetch(`/api/subjects/${id}`, "DELETE");
  showToast("🗑 Subject deleted");
  renderSubjects();
}

async function addSubject() {
  const name         = document.getElementById("new-sub-name").value.trim();
  const icon         = document.getElementById("new-sub-icon").value.trim() || "📚";
  const target_hours = parseInt(document.getElementById("new-sub-hours").value) || 8;
  const color        = document.getElementById("new-sub-color").value;

  if (!name) { showToast("⚠️ Enter a subject name"); return; }

  await apiFetch("/api/subjects", "POST", { name, icon, target_hours, color });
  closeModal();
  showToast("📚 Subject added!");
  renderSubjects();
}

function populateSubjectSelects() {
  const opts = allSubjects.map(s => `<option value="${s.name}">${s.icon} ${s.name}</option>`).join("");
  ["new-task-subject","new-event-subject","note-subject"].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.innerHTML = `<option value="">— Select —</option>` + opts;
  });
}

// ─── TASKS ───────────────────────────────────────────────────
async function addTask() {
  const name     = document.getElementById("new-task-name").value.trim();
  const subject  = document.getElementById("new-task-subject").value;
  const due_date = document.getElementById("new-task-date").value || today();
  const priority = document.getElementById("new-task-priority").value;
  const duration = parseInt(document.getElementById("new-task-duration").value) || 60;

  if (!name) { showToast("⚠️ Enter a task name"); return; }

  await apiFetch("/api/tasks", "POST", { name, subject, due_date, priority, duration });
  closeModal();
  showToast("✅ Task added!");
  allTasks = await apiFetch("/api/tasks");
  renderTodayTasks();
  renderDeadlines();
}

// ─── SCHEDULE ────────────────────────────────────────────────
const DAYS  = ["Mon","Tue","Wed","Thu","Fri","Sat","Sun"];
const HOURS = ["06:00","07:00","08:00","09:00","10:00","11:00","12:00","13:00","14:00","15:00","16:00","17:00","18:00","19:00","20:00","21:00","22:00"];

async function renderSchedule() {
  const events = await apiFetch("/api/events");
  const colorClassMap = { accent2:"pink", accent3:"green", yellow:"yellow" };
  const subColorMap   = {};
  allSubjects.forEach(s => subColorMap[s.name] = colorClassMap[s.color] || "");

  let html = `<div class="week-header"></div>`;
  DAYS.forEach(d => html += `<div class="week-header ${d === getTodayDay() ? "today" : ""}">${d}</div>`);

  HOURS.forEach(h => {
    html += `<div class="time-slot">${h}</div>`;
    DAYS.forEach(day => {
      const dayEvents = events.filter(e => e.day === day && e.time === h);
      html += `<div class="day-slot">`;
      dayEvents.forEach(e => {
        html += `<div class="slot-event ${subColorMap[e.subject] || ""}" title="${e.subject} (${e.duration}h)">${e.subject.slice(0,4)} ${e.duration}h</div>`;
      });
      html += `</div>`;
    });
  });

  document.getElementById("week-grid").innerHTML = html;

  // Populate time select in modal
  const ts = document.getElementById("new-event-time");
  if (ts) ts.innerHTML = HOURS.map(h => `<option value="${h}">${h}</option>`).join("");
}

async function addEvent() {
  const subject  = document.getElementById("new-event-subject").value;
  const day      = document.getElementById("new-event-day").value;
  const time     = document.getElementById("new-event-time").value;
  const duration = parseFloat(document.getElementById("new-event-duration").value) || 1;

  if (!subject) { showToast("⚠️ Select a subject"); return; }

  await apiFetch("/api/events", "POST", { subject, day, time, duration });
  closeModal();
  showToast("📅 Session scheduled!");
  renderSchedule();
}

// ─── NOTES ───────────────────────────────────────────────────
async function renderNotes() {
  const notes = await apiFetch("/api/notes");
  populateSubjectSelects();

  document.getElementById("notes-list").innerHTML = notes.length
    ? notes.map(n => `
        <div class="note-item ${currentNoteId === n.id ? "active" : ""}" onclick="openNote(${n.id})">
          <div class="note-title">${n.title || "Untitled"}</div>
          <div class="note-preview">${n.body}</div>
          <div class="note-date">${n.subject ? n.subject + " · " : ""}${n.created}</div>
        </div>
      `).join("")
    : `<div class="empty-state"><div class="empty-icon">📝</div><p>No notes yet.</p></div>`;
}

async function openNote(id) {
  const notes = await apiFetch("/api/notes");
  const n = notes.find(n => n.id === id);
  if (!n) return;
  currentNoteId = n.id;
  document.getElementById("note-title").value   = n.title;
  document.getElementById("note-body").value    = n.body;
  document.getElementById("note-subject").value = n.subject || "";
  renderNotes();
}

function newNote() {
  currentNoteId = null;
  document.getElementById("note-title").value   = "";
  document.getElementById("note-body").value    = "";
  document.getElementById("note-subject").value = "";
}

async function saveNote() {
  const title   = document.getElementById("note-title").value.trim() || "Untitled";
  const body    = document.getElementById("note-body").value;
  const subject = document.getElementById("note-subject").value;

  await apiFetch("/api/notes", "POST", { id: currentNoteId, title, body, subject });
  showToast("💾 Note saved!");
  renderNotes();
}

async function deleteCurrentNote() {
  if (!currentNoteId) { showToast("⚠️ No note selected"); return; }
  if (!confirm("Delete this note?")) return;
  await apiFetch(`/api/notes/${currentNoteId}`, "DELETE");
  currentNoteId = null;
  newNote();
  showToast("🗑 Note deleted");
  renderNotes();
}

async function aiSummarizeNote() {
  const body = document.getElementById("note-body").value;
  if (!body.trim()) { showToast("⚠️ Write some notes first"); return; }

  showToast("✨ Summarizing with AI...");
  try {
    const summary = await claudeAPI([{
      role: "user",
      content: `Summarize these study notes in 5 key bullet points. Be concise:\n\n${body}`
    }]);
    document.getElementById("note-body").value = body + "\n\n── AI Summary ──\n" + summary;
    showToast("✅ Summary added!");
  } catch {
    showToast("❌ AI unavailable — check your API key");
  }
}

// ─── PROGRESS ────────────────────────────────────────────────
async function renderProgress() {
  allSubjects = await apiFetch("/api/subjects");
  const colorMap = { accent:"#7c6af7", accent2:"#f76a8a", accent3:"#6af7c8", yellow:"#f7d06a" };

  document.getElementById("progress-subjects").innerHTML = allSubjects.map(s => `
    <div>
      <div style="display:flex;justify-content:space-between;margin-bottom:6px;">
        <span style="font-size:0.82rem;">${s.icon} ${s.name}</span>
        <span style="font-size:0.72rem;color:var(--muted);">${s.logged_hours}h / ${s.target_hours}h (${s.progress}%)</span>
      </div>
      <div style="height:6px;background:var(--border);border-radius:3px;overflow:hidden;">
        <div style="height:100%;width:${s.progress}%;background:${colorMap[s.color]};border-radius:3px;transition:width 0.8s ease;"></div>
      </div>
    </div>
  `).join("");

  const achievements = [
    { icon:"🔥", title:"7-Day Streak",    desc:"Studied 7 days in a row",          earned: true  },
    { icon:"⏱", title:"Marathon Studier", desc:"Logged 4+ hours in one day",       earned: true  },
    { icon:"📚", title:"Subject Master",  desc:"Completed a subject's target",      earned: false },
    { icon:"🎯", title:"Perfect Week",    desc:"Complete all tasks in a week",      earned: false },
    { icon:"🤖", title:"AI User",         desc:"Used AI planner 3 times",           earned: true  },
  ];

  document.getElementById("achievements").innerHTML = achievements.map(a => `
    <div style="display:flex;align-items:center;gap:12px;padding:10px;border-radius:10px;background:${a.earned?"rgba(124,106,247,0.08)":"var(--surface2)"};border:1px solid ${a.earned?"rgba(124,106,247,0.2)":"var(--border)"};opacity:${a.earned?1:0.5};">
      <span style="font-size:1.3rem;">${a.icon}</span>
      <div>
        <div style="font-size:0.82rem;color:${a.earned?"var(--text)":"var(--muted)"};">${a.title}</div>
        <div style="font-size:0.68rem;color:var(--muted);">${a.desc}</div>
      </div>
      ${a.earned ? '<span class="tag tag-green" style="margin-left:auto;">Earned</span>' : ""}
    </div>
  `).join("");
}

// ─── AI PLANNER ──────────────────────────────────────────────
async function generateStudyPlan() {
  const name     = document.getElementById("plan-name").value.trim() || "Student";
  const goal     = document.getElementById("plan-goal").value.trim();
  const days     = document.getElementById("plan-days").value;
  const hours    = document.getElementById("plan-hours").value;
  const subjects = document.getElementById("plan-subjects").value.trim();
  const context  = document.getElementById("plan-context").value.trim();

  if (!goal || !days || !hours || !subjects) { showToast("⚠️ Fill all required fields"); return; }

  const responseDiv = document.getElementById("plan-response");
  const textDiv     = document.getElementById("plan-text");
  responseDiv.classList.add("show");
  textDiv.innerHTML = `<div class="loading-dots"><span></span><span></span><span></span></div>`;

  const prompt = `Create a detailed, structured study plan for ${name}.

Goal/Exam: ${goal}
Days until exam: ${days}
Daily study hours available: ${hours}
Subjects: ${subjects}
Additional context: ${context || "None"}

Include:
1. Brief situation analysis
2. Weekly schedule broken down by subject with hours
3. Key focus areas per subject
4. Study techniques and strategies
5. Milestone checkpoints (weekly goals)
6. Consistency tips

Be motivating, specific, and practical.`;

  try {
    const text = await claudeAPI([{ role:"user", content: prompt }]);
    textDiv.textContent = text;
    showToast("✅ Plan generated!");
  } catch(err) {
    textDiv.textContent = "❌ Error: " + err.message;
    showToast("❌ AI error — see plan box for details");
  }
}

async function savePlan() {
  const text = document.getElementById("plan-text").textContent;
  if (!text || text.length < 20) { showToast("⚠️ Generate a plan first"); return; }
  await apiFetch("/api/notes", "POST", { title:"AI Generated Study Plan", body: text, subject:"" });
  showToast("💾 Plan saved to Notes!");
}

// ─── AI CHAT ─────────────────────────────────────────────────
async function sendChat() {
  const input = document.getElementById("chat-input");
  const msg   = input.value.trim();
  if (!msg) return;
  input.value = "";

  appendMsg(msg, "user");
  chatHistory.push({ role:"user", content: msg });

  const thinkingId = appendMsg("...", "ai", true);

  try {
    const system = "You are StudyMind AI, an expert study tutor. Help students understand concepts, solve problems, and improve their learning. Be encouraging, clear, and concise. Give detailed educational explanations with examples.";
    const reply  = await claudeAPI(chatHistory.slice(-10), system);
    chatHistory.push({ role:"assistant", content: reply });
    document.getElementById(thinkingId).remove();
    appendMsg(reply, "ai");
  } catch(err) {
    document.getElementById(thinkingId).remove();
    appendMsg("❌ Error: " + err.message, "ai");
  }
}

function appendMsg(text, role, isLoading = false) {
  const id        = "msg-" + Date.now();
  const container = document.getElementById("chat-messages");
  const div       = document.createElement("div");
  div.className   = `chat-msg ${role === "user" ? "user" : ""}`;
  div.id          = id;
  div.innerHTML   = `
    <div class="chat-avatar ${role === "ai" ? "ai-avatar-chat" : "user-avatar-chat"}">${role === "ai" ? "🤖" : "👤"}</div>
    <div class="chat-bubble">${isLoading ? '<div class="loading-dots"><span></span><span></span><span></span></div>' : text.replace(/\n/g, "<br>")}</div>
  `;
  container.appendChild(div);
  container.scrollTop = container.scrollHeight;
  return id;
}

// ─── QUICK INSIGHT ───────────────────────────────────────────
async function getQuickInsight() {
  const insightEl = document.getElementById("ai-insight");
  insightEl.innerHTML = `<div class="loading-dots"><span></span><span></span><span></span></div>`;

  const subInfo    = allSubjects.map(s => `${s.name}: ${s.progress}%`).join(", ");
  const doneToday  = allTasks.filter(t => t.done && t.due_date === today()).length;
  const totalToday = allTasks.filter(t => t.due_date === today()).length;

  try {
    const text = await claudeAPI([{
      role: "user",
      content: `Give a short motivating study insight (2-3 sentences) for a student:
Subjects: ${subInfo}
Tasks today: ${doneToday}/${totalToday} done
Study streak: 7 days
Be specific, encouraging, and actionable.`
    }]);
    insightEl.textContent = text;
  } catch {
    insightEl.textContent = "Great job maintaining your streak! Focus on your weakest subject today for maximum progress.";
  }
}

// ─── MODAL ───────────────────────────────────────────────────
function openModal(type) {
  document.getElementById("modal-overlay").classList.add("show");
  document.querySelectorAll("[id^='modal-']").forEach(m => m.style.display = "none");
  document.getElementById("modal-" + type).style.display = "block";
  populateSubjectSelects();

  const dateEl = document.getElementById("new-task-date");
  if (dateEl) dateEl.value = today();

  if (type === "add-event") {
    const ts = document.getElementById("new-event-time");
    if (ts) ts.innerHTML = HOURS.map(h => `<option value="${h}">${h}</option>`).join("");
  }
}

function closeModal() {
  document.getElementById("modal-overlay").classList.remove("show");
}

// ─── TOAST ───────────────────────────────────────────────────
function showToast(msg) {
  const t = document.getElementById("toast");
  t.textContent = msg;
  t.classList.add("show");
  setTimeout(() => t.classList.remove("show"), 2500);
}

// ─── INIT ────────────────────────────────────────────────────
async function init() {
  allSubjects = await apiFetch("/api/subjects");
  allTasks    = await apiFetch("/api/tasks");
  populateSubjectSelects();
  renderDashboard();
}

init();
