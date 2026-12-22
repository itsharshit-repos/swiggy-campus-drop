-- supabase/seed.sql
-- Synthetic demo dataset for Campus Drops prototype (idempotent).
-- All records are clearly labeled as demo data.

-- Fixed UUIDs so demo runs and documentation stay deterministic
-- Campus: North Campus
INSERT INTO public.campuses (id, name, city, status, timezone)
VALUES (
    '11111111-1111-4111-8111-111111111101',
    'North Campus (Demo)',
    'Bhopal',
    'active',
    'Asia/Kolkata'
)
ON CONFLICT (id) DO NOTHING;

-- Authorised Drop Point: North Campus Main Gate
INSERT INTO public.drop_points (id, campus_id, name, address, status, authorised)
VALUES (
    '22222222-2222-4222-8222-222222222201',
    '11111111-1111-4111-8111-111111111101',
    'North Campus Main Gate (Demo)',
    'Authorized Collection Desk, Hostel Gate 1',
    'active',
    TRUE
)
ON CONFLICT (id) DO NOTHING;

UPDATE public.campuses
SET approved_drop_point_id = '22222222-2222-4222-8222-222222222201'
WHERE id = '11111111-1111-4111-8111-111111111101';

-- Anchor Restaurant: Campus Kitchen (synthetic)
INSERT INTO public.restaurants (id, name, cuisine, rating, campus_id, active, prep_capacity, image_url)
VALUES (
    '33333333-3333-4333-8333-333333333301',
    'Campus Kitchen (Demo)',
    'North Indian • Thalis • Biryani',
    4.5,
    '11111111-1111-4111-8111-111111111101',
    TRUE,
    40,
    'https://images.unsplash.com/photo-1546833999-b9f581a1996d?auto=format&fit=crop&w=800&q=80'
)
ON CONFLICT (id) DO NOTHING;

-- Menu Items (prices in integer paise)
INSERT INTO public.menu_items (
    id, restaurant_id, name, description, category, is_veg, price_paise, available, package_weight_g, package_volume_ml
)
VALUES
    (
        '44444444-4444-4444-8444-444444444401',
        '33333333-3333-4333-8333-333333333301',
        'Paneer Butter Masala Bowl',
        'Creamy paneer curry served with jeera rice and 2 butter rotis.',
        'North Indian',
        TRUE,
        17500,
        TRUE,
        450,
        750
    ),
    (
        '44444444-4444-4444-8444-444444444402',
        '33333333-3333-4333-8333-333333333301',
        'Veg Dum Biryani + Raita',
        'Fragrant basmati rice cooked with spiced vegetables and mint raita.',
        'Biryani',
        TRUE,
        16000,
        TRUE,
        500,
        850
    ),
    (
        '44444444-4444-4444-8444-444444444403',
        '33333333-3333-4333-8333-333333333301',
        'Dal Makhani + 3 Tawa Roti',
        'Slow-cooked black lentils with whole-wheat tawa rotis.',
        'North Indian',
        TRUE,
        14500,
        TRUE,
        420,
        700
    ),
    (
        '44444444-4444-4444-8444-444444444404',
        '33333333-3333-4333-8333-333333333301',
        'Aloo Paratha Combo (2 pcs)',
        'Stuffed tandoori parathas with curd and pickle.',
        'Paratha',
        TRUE,
        11000,
        TRUE,
        350,
        550
    ),
    (
        '44444444-4444-4444-8444-444444444405',
        '33333333-3333-4333-8333-333333333301',
        'Chole Rice Mini Box',
        'Homestyle Punjabi chole paired with steamed basmati rice.',
        'North Indian',
        TRUE,
        12500,
        TRUE,
        400,
        650
    ),
    (
        '44444444-4444-4444-8444-444444444406',
        '33333333-3333-4333-8333-333333333301',
        'Gulab Jamun (2 pcs)',
        'Warm khoya dumplings soaked in cardamom syrup.',
        'Desserts',
        TRUE,
        6500,
        TRUE,
        150,
        250
    )
ON CONFLICT (id) DO NOTHING;

