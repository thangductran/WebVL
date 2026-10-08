"use client";

import { useActionState, useRef, useState } from "react";
import { submitWish, type WishState } from "@/app/actions/invitation";
import type { WishView } from "@/lib/invitation";
import { Burst } from "./effects";
import { Honeypot, invButton, invInput } from "./rsvp-form";

/** dd/mm/yyyy theo giờ Việt Nam – tự tính để server và trình duyệt ra cùng kết quả */
function vnDate(iso: string) {
  const d = new Date(new Date(iso).getTime() + 7 * 36e5);
  return `${String(d.getUTCDate()).padStart(2, "0")}/${String(d.getUTCMonth() + 1).padStart(2, "0")}/${d.getUTCFullYear()}`;
}

export function WishBook({ slug, initial, preview }: { slug: string; initial: WishView[]; preview: boolean }) {
  const [wishes, setWishes] = useState(initial);
  const formRef = useRef<HTMLFormElement>(null);
  const [state, formAction, pending] = useActionState(async (prev: WishState, form: FormData) => {
    const result = await submitWish(slug, prev, form);
    if (result?.wish) {
      setWishes((w) => [result.wish!, ...w]);
      formRef.current?.reset();
    }
    return result;
  }, null);

  return (
    <div className="space-y-6">
      <form
        ref={formRef}
        action={preview ? undefined : formAction}
        onSubmit={preview ? (e) => e.preventDefault() : undefined}
        className="relative space-y-3 rounded-2xl bg-inv-surface p-6 ring-1 ring-inv-accent/15"
      >
        <Honeypot />
        <input name="name" required maxLength={60} placeholder="Tên của bạn *" className={invInput} />
        <textarea name="message" required rows={3} maxLength={500} placeholder="Gửi lời chúc đến cô dâu chú rể *" className={invInput} />
        {state?.error && (
          <p role="alert" className="text-sm text-red-700">
            {state.error}
          </p>
        )}
        {state?.wish && (
          <p className="text-sm text-inv-accent">
            <Burst key={state.wish.id} />
            Cảm ơn lời chúc của bạn!
          </p>
        )}
        <button type="submit" disabled={pending} className={invButton}>
          {preview ? "Gửi lời chúc (xem trước)" : pending ? "Đang gửi…" : "Gửi lời chúc"}
        </button>
      </form>

      {wishes.length > 0 && (
        <ul className="max-h-[440px] space-y-3 overflow-y-auto pr-1">
          {wishes.map((w) => (
            <li key={w.id} className="rounded-2xl bg-inv-surface/70 p-5 ring-1 ring-inv-accent/10">
              <div className="flex items-baseline justify-between gap-3">
                <p className="font-display text-xl">{w.name}</p>
                <p className="text-xs text-inv-muted tabular-nums">{vnDate(w.createdAt)}</p>
              </div>
              <p className="mt-2 text-sm leading-relaxed whitespace-pre-line text-inv-ink/85">{w.message}</p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
