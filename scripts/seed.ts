import dishes from "../data/dishes.json";
import restaurants from "../data/restaurants.json";
import { createUser } from "../src/lib/auth";
import { db, unwrap } from "../src/lib/db";

async function upsert(table: string, rows: object[]) {
  for (let i = 0; i < rows.length; i += 500)
    unwrap(await db().from(table).upsert(rows.slice(i, i + 500)));
  console.log(`${table}: ${rows.length}`);
}

await upsert("restaurants", restaurants);
await upsert("dishes", dishes);

const demo = [
  ["veg@twiggy.test", { diet: "veg", allergens: ["peanut"], city: "Bengaluru", budget: 500 }],
  ["nonveg@twiggy.test", { diet: "nonveg", allergens: [], city: "Mumbai", budget: 800 }],
] as const;
for (const [email, profile] of demo) {
  try { await createUser(profile, email, "twiggy-demo-123"); console.log(`demo user ${email}`); }
  catch (e) { if ((e as { code?: string }).code !== "EMAIL_TAKEN") throw e; }
}