-- Delivery Window: 9:30 PM Drop (cutoff kept open +6h from seed time so demo runs at any hour)
INSERT INTO public.delivery_windows (
    id, campus_id, restaurant_id, service_date, label,
    cutoff_at, expected_drop_at, status, min_orders, max_weight_g, max_volume_ml, drop_fee_paise
)
VALUES (
    '55555555-5555-4555-8555-555555555501',
    '11111111-1111-4111-8111-111111111101',
    '33333333-3333-4333-8333-333333333301',
    CURRENT_DATE,
    '9:30 PM Drop (Cutoff 8:45 PM)',
    NOW() + INTERVAL '6 hours',
    NOW() + INTERVAL '6 hours 45 minutes',
    'open',
    16,
    12000,
    20000,
    800
)
ON CONFLICT (id) DO NOTHING;

-- Core Persona Profiles (Demo)
INSERT INTO public.profiles (id, display_name, role, campus_id, restaurant_id, drop_point_id, active)
VALUES
    ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa01', 'Aarav (Demo Student)', 'student', '11111111-1111-4111-8111-111111111101', NULL, NULL, TRUE),
    ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa02', 'Campus Kitchen Manager (Demo)', 'restaurant_staff', '11111111-1111-4111-8111-111111111101', '33333333-3333-4333-8333-333333333301', NULL, TRUE),
    ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa03', 'North Campus Ops Lead (Demo)', 'campus_ops', '11111111-1111-4111-8111-111111111101', NULL, NULL, TRUE),
    ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa04', 'Gate 1 Attendant (Demo)', 'collection_attendant', '11111111-1111-4111-8111-111111111101', NULL, '22222222-2222-4222-8222-222222222201', TRUE)
ON CONFLICT (id) DO NOTHING;

-- Pre-seed 15 synthetic students + 15 confirmed batched orders (15/16 forming state)
DO $$
DECLARE
    v_batch_id UUID := '66666666-6666-4666-8666-666666666601';
    v_student_id UUID;
    v_order_id UUID;
    i INT;
BEGIN
    INSERT INTO public.batches (
        id, campus_id, restaurant_id, window_id, service_date,
        status, order_count, total_weight_g, total_volume_ml, threshold_met
    )
    VALUES (
        v_batch_id,
        '11111111-1111-4111-8111-111111111101',
        '33333333-3333-4333-8333-333333333301',
        '55555555-5555-4555-8555-555555555501',
        CURRENT_DATE,
        'forming',
        15,
        15 * 450,
        15 * 750,
        FALSE
    )
    ON CONFLICT (id) DO NOTHING;

    FOR i IN 1..15 LOOP
        v_student_id := ('bbbbbbbb-bbbb-4bbb-8bbb-' || LPAD(i::TEXT, 12, '0'))::UUID;
        v_order_id := ('cccccccc-cccc-4ccc-8ccc-' || LPAD(i::TEXT, 12, '0'))::UUID;

        INSERT INTO public.profiles (id, display_name, role, campus_id, active)
        VALUES (
            v_student_id,
            'Demo Student ' || LPAD(i::TEXT, 2, '0'),
            'student',
            '11111111-1111-4111-8111-111111111101',
            TRUE
        )
        ON CONFLICT (id) DO NOTHING;

        INSERT INTO public.orders (
            id, student_id, campus_id, restaurant_id, window_id,
            status, item_total_paise, drop_fee_paise, total_weight_g, total_volume_ml, idempotency_key
        )
        VALUES (
            v_order_id,
            v_student_id,
            '11111111-1111-4111-8111-111111111101',
            '33333333-3333-4333-8333-333333333301',
            '55555555-5555-4555-8555-555555555501',
            'batched',
            17500,
            800,
            450,
            750,
            'seed-demo-order-' || i
        )
        ON CONFLICT (id) DO NOTHING;

        INSERT INTO public.order_items (
            order_id, menu_item_id, item_name_snapshot, unit_price_paise, quantity
        )
        SELECT
            v_order_id,
            '44444444-4444-4444-8444-444444444401',
            'Paneer Butter Masala Bowl',
            17500,
            1
        WHERE NOT EXISTS (
            SELECT 1 FROM public.order_items WHERE order_id = v_order_id
        );

        INSERT INTO public.batch_orders (batch_id, order_id)
        VALUES (v_batch_id, v_order_id)
        ON CONFLICT (order_id) DO NOTHING;
    END LOOP;
END $$;