"""
Companion Python Flask REST API for local college AI/ML demonstration.
Shares the same SQLite database (data/retail_intelligence.sqlite) used by the web app.

Run locally:
  cd python_backend
  python3 -m venv .venv && source .venv/bin/activate
  pip install -r requirements.txt
  python app.py
"""

from __future__ import annotations

import sqlite3
from pathlib import Path

from flask import Flask, jsonify, request
from flask_cors import CORS

from ml_pipeline import DB_PATH, load_customers_df, run_kmeans_pipeline

app = Flask(__name__)
CORS(app, origins=["http://localhost:3000", "http://127.0.0.1:3000"])


def get_conn() -> sqlite3.Connection:
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn


@app.get("/api/py/health")
def health():
    return jsonify({"status": "ok", "database": str(Path(DB_PATH).name)})


@app.get("/api/py/customers")
def list_customers():
    search = request.args.get("search", "").strip().lower()
    with get_conn() as conn:
        rows = conn.execute("SELECT * FROM customers ORDER BY total_spending DESC").fetchall()
    data = [dict(r) for r in rows]
    if search:
        data = [
            c for c in data
            if search in str(c["name"]).lower()
            or search in str(c["customer_id"]).lower()
            or search in str(c["product_category"]).lower()
        ]
    return jsonify({"customers": data, "total": len(data)})


@app.post("/api/py/segmentation/run")
def run_segmentation():
    payload = request.get_json(silent=True) or {}
    try:
        k = int(payload.get("k", 6))
    except (TypeError, ValueError):
        return jsonify({"error": "k must be an integer between 2 and 8."}), 400
    result = run_kmeans_pipeline(k=k)
    return jsonify(result)


@app.get("/api/py/analytics/summary")
def analytics_summary():
    df = load_customers_df()
    if df.empty:
        return jsonify({"total_customers": 0, "total_revenue": 0, "total_purchases": 0})
    return jsonify({
        "total_customers": int(len(df)),
        "total_revenue": round(float(df["total_spending"].sum()), 2),
        "total_purchases": int(df["purchase_frequency"].sum()),
        "avg_spending": round(float(df["total_spending"].mean()), 2),
        "by_category": (
            df.groupby("product_category")["total_spending"]
            .sum()
            .round(2)
            .sort_values(ascending=False)
            .to_dict()
        ),
        "by_segment": df["segment"].value_counts().to_dict(),
    })


if __name__ == "__main__":
    app.run(host="127.0.0.1", port=5001, debug=False)
