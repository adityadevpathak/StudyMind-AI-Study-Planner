import sys, io, sqlite3, requests
import os
from dotenv import load_dotenv
from datetime import date
from flask import Flask, render_template, request, jsonify
from flask_cors import CORS

load_dotenv()

if sys.stdout.encoding != "utf-8":
    sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8", errors="replace")

app = Flask(__name__)
CORS(app)

DB_PATH = "studymind.db"
GROQ_API_KEY = os.getenv("GROQ_API_KEY")


@app.route("/api/ai", methods=["POST"])
def ai_proxy():
    if not GROQ_API_KEY or GROQ_API_KEY == "PASTE_YOUR_GROQ_KEY_HERE":
        return jsonify({"error": "Paste your Groq API key into app.py on line 14"}), 500
    data = request.get_json(force=True)
    messages = data.get("messages", [])
    system = data.get("system", "")
    groq_messages = []
    if system:
        groq_messages.append({"role": "system", "content": system})
    for m in messages:
        groq_messages.append({"role": m["role"], "content": m["content"]})
    try:
        resp = requests.post(
            "https://api.groq.com/openai/v1/chat/completions",
            headers={
                "Authorization": "Bearer " + GROQ_API_KEY,
                "Content-Type": "application/json"
            },
            json={
                "model": "llama-3.3-70b-versatile",
                "messages": groq_messages,
                "max_tokens": 1500
            },
            timeout=60
        )
        resp.raise_for_status()
        text = resp.json()["choices"][0]["message"]["content"]
        return jsonify({"text": text})
    except Exception as e:
        return jsonify({"error": str(e)}), 500


def get_db():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn


def init_db():
    conn = get_db()
    c = conn.cursor()
    c.execute("""CREATE TABLE IF NOT EXISTS subjects (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, icon TEXT DEFAULT 'book', color TEXT DEFAULT 'accent', target_hours REAL DEFAULT 10, logged_hours REAL DEFAULT 0, progress INTEGER DEFAULT 0)""")
    c.execute("""CREATE TABLE IF NOT EXISTS tasks (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, subject TEXT DEFAULT '', due_date TEXT DEFAULT '', priority TEXT DEFAULT 'medium', duration INTEGER DEFAULT 60, done INTEGER DEFAULT 0)""")
    c.execute("""CREATE TABLE IF NOT EXISTS events (id INTEGER PRIMARY KEY AUTOINCREMENT, subject TEXT NOT NULL, day TEXT NOT NULL, time TEXT NOT NULL, duration REAL DEFAULT 1)""")
    c.execute("""CREATE TABLE IF NOT EXISTS notes (id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT DEFAULT 'Untitled', body TEXT DEFAULT '', subject TEXT DEFAULT '', created TEXT DEFAULT '')""")
    today_str = str(date.today())
    if c.execute("SELECT COUNT(*) FROM subjects").fetchone()[0] == 0:
        c.executemany("INSERT INTO subjects (name,icon,color,target_hours,logged_hours,progress) VALUES (?,?,?,?,?,?)", [("Physics","physics","accent",10,7.5,75),("Mathematics","math","accent2",12,6.0,50),("Chemistry","chem","accent3",8,5.0,62),("Biology","bio","yellow",6,4.5,75),("English","english","accent",4,2.0,50)])
    if c.execute("SELECT COUNT(*) FROM tasks").fetchone()[0] == 0:
        c.executemany("INSERT INTO tasks (name,subject,due_date,priority,duration,done) VALUES (?,?,?,?,?,?)", [("Read Physics Chapter 12","Physics",today_str,"high",60,1),("Solve 20 Integration problems","Mathematics",today_str,"high",90,0),("Organic Chemistry Reactions","Chemistry",today_str,"medium",60,1),("Biology Cell Division notes","Biology",today_str,"medium",45,0),("English Essay draft","English",today_str,"low",30,1),("Physics numerical problems","Physics",today_str,"high",75,0)])
    if c.execute("SELECT COUNT(*) FROM events").fetchone()[0] == 0:
        c.executemany("INSERT INTO events (subject,day,time,duration) VALUES (?,?,?,?)", [("Physics","Mon","08:00",2),("Mathematics","Mon","14:00",2),("Chemistry","Tue","09:00",1.5),("Biology","Wed","10:00",1),("Mathematics","Thu","08:00",2),("Physics","Fri","15:00",2),("English","Sat","11:00",1)])
    if c.execute("SELECT COUNT(*) FROM notes").fetchone()[0] == 0:
        c.executemany("INSERT INTO notes (title,body,subject,created) VALUES (?,?,?,?)", [("Wave Optics","Huygens principle notes","Physics",today_str),("Organic Reactions","SN1 vs SN2 notes","Chemistry",today_str)])
    conn.commit()
    conn.close()


def rows_to_list(rows):
    return [dict(r) for r in rows]


@app.route("/")
def index():
    return render_template("index.html")


