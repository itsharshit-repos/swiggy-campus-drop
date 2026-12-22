-- 001_initial_schema.sql
-- Campus Drops Prototype — Core Relational Schema
-- Currency: integer paise (Rs. 1 = 100 paise). Never float.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Campuses
CREATE TABLE IF NOT EXISTS public.campuses (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL UNIQUE,
    city TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'active'
        CHECK (status IN ('active', 'paused', 'inactive')),
    timezone TEXT NOT NULL DEFAULT 'Asia/Kolkata',
    approved_drop_point_id UUID NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Drop Points (authorised campus collection gates)
CREATE TABLE IF NOT EXISTS public.drop_points (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    campus_id UUID NOT NULL REFERENCES public.campuses(id) ON DELETE RESTRICT,
    name TEXT NOT NULL,
    address TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'active'
        CHECK (status IN ('active', 'paused', 'inactive')),
    authorised BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (campus_id, name)
);

-- Link campuses.approved_drop_point_id -> drop_points.id safely after both tables exist
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'fk_campuses_approved_drop_point'
    ) THEN
        ALTER TABLE public.campuses
            ADD CONSTRAINT fk_campuses_approved_drop_point
            FOREIGN KEY (approved_drop_point_id)
            REFERENCES public.drop_points(id)
            ON DELETE SET NULL;
    END IF;
END $$;

