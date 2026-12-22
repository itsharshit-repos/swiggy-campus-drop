export type DemoRole =
  | "student"
  | "restaurant_staff"
  | "campus_ops"
  | "collection_attendant";

export interface HealthResponse {
  status: string;
  service: string;
  environment: string;
  demo_mode: boolean;
  swiggy_mcp_enabled: boolean;
}

export interface ProfileSummary {
  user_id: string;
  display_name: string;
  role: DemoRole | "platform_admin";
  campus_id: string | null;
  restaurant_id: string | null;
  drop_point_id: string | null;
}

export interface DemoTokenResponse {
  access_token: string;
  token_type: string;
  expires_in_seconds: number;
  profile: ProfileSummary;
}

export interface Campus {
  id: string;
  name: string;
  city: string;
  status: string;
  timezone: string;
  approved_drop_point_id: string | null;
}

export interface DeliveryWindow {
  id: string;
  campus_id: string;
  restaurant_id: string;
  service_date: string;
  label: string;
  cutoff_at: string;
  expected_drop_at: string;
  status: string;
  min_orders: number;
  max_weight_g: number;
  max_volume_ml: number;
  drop_fee_paise: number;
}

export interface Restaurant {
  id: string;
  name: string;
  cuisine: string;
  rating: number;
  campus_id: string;
  active: boolean;
  prep_capacity: number;
  image_url: string | null;
}

export interface MenuItem {
  id: string;
  restaurant_id: string;
  name: string;
  description: string;
  category: string;
  is_veg: boolean;
  price_paise: number;
  available: boolean;
  package_weight_g: number;
  package_volume_ml: number;
}

export interface BatchProgress {
  batch_id: string;
  campus_id: string;
  restaurant_id: string;
  window_id: string;
  service_date: string;
  status: string;
  order_count: number;
  min_orders: number;
  orders_remaining: number;
  threshold_met: boolean;
  total_weight_g: number;
  max_weight_g: number;
  total_volume_ml: number;
  max_volume_ml: number;
  dispatchable: boolean;
  blocking_reasons: string[];
}

export interface CreateOrderPayload {
  campus_id: string;
  restaurant_id: string;
  window_id: string;
  items: Array<{
    menu_item_id: string;
    quantity: number;
    options?: Record<string, unknown>;
  }>;
}

export interface OrderItem {
  id: string;
  menu_item_id: string;
  item_name_snapshot: string;
  unit_price_paise: number;
  quantity: number;
  options_json: Record<string, unknown>;
}

export interface Order {
  id: string;
  student_id: string;
  campus_id: string;
  restaurant_id: string;
  window_id: string;
  batch_id: string | null;
  status: string;
  item_total_paise: number;
  drop_fee_paise: number;
  total_paise: number;
  total_weight_g: number;
  total_volume_ml: number;
  created_at: string;
  items: OrderItem[];
}

export interface PickupPinResponse {
  order_id: string;
  pickup_pin: string;
  expires_at: string;
  note: string;
}

export interface PrepItemSummary {
  item_name: string;
  total_quantity: number;
}

export interface ManifestOrderSummary {
  order_id: string;
  package_label: string;
  short_code: string;
  status: string;
  items_summary: string[];
  item_total_paise: number;
  student_display_name: string | null;
  pin_issued: boolean;
  pin_redeemed: boolean;
}

export interface BatchManifest {
  batch_id: string;
  campus_id: string;
  restaurant_id: string;
  restaurant_name: string;
  window_id: string;
  window_label: string;
  drop_point_name: string;
  service_date: string;
  status: string;
  order_count: number;
  min_orders: number;
  threshold_met: boolean;
  total_weight_g: number;
  max_weight_g: number;
  total_volume_ml: number;
  max_volume_ml: number;
  dispatchable: boolean;
  blocking_reasons: string[];
  ready_at: string | null;
  picked_up_at: string | null;
  dropped_at: string | null;
  prep_totals: PrepItemSummary[];
  orders: ManifestOrderSummary[];
}

export interface RedeemPinResponse {
  order_id: string;
  order_status: string;
  batch_id: string | null;
  batch_status: string | null;
  redeemed_at: string;
}

export interface AuditEvent {
  id: string;
  actor_id: string | null;
  entity_type: string;
  entity_id: string;
  action: string;
  reason: string;
  metadata_redacted: Record<string, unknown>;
  created_at: string;
}

export interface OpsMetrics {
  total_batches: number;
  dispatched_batches: number;
  completed_batches: number;
  batch_fill_rate_pct: number;
  average_batch_size: number;
  total_orders: number;
  collected_orders: number;
  collection_completion_pct: number;
  recent_audit_events: AuditEvent[];
}