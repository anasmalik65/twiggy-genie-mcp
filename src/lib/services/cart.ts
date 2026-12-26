import type { User } from "../auth";
import { AppError, db, unwrap } from "../db";
import { assertSafe, HIGH_VALUE_LIMIT, untrusted } from "../guardrails";
import { eta, getRestaurant, isOpen, type Dish } from "./restaurants";

export async function loadCart(userId: string) {
  // version is read before items, so a concurrent change makes the preview stale
  const cart = unwrap(await db().from("carts").select().eq("user_id", userId).maybeSingle()) as
    { restaurant_id: string | null; version: number } | null;
  const lines = (unwrap(await db().from("cart_items").select("quantity, dishes(*)")
    .eq("user_id", userId).order("dish_id")) ?? []) as unknown as { quantity: number; dishes: Dish }[];
  return { cart, lines, total: lines.reduce((s, l) => s + l.quantity * l.dishes.price, 0) };
}

export async function viewCart(u: User) {
  const { cart, lines, total } = await loadCart(u.id);
  const r = lines.length && cart?.restaurant_id ? await getRestaurant(cart.restaurant_id) : null;
  return {
    restaurant_id: r?.id ?? null,
    items: lines.map((l) => ({
      dish_id: l.dishes.id, name: untrusted(l.dishes.name), quantity: l.quantity,
      unit_price: l.dishes.price, line_total: l.quantity * l.dishes.price,
    })),
    total,
    eta_minutes: r ? eta(u, r, Math.max(...lines.map((l) => l.dishes.prep_minutes))) : null,
    over_budget: total > u.budget,
    requires_high_value_confirmation: total > HIGH_VALUE_LIMIT,
  };
}

export interface AddInput { dish_id: string; quantity: number; mode?: "add" | "set"; replace_cart?: boolean }

export async function addToCart(u: User, i: AddInput) {
  const mode = i.mode ?? "add";
  const dish = unwrap(await db().from("dishes").select().eq("id", i.dish_id).maybeSingle()) as Dish | null;
  if (!dish) throw new AppError("NOT_FOUND", `No dish ${i.dish_id}`, 404);
  const { cart, lines } = await loadCart(u.id);
  const current = lines.find((l) => l.dishes.id === dish.id)?.quantity ?? 0;
  const quantity = mode === "set" ? i.quantity : current + i.quantity;

  if (quantity === 0) {
    unwrap(await db().from("cart_items").delete().eq("user_id", u.id).eq("dish_id", dish.id));
    return viewCart(u);
  }
  if (quantity > 50) throw new AppError("QUANTITY_LIMIT", "Maximum 50 of one dish");
  assertSafe([dish], u);
  if (!isOpen(await getRestaurant(dish.restaurant_id)))
    throw new AppError("RESTAURANT_CLOSED", "This restaurant is not taking orders", 409);

  const other = lines.length > 0 && cart?.restaurant_id !== dish.restaurant_id;
  if (other && !i.replace_cart)
    throw new AppError("CART_RESTAURANT_CONFLICT", "Cart has another restaurant's items. Ask the user, then retry with replace_cart=true.", 409);
  unwrap(await db().from("carts").upsert({ user_id: u.id, restaurant_id: dish.restaurant_id }));
  if (other) unwrap(await db().from("cart_items").delete().eq("user_id", u.id));
  unwrap(await db().from("cart_items").upsert({ user_id: u.id, dish_id: dish.id, quantity }));
  return viewCart(u);
}
