# Retail Customer Segmentation & Behavior-Based Marketing Intelligence Platform

A full-stack AI/ML retail business intelligence dashboard built with **React + TypeScript + Tailwind CSS + Recharts**, **Express + SQLite (`node:sqlite`)**, live **Machine Learning pipelines** (K-Means++ Clustering, L2 Logistic Regression Churn Prediction, Trend + Seasonal Revenue Forecasting, CLV & Loyalty scoring), and optional **Gemini AI** integration.

A companion **Python Flask + Scikit-learn + Pandas + NumPy** reference backend is also included in `python_backend/`.

## Quick Start & Demo Accounts

1. The app opens directly on the **RetailIQ Storefront** (225+ seeded products across 15 categories in INR) with a header switch to **Admin Dashboard** (and **Open Storefront** inside Admin).
2. **Pre-seeded Demo Accounts:**
   - **Demo Shopper (Storefront):** `shopper@retailiq.in` / `Shop@1234` (One-Click button in Customer Sign In modal).
   - **Demo Admin (AI/ML Dashboard):** `demo@retailiq.in` / `Demo@1234` (One-Click button on Admin Login screen).
3. **Demo Checkout Coupons:** `WELCOME10` (10% off ≥ ₹499), `RETAIL15` (15% off ≥ ₹1,500), `FESTIVE20` (20% off ≥ ₹3,000), `VIP25` (25% off ≥ ₹6,000). Free delivery applies on orders ≥ ₹999 (otherwise ₹79).
4. Default display currency is **INR (₹)** and can be switched to `USD`, `EUR`, or `GBP` under **Admin Settings**.

> **Note:** All sample products, reviews, orders, checkout payments, churn estimates, forecasts, and ROI projections are synthetic/simulated demo data for academic presentation. Checkout orders sync live into SQLite, K-Means++ segmentation, churn predictions, and the AI Analytics Chatbot.

## Integrated E-Commerce Storefront & Admin Extensions

- **Customer Storefront:** Shopping homepage (hero banner, 15 categories, featured, trending, best sellers, deals, new arrivals, personalized AI picks), searchable catalog with multi-facet filters & sorting, dedicated Product Details page (gallery, specs, stock, Buy Now, reviews & review submission, related items, frequently bought together), persistent Cart & Demo Checkout receipt, Wishlist, Order Tracking stepper, Profile & Address CRUD.
- **Admin Product Management (`Product Management`):** Add brand-new products, edit pricing/discounts/stock/flags, remove/delete products, upload validated product images (JPEG/PNG/WebP), manage categories, low-stock/out-of-stock alerts, and CSV import/export.
- **Admin Order Management (`Order Management`):** Search/filter all storefront orders, inspect item receipts, update statuses (`Pending`, `Confirmed`, `Shipped`, `Delivered`, `Cancelled`).

## Key Modules (21 Pages + Admin Panel)

- **Core Analytics**
  - **Executive Dashboard:** 10 live KPIs, monthly revenue trend, segment distribution, churn risk donut, spending bands, category revenue, top customers, and campaign performance.
  - **Customer Management:** Add, edit, delete, search, filter, sort, `First Purchase Date` tracking, and an individual **Customer Profile Drawer** with Loyalty, Churn, CLV, and Product Recommendations.
  - **Dataset Upload & Quality Checker:** Drag-and-drop `.csv` / `.xlsx` upload with duplicate, missing-value, invalid-date, and number validation — plus **inline cell editing** before import.
  - **Customer Segmentation:** Real K-Means++ clustering on standardized log-transformed RFM features with Elbow WCSS curve, Silhouette Score, interactive scatter plot, and cluster summary table.
  - **Behavior Analysis:** Purchase frequency/spending distributions, 5×5 RFM matrix heatmap, retention windows, age spending, channel revenue, and **Seasonal Shopping Patterns**.
- **AI/ML Intelligence**
  - **Churn Prediction:** L2 Logistic Regression trained on RFM + tenure with 80/20 holdout evaluation (Accuracy, Precision, Recall, F1) and retention strategies.
  - **Product Recommendations:** Hybrid collaborative + favorite-category scoring across a 24-product sample retail catalog.
  - **Sales & Revenue Forecasting:** Linear Trend + Seasonal Index regression (weekly & monthly) with MAE, RMSE, MAPE, and R² metrics.
  - **Customer Lifetime Value (CLV):** Transparent formula with assumptions, segment-wise CLV chart, and top customer rankings.
  - **Loyalty Score (0–100):** Weighted score breakdown across frequency, recency, spending, and tenure with Platinum/Gold/Silver/Bronze tiers.
- **Marketing & Tools**
  - **Marketing Intelligence & Message Generator:** Dynamic segment playbooks, AI Executive Brief, and Email/SMS/WhatsApp/Festival/Birthday/Retention message generator with save/copy/delete drafts.
  - **AI Analytics Chatbot:** Answers questions strictly from live SQLite analytics (with deterministic database fallback).
  - **Campaign Management:** Create/edit campaigns with `discountPercent`, simulated ROI estimation, and completion notifications.
  - **What-If Marketing Simulator:** Interactive sliders for discount %, budget, conversion rate, and segment with sensitivity chart.
  - **Customer Comparison:** Side-by-side comparison of any two customers across Spending, Frequency, CLV, Loyalty, Churn Risk, and RFM.
- **System**
  - **Reports & Exports:** 8 downloadable CSV/PDF reports (Customer, Segmentation, Sales, Behavior/RFM, Churn, CLV, Marketing, Forecast).
  - **Notifications Center:** Topbar bell dropdown + full event history for customers, uploads, validation failures, high-value detections, churn alerts, and campaigns.
  - **Admin Settings & Panel:** Edit profile, change password, dark/light theme, INR/USD/EUR/GBP currency, notification toggles, reset 520-customer dataset, and role management.

## Companion Python Backend (`python_backend/`)

Run the companion Flask + Scikit-learn server locally if demonstrating Python ML:

```bash
cd python_backend
pip install -r requirements.txt
python app.py
```

## Security Practices

- Passwords hashed using Node.js `crypto.scrypt` with random per-user salts.
- Session tokens held strictly in memory on the client (never stored in `localStorage`/`sessionStorage`).
- All SQLite queries use parameterized statements and Zod request validation.
- Server-side `GEMINI_API_KEY` is never exposed to the browser.