-- 3. Restaurants
CREATE TABLE IF NOT EXISTS public.restaurants (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    provider_restaurant_id TEXT NULL,
    name TEXT NOT NULL,
    cuisine TEXT NOT NULL DEFAULT '',
    rating NUMERIC(2, 1) NOT NULL DEFAULT 4.2 CHECK (rating >= 0 AND rating <= 5),
    campus_id UUID NOT NULL REFERENCES public.campuses(id) ON DELETE RESTRICT,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    prep_capacity INTEGER NOT NULL DEFAULT 40 CHECK (prep_capacity > 0),
    image_url TEXT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Profiles (id maps 1:1 to Supabase auth.users.id for signed-in users)
CREATE TABLE IF NOT EXISTS public.profiles (
    id UUID PRIMARY KEY,
    display_name TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'student'
        CHECK (role IN (
            'student',
            'restaurant_staff',
            'collection_attendant',
            'campus_ops',
            'platform_admin'
        )),
    campus_id UUID NULL REFERENCES public.campuses(id) ON DELETE SET NULL,
    restaurant_id UUID NULL REFERENCES public.restaurants(id) ON DELETE SET NULL,
    drop_point_id UUID NULL REFERENCES public.drop_points(id) ON DELETE SET NULL,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Menu Items
CREATE TABLE IF NOT EXISTS public.menu_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    category TEXT NOT NULL DEFAULT 'Meals',
    is_veg BOOLEAN NOT NULL DEFAULT TRUE,
    price_paise INTEGER NOT NULL CHECK (price_paise > 0),
    available BOOLEAN NOT NULL DEFAULT TRUE,
    package_weight_g INTEGER NOT NULL DEFAULT 350 CHECK (package_weight_g > 0),
    package_volume_ml INTEGER NOT NULL DEFAULT 600 CHECK (package_volume_ml > 0),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. Delivery Windows
CREATE TABLE IF NOT EXISTS public.delivery_windows (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    campus_id UUID NOT NULL REFERENCES public.campuses(id) ON DELETE RESTRICT,
    restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE RESTRICT,
    service_date DATE NOT NULL,
    label TEXT NOT NULL,
    cutoff_at TIMESTAMPTZ NOT NULL,
    expected_drop_at TIMESTAMPTZ NOT NULL,
    status TEXT NOT NULL DEFAULT 'open'
        CHECK (status IN ('open', 'closed', 'paused', 'cancelled')),
    min_orders INTEGER NOT NULL DEFAULT 16 CHECK (min_orders > 0),
    max_weight_g INTEGER NOT NULL DEFAULT 12000 CHECK (max_weight_g > 0),
    max_volume_ml INTEGER NOT NULL DEFAULT 20000 CHECK (max_volume_ml > 0),
    drop_fee_paise INTEGER NOT NULL DEFAULT 800 CHECK (drop_fee_paise >= 0),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CHECK (expected_drop_at > cutoff_at)
);

-- 7. Orders (each student orders independently)
CREATE TABLE IF NOT EXISTS public.orders (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    student_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
    campus_id UUID NOT NULL REFERENCES public.campuses(id) ON DELETE RESTRICT,
    restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE RESTRICT,
    window_id UUID NOT NULL REFERENCES public.delivery_windows(id) ON DELETE RESTRICT,
    status TEXT NOT NULL DEFAULT 'created'
        CHECK (status IN (
            'created',
            'confirmed',
            'batched',
            'preparing',
            'ready',
            'picked_up',
            'at_drop_point',
            'collected',
            'cancelled',
            'failed',
            'refund_pending',
            'uncollected',
            'exception'
        )),
    item_total_paise INTEGER NOT NULL CHECK (item_total_paise > 0),
    drop_fee_paise INTEGER NOT NULL CHECK (drop_fee_paise >= 0),
    total_weight_g INTEGER NOT NULL CHECK (total_weight_g > 0),
    total_volume_ml INTEGER NOT NULL CHECK (total_volume_ml > 0),
    idempotency_key TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (student_id, idempotency_key)
);

-- 8. Order Items (immutable price & name snapshots at checkout)
CREATE TABLE IF NOT EXISTS public.order_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
    menu_item_id UUID NOT NULL REFERENCES public.menu_items(id) ON DELETE RESTRICT,
    item_name_snapshot TEXT NOT NULL,
    unit_price_paise INTEGER NOT NULL CHECK (unit_price_paise > 0),
    quantity INTEGER NOT NULL CHECK (quantity > 0 AND quantity <= 20),
    options_json JSONB NOT NULL DEFAULT '{}'::jsonb
);

-- 9. Batches (unique per campus + restaurant + window + service_date)
CREATE TABLE IF NOT EXISTS public.batches (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    campus_id UUID NOT NULL REFERENCES public.campuses(id) ON DELETE RESTRICT,
    restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE RESTRICT,
    window_id UUID NOT NULL REFERENCES public.delivery_windows(id) ON DELETE RESTRICT,
    service_date DATE NOT NULL,
    status TEXT NOT NULL DEFAULT 'forming'
        CHECK (status IN (
            'forming',
            'threshold_met',
            'preparing',
            'ready',
            'assigned',
            'picked_up',
            'at_drop_point',
            'completed',
            'underfilled',
            'expired',
            'delayed',
            'paused',
            'failed'
        )),
    order_count INTEGER NOT NULL DEFAULT 0 CHECK (order_count >= 0),
    total_weight_g INTEGER NOT NULL DEFAULT 0 CHECK (total_weight_g >= 0),
    total_volume_ml INTEGER NOT NULL DEFAULT 0 CHECK (total_volume_ml >= 0),
    threshold_met BOOLEAN NOT NULL DEFAULT FALSE,
    ready_at TIMESTAMPTZ NULL,
    picked_up_at TIMESTAMPTZ NULL,
    dropped_at TIMESTAMPTZ NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (campus_id, restaurant_id, window_id, service_date)
);

-- 10. Batch Orders (an order can belong to at most ONE batch)
CREATE TABLE IF NOT EXISTS public.batch_orders (
    batch_id UUID NOT NULL REFERENCES public.batches(id) ON DELETE CASCADE,
    order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
    assigned_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (batch_id, order_id),
    UNIQUE (order_id)
);

-- 11. Pickup Tokens (salted/HMAC hash only; never plaintext)
CREATE TABLE IF NOT EXISTS public.pickup_tokens (
    order_id UUID PRIMARY KEY REFERENCES public.orders(id) ON DELETE CASCADE,
    token_hash TEXT NOT NULL,
    expires_at TIMESTAMPTZ NOT NULL,
    redeemed_at TIMESTAMPTZ NULL,
    failed_attempts INTEGER NOT NULL DEFAULT 0 CHECK (failed_attempts >= 0),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 12. Audit Events (append-only operational & security trail)
CREATE TABLE IF NOT EXISTS public.audit_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    actor_id UUID NULL REFERENCES public.profiles(id) ON DELETE SET NULL,
    entity_type TEXT NOT NULL,
    entity_id UUID NOT NULL,
    action TEXT NOT NULL,
    reason TEXT NOT NULL DEFAULT '',
    metadata_redacted JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes for fast lookups
CREATE INDEX IF NOT EXISTS idx_orders_student_created ON public.orders (student_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_orders_window_status ON public.orders (window_id, status);
CREATE INDEX IF NOT EXISTS idx_batches_lookup ON public.batches (campus_id, restaurant_id, window_id, service_date);
CREATE INDEX IF NOT EXISTS idx_batches_status ON public.batches (status);
CREATE INDEX IF NOT EXISTS idx_delivery_windows_campus ON public.delivery_windows (campus_id, status, cutoff_at);
CREATE INDEX IF NOT EXISTS idx_audit_events_entity ON public.audit_events (entity_type, entity_id, created_at DESC);