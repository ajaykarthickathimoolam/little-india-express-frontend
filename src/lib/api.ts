import { startProcess, stopProcess } from "@/lib/page-loading";
import { accessToken, clearSession, readSession, saveSession } from "@/lib/session";

export class ApiError extends Error {
  readonly status: number;
  readonly code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

let refreshInFlight: Promise<boolean> | null = null;

async function refreshSession(): Promise<boolean> {
  if (refreshInFlight) {
    return refreshInFlight;
  }
  const session = readSession();
  if (!session?.refreshToken) {
    return false;
  }
  const refreshToken = session.refreshToken;
  refreshInFlight = (async () => {
    try {
      startProcess();
      const response = await fetch("/api/backend/v1/auth/refresh", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refreshToken }),
      });
      if (!response.ok) {
        clearSession();
        return false;
      }
      const tokens = (await response.json()) as AuthTokens;
      saveSession(tokens.accessToken, tokens.refreshToken);
      return true;
    } catch {
      return false;
    } finally {
      stopProcess();
      refreshInFlight = null;
    }
  })();
  return refreshInFlight;
}

function redirectAdminToLogin() {
  if (typeof window === "undefined") {
    return;
  }
  const path = window.location.pathname;
  if (!path.startsWith("/admin") || path.startsWith("/admin/login")) {
    return;
  }
  window.location.replace(`/admin/login?next=${encodeURIComponent(path)}`);
}

export type HealthResponse = {
  status: string;
  service: string;
};

export type StockAvailability = {
  stockItemId: string;
  variantId: string;
  onHandQuantity: number;
  reservedQuantity: number;
  safetyStockQuantity: number;
  availableQuantity: number;
};

export type Reservation = {
  reservationId: string;
  variantId: string;
  quantity: number;
  availableQuantity: number;
  status: string;
};

export type AuthTokens = {
  accessToken: string;
  refreshToken: string;
  tokenType: string;
  expiresInSeconds: number;
};

export type CustomerProfile = {
  customerId: string;
  userId: string;
  fullName: string;
  email: string;
  phone: string | null;
};

export type CustomerAddress = {
  addressId: string;
  line1: string;
  line2: string | null;
  city: string;
  region: string;
  postalCode: string;
};

export type CustomerSummary = {
  customerId: string;
  fullName: string;
  email: string;
  phone: string | null;
};

export type AddressInput = {
  line1: string;
  line2?: string;
  city: string;
  region: string;
  postalCode: string;
};

export type Category = {
  categoryId: string;
  name: string;
  slug: string;
  productCount?: number;
};

export type ProductPage = {
  items: Product[];
  page: number;
  size: number;
  total: number;
  totalPages: number;
};

export type ProductListOptions = {
  category?: string | null;
  page?: number;
  size?: number;
};

export type ProductVariant = {
  variantId: string;
  sku: string;
  label: string;
};

export type ComboItem = {
  variantId: string;
  productId: string;
  productName: string;
  sku: string;
  label: string;
  quantity: number;
  imageUrl?: string | null;
  categoryName?: string | null;
};

export type Product = {
  productId: string;
  categoryId: string;
  name: string;
  slug: string;
  description: string | null;
  imageUrl: string | null;
  status: "DRAFT" | "PUBLISHED" | "ARCHIVED";
  variants: ProductVariant[];
  comboItems?: ComboItem[];
};

export type ComboPack = {
  productId: string;
  categoryId: string;
  name: string;
  slug: string;
  description: string | null;
  status: "DRAFT" | "PUBLISHED" | "ARCHIVED";
  variantId: string | null;
  sku: string | null;
  packLabel: string | null;
  items: ComboItem[];
};

export type ComboInput = {
  name: string;
  sku: string;
  packLabel?: string;
  items: { variantId: string; quantity: number }[];
  amountMinor: number;
  compareAtMinor?: number | null;
  stockOnHand: number;
  safetyStock?: number;
};

export type VariantPrice = {
  variantId: string;
  amountMinor: number;
  compareAtMinor?: number | null;
  currency: string;
  effectiveFrom: string;
};

export type ProductInput = {
  categoryId: string;
  name: string;
  description?: string;
  imageUrl?: string;
};

