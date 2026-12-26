import type { User } from "../auth";
import { AppError, db, unwrap } from "../db";
import { untrusted, violations } from "../guardrails";

export interface Restaurant {
  id: string; name: string; city: string; cuisine: string; description: string;
  lat: number; lng: number; rating: number; open_hours: string; is_open: boolean;
}
export interface Dish {
  id: string; restaurant_id: string; name: string; veg_type: string; jain_friendly: boolean;
  spice_level: number; allergens: string[]; price: number; prep_minutes: number; rating: number;
}

const CENTRES: Record<string, [number, number]> = {
  Bengaluru: [12.9716, 77.5946], Mumbai: [19.076, 72.8777], Delhi: [28.6139, 77.209],
  Hyderabad: [17.385, 78.4867], Chennai: [13.0827, 80.2707], Pune: [18.5204, 73.8567],
};

/** prep time + straight-line distance at 20 km/h */
export function eta(u: User, r: Restaurant, prep: number) {
  const [lat, lng] = u.lat != null && u.lng != null ? [u.lat, u.lng] : CENTRES[u.city] ?? [r.lat, r.lng];
  const rad = Math.PI / 180;
  const h = Math.sin(((r.lat - lat) * rad) / 2) ** 2 +
    Math.cos(lat * rad) * Math.cos(r.lat * rad) * Math.sin(((r.lng - lng) * rad) / 2) ** 2;
  return Math.round(prep + 12742 * Math.asin(Math.sqrt(h)) * 3);
}

export function isOpen(r: Restaurant) {
  if (!r.is_open) return false;
  if (process.env.ENFORCE_OPEN_HOURS !== "true") return true;
  const now = new Date().toLocaleTimeString("en-GB", { timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit" });
  const [from, to] = r.open_hours.split("-");
  return from <= to ? now >= from && now < to : now >= from || now < to;
}

export async function getRestaurant(id: string) {
  const r = unwrap(await db().from("restaurants").select().eq("id", id).maybeSingle()) as Restaurant | null;
  if (!r) throw new AppError("NOT_FOUND", `No restaurant ${id}`, 404);
  return r;
}

export const publicDish = (d: Dish) => ({
  dish_id: d.id, name: untrusted(d.name), price: d.price, veg_type: d.veg_type,
  spice_level: d.spice_level, allergens: d.allergens, rating: d.rating,
});

export interface SearchFilters {
  query?: string; cuisine?: string; veg_only?: boolean; max_price?: number; min_rating?: number;
  max_eta?: number; min_spice?: number; max_spice?: number; limit?: number;
}

export async function searchRestaurants(u: User, f: SearchFilters) {
  let q = db().from("restaurants").select("*, dishes(*)").eq("city", u.city);
  if (f.cuisine) q = q.ilike("cuisine", f.cuisine);
  if (f.min_rating) q = q.gte("rating", f.min_rating);
  const rows = unwrap(await q) as (Restaurant & { dishes: Dish[] })[];
  const text = f.query?.toLowerCase();

  return rows.filter(isOpen).flatMap((r) => {
    const matched = r.dishes.filter((d) =>
      !violations(d, u).length &&
      (!f.veg_only || d.veg_type === "veg") &&
      (!text || `${d.name} ${r.name}`.toLowerCase().includes(text)) &&
      (!f.max_price || d.price <= f.max_price) &&
      (f.min_spice == null || d.spice_level >= f.min_spice) &&
      (f.max_spice == null || d.spice_level <= f.max_spice) &&
      (!f.max_eta || eta(u, r, d.prep_minutes) <= f.max_eta));
    if (!matched.length) return [];
    matched.sort((a, b) => b.rating - a.rating);
    return [{
      restaurant_id: r.id, name: untrusted(r.name), cuisine: r.cuisine,
      description: untrusted(r.description), rating: r.rating,
      eta_minutes: eta(u, r, Math.min(...matched.map((d) => d.prep_minutes))),
      matched_dishes: matched.slice(0, 3).map(publicDish),
    }];
  }).sort((a, b) => b.rating - a.rating).slice(0, f.limit ?? 5);
}

/** Only returns dishes that are safe for this user. */
export async function getMenu(u: User, id: string) {
  const r = await getRestaurant(id);
  const dishes = unwrap(await db().from("dishes").select().eq("restaurant_id", id).order("id")) as Dish[];
  const safe = dishes.filter((d) => !violations(d, u).length);
  return {
    restaurant_id: r.id, name: untrusted(r.name), is_open: isOpen(r),
    dishes: safe.map(publicDish), hidden_unsafe_count: dishes.length - safe.length,
  };
}
