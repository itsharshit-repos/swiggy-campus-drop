-- supabase/tests/test_rls_policies.sql
-- Verifies Postgres Row Level Security (RLS) allow/deny rules using simulated JWT claims.
-- Runs inside a rolled-back transaction so database state is untouched.

BEGIN;

-- 1. Simulate Demo Student 01 (owns cccccccc-...-000000000001)
SET LOCAL ROLE authenticated;
SELECT set_config(
    'request.jwt.claims',
    '{"sub":"bbbbbbbb-bbbb-4bbb-8bbb-000000000001","role":"authenticated"}',
    true
);

DO $$
DECLARE
    v_own_count INT;
    v_other_count INT;
    v_pin_count INT;
BEGIN
    SELECT COUNT(*) INTO v_own_count
    FROM public.orders
    WHERE id = 'cccccccc-cccc-4ccc-8ccc-000000000001';

    IF v_own_count <> 1 THEN
        RAISE EXCEPTION 'RLS FAIL: Student 01 could not read own order (got %)', v_own_count;
    END IF;

    SELECT COUNT(*) INTO v_other_count
    FROM public.orders
    WHERE id = 'cccccccc-cccc-4ccc-8ccc-000000000002';

    IF v_other_count <> 0 THEN
        RAISE EXCEPTION 'RLS FAIL: Student 01 read Student 02 order (got %)', v_other_count;
    END IF;

    SELECT COUNT(*) INTO v_pin_count FROM public.pickup_tokens;
    IF v_pin_count <> 0 THEN
        RAISE EXCEPTION 'RLS FAIL: Client role read pickup_tokens table directly';
    END IF;
END $$;

-- 2. Simulate Restaurant Staff (Campus Kitchen)
SELECT set_config(
    'request.jwt.claims',
    '{"sub":"aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa02","role":"authenticated"}',
    true
);

DO $$
DECLARE
    v_kitchen_batches INT;
BEGIN
    SELECT COUNT(*) INTO v_kitchen_batches FROM public.batches;
    IF v_kitchen_batches < 1 THEN
        RAISE EXCEPTION 'RLS FAIL: Restaurant staff could not read assigned kitchen batch';
    END IF;
END $$;

-- 3. Simulate Campus Ops (North Campus)
SELECT set_config(
    'request.jwt.claims',
    '{"sub":"aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa03","role":"authenticated"}',
    true
);

DO $$
DECLARE
    v_ops_orders INT;
BEGIN
    SELECT COUNT(*) INTO v_ops_orders FROM public.orders;
    IF v_ops_orders < 15 THEN
        RAISE EXCEPTION 'RLS FAIL: Campus Ops could not read campus orders (got %)', v_ops_orders;
    END IF;
END $$;

ROLLBACK;

SELECT 'ALL RLS ALLOW/DENY CHECKS PASSED' AS rls_test_result;