async function request<T>(path: string, init?: RequestInit, retried = false): Promise<T> {
  startProcess();
  try {
    const token = accessToken();
    const headers = new Headers(init?.headers);
    if (!headers.has("Content-Type") && init?.body && !(init.body instanceof FormData)) {
      headers.set("Content-Type", "application/json");
    }
    if (token) {
      headers.set("Authorization", `Bearer ${token}`);
    }
    const response = await fetch(`/api/backend${path}`, {
      ...init,
      headers,
    });
    if (!response.ok) {
      if (response.status === 401 && !retried && !path.startsWith("/v1/auth/")) {
        const refreshed = await refreshSession();
        if (refreshed) {
          return request<T>(path, init, true);
        }
        redirectAdminToLogin();
      }
      const body = (await response.json().catch(() => ({}))) as { message?: string; code?: string };
      throw new ApiError(body.message ?? "Request failed", response.status, body.code);
    }
    if (response.status === 204) {
      return undefined as T;
    }
    return response.json() as Promise<T>;
  } finally {
    stopProcess();
  }
}

export function getHealth() {
  return request<HealthResponse>("/v1/health");
}

export function getAvailability(variantId: string) {
  return request<StockAvailability>(`/v1/inventory/variants/${variantId}/availability`);
}

export function receiveStock(variantId: string, onHandQuantity: number, safetyStockQuantity: number) {
  return request<StockAvailability>("/v1/inventory/stock-items", {
    method: "POST",
    body: JSON.stringify({ variantId, onHandQuantity, safetyStockQuantity }),
  });
}

export function reserveStock(variantId: string, quantity: number, idempotencyKey: string) {
  return request<Reservation>("/v1/inventory/reservations", {
    method: "POST",
    body: JSON.stringify({ variantId, quantity, idempotencyKey }),
  });
}

export function registerAccount(fullName: string, email: string, phone: string, password: string) {
  return request<AuthTokens>("/v1/auth/register", {
    method: "POST",
    body: JSON.stringify({ fullName, email, phone: phone || null, password }),
  });
}

