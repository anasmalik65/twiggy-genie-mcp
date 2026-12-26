import type { User } from "../auth";
import { AppError, db, unwrap } from "../db";
import { assertSafe, HIGH_VALUE_LIMIT } from "../guardrails";
import { loadCart, viewCart } from "./cart";
import { getRestaurant, isOpen } from "./restaurants";

export async function previewOrder(u: User) {
  const { cart, lines, total } = await loadCart(u.id);
  if (!cart?.restaurant_id || !lines.length) throw new AppError("EMPTY_CART", "Cart is empty");
  assertSafe(lines.map((l) => l.dishes), u);
  if (!isOpen(await getRestaurant(cart.restaurant_id)))
    throw new AppError("RESTAURANT_CLOSED", "This restaurant is not taking orders", 409);
  const view = await viewCart(u);
  const address = u.address || `${u.city} (profile city)`;
  const row = unwrap(await db().from("confirmations").insert({
    user_id: u.id, restaurant_id: cart.restaurant_id, cart_version: cart.version, total, address,
    eta_minutes: view.eta_minutes,
    items: lines.map((l) => ({ dish_id: l.dishes.id, name: l.dishes.name, quantity: l.quantity, unit_price: l.dishes.price })),
  }).select("id, expires_at").single())!;
  return { confirmation_id: row.id as string, expires_at: row.expires_at as string, address, cart: view };
}

export async function placeOrder(u: User, confirmationId: string, confirmHighValue = false) {
  const c = unwrap(await db().from("confirmations").select().eq("id", confirmationId).eq("user_id", u.id)
    .is("used_at", null).gt("expires_at", new Date().toISOString()).maybeSingle());
  if (!c) throw new AppError("INVALID_CONFIRMATION", "Unknown, used or expired confirmation_id. Call preview_order again.", 409);
  const ids = (c.items as { dish_id: string }[]).map((i) => i.dish_id);
  assertSafe(unwrap(await db().from("dishes").select().in("id", ids))!, u);
  if (!isOpen(await getRestaurant(c.restaurant_id)))
    throw new AppError("RESTAURANT_CLOSED", "This restaurant is not taking orders", 409);
  if (c.total > HIGH_VALUE_LIMIT && !confirmHighValue)
    throw new AppError("HIGH_VALUE_CONFIRMATION_REQUIRED", `Total ₹${c.total} is above ₹${HIGH_VALUE_LIMIT}. Ask the user again, then set confirm_high_value.`, 409);

  const res = await db().rpc("place_order", {
    p_user: u.id, p_confirmation: confirmationId, p_confirm_high_value: confirmHighValue,
  });
  if (res.error) throw new AppError(res.error.message, "Order could not be placed. Preview again.", 409);
  return toOrder(res.data);
}

const FLOW = ["PLACED", "ACCEPTED", "PREPARING", "OUT_FOR_DELIVERY", "DELIVERED"] as const;
const SECONDS_PER_SIM_MINUTE = 5; // simulator speed

interface Row { id: string; status: string; total: number; eta_minutes: number; placed_at: string }

/** Status is derived from elapsed time, so no background worker is needed. */
function statusOf(o: Row) {
  if (o.status === "CANCELLED") return "CANCELLED";
  const m = (Date.now() - Date.parse(o.placed_at)) / 1000 / SECONDS_PER_SIM_MINUTE;
  const at = [0, 2, 4, o.eta_minutes * 0.6, o.eta_minutes];
  return FLOW[at.findLastIndex((t) => m >= t) === -1 ? 0 : at.findLastIndex((t) => m >= t)];
}

const toOrder = (o: Row) => ({
  order_id: o.id, status: statusOf(o) as string, total: o.total,
  eta_minutes: o.eta_minutes, placed_at: o.placed_at,
});

async function find(u: User, id: string) {
  const o = unwrap(await db().from("orders").select().eq("id", id).eq("user_id", u.id).maybeSingle()) as Row | null;
  if (!o) throw new AppError("NOT_FOUND", "No such order", 404);
  return o;
}

export async function trackOrder(u: User, id: string) {
  const o = await find(u, id);
  const status = statusOf(o);
  if (status !== o.status)
    unwrap(await db().from("orders").update({ status }).eq("id", id).neq("status", "CANCELLED"));
  return toOrder({ ...o, status });
}

export async function cancelOrder(u: User, id: string) {
  const o = await find(u, id);
  if (!["PLACED", "ACCEPTED"].includes(statusOf(o)))
    throw new AppError("CANNOT_CANCEL", `Order is ${statusOf(o)}`, 409);
  unwrap(await db().from("orders").update({ status: "CANCELLED", cancelled_at: new Date().toISOString() }).eq("id", id));
  return toOrder({ ...o, status: "CANCELLED" });
}
