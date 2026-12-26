"use client";
import { useEffect, useState } from "react";

interface Cart {
  items: { dish_id: string; name: string; quantity: number; unit_price: number; line_total: number }[];
  total: number; eta_minutes: number | null; over_budget: boolean;
}
interface Props { refresh: string; confirm?: { high: boolean; answer: (approved: boolean) => void } }

// downward sawtooth for the torn receipt edge
const teeth = {
  height: 10,
  background: "linear-gradient(135deg,#FFC928 50%,transparent 50%) 0 0/10px 10px, linear-gradient(225deg,#FFC928 50%,transparent 50%) 0 0/10px 10px",
};

export default function CartPanel({ refresh, confirm }: Props) {
  const [cart, setCart] = useState<Cart | null>(null);
  useEffect(() => {
    fetch("/api/cart").then(async (r) => {
      if (r.status === 401) location.href = "/login";
      else if (r.ok) setCart(await r.json());
    });
  }, [refresh]);

  return (
    <div className="shrink-0 drop-shadow-md">
      <div className="rounded-t-2xl bg-[#FFC928] p-4 text-slate-900">
        <h2 className="border-b-2 border-dashed border-black/30 pb-3 text-center text-2xl font-black">Your bill</h2>
        {!cart?.items.length ? <p className="py-6 text-center font-medium">Your cart is empty</p> : (
          <>
            <ul className="space-y-3 py-3">
              {cart.items.map((i) => (
                <li key={i.dish_id} className="flex justify-between gap-3">
                  <span className="font-semibold">
                    {i.name.replace(/<\/?untrusted>/g, "")}
                    <span className="block text-xs font-normal">{i.quantity} × ₹{i.unit_price}</span>
                  </span>
                  <span className="font-mono font-bold">₹{i.line_total}</span>
                </li>
              ))}
            </ul>
            <p className="flex justify-between border-t-2 border-dashed border-black/30 pt-3 text-xl font-black">
              <span>Total</span><span>₹{cart.total}</span>
            </p>
            <p className="text-sm font-medium">🛵 Arrives in about {cart.eta_minutes} min</p>
            {cart.over_budget && <p className="mt-2 rounded-lg bg-white px-3 py-1 text-sm font-semibold text-red-700">Over your budget</p>}
          </>
        )}
        {confirm && (
          <div className="mt-3 space-y-2">
            {confirm.high && <p className="rounded-lg bg-white px-3 py-1 text-sm font-semibold text-red-700">Above ₹2,000. Please re-confirm.</p>}
            <button className="w-full rounded-full bg-[#0E4D37] py-3 text-lg font-black text-white shadow-md hover:bg-[#0a3b2a]" onClick={() => confirm.answer(true)}>Confirm Order</button>
            <button className="w-full text-sm font-semibold underline" onClick={() => confirm.answer(false)}>Cancel</button>
          </div>
        )}
      </div>
      <div aria-hidden style={teeth} />
    </div>
  );
}
