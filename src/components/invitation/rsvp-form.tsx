"use client";

import { useActionState, useMemo, useState } from "react";
import { submitRsvp } from "@/app/actions/invitation";
import { Burst } from "./effects";

export const invInput =
  "w-full rounded-xl border border-inv-ink/15 bg-inv-surface px-4 py-3 text-base text-inv-ink outline-none transition-colors placeholder:text-inv-muted/70 focus:border-inv-accent";
export const invButton =
  "label inline-flex w-full items-center justify-center rounded-full bg-inv-accent px-6 py-4 text-inv-surface transition-opacity hover:opacity-90 disabled:cursor-wait disabled:opacity-60";

/** Ô ẩn chống bot – người thật không thấy */
export function Honeypot() {
  return <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden className="hidden" />;
}

export function RsvpForm({ slug, preview }: { slug: string; preview: boolean }) {
  const action = useMemo(() => submitRsvp.bind(null, slug), [slug]);
  const [state, formAction, pending] = useActionState(action, null);
  const [attending, setAttending] = useState<"yes" | "no">("yes");

  if (state?.ok) {
    return (
      <p className="relative rounded-2xl bg-inv-surface p-8 text-center font-display text-2xl italic text-inv-accent ring-1 ring-inv-accent/15">
        <Burst />
        Cảm ơn bạn đã xác nhận!
      </p>
    );
  }

  return (
    <form
      action={preview ? undefined : formAction}
      onSubmit={preview ? (e) => e.preventDefault() : undefined}
      className="space-y-4 rounded-2xl bg-inv-surface p-6 ring-1 ring-inv-accent/15"
    >
      <Honeypot />
      <input name="name" required maxLength={80} placeholder="Tên của bạn *" className={invInput} />
      <input name="phone" type="tel" maxLength={20} placeholder="Số điện thoại (tuỳ chọn)" className={invInput} />

      <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Bạn có tham dự không?">
        {(
          [
            ["yes", "Sẽ tham dự"],
            ["no", "Rất tiếc, không thể"],
          ] as const
        ).map(([value, label]) => (
          <label
            key={value}
            className={`cursor-pointer rounded-xl border px-3 py-3 text-center text-sm transition-colors ${
              attending === value ? "border-inv-accent bg-inv-accent text-inv-surface" : "border-inv-ink/15 text-inv-ink"
            }`}
          >
            <input
              type="radio"
              name="attending"
              value={value}
              checked={attending === value}
              onChange={() => setAttending(value)}
              className="sr-only"
            />
            {label}
          </label>
        ))}
      </div>

      {attending === "yes" && (
        <div className="grid grid-cols-2 gap-2">
          <select name="guests" defaultValue="1" aria-label="Số người tham dự" className={invInput}>
            {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
              <option key={n} value={n}>
                {n} người
              </option>
            ))}
          </select>
          <select name="side" defaultValue="" aria-label="Bạn là khách của" className={invInput}>
            <option value="">Khách của…</option>
            <option value="groom">Nhà trai</option>
            <option value="bride">Nhà gái</option>
          </select>
        </div>
      )}

      <textarea name="note" rows={2} maxLength={300} placeholder="Ghi chú (tuỳ chọn)" className={invInput} />

      {state?.error && (
        <p role="alert" className="text-sm text-red-700">
          {state.error}
        </p>
      )}
      <button type="submit" disabled={pending} className={invButton}>
        {preview ? "Gửi xác nhận (xem trước)" : pending ? "Đang gửi…" : "Gửi xác nhận"}
      </button>
    </form>
  );
}
