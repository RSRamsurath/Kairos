"""
Kairos Interview — FastAPI Backend
-----------------------------------
Bridges the React frontend with the Python interview logic.
Run: uvicorn server:app --reload --port 8000
"""

import json
import sys
import threading
import queue
import time
from datetime import datetime
from pathlib import Path
import bcrypt
import ollama
import pyttsx3
import speech_recognition as sr
from fastapi import FastAPI, HTTPException, UploadFile, File
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from pydantic import BaseModel
from pymongo import MongoClient
import pytesseract
from PIL import Image
import pdfplumber
import io
import base64

pytesseract.pytesseract.tesseract_cmd = r"C:\Program Files\Tesseract-OCR\tesseract.exe"

app = FastAPI(title="Kairos Interview API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ── MongoDB ────────────────────────────────────────────────────────────────────
client    = MongoClient("mongodb://localhost:27017/")
root_db   = client["Kairos_Interview_Resume"]
users_col = root_db["users"]

# ── Session state (in-memory per server instance) ─────────────────────────────
session = {
    "user":             None,
    "db":               None,
    "knowledge":        "",
    "mode":             "medium",
    "topic":            None,
    "resume_context":   None,
    "session_log":      [],
    "all_topics":       [],
    "recent_two":       [],
    "q_on_topic":       0,
    "q_per_topic":      3,
    "status":           "idle",   # idle | speaking | listening
}

# ── TTS ────────────────────────────────────────────────────────────────────────
tts_engine = pyttsx3.init()

def speak_async(text: str):
    def _speak():
        session["status"] = "speaking"
        tts_engine.say(text)
        tts_engine.runAndWait()
        session["status"] = "idle"
    threading.Thread(target=_speak, daemon=True).start()

# ══════════════════════════════════════════════════════════════════════════════
# Auth helpers
# ══════════════════════════════════════════════════════════════════════════════
def hash_password(p): return bcrypt.hashpw(p.encode(), bcrypt.gensalt())
def verify_password(p, h): return bcrypt.checkpw(p.encode(), h)
def get_user_db(name): return client[f"Kairos_{name.strip().lower().replace(' ','_')}"]

# ══════════════════════════════════════════════════════════════════════════════
# Auth endpoints
# ══════════════════════════════════════════════════════════════════════════════
class AuthRequest(BaseModel):
    name: str
    password: str

@app.post("/auth/signup")
def signup(req: AuthRequest):
    if not req.name.strip():
        raise HTTPException(400, "Name cannot be empty.")
    if users_col.find_one({"name": req.name.lower()}):
        raise HTTPException(409, f"'{req.name}' is already registered.")
    if len(req.password) < 6:
        raise HTTPException(400, "Password must be at least 6 characters.")
    users_col.insert_one({
        "name":          req.name.lower(),
        "display_name":  req.name,
        "password_hash": hash_password(req.password)
    })
    return {"message": f"Account created for '{req.name}'."}

@app.post("/auth/login")
def login(req: AuthRequest):
    user = users_col.find_one({"name": req.name.lower()})
    if not user:
        raise HTTPException(404, f"No account found for '{req.name}'.")
    if not verify_password(req.password, user["password_hash"]):
        raise HTTPException(401, "Incorrect password.")
    display = user.get("display_name", req.name)
    session["user"] = display
    session["db"]   = get_user_db(display)
    session["session_log"] = []
    session["all_topics"]  = []
    session["recent_two"]  = []
    session["q_on_topic"]  = 0
    session["status"]      = "idle"

    # Load knowledge profile
    doc = session["db"]["knowledge_profile"].find_one({}, sort=[("_id", -1)])
    session["knowledge"] = doc.get("summary", "") if doc else ""

    return {
        "display_name":      display,
        "knowledge_profile": session["knowledge"]
    }

# ══════════════════════════════════════════════════════════════════════════════
# Session config
# ══════════════════════════════════════════════════════════════════════════════
class ModeRequest(BaseModel):
    mode: str   # easy | medium | hard

@app.post("/session/mode")
def set_mode(req: ModeRequest):
    session["mode"] = req.mode
    return {"mode": session["mode"]}

# ══════════════════════════════════════════════════════════════════════════════
# Resume upload + OCR + LLaVA
# ══════════════════════════════════════════════════════════════════════════════
PROMPT_TEMPLATE = """
Below is raw OCR-extracted text from a candidate's resume.
Structure it into the JSON format below. This will be used by another LLM to generate interview questions.
=== RAW RESUME TEXT ===
{ocr_text}
=== END ===
Respond ONLY with valid JSON, no markdown, no explanation:
{{
  "candidate": {{"name":"<name>","email":"<email>","phone":"<phone>","location":"<loc>","linkedin":"<url>","github":"<url>"}},
  "summary":"<summary>","total_experience_years":null,"current_role":"<role>",
  "education":[{{"degree":"<deg>","institution":"<uni>","year":"<yr>","gpa":null}}],
  "work_experience":[{{"title":"<title>","company":"<co>","duration":"<dur>","key_responsibilities":[],"technologies_used":[]}}],
  "technical_skills":{{"programming_languages":[],"frameworks_and_libraries":[],"databases":[],"cloud_and_devops":[],"tools_and_platforms":[],"other":[]}},
  "projects":[{{"name":"<name>","description":"<desc>","technologies":[],"highlights":[]}}],
  "certifications":[{{"name":"<name>","issuer":"<issuer>","year":null}}],
  "soft_skills":[],"interview_focus_areas":[],"red_flags_or_gaps":[]
}}
"""

def ocr_image(img: Image.Image) -> str:
    if img.width < 1000:
        scale = 1000 / img.width
        img = img.resize((int(img.width * scale), int(img.height * scale)), Image.LANCZOS)
    return pytesseract.image_to_string(img, config="--psm 6").strip()

def ocr_pdf(data: bytes) -> str:
    pages = []
    with pdfplumber.open(io.BytesIO(data)) as pdf:
        for i, page in enumerate(pdf.pages):
            text = page.extract_text() or ""
            pages.append((i+1, text.strip()))
    total = " ".join(t for _, t in pages)
    if len(total) < 100:
        try:
            import fitz
            doc = fitz.open(stream=data, filetype="pdf")
            pages = []
            for i, page in enumerate(doc):
                pix = page.get_pixmap(dpi=200)
                img = Image.open(io.BytesIO(pix.tobytes("png")))
                pages.append((i+1, ocr_image(img)))
        except ImportError:
            pass
    return "\n\n".join(f"--- PAGE {n} ---\n{t}" for n, t in pages if t)

@app.post("/resume/upload")
async def upload_resume(files: list[UploadFile] = File(...)):
    if not session["user"]:
        raise HTTPException(401, "Not logged in.")
    all_text = []
    for f in files:
        data = await f.read()
        ext  = Path(f.filename).suffix.lower()
        if ext == ".pdf":
            text = ocr_pdf(data)
        elif ext in {".png",".jpg",".jpeg",".tiff",".bmp"}:
            img  = Image.open(io.BytesIO(data))
            text = ocr_image(img)
        else:
            continue
        if text:
            all_text.append(f"FILE: {f.filename}\n{text}")

    ocr_text = "\n\n".join(all_text)
    if not ocr_text:
        raise HTTPException(400, "No text could be extracted.")

    # LLaVA formatting
    resp = ollama.chat(model="llava:7b", messages=[
        {"role": "system", "content": "You are an expert technical interviewer preparing a candidate brief."},
        {"role": "user",   "content": PROMPT_TEMPLATE.format(ocr_text=ocr_text)}
    ])
    raw = resp["message"]["content"].strip()
    try:
        if raw.startswith("```"):
            raw = raw.split("```")[1]
            if raw.lower().startswith("json"):
                raw = raw[4:]
        parsed = json.loads(raw.strip())
    except Exception:
        parsed = {"raw_llava_output": raw}

    session["resume_context"] = json.dumps(parsed, indent=2)
    session["db"]["resume_extractions"].insert_one({
        "ocr_text": ocr_text, "extracted_resume": parsed,
        "timestamp": datetime.utcnow().isoformat()
    })
    return {"resume_data": parsed, "ocr_text": ocr_text}

# ══════════════════════════════════════════════════════════════════════════════
# Topic picking
# ══════════════════════════════════════════════════════════════════════════════
def pick_next_topic():
    resume_context = session["resume_context"] or ""
    recent_two     = session["recent_two"]
    all_topics     = session["all_topics"]
    knowledge      = session["knowledge"]

    blocked_str = ", ".join(recent_two) if recent_two else "none"
    visited_str = ", ".join(all_topics) if all_topics else "none"
    k_note = (f"\nCandidate knowledge profile:\n{knowledge}\nPrefer topics with gaps."
              if knowledge else "")
    resp = ollama.chat(model="llava:7b", messages=[
        {"role": "system", "content": "You are a technical interviewer. Pick ONE topic. Reply with topic name only."},
        {"role": "user",   "content": (
            f"Resume:\n{resume_context}\n\n"
            f"Visited (can revisit): {visited_str}\n"
            f"Blocked (too recent): {blocked_str}\n{k_note}\n\n"
            f"Pick any resume topic not in blocked list."
        )}
    ])
    return resp["message"]["content"].strip().strip(".")

# ══════════════════════════════════════════════════════════════════════════════
# Question generation
# ══════════════════════════════════════════════════════════════════════════════
def generate_question(topic: str) -> str:
    db_ref     = session["db"]
    mode       = session["mode"]
    resume_ctx = session["resume_context"]
    knowledge  = session["knowledge"]

    collection = db_ref[topic.lower().replace(" ", "_")]
    latest     = collection.find_one({}, sort=[("_id", -1)])

    k_hint = (f"\nCandidate knowledge profile:\n{knowledge}\nAvoid re-testing strong areas. Focus on gaps."
              if knowledge else "")

    if latest:
        last_q     = latest.get("question", "")
        last_score = latest.get("score", None)
        skipped    = latest.get("skip_flag", False)
        if skipped:
            prompt = f"Skipped last question on '{topic}'. Ask a different sub-topic at {mode} difficulty.{k_hint}"
        elif last_score is not None:
            if last_score > 8:
                prompt = f"Last question on '{topic}': '{last_q}'. Score {last_score}/10. Ask deeper question at {mode} difficulty.{k_hint}"
            elif last_score > 5:
                prompt = f"Last question on '{topic}': '{last_q}'. Score {last_score}/10. Ask related different sub-topic at {mode} difficulty.{k_hint}"
            else:
                prompt = f"Continue on '{topic}'. Last: '{last_q}'. Next relevant question at {mode} difficulty.{k_hint}"
        else:
            prompt = f"Continue on '{topic}'. Last: '{last_q}'. Next question at {mode} difficulty.{k_hint}"
    else:
        if resume_ctx:
            prompt = f"Topic: {topic}. {mode} difficulty. Use resume context:\n{resume_ctx}{k_hint}"
        else:
            prompt = f"Topic: {topic}. Ask a {mode} difficulty question.{k_hint}"

    resp = ollama.chat(model="llava:7b", messages=[
        {"role": "system", "content": "You are an AI interviewer. Ask only one question. No explanations."},
        {"role": "user",   "content": prompt}
    ])
    return resp["message"]["content"].strip()

# ══════════════════════════════════════════════════════════════════════════════
# Interview endpoints
# ══════════════════════════════════════════════════════════════════════════════
class TopicRequest(BaseModel):
    topic: str | None = None

@app.post("/interview/start")
def start_interview(req: TopicRequest = None):
    """Start or continue interview. If resume mode, pick topic automatically."""
    if not session["user"]:
        raise HTTPException(401, "Not logged in.")

    req_topic = (req.topic if req and req.topic else None)

    if session["resume_context"] and not req_topic:
        # Resume mode — auto pick topic
        if session["q_on_topic"] >= session["q_per_topic"] or not session["topic"]:
            topic = pick_next_topic()
            session["topic"] = topic
            session["all_topics"].append(topic)
            session["recent_two"].append(topic)
            if len(session["recent_two"]) > 2:
                session["recent_two"].pop(0)
            session["q_on_topic"] = 0
    else:
        topic = req_topic or session["topic"]
        if not topic:
            raise HTTPException(400, "No topic provided and no resume context available.")
        session["topic"] = topic

    topic    = session["topic"]
    question = generate_question(topic)

    # Store in DB
    collection  = session["db"][topic.lower().replace(" ", "_")]
    doc         = {"topic": topic, "question": question, "answer": None,
                   "score": None, "feedback": None, "mode": session["mode"]}
    inserted_id = str(collection.insert_one(doc).inserted_id)

    session["status"] = "speaking"
    speak_async(question)

    return {
        "topic":       topic,
        "question":    question,
        "inserted_id": inserted_id
    }

class AnswerRequest(BaseModel):
    topic:       str
    question:    str
    answer:      str
    inserted_id: str
    skip:        bool = False

@app.post("/interview/answer")
def submit_answer(req: AnswerRequest):
    if not session["user"]:
        raise HTTPException(401, "Not logged in.")

    from bson import ObjectId
    collection = session["db"][req.topic.lower().replace(" ", "_")]

    if req.skip:
        collection.update_one({"_id": ObjectId(req.inserted_id)}, {"$set": {
            "answer": "Skipped", "score": 0,
            "feedback": "Question skipped.", "skip_flag": True
        }})
        session["session_log"].append({
            "topic": req.topic, "question": req.question,
            "answer": "Skipped", "score": 0, "feedback": "Question skipped."
        })
        session["q_on_topic"] += 1
        return {"score": 0, "feedback": "Question skipped."}

    # Evaluate
    try:
        resp = ollama.chat(model="llava:7b", messages=[
            {"role": "system", "content": (
                "Evaluate the answer. Output exactly:\n"
                "Score: X\nFeedback: <20 words>"
            )},
            {"role": "user", "content": f"Question: {req.question}\nAnswer: {req.answer}"}
        ])
        text         = resp["message"]["content"].strip()
        score_line, fb_line = text.split("\n", 1)
        score    = int(score_line.replace("Score:", "").strip())
        feedback = fb_line.replace("Feedback:", "").strip()
    except Exception:
        score, feedback = 0, "Error in evaluation."

    collection.update_one({"_id": ObjectId(req.inserted_id)}, {"$set": {
        "answer": req.answer, "score": score,
        "feedback": feedback, "skip_flag": False
    }})
    session["session_log"].append({
        "topic": req.topic, "question": req.question,
        "answer": req.answer, "score": score, "feedback": feedback
    })
    session["q_on_topic"] += 1
    return {"score": score, "feedback": feedback}

@app.post("/interview/end")
def end_interview():
    """End session, generate and save knowledge profile update."""
    if not session["user"]:
        raise HTTPException(401, "Not logged in.")

    log = session["session_log"]
    answered = [e for e in log if e.get("answer") not in (None, "Skipped", "[No audio captured]")]

    if not answered:
        return {"message": "No answers to summarise.", "new_summary": ""}

    session_text = "\n\n".join(
        f"Topic: {e['topic']}\nQ: {e['question']}\nA: {e['answer']}\nScore: {e['score']}/10\nFeedback: {e['feedback']}"
        for e in answered
    )
    prior = session["knowledge"]
    prompt = (
        f"Previous knowledge summary:\n{prior if prior else 'No prior sessions.'}\n\n"
        f"Latest session:\n{session_text}\n\n"
        f"Write an updated knowledge profile (max 200 words). Cover strong areas, weak areas, overall readiness. Be factual."
    )
    try:
        resp = ollama.chat(model="llava:7b", messages=[
            {"role": "system", "content": "You are an expert interviewer writing a candidate knowledge report."},
            {"role": "user",   "content": prompt}
        ])
        new_summary = resp["message"]["content"].strip()
    except Exception as e:
        new_summary = f"Session completed. Error generating summary: {e}"

    scores    = [e["score"] for e in answered if e["score"] is not None]
    avg_score = round(sum(scores) / max(len(scores), 1), 2)

    session["db"]["knowledge_profile"].insert_one({
        "summary":       new_summary,
        "session_log":   log,
        "avg_score":     avg_score,
        "topics_covered": list(set(e["topic"] for e in log)),
        "timestamp":     datetime.utcnow().isoformat()
    })
    session["knowledge"] = new_summary
    session["session_log"] = []

    return {
        "new_summary": new_summary,
        "avg_score":   avg_score,
        "topics":      list(set(e["topic"] for e in log))
    }

# ══════════════════════════════════════════════════════════════════════════════
# Status polling (for animation state)
# ══════════════════════════════════════════════════════════════════════════════
@app.get("/status")
def get_status():
    return {
        "status":       session["status"],   # idle | speaking | listening
        "user":         session["user"],
        "topic":        session["topic"],
        "mode":         session["mode"],
        "has_resume":   session["resume_context"] is not None,
        "session_count": len(session["session_log"])
    }

@app.post("/status/listening")
def set_listening():
    session["status"] = "listening"
    return {"status": "listening"}

@app.post("/status/idle")
def set_idle():
    session["status"] = "idle"
    return {"status": "idle"}