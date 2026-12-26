"use client";
import { useEffect, useState } from "react";

interface Cart {
  items: { dish_id: string; name: string; quantity: number; line_total: number }[];
  total: number; eta_minutes: number | null; over_budget: boolean;
}

export default function CartPanel({ refresh }: { refresh: string }) {
  const [cart, setCart] = useState<Cart | null>(null);
  useEffect(() => {
    fetch("/api/cart").then(async (r) => {
      if (r.status === 401) location.href = "/login";
      else if (r.ok) setCart(await r.json());
    });
  }, [refresh]);

  return (
    <div className="rounded-xl border p-3">
      <h2 className="font-semibold">Cart</h2>
      {!cart?.items.length ? <p className="text-sm opacity-60">Empty</p> : (
        <>
          {cart.items.map((i) => (
            <p key={i.dish_id} className="flex justify-between text-sm">
              <span>{i.quantity} × {i.name.replace(/<\/?untrusted>/g, "")}</span><span>₹{i.line_total}</span>
            </p>
          ))}
          <p className="mt-2 flex justify-between border-t pt-2 font-semibold"><span>Total</span><span>₹{cart.total}</span></p>
          <p className="text-sm">ETA {cart.eta_minutes} min{cart.over_budget && " · over your budget"}</p>
        </>
      )}
    </div>
  );
}
