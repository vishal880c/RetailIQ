"""
K-Means++ Customer Segmentation & RFM Analysis Pipeline
Built with Pandas, NumPy, and Scikit-learn for local Python Flask execution.
"""

from __future__ import annotations

import datetime as dt
import sqlite3
from pathlib import Path
from typing import Any

import numpy as np
import pandas as pd
from sklearn.cluster import KMeans
from sklearn.metrics import silhouette_score
from sklearn.preprocessing import StandardScaler

DB_PATH = Path(__file__).resolve().parent.parent / "data" / "retail_intelligence.sqlite"


def load_customers_df(db_path: Path = DB_PATH) -> pd.DataFrame:
    with sqlite3.connect(db_path) as conn:
        return pd.read_sql_query("SELECT * FROM customers", conn)


def assign_segment_labels(centroids: np.ndarray) -> list[str]:
    """Map K-Means centroids (recency, frequency, monetary z-scores) to semantic labels."""
    k = centroids.shape[0]
    labels = ["Budget Customers"] * k
    remaining = set(range(k))

    if k == 6:
        def pick(score_fn) -> int:
            best = max(remaining, key=score_fn)
            remaining.remove(best)
            return best

        labels[pick(lambda i: centroids[i, 2] * 1.4 + centroids[i, 1] * 0.9 - centroids[i, 0] * 0.6)] = "High-Value Customers"
        labels[pick(lambda i: centroids[i, 0] * 1.3 - centroids[i, 2] * 0.7 - centroids[i, 1] * 0.7)] = "Inactive Customers"
        labels[pick(lambda i: centroids[i, 0] * 1.1 + centroids[i, 2] * 0.6 + centroids[i, 1] * 0.4)] = "At-Risk Customers"
        labels[pick(lambda i: centroids[i, 1] * 1.3 + centroids[i, 2] * 0.5 - centroids[i, 0] * 0.7)] = "Loyal Customers"
        labels[pick(lambda i: -centroids[i, 0] * 1.3 - centroids[i, 1] * 0.8)] = "New Customers"
        labels[next(iter(remaining))] = "Budget Customers"
        return labels

    for i in range(k):
        r, f, m = centroids[i]
        if m >= 0.65 and f >= 0.4 and r <= 0.3:
            labels[i] = "High-Value Customers"
        elif r >= 0.9 and m <= -0.15:
            labels[i] = "Inactive Customers"
        elif r >= 0.35:
            labels[i] = "At-Risk Customers"
        elif r <= -0.25 and f <= -0.35:
            labels[i] = "New Customers"
        elif f >= 0.15 and r <= 0.1:
            labels[i] = "Loyal Customers"
        else:
            labels[i] = "Budget Customers"
    return labels


def run_kmeans_pipeline(k: int = 6, db_path: Path = DB_PATH) -> dict[str, Any]:
    df = load_customers_df(db_path)
    if df.empty:
        return {"k": k, "silhouette_score": 0.0, "inertia_wcss": 0.0, "clusters": [], "elbow_curve": []}

    today = pd.Timestamp(dt.date.today())
    df["recency_days"] = (today - pd.to_datetime(df["last_purchase_date"], errors="coerce")).dt.days.fillna(180).clip(lower=0).astype(int)

    # RFM quintile scoring (1..5)
    df["r_score"] = pd.qcut(df["recency_days"].rank(method="first"), 5, labels=[5, 4, 3, 2, 1]).astype(int)
    df["f_score"] = pd.qcut(df["purchase_frequency"].rank(method="first"), 5, labels=[1, 2, 3, 4, 5]).astype(int)
    df["m_score"] = pd.qcut(df["total_spending"].rank(method="first"), 5, labels=[1, 2, 3, 4, 5]).astype(int)
    df["rfm_score"] = df["r_score"].astype(str) + df["f_score"].astype(str) + df["m_score"].astype(str)
    df["engagement_score"] = ((df["r_score"] * 0.4 + df["f_score"] * 0.35 + df["m_score"] * 0.25) * 20).round(1)

    # Log-transformed + standardized RFM matrix
    features = np.column_stack([
        np.log1p(df["recency_days"].to_numpy(dtype=float)),
        np.log1p(df["purchase_frequency"].to_numpy(dtype=float)),
        np.log1p(df["total_spending"].to_numpy(dtype=float)),
    ])
    scaler = StandardScaler()
    x_scaled = scaler.fit_transform(features)
    x_scaled[:, 1] *= 1.05
    x_scaled[:, 2] *= 1.15

    bounded_k = max(2, min(8, k, len(df)))
    model = KMeans(n_clusters=bounded_k, init="k-means++", n_init=10, random_state=42)
    assignments = model.fit_predict(x_scaled)

    labels = assign_segment_labels(model.cluster_centers_)
    df["cluster_index"] = assignments
    df["segment"] = [labels[idx] for idx in assignments]

    sil = float(silhouette_score(x_scaled, assignments)) if bounded_k >= 2 and len(df) > bounded_k else 0.0

    # Elbow curve (WCSS) for K = 2..8
    elbow = []
    for ek in range(2, min(9, len(df))):
        km = KMeans(n_clusters=ek, init="k-means++", n_init=5, random_state=42).fit(x_scaled)
        elbow.append({"k": ek, "wcss": round(float(km.inertia_), 2)})

    # Persist predictions back to SQLite using parameterized updates
    with sqlite3.connect(db_path) as conn:
        conn.executemany(
            """
            UPDATE customers
            SET segment = ?, cluster_index = ?, recency_days = ?,
                r_score = ?, f_score = ?, m_score = ?, rfm_score = ?, engagement_score = ?
            WHERE id = ?
            """,
            [
                (
                    row.segment,
                    int(row.cluster_index),
                    int(row.recency_days),
                    int(row.r_score),
                    int(row.f_score),
                    int(row.m_score),
                    row.rfm_score,
                    float(row.engagement_score),
                    int(row.id),
                )
                for row in df.itertuples(index=False)
            ],
        )
        conn.execute(
            "INSERT INTO ml_runs (k, silhouette_score, inertia_wcss, iterations, reference_date, run_at) VALUES (?, ?, ?, ?, ?, ?)",
            (
                bounded_k,
                round(sil, 3),
                round(float(model.inertia_), 2),
                int(model.n_iter_),
                dt.date.today().isoformat(),
                dt.datetime.now(dt.timezone.utc).isoformat(),
            ),
        )
        conn.commit()

    summaries = []
    for seg_name, grp in df.groupby("segment"):
        summaries.append({
            "segment": seg_name,
            "count": int(len(grp)),
            "share_percent": round(len(grp) / len(df) * 100, 1),
            "avg_recency_days": round(float(grp["recency_days"].mean()), 1),
            "avg_frequency": round(float(grp["purchase_frequency"].mean()), 1),
            "avg_spending": round(float(grp["total_spending"].mean()), 2),
            "total_revenue": round(float(grp["total_spending"].sum()), 2),
            "top_category": str(grp["product_category"].mode().iloc[0]),
        })

    return {
        "k": bounded_k,
        "silhouette_score": round(sil, 3),
        "inertia_wcss": round(float(model.inertia_), 2),
        "iterations": int(model.n_iter_),
        "clusters": summaries,
        "elbow_curve": elbow,
    }


if __name__ == "__main__":
    result = run_kmeans_pipeline(6)
    print(f"K={result['k']} | Silhouette={result['silhouette_score']} | WCSS={result['inertia_wcss']}")
    for c in result["clusters"]:
        print(c)