export function loginAccount(email: string, password: string) {
  return request<AuthTokens>("/v1/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });
}

export function getProfile() {
  return request<CustomerProfile>("/v1/customers/me");
}

export function updateProfile(fullName: string, phone: string) {
  return request<CustomerProfile>("/v1/customers/me", {
    method: "PATCH",
    body: JSON.stringify({ fullName, phone: phone || null }),
  });
}

export function listAddresses() {
  return request<CustomerAddress[]>("/v1/customers/me/addresses");
}

export function addAddress(address: AddressInput) {
  return request<CustomerAddress>("/v1/customers/me/addresses", {
    method: "POST",
    body: JSON.stringify(address),
  });
}

export function deleteAddress(addressId: string) {
  return request<void>(`/v1/customers/me/addresses/${addressId}`, { method: "DELETE" });
}

export function listCustomers() {
  return request<CustomerSummary[]>("/v1/admin/customers");
}

function idsQuery(variantIds: string[]) {
  return new URLSearchParams({ variantIds: variantIds.join(",") }).toString();
}

// Tomcat rejects request lines around 8KB. 200 UUIDs in a GET query exceed that.
const VARIANT_ID_BATCH = 50;

async function getByVariantIds<T>(path: string, variantIds: string[]) {
  const ids = [...new Set(variantIds)];
  const batches: Promise<T[]>[] = [];
  for (let index = 0; index < ids.length; index += VARIANT_ID_BATCH) {
    const chunk = ids.slice(index, index + VARIANT_ID_BATCH);
    batches.push(request<T[]>(`${path}?${idsQuery(chunk)}`));
  }
  return (await Promise.all(batches)).flat();
}

export function listCategories() {
  return request<Category[]>("/v1/catalogue/categories");
}

function cataloguePageQuery(options: ProductListOptions = {}, query?: string) {
  const params = new URLSearchParams();
  if (query?.trim()) {
    params.set("q", query.trim());
  }
  if (options.category) {
    params.set("category", options.category);
  }
  params.set("page", String(options.page ?? 0));
  params.set("size", String(options.size ?? 24));
  return params.toString();
}

export function listProducts(categoryOrOptions?: string | ProductListOptions) {
  const options = typeof categoryOrOptions === "string" ? { category: categoryOrOptions } : categoryOrOptions ?? {};
  return request<ProductPage>(`/v1/catalogue/products?${cataloguePageQuery(options)}`);
}

export async function listAllProducts(category?: string | null) {
  const first = await listProducts({ category, page: 0, size: 48 });
  const items = [...first.items];
  for (let page = 1; page < first.totalPages; page += 1) {
    const next = await listProducts({ category, page, size: 48 });
    items.push(...next.items);
  }
  return items;
}

export function searchProducts(query: string, categorySlug?: string, page = 0, size = 24) {
  return request<ProductPage>(`/v1/catalogue/search?${cataloguePageQuery({ category: categorySlug, page, size }, query)}`);
}

export async function searchAllProducts(query: string, categorySlug?: string) {
  const first = await searchProducts(query, categorySlug, 0, 48);
  const items = [...first.items];
  for (let page = 1; page < first.totalPages; page += 1) {
    const next = await searchProducts(query, categorySlug, page, 48);
    items.push(...next.items);
  }
  return items;
}

export function getProductBySlug(slug: string) {
  return request<Product>(`/v1/catalogue/products/slug/${encodeURIComponent(slug)}`);
}

export function listProductNames() {
  return request<string[]>("/v1/catalogue/product-names");
}

export async function listProductsByIds(productIds: string[]) {
  const ids = [...new Set(productIds.filter(Boolean))];
  if (ids.length === 0) {
    return [] as Product[];
  }
  const batches: Promise<Product[]>[] = [];
  for (let index = 0; index < ids.length; index += VARIANT_ID_BATCH) {
    const chunk = ids.slice(index, index + VARIANT_ID_BATCH);
    batches.push(request<Product[]>(`/v1/catalogue/products/lookup?${new URLSearchParams({ productIds: chunk.join(",") })}`));
  }
  return (await Promise.all(batches)).flat();
}

export function getPrices(variantIds: string[]) {
  if (variantIds.length === 0) {
    return Promise.resolve([] as VariantPrice[]);
  }
  return getByVariantIds<VariantPrice>("/v1/pricing/prices", variantIds);
}

/** Regular prices for admin screens, without live offer discounts. */
export function adminGetPrices(variantIds: string[]) {
  return getByVariantIds<VariantPrice>("/v1/admin/pricing/prices", variantIds);
}

export type OfferStatus = "SCHEDULED" | "LIVE" | "EXPIRED" | "DISABLED";

export type OfferItem = {
  productId: string;
  categoryId: string | null;
  productName: string;
  slug: string | null;
  imageUrl: string | null;
  productStatus: Product["status"];
  title: string;
  discountPercent: number;
  variantId: string | null;
  regularMinor: number | null;
  offerMinor: number | null;
};

export type OfferCampaign = {
  campaignId: string;
  title: string;
  subtitle: string | null;
  startsAt: string;
  endsAt: string;
  enabled: boolean;
  status: OfferStatus;
  bannerId: string;
  items: OfferItem[];
};

export type OfferCampaignInput = {
  title: string;
  subtitle?: string;
  startsAt: string;
  endsAt: string;
  enabled: boolean;
  items: { productId: string; title: string; discountPercent: number }[];
};

export function listActiveOffers() {
  return request<OfferCampaign[]>("/v1/offers/active");
}

export function offerBannerUrl(bannerId: string) {
  return `/api/backend/v1/offers/banners/${bannerId}`;
}

export function adminListOffers() {
  return request<OfferCampaign[]>("/v1/admin/offers");
}

function offerForm(input: OfferCampaignInput, banner: File | null) {
  const body = new FormData();
  const campaign = { ...input, subtitle: input.subtitle?.trim() || null };
  body.append("campaign", new Blob([JSON.stringify(campaign)], { type: "application/json" }));
  if (banner) {
    body.append("banner", banner);
  }
  return body;
}

export function createOffer(input: OfferCampaignInput, banner: File) {
  return request<OfferCampaign>("/v1/admin/offers", { method: "POST", body: offerForm(input, banner) });
}

export function updateOffer(campaignId: string, input: OfferCampaignInput, banner: File | null) {
  return request<OfferCampaign>(`/v1/admin/offers/${campaignId}`, { method: "PUT", body: offerForm(input, banner) });
}

export function setOfferEnabled(campaignId: string, enabled: boolean) {
  return request<OfferCampaign>(`/v1/admin/offers/${campaignId}/enabled`, {
    method: "PATCH",
    body: JSON.stringify({ enabled }),
  });
}

export function deleteOffer(campaignId: string) {
  return request<void>(`/v1/admin/offers/${campaignId}`, { method: "DELETE" });
}

export async function getAvailabilities(variantIds: string[]) {
  if (variantIds.length === 0) {
    return [] as StockAvailability[];
  }
  return getByVariantIds<StockAvailability>("/v1/inventory/availability", variantIds);
}

export function createCategory(name: string) {
  return request<Category>("/v1/admin/catalogue/categories", {
    method: "POST",
    body: JSON.stringify({ name }),
  });
}

export function adminListProducts() {
  return request<Product[]>("/v1/admin/catalogue/products");
}

export function createProduct(input: ProductInput) {
  return request<Product>("/v1/admin/catalogue/products", {
    method: "POST",
    body: JSON.stringify({
      categoryId: input.categoryId,
      name: input.name,
      description: input.description || null,
      imageUrl: input.imageUrl || null,
    }),
  });
}

export function uploadProductImage(productId: string, image: File) {
  const body = new FormData();
  body.append("image", image);
  return request<Product>(`/v1/admin/catalogue/products/${productId}/image`, {
    method: "POST",
    body,
  });
}

export function addVariant(productId: string, sku: string, label: string) {
  return request<Product>(`/v1/admin/catalogue/products/${productId}/variants`, {
    method: "POST",
    body: JSON.stringify({ sku, label }),
  });
}

export function publishProduct(productId: string) {
  return request<Product>(`/v1/admin/catalogue/products/${productId}/publish`, { method: "POST" });
}

export function archiveProduct(productId: string) {
  return request<Product>(`/v1/admin/catalogue/products/${productId}/archive`, { method: "POST" });
}

export function setVariantPrice(variantId: string, amountMinor: number, compareAtMinor?: number | null) {
  return request<VariantPrice>(`/v1/admin/pricing/variants/${variantId}/price`, {
    method: "PUT",
    body: JSON.stringify({ amountMinor, compareAtMinor: compareAtMinor ?? null }),
  });
}

export function adminListCombos() {
  return request<ComboPack[]>("/v1/admin/combos");
}

export function createCombo(input: ComboInput) {
  return request<ComboPack>("/v1/admin/combos", {
    method: "POST",
    body: JSON.stringify({
      name: input.name,
      sku: input.sku,
      packLabel: input.packLabel || "1 pack",
      items: input.items,
      amountMinor: input.amountMinor,
      compareAtMinor: input.compareAtMinor ?? null,
      stockOnHand: input.stockOnHand,
      safetyStock: input.safetyStock ?? 0,
    }),
  });
}

export type CartItem = {
  variantId: string;
  productId: string | null;
  productName: string;
  label: string | null;
  sku: string | null;
  imageUrl: string | null;
  quantity: number;
  unitPriceMinor: number | null;
  compareAtMinor?: number | null;
  lineTotalMinor: number | null;
  availableQuantity: number | null;
  issue: "UNAVAILABLE" | "NO_PRICE" | "OUT_OF_STOCK" | "NOT_ENOUGH_STOCK" | null;
};

export type Cart = {
  items: CartItem[];
  itemCount: number;
  subtotalMinor: number;
  currency: string;
  readyForCheckout: boolean;
};

export type OrderDelivery = {
  recipientName: string;
  phone: string | null;
  line1: string;
  line2: string | null;
  city: string;
  region: string;
  postalCode: string;
};

export type OrderLine = {
  variantId: string;
  sku: string;
  productName: string;
  variantLabel: string;
  unitPriceMinor: number;
  quantity: number;
  lineTotalMinor: number;
};

export type OrderStatusChange = {
  fromStatus: string | null;
  toStatus: string;
  reason: string | null;
  changedAt: string;
};

export type Order = {
  orderId: string;
  orderNumber: string;
  status: "PLACED" | "CONFIRMED" | "CANCELLED";
  placedAt: string;
  updatedAt: string;
  subtotalMinor: number;
  totalMinor: number;
  currency: string;
  delivery: OrderDelivery;
  lines: OrderLine[];
  history: OrderStatusChange[];
};

export type OrderSummary = {
  orderId: string;
  orderNumber: string;
  status: "PLACED" | "CONFIRMED" | "CANCELLED";
  placedAt: string;
  recipientName: string;
  itemCount: number;
  totalMinor: number;
  currency: string;
};

export function getCart() {
  return request<Cart>("/v1/cart");
}

export function addToCart(variantId: string, quantity: number) {
  return request<Cart>("/v1/cart/items", {
    method: "POST",
    body: JSON.stringify({ variantId, quantity }),
  });
}

export function changeCartQuantity(variantId: string, quantity: number) {
  return request<Cart>(`/v1/cart/items/${variantId}`, {
    method: "PUT",
    body: JSON.stringify({ quantity }),
  });
}

export function removeFromCart(variantId: string) {
  return request<Cart>(`/v1/cart/items/${variantId}`, { method: "DELETE" });
}

export async function removeCartItems(variantIds: string[]) {
  let cart = await getCart();
  for (const variantId of variantIds) {
    cart = await removeFromCart(variantId);
  }
  return cart;
}

export function placeOrder(addressId: string, idempotencyKey: string, paymentMethod: "COD" | "ONLINE") {
  return request<Order>("/v1/orders", {
    method: "POST",
    body: JSON.stringify({ addressId, idempotencyKey, paymentMethod }),
  });
}

export type CodEligibility = {
  allowed: boolean;
  reason: string | null;
  maxOrderMinor: number;
};

export type Payment = {
  paymentId: string;
  orderId: string;
  orderNumber: string;
  method: string;
  status: string;
  amountDueMinor: number;
  amountCollectedMinor: number | null;
  currency: string;
  region: string;
  createdAt: string;
  updatedAt: string;
  handedOver: boolean;
  reconcileOutcome: string | null;
  reconcileNote: string | null;
};

export function checkCodEligibility(amountMinor: number, region: string) {
  const query = new URLSearchParams({
    amountMinor: String(amountMinor),
    region,
  }).toString();
  return request<CodEligibility>(`/v1/payments/cod-eligibility?${query}`);
}

export function getPaymentForOrder(orderId: string) {
  return request<Payment>(`/v1/payments/orders/${orderId}`);
}

export function listAdminPayments(status?: string) {
  const query = status ? `?${new URLSearchParams({ status })}` : "";
  return request<Payment[]>(`/v1/admin/payments${query}`);
}

export function listAdminCod(status?: string) {
  const query = status ? `?${new URLSearchParams({ status })}` : "";
  return request<Payment[]>(`/v1/admin/cod${query}`);
}

export function handOverCod(paymentId: string, receivedBy: string) {
  return request<Payment>(`/v1/admin/cod/${paymentId}/handover`, {
    method: "POST",
    body: JSON.stringify({ receivedBy }),
  });
}

export function reconcileCod(paymentId: string, actualMinor: number, note?: string) {
  return request<Payment>(`/v1/admin/cod/${paymentId}/reconcile`, {
    method: "POST",
    body: JSON.stringify({ actualMinor, note: note || null }),
  });
}

export function listMyOrders() {
  return request<OrderSummary[]>("/v1/orders");
}

export function getMyOrder(orderId: string) {
  return request<Order>(`/v1/orders/${orderId}`);
}

export function cancelMyOrder(orderId: string) {
  return request<Order>(`/v1/orders/${orderId}/cancel`, { method: "POST" });
}

export function listAdminOrders(status?: string, limit = 200) {
  const params = new URLSearchParams({ limit: String(limit) });
  if (status) {
    params.set("status", status);
  }
  return request<OrderSummary[]>(`/v1/admin/orders?${params}`);
}

export function getAdminOrder(orderId: string) {
  return request<Order>(`/v1/admin/orders/${orderId}`);
}

export function confirmOrder(orderId: string) {
  return request<Order>(`/v1/admin/orders/${orderId}/confirm`, { method: "POST" });
}

export function cancelAdminOrder(orderId: string, reason?: string) {
  return request<Order>(`/v1/admin/orders/${orderId}/cancel`, {
    method: "POST",
    body: JSON.stringify({ reason: reason || null }),
  });
}

export type FulfilmentLine = {
  variantId: string;
  sku: string;
  productName: string;
  variantLabel: string;
  quantity: number;
  picked: boolean;
};

export type Fulfilment = {
  fulfilmentId: string;
  orderId: string;
  orderNumber: string;
  status: string;
  startedAt: string;
  updatedAt: string;
  readyAt: string | null;
  lines: FulfilmentLine[];
};

export type FulfilmentSummary = {
  fulfilmentId: string;
  orderId: string;
  orderNumber: string;
  status: string;
  updatedAt: string;
  lineCount: number;
  pickedCount: number;
};

export type DeliveryDriver = {
  userId: string;
  email: string;
  displayName: string;
};

export type Delivery = {
  deliveryId: string;
  orderId: string;
  orderNumber: string;
  fulfilmentId: string;
  status: string;
  driverUserId: string | null;
  driverName: string | null;
  failureReason: string | null;
  paymentMethod: string | null;
  amountDueMinor: number | null;
  currency: string | null;
  /** Handover OTP required before mark delivered (every delivery). */
  codOtpRequired: boolean;
  /** COD only: driver must confirm cash was collected. */
  cashCollectedRequired: boolean;
  codOtpSent: boolean;
  codOtpEmailed: boolean;
  otpSmsSent: boolean;
  otpAttemptsRemaining: number;
  otpResendsRemaining: number;
  otpResendAvailableAt: string | null;
  /** Only set when a store admin asks for a code to give the customer. */
  codOtpCode: string | null;
  codOtpExpiresAt: string | null;
  createdAt: string;
  updatedAt: string;
  assignedAt: string | null;
  dispatchedAt: string | null;
  completedAt: string | null;
  address: {
    recipientName: string;
    phone: string | null;
    line1: string;
    line2: string | null;
    city: string;
    region: string;
    postalCode: string;
  };
  lines: {
    productName: string;
    variantLabel: string | null;
    sku: string;
    quantity: number;
  }[];
  attempts: {
    outcome: string;
    note: string | null;
    attemptedAt: string;
  }[];
};

export type OtpStatus = {
  sms: "NOT_SENT" | "PENDING" | "DELIVERED" | "FAILED" | "UNKNOWN";
  emailed: boolean;
};

export type DeliverySummary = {
  deliveryId: string;
  orderId: string;
  orderNumber: string;
  status: string;
  driverUserId: string | null;
  driverName: string | null;
  recipientName: string;
  phone: string | null;
  line1: string;
  city: string;
  paymentMethod: string | null;
  amountDueMinor: number | null;
  currency: string | null;
  updatedAt: string;
};

export type Tracking = {
  orderId: string;
  orderNumber: string;
  orderStatus: string;
  fulfilmentStatus: string | null;
  deliveryStatus: string | null;
  driverName: string | null;
  currentStep: string;
  address: {
    recipientName: string;
    line1: string;
    line2: string | null;
    city: string;
    region: string;
    postalCode: string;
  };
  timeline: { code: string; label: string; at: string | null; done: boolean }[];
};

export function startFulfilment(orderId: string) {
  return request<Fulfilment>(`/v1/admin/fulfilments/orders/${orderId}/start`, { method: "POST" });
}

export function listFulfilments(status?: string, limit = 200) {
  const params = new URLSearchParams({ limit: String(limit) });
  if (status) {
    params.set("status", status);
  }
  return request<FulfilmentSummary[]>(`/v1/admin/fulfilments?${params}`);
}

export function getFulfilment(fulfilmentId: string) {
  return request<Fulfilment>(`/v1/admin/fulfilments/${fulfilmentId}`);
}

export function pickFulfilmentLine(fulfilmentId: string, variantId: string) {
  return request<Fulfilment>(`/v1/admin/fulfilments/${fulfilmentId}/lines/${variantId}/pick`, { method: "POST" });
}

export function pickAllFulfilment(fulfilmentId: string) {
  return request<Fulfilment>(`/v1/admin/fulfilments/${fulfilmentId}/pick-all`, { method: "POST" });
}

export function packFulfilment(fulfilmentId: string) {
  return request<Fulfilment>(`/v1/admin/fulfilments/${fulfilmentId}/pack`, { method: "POST" });
}

export function readyFulfilment(fulfilmentId: string) {
  return request<Fulfilment>(`/v1/admin/fulfilments/${fulfilmentId}/ready`, { method: "POST" });
}

export function cancelFulfilment(fulfilmentId: string) {
  return request<Fulfilment>(`/v1/admin/fulfilments/${fulfilmentId}/cancel`, { method: "POST" });
}

export function createDelivery(fulfilmentId: string) {
  return request<Delivery>(`/v1/admin/deliveries/fulfilments/${fulfilmentId}`, { method: "POST" });
}

export function listDeliveries(status?: string, limit = 200, driverUserId?: string) {
  const params = new URLSearchParams({ limit: String(limit) });
  if (status) {
    params.set("status", status);
  }
  if (driverUserId) {
    params.set("driverUserId", driverUserId);
  }
  return request<DeliverySummary[]>(`/v1/admin/deliveries?${params}`);
}

export function listDeliveryDrivers() {
  return request<DeliveryDriver[]>("/v1/admin/deliveries/drivers");
}

export function getDelivery(deliveryId: string) {
  return request<Delivery>(`/v1/admin/deliveries/${deliveryId}`);
}

export function assignDelivery(deliveryId: string, driverUserId: string) {
  return request<Delivery>(`/v1/admin/deliveries/${deliveryId}/assign`, {
    method: "POST",
    body: JSON.stringify({ driverUserId }),
  });
}

export function dispatchDelivery(deliveryId: string) {
  return request<Delivery>(`/v1/admin/deliveries/${deliveryId}/dispatch`, { method: "POST" });
}

export function completeDelivery(deliveryId: string, otp?: string, cashCollected?: boolean) {
  return request<Delivery>(`/v1/admin/deliveries/${deliveryId}/complete`, {
    method: "POST",
    body: JSON.stringify({
      otp: otp || null,
      cashCollected: cashCollected === true,
    }),
  });
}

export function resendDeliveryOtp(deliveryId: string) {
  return request<Delivery>(`/v1/admin/deliveries/${deliveryId}/otp/resend`, { method: "POST" });
}

export function getDeliveryOtpStatus(deliveryId: string) {
  return request<OtpStatus>(`/v1/admin/deliveries/${deliveryId}/otp/status`);
}

export function issueStoreOtp(deliveryId: string) {
  return request<Delivery>(`/v1/admin/deliveries/${deliveryId}/otp/store-code`, { method: "POST" });
}

export function failDelivery(deliveryId: string, reason?: string) {
  return request<Delivery>(`/v1/admin/deliveries/${deliveryId}/fail`, {
    method: "POST",
    body: JSON.stringify({ reason: reason || null }),
  });
}

export function trackOrder(orderId: string) {
  return request<Tracking>(`/v1/tracking/orders/${orderId}`);
}

export type NotificationMessage = {
  notificationId: string;
  sourceEventId: string;
  eventType: string;
  templateCode: string;
  channel: string;
  recipient: string;
  subject: string;
  body: string;
  status: string;
  detail: string | null;
  orderId: string | null;
  orderNumber: string | null;
  createdAt: string;
  updatedAt: string;
};

export type NotificationChannelStatus = {
  mailEnabled: boolean;
  mailProvider: string;
  smsEnabled: boolean;
  smsProvider: string;
};

export function listAdminNotifications(limit = 50) {
  const query = new URLSearchParams({ limit: String(limit) }).toString();
  return request<NotificationMessage[]>(`/v1/admin/notifications?${query}`);
}

export function getNotificationChannels() {
  return request<NotificationChannelStatus>("/v1/admin/notifications/channels");
}

export type DashboardStats = {
  ordersPlacedToday: number;
  ordersDeliveredToday: number;
  salesTodayMinor: number;
  openCodDueCount: number;
  openCodDueMinor: number;
  codPendingReconcileCount: number;
  codPendingReconcileMinor: number;
  codDiscrepancyCount: number;
  currency: string;
};

export type DailySales = {
  day: string;
  orderCount: number;
  salesMinor: number;
  currency: string;
};

export type CodReportRow = {
  paymentId: string;
  orderId: string;
  orderNumber: string;
  status: string;
  amountDueMinor: number;
  amountCollectedMinor: number | null;
  reconcileOutcome: string | null;
  updatedAt: string;
};

export function getDashboard() {
  return request<DashboardStats>("/v1/admin/reporting/dashboard");
}

export function getSalesReport(days = 14) {
  const query = new URLSearchParams({ days: String(days) }).toString();
  return request<DailySales[]>(`/v1/admin/reporting/sales?${query}`);
}

export function getCodReport(limit = 50) {
  const query = new URLSearchParams({ limit: String(limit) }).toString();
  return request<CodReportRow[]>(`/v1/admin/reporting/cod?${query}`);
}

export type AuditEntry = {
  auditEntryId: string;
  sourceEventId: string;
  eventType: string;
  action: string;
  actorUserId: string | null;
  aggregateType: string;
  aggregateId: string;
  summary: string;
  occurredAt: string;
};

export type StaffUser = {
  userId: string;
  email: string;
  status: string;
  createdAt: string;
  roles: string[];
};

export type RoleInfo = {
  roleId: string;
  name: string;
};

export function listAuditEntries(action?: string, limit = 50) {
  const params = new URLSearchParams({ limit: String(limit) });
  if (action) {
    params.set("action", action);
  }
  return request<AuditEntry[]>(`/v1/admin/audit?${params}`);
}

export function listStaffUsers() {
  return request<StaffUser[]>("/v1/admin/staff");
}

export function listRoles() {
  return request<RoleInfo[]>("/v1/admin/staff/roles");
}

export function createStaffUser(email: string, password: string, roleName: string) {
  return request<StaffUser>("/v1/admin/staff", {
    method: "POST",
    body: JSON.stringify({ email, password, roleName }),
  });
}

export function assignStaffRole(userId: string, roleName: string) {
  return request<StaffUser>(`/v1/admin/staff/${userId}/roles`, {
    method: "POST",
    body: JSON.stringify({ roleName }),
  });
}

export function revokeStaffRole(userId: string, roleName: string) {
  return request<StaffUser>(`/v1/admin/staff/${userId}/roles/revoke`, {
    method: "POST",
    body: JSON.stringify({ roleName }),
  });
}

export type ImportRowResult = {
  rowNumber: number;
  sku: string | null;
  productName: string | null;
  status: "CREATED" | "UPDATED" | "FAILED" | string;
  message: string;
};

export type ImportResult = {
  totalRows: number;
  created: number;
  updated: number;
  failed: number;
  rows: ImportRowResult[];
};

export async function importCatalogueCsv(file: File, retried = false): Promise<ImportResult> {
  startProcess();
  try {
    const token = accessToken();
    const body = new FormData();
    body.append("file", file);
    const headers = new Headers();
    if (token) {
      headers.set("Authorization", `Bearer ${token}`);
    }
    const response = await fetch("/api/backend/v1/admin/catalogue/import", {
      method: "POST",
      headers,
      body,
    });
    if (!response.ok) {
      if (response.status === 401 && !retried) {
        const refreshed = await refreshSession();
        if (refreshed) {
          return importCatalogueCsv(file, true);
        }
        redirectAdminToLogin();
      }
      const errorBody = (await response.json().catch(() => ({}))) as { message?: string; code?: string };
      throw new ApiError(errorBody.message ?? "Import failed", response.status, errorBody.code);
    }
    return response.json() as Promise<ImportResult>;
  } finally {
    stopProcess();
  }
}
