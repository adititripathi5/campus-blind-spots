"""
Campus Blind Spots — Flask + SQLite3 Backend
=============================================
Run:
    pip install flask flask-cors
    python app.py

Server starts at http://localhost:5000
"""

import sqlite3
import os
from datetime import datetime
from flask import Flask, request, jsonify, send_from_directory
from flask_cors import CORS

app = Flask(__name__, static_folder="static")
CORS(app)  # Allow requests from the frontend

DB_PATH = "blindspots.db"


# ──────────────────────────────────────────
#  DATABASE SETUP
# ──────────────────────────────────────────

def get_db():
    """Open a database connection with row_factory so rows behave like dicts."""
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn


def init_db():
    """Create the issues table if it doesn't exist yet."""
    with get_db() as conn:
        conn.execute("""
            CREATE TABLE IF NOT EXISTS issues (
                id          INTEGER PRIMARY KEY AUTOINCREMENT,
                issue_text  TEXT    NOT NULL,
                category    TEXT    NOT NULL,
                visibility  TEXT    NOT NULL CHECK(visibility IN ('ignored','known','common')),
                emotion     TEXT    NOT NULL,
                created_at  TEXT    NOT NULL
            )
        """)
        conn.commit()
    print("✅  Database ready:", os.path.abspath(DB_PATH))


# ──────────────────────────────────────────
#  API ROUTES
# ──────────────────────────────────────────

@app.route("/api/issues", methods=["GET"])
def get_issues():
    """
    GET /api/issues
    Optional query param: ?visibility=ignored|known|common
    Returns all issues ordered newest first.
    """
    visibility = request.args.get("visibility")

    with get_db() as conn:
        if visibility and visibility in ("ignored", "known", "common"):
            rows = conn.execute(
                "SELECT * FROM issues WHERE visibility = ? ORDER BY id DESC",
                (visibility,)
            ).fetchall()
        else:
            rows = conn.execute(
                "SELECT * FROM issues ORDER BY id DESC"
            ).fetchall()

    issues = [dict(row) for row in rows]
    return jsonify({"issues": issues, "total": len(issues)}), 200


@app.route("/api/issues", methods=["POST"])
def add_issue():
    """
    POST /api/issues
    Body (JSON): { issue_text, category, visibility, emotion }
    """
    data = request.get_json(silent=True)

    if not data:
        return jsonify({"error": "No JSON body provided"}), 400

    issue_text = (data.get("issue_text") or "").strip()
    category   = (data.get("category")   or "").strip()
    visibility = (data.get("visibility") or "").strip()
    emotion    = (data.get("emotion")    or "").strip()

    # Validation
    if not issue_text:
        return jsonify({"error": "issue_text is required"}), 422
    if not category:
        return jsonify({"error": "category is required"}), 422
    if visibility not in ("ignored", "known", "common"):
        return jsonify({"error": "visibility must be ignored, known, or common"}), 422
    if not emotion:
        return jsonify({"error": "emotion is required"}), 422

    created_at = datetime.utcnow().strftime("%Y-%m-%dT%H:%M:%SZ")

    with get_db() as conn:
        cursor = conn.execute(
            """INSERT INTO issues (issue_text, category, visibility, emotion, created_at)
               VALUES (?, ?, ?, ?, ?)""",
            (issue_text, category, visibility, emotion, created_at)
        )
        conn.commit()
        new_id = cursor.lastrowid
        row = conn.execute(
            "SELECT * FROM issues WHERE id = ?", (new_id,)
        ).fetchone()

    return jsonify(dict(row)), 201


@app.route("/api/issues/<int:issue_id>", methods=["DELETE"])
def delete_issue(issue_id):
    """
    DELETE /api/issues/<id>
    Permanently removes an issue.
    """
    with get_db() as conn:
        row = conn.execute(
            "SELECT id FROM issues WHERE id = ?", (issue_id,)
        ).fetchone()

        if not row:
            return jsonify({"error": "Issue not found"}), 404

        conn.execute("DELETE FROM issues WHERE id = ?", (issue_id,))
        conn.commit()

    return jsonify({"deleted": issue_id}), 200


@app.route("/api/stats", methods=["GET"])
def get_stats():
    """
    GET /api/stats
    Returns counts grouped by visibility + dominant emotion.
    """
    with get_db() as conn:
        total   = conn.execute("SELECT COUNT(*) FROM issues").fetchone()[0]
        ignored = conn.execute("SELECT COUNT(*) FROM issues WHERE visibility='ignored'").fetchone()[0]
        known   = conn.execute("SELECT COUNT(*) FROM issues WHERE visibility='known'").fetchone()[0]
        common  = conn.execute("SELECT COUNT(*) FROM issues WHERE visibility='common'").fetchone()[0]

        emotion_row = conn.execute("""
            SELECT emotion, COUNT(*) as cnt
            FROM issues
            GROUP BY emotion
            ORDER BY cnt DESC
            LIMIT 1
        """).fetchone()

    dominant_emotion = emotion_row["emotion"] if emotion_row else "🙂"

    return jsonify({
        "total":            total,
        "ignored":          ignored,
        "known":            known,
        "common":           common,
        "dominant_emotion": dominant_emotion,
    }), 200


# ──────────────────────────────────────────
#  SERVE FRONTEND (optional — place your
#  index.html / style.css / script.js
#  inside a  static/  folder next to app.py)
# ──────────────────────────────────────────

@app.route("/")
def index():
    return send_from_directory("static", "index.html")


@app.route("/<path:filename>")
def static_files(filename):
    return send_from_directory("static", filename)


# ──────────────────────────────────────────
#  ENTRY POINT
# ──────────────────────────────────────────

if __name__ == "__main__":
    init_db()
    print("🚀  Campus Blind Spots running at http://localhost:5000")
    app.run(debug=True, port=5000)