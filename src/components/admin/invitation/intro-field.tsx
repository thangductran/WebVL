"use client";

import { INTRO_LIMITS, INTRO_STYLES, type ZlIntro, type ZlIntroStyle } from "@/lib/zl/overrides";

const STYLE_LABELS: Record<ZlIntroStyle, string> = { classic: "Cổ điển (nền tối)", light: "Nhẹ nhàng (nền sáng)", photo: "Ảnh bìa album" };

const input =
  "mt-1 block w-full rounded-lg border border-line bg-card px-3 py-2 text-[15px] leading-snug outline-none transition-colors focus:border-gold";

/** Màn chào trước thiệp (mọi mẫu): "Trân trọng kính mời <tên khách>" – khung xem trước hiện lại mỗi lần sửa */
export function IntroField({ value, onChange }: { value: ZlIntro; onChange: (intro: ZlIntro) => void }) {
  const set = <K extends keyof ZlIntro>(key: K, v: ZlIntro[K]) => onChange({ ...value, [key]: v });
  const text = (key: keyof typeof INTRO_LIMITS, label: string, hint?: string) => (
    <label className="block">
      <span className="label text-muted">{label}</span>
      {hint && <span className="mt-1 block text-sm text-muted">{hint}</span>}
      <input value={value[key]} maxLength={INTRO_LIMITS[key]} onChange={(e) => set(key, e.target.value)} className={input} />
    </label>
  );
  return (
    <section className="space-y-4 rounded-xl border border-line p-4">
      <h3 className="label">Màn chào</h3>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={value.enabled} onChange={(e) => set("enabled", e.target.checked)} />
        Hiện màn chào “{value.title || "Trân trọng kính mời"} …” trước khi mở thiệp
      </label>
      {value.enabled && (
        <>
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Kiểu màn chào">
            {INTRO_STYLES.map((style) => (
              <button
                key={style}
                type="button"
                role="radio"
                aria-checked={value.style === style}
                onClick={() => set("style", style)}
                className="cursor-pointer rounded-full border border-line px-3 py-1.5 text-sm transition-colors hover:border-gold aria-checked:border-gold aria-checked:bg-gold/10"
              >
                {STYLE_LABELS[style]}
              </button>
            ))}
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {text("title", "Dòng mời")}
            {text("guest", "Tên khách mặc định", "Link mời riêng (tab Chia sẻ) tự thay bằng tên từng khách.")}
          </div>
          {text("message", "Lời nhắn")}
          {text("button", "Chữ trên nút")}
        </>
      )}
    </section>
  );
}
