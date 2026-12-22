-- supabase/reset_demo.sql
-- Resets the synthetic Campus Drops demo dataset back to the 15/16 forming state.
-- Safe to run repeatedly in the Supabase SQL Editor before live demos or recordings.

BEGIN;

-- 1. Clear transient pickup PINs and audit events
DELETE FROM public.pickup_tokens;
DELETE FROM public.audit_events;

-- 2. Remove any non-seeded student orders created during test runs
-- (cascades cleanly to order_items and batch_orders)
DELETE FROM public.orders
WHERE id::text NOT LIKE 'cccccccc-cccc-4ccc-8ccc-%';

-- 3. Remove any non-seeded batches before refreshing today's batch key
DELETE FROM public.batches
WHERE id <> '66666666-6666-4666-8666-666666666601';

-- 4. Refresh the 9:30 PM demo delivery window so cutoff is always open
UPDATE public.delivery_windows
SET
    service_date = CURRENT_DATE,
    cutoff_at = NOW() + INTERVAL '6 hours',
    expected_drop_at = NOW() + INTERVAL '6 hours 45 minutes',
    status = 'open'
WHERE id = '55555555-5555-4555-8555-555555555501';

-- 5. Reset the 15 pre-seeded orders back to 'batched'
UPDATE public.orders
SET status = 'batched'
WHERE id::text LIKE 'cccccccc-cccc-4ccc-8ccc-%';

-- 6. Reset the seeded batch back to 15/16 forming
UPDATE public.batches
SET
    service_date = CURRENT_DATE,
    status = 'forming',
    order_count = 15,
    total_weight_g = 15 * 450,
    total_volume_ml = 15 * 750,
    threshold_met = FALSE,
    ready_at = NULL,
    picked_up_at = NULL,
    dropped_at = NULL
WHERE id = '66666666-6666-4666-8666-666666666601';

COMMIT;

-- Verification output (should show: forming | 15 | false)
SELECT id, status, order_count, threshold_met, service_date
FROM public.batches
WHERE id = '66666666-6666-4666-8666-666666666601';