import type {
  BatchManifest,
  BatchProgress,
  Campus,
  CreateOrderPayload,
  DeliveryWindow,
  DemoRole,
  DemoTokenResponse,
  HealthResponse,
  MenuItem,
  OpsMetrics,
  Order,
  PickupPinResponse,
  ProfileSummary,
  RedeemPinResponse,
  Restaurant,
} from "@/types/api";

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL?.replace(/\/$/, "") || "http://127.0.0.1:8000";

export class ApiError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

interface RequestOptions {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  token?: string | null;
  body?: unknown;
  idempotencyKey?: string;
}

async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const headers: Record<string, string> = {
    Accept: "application/json",
  };

  if (options.body !== undefined) {
    headers["Content-Type"] = "application/json";
  }
  if (options.token) {
    headers.Authorization = `Bearer ${options.token}`;
  }
  if (options.idempotencyKey) {
    headers["Idempotency-Key"] = options.idempotencyKey;
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    method: options.method ?? "GET",
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  if (!response.ok) {
    let message = `Request failed with status ${response.status}`;
    try {
      const errBody = (await response.json()) as { detail?: string };
      if (typeof errBody.detail === "string" && errBody.detail.trim()) {
        message = errBody.detail;
      }
    } catch {
      // Keep default status error when body is not JSON
    }
    throw new ApiError(response.status, message);
  }

  return (await response.json()) as T;
}

// Health & Auth
export function fetchHealth(): Promise<HealthResponse> {
  return apiRequest<HealthResponse>("/api/v1/health");
}

export function requestDemoToken(role: DemoRole): Promise<DemoTokenResponse> {
  return apiRequest<DemoTokenResponse>("/api/v1/auth/demo-token", {
    method: "POST",
    body: { role },
  });
}

export function fetchMyProfile(token: string): Promise<ProfileSummary> {
  return apiRequest<ProfileSummary>("/api/v1/auth/me", { token });
}

// Catalog & Batch Progress
export function fetchCampuses(): Promise<Campus[]> {
  return apiRequest<Campus[]>("/api/v1/campuses");
}

export function fetchWindows(campusId: string): Promise<DeliveryWindow[]> {
  return apiRequest<DeliveryWindow[]>(
    `/api/v1/windows?campus_id=${encodeURIComponent(campusId)}`
  );
}

export function fetchRestaurants(campusId: string, windowId?: string): Promise<Restaurant[]> {
  const params = new URLSearchParams({ campus_id: campusId });
  if (windowId) params.set("window_id", windowId);
  return apiRequest<Restaurant[]>(`/api/v1/restaurants?${params.toString()}`);
}

export function fetchRestaurantMenu(restaurantId: string): Promise<MenuItem[]> {
  return apiRequest<MenuItem[]>(`/api/v1/restaurants/${encodeURIComponent(restaurantId)}/menu`);
}

export function fetchBatchProgress(batchId: string): Promise<BatchProgress> {
  return apiRequest<BatchProgress>(`/api/v1/batches/${encodeURIComponent(batchId)}/progress`);
}

export function fetchBatchProgressByWindow(windowId: string): Promise<BatchProgress> {
  return apiRequest<BatchProgress>(
    `/api/v1/batches/by-window/${encodeURIComponent(windowId)}`
  );
}

// Student Orders & One-Time PIN
export function createOrder(
  token: string,
  payload: CreateOrderPayload,
  idempotencyKey: string
): Promise<Order> {
  return apiRequest<Order>("/api/v1/orders", {
    method: "POST",
    token,
    body: payload,
    idempotencyKey,
  });
}

export function fetchMyOrders(token: string): Promise<Order[]> {
  return apiRequest<Order[]>("/api/v1/orders/mine", { token });
}

export function fetchOrderById(token: string, orderId: string): Promise<Order> {
  return apiRequest<Order>(`/api/v1/orders/${encodeURIComponent(orderId)}`, { token });
}

export function generatePickupPin(token: string, orderId: string): Promise<PickupPinResponse> {
  return apiRequest<PickupPinResponse>(
    `/api/v1/orders/${encodeURIComponent(orderId)}/pickup-pin`,
    { method: "POST", token }
  );
}

// Restaurant, Ops, & Collection Consoles (used in M3/M4)
export function fetchRestaurantBatches(token: string): Promise<BatchManifest[]> {
  return apiRequest<BatchManifest[]>("/api/v1/restaurant/batches", { token });
}

export function updateRestaurantBatchStatus(
  token: string,
  batchId: string,
  status: "preparing" | "ready" | "delayed"
): Promise<BatchManifest> {
  return apiRequest<BatchManifest>(
    `/api/v1/restaurant/batches/${encodeURIComponent(batchId)}/status`,
    { method: "POST", token, body: { status } }
  );
}

export function fetchOpsBatches(token: string): Promise<BatchManifest[]> {
  return apiRequest<BatchManifest[]>("/api/v1/ops/batches", { token });
}

export function dispatchOpsBatch(token: string, batchId: string): Promise<BatchManifest> {
  return apiRequest<BatchManifest>(
    `/api/v1/ops/batches/${encodeURIComponent(batchId)}/dispatch`,
    { method: "POST", token }
  );
}

export function simulateRiderStep(
  token: string,
  batchId: string,
  action: "pickup" | "arrive"
): Promise<BatchManifest> {
  return apiRequest<BatchManifest>(
    `/api/v1/ops/batches/${encodeURIComponent(batchId)}/simulate-rider`,
    { method: "POST", token, body: { action } }
  );
}

export function overrideOpsBatch(
  token: string,
  batchId: string,
  status: "paused" | "underfilled" | "failed" | "forming" | "threshold_met",
  reason: string
): Promise<BatchManifest> {
  return apiRequest<BatchManifest>(
    `/api/v1/ops/batches/${encodeURIComponent(batchId)}/override`,
    { method: "POST", token, body: { status, reason } }
  );
}

export function fetchOpsMetrics(token: string): Promise<OpsMetrics> {
  return apiRequest<OpsMetrics>("/api/v1/ops/metrics", { token });
}

export function fetchCollectionBatches(token: string): Promise<BatchManifest[]> {
  return apiRequest<BatchManifest[]>("/api/v1/collection/batches", { token });
}

export function redeemCollectionPin(
  token: string,
  orderId: string,
  pin: string
): Promise<RedeemPinResponse> {
  return apiRequest<RedeemPinResponse>(
    `/api/v1/collection/orders/${encodeURIComponent(orderId)}/redeem`,
    { method: "POST", token, body: { pin } }
  );
}