# Swiggy Campus Drops (Concept Prototype)

> **Disclaimer:** Campus Drops concept prototype — not an official Swiggy service. All campuses, restaurants, menus, payments, and rider dispatches in default demo mode are synthetic.

## Overview
Campus Drops is a scheduled, same-restaurant pooled campus fulfilment prototype built for Swiggy Thought 2.0. Students place and pay for orders independently, while the backend groups eligible orders matching `(campus_id, restaurant_id, delivery_window_id, service_date)` into a single transaction-safe batch.

## Tech Stack
- **Frontend:** React, TypeScript, Vite, Tailwind CSS v4, TanStack Query, React Hook Form, Zod
- **Backend:** Python 3.12+, FastAPI, Pydantic v2, SQLAlchemy 2 (async)
- **Database & Auth:** Supabase Postgres with Row Level Security (RLS) and Supabase Auth

## Repository Structure
- `frontend/` — Student UI, Restaurant Console, Operations Dashboard, Collection Attendant UI
- `backend/` — FastAPI domain services, auth/RBAC, batching engine, pickup PIN verification
- `supabase/` — SQL migrations, RLS policies, synthetic seed data, and policy tests
- `docs/` — PRD, Architecture, Demo Plan, and Security Threat Model

## Quick Start (Local Development)
1. Copy `.env.example` to `.env` and fill in your local values.
2. Backend:
   ```powershell
   cd backend
   python -m venv .venv
   .\.venv\Scripts\Activate.ps1
   pip install -r requirements.txt -r requirements-dev.txt
   uvicorn app.main:app --reload --port 8000