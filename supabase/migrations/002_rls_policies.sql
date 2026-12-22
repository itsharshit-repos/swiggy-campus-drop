-- 002_rls_policies.sql
-- Default-deny Row Level Security (RLS) for every exposed table.

-- Safe role/scope lookup helpers (avoids recursive RLS reads on public.profiles)
CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS TEXT
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT role FROM public.profiles WHERE id = auth.uid() AND active = TRUE LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.current_user_campus_id()
RETURNS UUID
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT campus_id FROM public.profiles WHERE id = auth.uid() AND active = TRUE LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.current_user_restaurant_id()
RETURNS UUID
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT restaurant_id FROM public.profiles WHERE id = auth.uid() AND active = TRUE LIMIT 1;
$$;

-- Enable RLS on ALL 12 tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.campuses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.drop_points ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.restaurants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.menu_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.delivery_windows ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.batches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.batch_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pickup_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_events ENABLE ROW LEVEL SECURITY;

-- 1. Profiles: read own profile; ops/admin read scoped profiles. Clients cannot self-escalate roles.
CREATE POLICY "profiles_select_own"
    ON public.profiles FOR SELECT
    USING (
        id = auth.uid()
        OR public.current_user_role() = 'platform_admin'
        OR (
            public.current_user_role() = 'campus_ops'
            AND campus_id = public.current_user_campus_id()
        )
    );

-- 2. Public/Authenticated read-only catalog tables (active records only for non-admins)
CREATE POLICY "campuses_select_active"
    ON public.campuses FOR SELECT
    USING (
        status = 'active'
        OR public.current_user_role() IN ('campus_ops', 'platform_admin')
    );

CREATE POLICY "drop_points_select_active"
    ON public.drop_points FOR SELECT
    USING (
        (status = 'active' AND authorised = TRUE)
        OR public.current_user_role() IN ('campus_ops', 'platform_admin', 'collection_attendant')
    );

CREATE POLICY "restaurants_select_active"
    ON public.restaurants FOR SELECT
    USING (
        active = TRUE
        OR id = public.current_user_restaurant_id()
        OR public.current_user_role() IN ('campus_ops', 'platform_admin')
    );

CREATE POLICY "menu_items_select_available"
    ON public.menu_items FOR SELECT
    USING (
        available = TRUE
        OR restaurant_id = public.current_user_restaurant_id()
        OR public.current_user_role() IN ('campus_ops', 'platform_admin')
    );

CREATE POLICY "delivery_windows_select_open"
    ON public.delivery_windows FOR SELECT
    USING (
        status = 'open'
        OR restaurant_id = public.current_user_restaurant_id()
        OR public.current_user_role() IN ('campus_ops', 'platform_admin')
    );

-- 3. Orders: Student reads ONLY own orders; Restaurant reads assigned kitchen; Ops/Admin read scoped.
-- All order creation/status transitions happen through FastAPI backend services.
CREATE POLICY "orders_select_scoped"
    ON public.orders FOR SELECT
    USING (
        student_id = auth.uid()
        OR (
            public.current_user_role() = 'restaurant_staff'
            AND restaurant_id = public.current_user_restaurant_id()
        )
        OR (
            public.current_user_role() = 'campus_ops'
            AND campus_id = public.current_user_campus_id()
        )
        OR public.current_user_role() = 'platform_admin'
    );

-- 4. Order Items: scoped strictly via parent order access
CREATE POLICY "order_items_select_scoped"
    ON public.order_items FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM public.orders o
            WHERE o.id = order_items.order_id
              AND (
                  o.student_id = auth.uid()
                  OR (
                      public.current_user_role() = 'restaurant_staff'
                      AND o.restaurant_id = public.current_user_restaurant_id()
                  )
                  OR (
                      public.current_user_role() = 'campus_ops'
                      AND o.campus_id = public.current_user_campus_id()
                  )
                  OR public.current_user_role() = 'platform_admin'
              )
        )
    );

-- 5. Batches: no student PII stored here; scoped to ops, restaurant, attendant, and admin
CREATE POLICY "batches_select_scoped"
    ON public.batches FOR SELECT
    USING (
        public.current_user_role() = 'platform_admin'
        OR (
            public.current_user_role() = 'campus_ops'
            AND campus_id = public.current_user_campus_id()
        )
        OR (
            public.current_user_role() = 'restaurant_staff'
            AND restaurant_id = public.current_user_restaurant_id()
        )
        OR (
            public.current_user_role() = 'collection_attendant'
            AND campus_id = public.current_user_campus_id()
        )
    );

-- 6. Batch Orders: never expose other students' order_ids directly to students
CREATE POLICY "batch_orders_select_scoped"
    ON public.batch_orders FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM public.orders o
            WHERE o.id = batch_orders.order_id
              AND (
                  o.student_id = auth.uid()
                  OR (
                      public.current_user_role() = 'restaurant_staff'
                      AND o.restaurant_id = public.current_user_restaurant_id()
                  )
                  OR (
                      public.current_user_role() = 'campus_ops'
                      AND o.campus_id = public.current_user_campus_id()
                  )
                  OR public.current_user_role() = 'platform_admin'
              )
        )
    );

-- 7. Pickup Tokens: server-only (no direct browser SELECT/INSERT/UPDATE/DELETE)
-- Default-deny with zero client policies enforces backend-only verification.

-- 8. Audit Events: read-only for ops/admin; append-only from backend service
CREATE POLICY "audit_events_select_ops"
    ON public.audit_events FOR SELECT
    USING (
        public.current_user_role() IN ('campus_ops', 'platform_admin')
    );