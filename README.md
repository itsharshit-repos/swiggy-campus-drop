<div align="center">

# Food for Thought Challenge 2.0 - Campus Drops

### Pool the Logistics, Not the People.

**Scheduled, same-restaurant pooled food fulfilment prototype for residential college campuses — built for Swiggy Thought 2.0.**

[![Python 3.12+](https://img.shields.io/badge/Python-3.12%2B-3776AB?style=for-the-badge&logo=python&logoColor=white)](https://www.python.org/)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.115%2B-009688?style=for-the-badge&logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com/)
[![React + TypeScript](https://img.shields.io/badge/React-TypeScript-61DAFB?style=for-the-badge&logo=react&logoColor=black)](https://react.dev/)
[![Tailwind CSS v4](https://img.shields.io/badge/Tailwind_CSS-v4-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Supabase Postgres](https://img.shields.io/badge/Supabase-Postgres_%2B_RLS-3ECF8E?style=for-the-badge&logo=supabase&logoColor=white)](https://supabase.com/)
[![Security Gates](https://img.shields.io/badge/Tests_%26_Security-9%2F9_Passing-1BA672?style=for-the-badge)](#automated-verification--security-gates)

</div>

> **Prototype Disclaimer:** *Campus Drops is a concept prototype built for Swiggy Thought 2.0 — not an official Swiggy service. All campuses, restaurants, menus, student accounts, payments, and rider dispatches in default demo mode are synthetic. No real money is collected and no live Swiggy orders are placed.*

---

## Table of Contents

1. [The Problem](#1-the-problem)
2. [Our Solution: Campus Drops](#2-our-solution-campus-drops)
3. [How It Works](#3-how-it-works)
4. [Market Differentiation](#4-market-differentiation)
5. [Impact & Unit Economics: Why Both Sides Win](#5-impact--unit-economics-why-both-sides-win)
6. [Product Showcase](#6-product-showcase)
7. [System Architecture & Security Design](#7-system-architecture--security-design)
8. [Quick Start & 90-Second Demo Walkthrough](#8-quick-start--90-second-demo-walkthrough)
9. [Automated Verification & Security Gates](#9-automated-verification--security-gates)
10. [Known Prototype Limitations & Pilot Roadmap](#10-known-prototype-limitations--pilot-roadmap)
11. [Tech Stack](#11-tech-stack)

---

## 1. The Problem

Residential college campuses represent dense, recurring clusters of late-evening and meal-time food demand—yet conventional on-demand food delivery breaks down structurally on low-value student orders:

- **High Perceived Delivery Burden:** Students ordering Rs. 125–180 meals routinely face high relative delivery and platform fees, suppressing order frequency among price-sensitive hostel residents.
- **Fragmented Last-Mile Trips:** Fifteen students ordering from the same restaurant for the same 9:30 PM study break trigger up to fifteen separate rider dispatches traveling the exact same road to the exact same campus gate.
- **Campus Gate & Handoff Friction:** Hostel security restrictions, entry gates, and locating individual students across sprawling campuses inflate rider idle time and lower delivery partner earnings per hour.
- **Social Friction in Traditional Group Ordering:** Existing "group cart" features fail for everyday meals because they force students to find friends eating at the exact same moment, coordinate one shared cart, and chase each other to split UPI payments.

---

## 2. Our Solution: Campus Drops

**Campus Drops** introduces a **scheduled, same-restaurant pooled fulfilment layer** designed specifically for residential campuses.

Instead of forcing customers to coordinate with each other, **each student browses, orders, and pays completely independently**. The backend orchestration engine handles the aggregation deterministically—grouping solo orders sharing the same `(campus_id, restaurant_id, delivery_window_id, service_date)` into a single transaction-safe batch.

- **Zero Social Coordination:** Order solo with strangers on the same campus; no shared cart, organizer, or payment splitting.
- **Deterministic Batch Gating:** A batch dispatches only when all five operational invariants pass (`threshold_met`, `restaurant_ready`, `capacity_ok`, `drop_point_authorised`, and `window_not_expired`).
- **Consolidated Kitchen Prep, Individual Packaging:** Partner kitchens receive one clean cooking tally alongside individually sealed, labelled packages (`PKG-01`..`PKG-16`).
- **Verified One-Time PIN Handoff:** One delivery run arrives at an authorised campus collection desk; each student collects their sealed bag using a cryptographically random, single-use pickup code.

---

## 3. How It Works

### End-to-End Fulfilment Flow

```mermaid
sequenceDiagram
    autonumber
    actor Student as Student (Solo Checkout)
    participant API as FastAPI Batch Engine
    participant DB as Supabase Postgres (Row-Locked)
    actor Kitchen as Restaurant Console
    actor Ops as Campus Ops Tower
    actor Attendant as Gate Collection Attendant

    Student->>API: POST /orders (Idempotency-Key)
    API->>DB: Lock batch row (SELECT ... FOR UPDATE)
    API->>DB: Verify weight/volume capacity & increment count
    DB-->>API: Batch 16/16 -> status = threshold_met
    API-->>Student: Order confirmed (individual receipt)

    Kitchen->>API: Start Kitchen Prep -> Mark Batch Ready
    Ops->>API: Evaluate 5-Condition Dispatch Gate
    Ops->>API: Dispatch Simulated Rider -> Pickup -> Arrive at Drop Point

    Student->>API: POST /orders/{id}/pickup-pin (Owner only)
    API->>DB: Store keyed HMAC-SHA256 hash (30-min expiry)
    API-->>Student: Return 6-character one-time PIN

    Student->>Attendant: Present 6-character PIN at authorised gate
    Attendant->>API: POST /collection/orders/{id}/redeem
    API->>DB: Constant-time verify + atomic redeem
    API-->>Attendant: 200 Collected (Replay attempts -> 409 Rejected)
```


### Seven-Stage Operating Model

| Stage | What Happens | Deterministic Control |
| :--- | :--- | :--- |
| **1. Discovery** | Student selects campus, anchor restaurant, and scheduled window (e.g., 9:30 PM Drop). | Only active campus/restaurant/window combinations displayed; cutoff shown upfront. |
| **2. Solo Checkout** | Student places an independent simulated order with flat Rs. 8 Campus Drop fee. | Server-side price snapshot in integer paise; `Idempotency-Key` prevents duplicate orders. |
| **3. Batch Formation** | Backend groups matching orders by `campus + restaurant + window + date`. | `SELECT ... FOR UPDATE` row lock enforces weight/volume carrier limits concurrently. |
| **4. Threshold Gate** | Batch remains `forming` below minimum threshold (16 orders in demo). | Transparent underfilled policy—no Campus Drop fee charged if batch cannot dispatch. |
| **5. Kitchen Prep** | Restaurant views consolidated cooking totals and separate sealed package labels. | Scoped `restaurant_staff` role updates `threshold_met -> preparing -> ready`. |
| **6. Single-Run Dispatch** | Ops verifies all 5 dispatch-gate checks and dispatches one consolidated rider run. | Blocked with explicit reasons if threshold, readiness, capacity, gate, or window fails. |
| **7. Verified Collection** | Student generates a one-time PIN; Gate Attendant verifies and hands over sealed bag. | Keyed HMAC-SHA256 hash, 30-min expiry, 5-attempt `429` lockout, `409` replay rejection. |

---

## 4. Market Differentiation

| Dimension | Standard On-Demand Delivery | Traditional Group Ordering | Swiggy Campus Drops |
| :--- | :--- | :--- | :--- |
| **Checkout & Payment** | Individual | Shared cart & manual bill splitting | **100% Individual** |
| **Social Coordination** | None | High (must coordinate friends & timing) | **Zero (pool logistics, not people)** |
| **Delivery Cost Burden** | High per low-AOV order | Split across small friend group (2–4) | **Allocated across 16–20+ campus orders** |
| **Rider Trips per 20 Orders** | Up to 20 separate runs | 5–7 separate runs | **1 consolidated scheduled run** |
| **Kitchen Workflow** | Unpredictable trickle of small tickets | Irregular mid-sized tickets | **Predictable batched prep manifest** |
| **Campus Handoff** | Per-student calls & gate waits | Single friend picks up for everyone | **Authorised desk + one-time PIN per bag** |
| **Privacy** | Private | Everyone sees group cart & items | **Aggregate count only; zero peer PII exposed** |

---

## 5. Impact & Unit Economics: Why Both Sides Win

### Pooled Delivery Cost Allocation Curve

The core commercial thesis is fixed-run cost amortization: spreading a single consolidated delivery run across a batch dramatically reduces last-mile cost per order. Using an illustrative fixed batch run cost of **Rs. 240**, delivery allocation drops from **Rs. 48/order** at 5 orders down to **Rs. 12/order** at 20 orders:

```mermaid
xychart-beta
    title "Illustrative Delivery Cost Allocation per Order (Assumed Rs. 240 Fixed Run)"
    x-axis ["5 Orders", "10 Orders", "15 Orders", "16 (Threshold)", "20 Orders"]
    y-axis "Delivery Cost per Order (Rs.)" 0 --> 55
    bar [48, 24, 16, 15, 12]
    line [48, 24, 16, 15, 12]
```

### Illustrative Unit Economics Breakdown (at 20 Orders)

> *Note: Figures below are editable scenario assumptions built into the `/ops` interactive simulator to test threshold sensitivity—not verified Swiggy rider payouts or production margins.*

| Line Item | Per-Order Assumption (Rs.) | Calculation Basis |
| :--- | :---: | :--- |
| Restaurant Commission | +28.00 | 16% of Rs. 175 illustrative AOV |
| Student Campus Drop Fee | +8.00 | Predictable flat scheduled pickup fee |
| **Illustrative Platform Revenue** | **36.00** | **Sum of commission + drop fee** |
| Pooled Delivery Allocation | (12.00) | Rs. 240 assumed fixed run / 20 orders |
| Collection Point Operations | (5.00) | Authorised campus desk & attendant allocation |
| Refunds & Support Reserve | (6.50) | Exception, delay, and order-accuracy buffer |
| Labels & Batch Packaging | (3.00) | Individual tamper-evident labels & carrier liners |
| Payment & Technology | (1.50) | Gateway & infrastructure allocation |
| **Illustrative Contribution / Order** | **+8.00** | **Positive unit contribution at batch density** |

### Why This Model Is Significantly Better for Both Companies & Customers

| Stakeholder | Concrete Value Delivered | Pilot Validation Metric |
| :--- | :--- | :--- |
| **Students (Customers)** | Flat, predictable Rs. 8 delivery fee on everyday Rs. 110–180 meals without needing friends to order together. Clear cutoff times, no hidden charges on underfilled batches, and fast PIN pickup. | Checkout savings vs. standard delivery; weekly paid repeat rate; pickup satisfaction. |
| **Swiggy (Platform)** | Converts price-sensitive, low-AOV hostel demand into positive-contribution orders by collapsing 16–20 fragmented trips into one scheduled run while keeping checkout frictionless. | Contribution per order; batch fill rate; incremental order volume vs. cannibalization. |
| **Restaurant Partners** | Predictable burst volume aligned to fixed kitchen cutoffs (`x16 Paneer Bowls` cooked in one cycle) rather than scattered single tickets, improving kitchen throughput and margins. | Prep-time variance; incremental campus revenue; order accuracy & cancellation rate. |
| **Delivery Partners** | Eliminates repeated low-payout campus runs, gate security delays, and student phone-tag—replacing them with one structured handoff at an authorised drop desk. | Earnings per hour; total wait time at campus gate; safe carrier load compliance. |

---

## 6. Product Showcase

| Campus Drops Hero (`/`) | Live Active Drop — 15/16 Forming (`/`) |
| :---: | :---: |
| ![Campus Drops Hero](docs/screenshots/01-hero-landing.png) | ![Active Campus Drops](docs/screenshots/02-active-drops.png) |
| **Individual Cart & Transparent Terms (`/cart`)** | **Consolidated Kitchen Prep Manifest (`/restaurant-console`)** |
| ![Individual Checkout](docs/screenshots/03-cart-checkout.png) | ![Kitchen Manifest](docs/screenshots/04-kitchen-manifest.png) |
| **Ops Dispatch Gate & Unit Economics (`/ops`)** | **Attendant One-Time PIN Handoff (`/collection`)** |
| ![Ops Control Tower](docs/screenshots/05-ops-dispatch.png) ![Ops Unit Economics](docs/screenshots/06-ops-economics.png) | ![Attendant PIN Handoff](docs/screenshots/07-collection-pin.png) |

---

## 7. System Architecture & Security Design

### Modular Monolith Architecture

```mermaid
flowchart TB
    subgraph Client["React + TypeScript + Vite SPA (Tailwind CSS v4)"]
        UI1["Student Journey<br/>/ , /restaurant/:id , /cart , /orders/:id"]
        UI2["Restaurant Console<br/>/restaurant-console"]
        UI3["Ops Control Tower<br/>/ops (Dispatch Gate + Unit Economics)"]
        UI4["Collection Attendant<br/>/collection (One-Time PIN)"]
    end

    subgraph Backend["FastAPI Modular Monolith (Python 3.12+ / Pydantic v2)"]
        Auth["Auth & Server-Side RBAC<br/>Verified JWT + DB Profile Role"]
        Catalog["Catalog Service<br/>Campuses / Windows / Menus"]
        Orders["Idempotent Order Service<br/>Server Price Snapshots"]
        Batch["Transactional Batch Engine<br/>Row Lock + Capacity + Dispatch Gate"]
        Fulfill["Fulfillment & Rider Simulator<br/>State Machines + Audit Events"]
        PIN["Pickup PIN Service<br/>Keyed HMAC-SHA256 + Lockout"]
        MCP["Isolated Swiggy Food MCP Boundary<br/>Disabled by Default / Read-Only Allowlist"]
    end

    subgraph Data["Supabase Postgres (12 Tables)"]
        RLS["Default-Deny Row Level Security (RLS)<br/>Strict Ownership & Tenant Policies"]
        Tables["campuses · drop_points · restaurants · menu_items<br/>delivery_windows · orders · order_items · batches<br/>batch_orders · pickup_tokens · profiles · audit_events"]
    end

    Client -->|"REST / JSON + Bearer JWT + Idempotency-Key"| Backend
    Backend -->|"SQLAlchemy 2 Async (asyncpg)"| Data
    MCP -.->|"Optional OAuth 2.1 + PKCE (Read-Only Only)"| Ext["Swiggy Food MCP<br/>[https://mcp.swiggy.com/food](https://mcp.swiggy.com/food)"]
```

### Security Controls Built In (Not Bolted On)

- **Default-Deny RBAC & BOLA Protection:** Every privileged route enforces server-side role checks (`student`, `restaurant_staff`, `collection_attendant`, `campus_ops`, `platform_admin`) resolved from Postgres `profiles`, never from client JSON. Cross-student order reads and cross-restaurant batch mutations return `403`.
- **Database Row Level Security (RLS):** Enabled on all 12 Postgres tables with automated allow/deny SQL tests (`supabase/tests/test_rls_policies.sql`). Browser clients never receive `service_role` keys or database credentials.
- **Anti-Mass-Assignment & Integer Currency:** All Pydantic v2 request schemas use `extra="forbid"`, rejecting injected fields like `student_id` or `status` with `422`. All money is stored as integer paise (`Rs. 1 = 100 paise`).
- **Concurrency-Safe Batching:** `SELECT ... FOR UPDATE` row locking and unique `(batch_id, order_id)` / `(student_id, idempotency_key)` constraints prevent over-capacity batches and duplicate checkouts.
- **Cryptographic One-Time Pickup PINs:** Generated via `secrets`, stored solely as order-scoped keyed HMAC-SHA256 digests, valid for 30 minutes, locked out after 5 failed attempts (`429`), and atomically invalidated on first redemption (`409` on replay).
- **Swiggy MCP Security Boundary:** Isolated behind `SWIGGY_MCP_ENABLED=false` in prototype mode; allowlists only `https://mcp.swiggy.com/food` and read-only tools (`search_restaurants`, `get_restaurant_menu`), hard-blocking all cart/order/payment write tools and SSRF targets.

---

## 8. Quick Start & 90-Second Demo Walkthrough

### Prerequisites
- Python 3.12+ and Node.js 20+
- A Supabase project (free tier works seamlessly via Transaction Pooler URI)

### Local Setup

1. **Configure Environment Variables:**
   - Copy `.env.example` to `.env` in the repository root and set `DATABASE_URL` (Supabase Transaction Pooler URI), `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and a 32-byte random hex `PIN_HMAC_SECRET`.
   - Create `frontend/.env` with public browser-safe values only (`VITE_API_BASE_URL`, `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`).

2. **Initialize Supabase Schema, RLS & Synthetic Seed:**
   Run these three files in order inside the Supabase **SQL Editor**:
   1. `supabase/migrations/001_initial_schema.sql`
   2. `supabase/migrations/002_rls_policies.sql`
   3. `supabase/seed.sql`

3. **Start Backend & Frontend (two terminals):**
   ```powershell
   # Terminal 1 — FastAPI Backend
   cd backend
   python -m venv .venv
   .\.venv\Scripts\Activate.ps1
   pip install -r requirements.txt -r requirements-dev.txt
   uvicorn app.main:app --reload --port 8000
   ```
   ```powershell
   # Terminal 2 — React + Vite Frontend
   cd frontend
   npm install
   npm run dev
   ```
   Open `http://localhost:5173`.

### 90-Second Live Demo Script

1. **Reset to Clean 15/16 State (optional):** Run `supabase/reset_demo.sql` in Supabase SQL Editor.
2. **Student Discovery (`/`):** Campus Kitchen (Demo) displays live `15/16 orders • 1 to unlock` for North Campus (9:30 PM Drop).
3. **Solo Order (`/restaurant/:id` -> `/cart` -> `/orders/:id`):** Add a meal, review the flat Rs. 8 fee and cutoff policy, and place the simulated order. Watch the batch flip live to `16/16 • Threshold Met`.
4. **Ops Dispatch Gate (`/ops`):** Switch to **Ops Dashboard** and show dispatch is deterministically blocked because *"Restaurant has not marked batch ready."*
5. **Kitchen Prep Manifest (`/restaurant-console`):** Switch to **Restaurant Console**, show consolidated cooking totals and individually labelled bags (`PKG-01`..`PKG-16`), and click **Start Kitchen Prep** -> **Mark Batch Ready for Rider**.
6. **Dispatch, Rider Simulation & Economics (`/ops`):** All 5 dispatch checks pass. Click **Dispatch Simulated Rider** -> **Simulate Rider Pickup** -> **Simulate Arrival at Drop Point**. Adjust sliders in the editable Unit Economics simulator and inspect the append-only audit trail.
7. **One-Time PIN & Replay Rejection (`/orders/:id` -> `/collection`):** Switch to **Student (Aarav)**, generate the 6-character one-time PIN, switch to **Attendant PIN**, verify the code (`200 Collected`), then click **Test Replay** with the exact same code (`409` replay rejected).

---

## 9. Automated Verification & Security Gates

Run the complete verification pipeline (unit, integration, and threat-matrix `pytest` suite, Ruff lint + security checks, Bandit static scan, TypeScript production build, and frontend bundle secret-leak scan) with one command:

```powershell
.\scripts\security_check.ps1
```

| Gate | Tool | Verified Coverage |
| :--- | :--- | :--- |
| **Functional & E2E Tests** | `pytest` + `httpx` | 15/16 -> 16/16 batch unlock, idempotency, state machines, full 4-role lifecycle |
| **Security Threat Matrix** | `pytest` | BOLA/IDOR (`403`), mass assignment (`422`), capacity overflow (`409`), cross-tenant isolation (`403`), PIN lockout (`429`), PIN replay (`409`), CORS preflight, MCP SSRF/write blocking |
| **Static & Lint Checks** | `ruff` + `bandit` | Style, bugbear, and Bandit security rules across `backend/app` |
| **Database Isolation** | `supabase/tests/test_rls_policies.sql` | Postgres RLS allow/deny verification across Student, Kitchen, and Ops JWT claims |
| **Frontend Build & Secrets** | `tsc` + `vite build` + scan | Strict TypeScript compilation and zero leaked server secrets in `frontend/dist` |

---

## 10. Known Prototype Limitations & Pilot Roadmap

This prototype validates the end-to-end deterministic workflow, security boundaries, and user experience. Before any live campus launch, a controlled pilot must validate real-world demand and operational assumptions:

- **Simulated Integrations:** Checkout payments, delivery partner GPS transit, campus identity verification, and notifications are simulated in demo mode.
- **Unverified Economics:** The Rs. 240 fixed run cost, 16-order threshold, and Rs. 8 Campus Drop fee are illustrative hypotheses requiring measurement against real rider payouts, waiting times, and cannibalization.
- **Swiggy MCP Production Review:** Live restaurant discovery via Swiggy Food MCP requires approved OAuth 2.1 + PKCE credentials and production access review; order placement remains disabled by design.
- **Campus Operations Validation:** Real-world piloting requires written campus administration approval, food holding temperature checks with insulated carriers, and multi-week paid repeat-demand measurement.

---

## 11. Tech Stack

| Layer | Technologies | Purpose |
| :--- | :--- | :--- |
| **Frontend** | React 19, TypeScript, Vite, Tailwind CSS v4 | Swiggy-inspired responsive web UI across Student, Kitchen, Ops, and Attendant journeys |
| **State & Routing** | TanStack Query, React Router v7, React Hook Form, Zod, Lucide Icons | Live polling, typed query caching, client validation, accessible UI controls |
| **Backend API** | Python 3.12+, FastAPI, Pydantic v2, Uvicorn | Async REST API, strict allowlist validation, deterministic domain services & state machines |
| **Data & ORM** | Supabase Postgres, SQLAlchemy 2 (Async), `asyncpg` | Relational constraints, integer paise currency, `SELECT ... FOR UPDATE` row-level locking |
| **Auth & Security** | Supabase Auth / PyJWT (JWKS + HS256), Postgres RLS, HMAC-SHA256 | Server-side RBAC, default-deny table isolation, hashed one-time pickup codes, audit trail |
| **Testing & Quality** | `pytest`, `pytest-asyncio`, `httpx`, `aiosqlite`, `ruff`, `bandit` | Automated unit/integration/security gates, static analysis, and bundle leak scanning |
| **External Boundary** | Isolated Swiggy Food MCP Adapter (Feature-Flagged) | Allowlisted read-only discovery boundary (`SWIGGY_MCP_ENABLED=false` in prototype) |