@app.route("/api/test")
def test_ai():
    key_set = bool(GROQ_API_KEY and GROQ_API_KEY != "PASTE_YOUR_GROQ_KEY_HERE")
    return jsonify({"flask": "running", "api_key_set": key_set, "message": "AI ready!" if key_set else "Paste Groq key into app.py line 14"})


@app.route("/api/subjects", methods=["GET"])
def get_subjects():
    conn = get_db()
    rows = conn.execute("SELECT * FROM subjects ORDER BY id").fetchall()
    conn.close()
    return jsonify(rows_to_list(rows))


@app.route("/api/subjects", methods=["POST"])
def add_subject():
    d = request.json
    conn = get_db()
    conn.execute("INSERT INTO subjects (name,icon,color,target_hours,logged_hours,progress) VALUES (?,?,?,?,?,?)", (d["name"],d.get("icon","book"),d.get("color","accent"),d.get("target_hours",8),0,0))
    conn.commit()
    conn.close()
    return jsonify({"ok": True})


@app.route("/api/subjects/<int:sid>/log", methods=["POST"])
def log_hour(sid):
    conn = get_db()
    row = conn.execute("SELECT * FROM subjects WHERE id=?", (sid,)).fetchone()
    if row:
        new_logged = min(row["logged_hours"] + 1, row["target_hours"])
        new_progress = int((new_logged / row["target_hours"]) * 100)
        conn.execute("UPDATE subjects SET logged_hours=?, progress=? WHERE id=?", (new_logged, new_progress, sid))
        conn.commit()
    conn.close()
    return jsonify({"ok": True})


@app.route("/api/subjects/<int:sid>", methods=["DELETE"])
def delete_subject(sid):
    conn = get_db()
    conn.execute("DELETE FROM subjects WHERE id=?", (sid,))
    conn.commit()
    conn.close()
    return jsonify({"ok": True})


@app.route("/api/tasks", methods=["GET"])
def get_tasks():
    conn = get_db()
    rows = conn.execute("SELECT * FROM tasks ORDER BY id DESC").fetchall()
    conn.close()
    return jsonify(rows_to_list(rows))


@app.route("/api/tasks", methods=["POST"])
def add_task():
    d = request.json
    conn = get_db()
    conn.execute("INSERT INTO tasks (name,subject,due_date,priority,duration,done) VALUES (?,?,?,?,?,?)", (d["name"],d.get("subject",""),d.get("due_date",str(date.today())),d.get("priority","medium"),d.get("duration",60),0))
    conn.commit()
    conn.close()
    return jsonify({"ok": True})


@app.route("/api/tasks/<int:tid>/toggle", methods=["POST"])
def toggle_task(tid):
    conn = get_db()
    row = conn.execute("SELECT done FROM tasks WHERE id=?", (tid,)).fetchone()
    if row:
        conn.execute("UPDATE tasks SET done=? WHERE id=?", (0 if row["done"] else 1, tid))
        conn.commit()
    conn.close()
    return jsonify({"ok": True})


@app.route("/api/events", methods=["GET"])
def get_events():
    conn = get_db()
    rows = conn.execute("SELECT * FROM events ORDER BY id").fetchall()
    conn.close()
    return jsonify(rows_to_list(rows))


@app.route("/api/events", methods=["POST"])
def add_event():
    d = request.json
    conn = get_db()
    conn.execute("INSERT INTO events (subject,day,time,duration) VALUES (?,?,?,?)", (d["subject"],d["day"],d["time"],d.get("duration",1)))
    conn.commit()
    conn.close()
    return jsonify({"ok": True})


@app.route("/api/notes", methods=["GET"])
def get_notes():
    conn = get_db()
    rows = conn.execute("SELECT * FROM notes ORDER BY id DESC").fetchall()
    conn.close()
    return jsonify(rows_to_list(rows))


@app.route("/api/notes", methods=["POST"])
def save_note():
    d = request.json
    conn = get_db()
    if d.get("id"):
        conn.execute("UPDATE notes SET title=?,body=?,subject=?,created=? WHERE id=?", (d["title"],d["body"],d.get("subject",""),str(date.today()),d["id"]))
    else:
        conn.execute("INSERT INTO notes (title,body,subject,created) VALUES (?,?,?,?)", (d["title"],d["body"],d.get("subject",""),str(date.today())))
    conn.commit()
    conn.close()
    return jsonify({"ok": True})


@app.route("/api/notes/<int:nid>", methods=["DELETE"])
def delete_note(nid):
    conn = get_db()
    conn.execute("DELETE FROM notes WHERE id=?", (nid,))
    conn.commit()
    conn.close()
    return jsonify({"ok": True})


if __name__ == "__main__":
    init_db()
    print("")
    print("=" * 50)
    print("  StudyMind AI Study Planner")
    print("=" * 50)
    if GROQ_API_KEY and GROQ_API_KEY != "PASTE_YOUR_GROQ_KEY_HERE":
        print("  [OK]  Groq Key loaded!")
    else:
        print("  [!!]  Open app.py and paste your Groq key on line 14")
    print("  App  -->  http://127.0.0.1:5000")
    print("=" * 50)
    print("")
    app.run(debug=True, port=5000)