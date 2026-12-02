"use client";

import { useEffect, useState } from "react";
import {
  DEEP_FAMILIES,
  emptyEvent,
  getTemplate,
  HERO_STYLES,
  MAX_EVENTS,
  NAME_STYLES,
  OPENINGS,
  PARTICLE_STYLES,
  templateGroups,
  type InvitationContent,
  type InvitationEffects,
  type InvitationEvent,
} from "@/lib/invitation";
import { isZlTemplate, ZL_PREFIX } from "@/lib/zl/overrides";

export type ZlTemplateOption = { id: string; name: string; engine: string };

type Props = {
  value: InvitationContent;
  onChange: (next: InvitationContent) => void;
  /** Thiệp mẫu ZenLove: chọn mẫu trong danh sách này; chữ/ảnh sửa trên thiệp nên ẩn hiệu ứng, gia đình, lời mời */
  zlTemplates?: ZlTemplateOption[];
  /** Mẫu ZenLove đã lưu dùng những gì: tên các sự kiện (theo tiêu đề khối trên thiệp), số sự kiện, có mục nhà trai/nhà gái không */
  zlInfo?: ZlFormInfo;
};

export type ZlFormInfo = { eventTitles: (string | null)[]; eventCount: number; usesFamily: boolean };

/** "LỄ THÀNH HÔN ĐƯỢC CỬ HÀNH" → "Lễ thành hôn được cử hành" */
const sentence = (text: string) => {
  const t = text.toLocaleLowerCase("vi");
  return t.charAt(0).toLocaleUpperCase("vi") + t.slice(1);
};

const input =
  "mt-2 block w-full rounded-lg border border-line bg-card px-3 py-2.5 text-[15px] outline-none transition-colors focus:border-gold";
const label = "label text-muted";

function Field({ title, children, className = "" }: { title: string; children: React.ReactNode; className?: string }) {
  return (
    <label className={`block ${className}`}>
      <span className={label}>{title}</span>
      {children}
    </label>
  );
}

/** Nhóm lựa chọn dạng "viên thuốc"; mục đang chọn nổi bật */
function Choice<T extends string>({
  title,
  options,
  value,
  onChange,
}: {
  title: string;
  options: readonly { id: T; name: string; description?: string }[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <div>
      <p className="label text-muted">{title}</p>
      <div className="mt-2.5 flex flex-wrap gap-2" role="radiogroup" aria-label={title}>
        {options.map((o) => {
          const active = o.id === value;
          return (
            <button
              key={o.id}
              type="button"
              role="radio"
              aria-checked={active}
              title={o.description}
              onClick={() => onChange(o.id)}
              className={`adm-lift cursor-pointer rounded-full border px-4 py-2 text-sm transition-colors ${
                active ? "border-gold bg-gold text-paper" : "border-line bg-card hover:border-gold/60"
              }`}
            >
              {o.name}
            </button>
          );
        })}
      </div>
      {options.find((o) => o.id === value)?.description && (
        <p key={value} className="adm-in mt-2 text-xs text-muted">
          {options.find((o) => o.id === value)?.description}
        </p>
      )}
    </div>
  );
}

function EffectsPicker({ value, onChange }: { value: InvitationEffects; onChange: (v: InvitationEffects) => void }) {
  return (
    <section className="space-y-6 rounded-xl border border-line bg-card p-5">
      <h3 className={label}>Hiệu ứng chuyển động</h3>
      <Choice title="Kiểu mở thiệp" options={OPENINGS} value={value.opening} onChange={(opening) => onChange({ ...value, opening })} />
      <Choice title="Hiệu ứng rơi" options={PARTICLE_STYLES} value={value.particle} onChange={(particle) => onChange({ ...value, particle })} />
      <Choice title="Ảnh đầu thiệp" options={HERO_STYLES} value={value.hero} onChange={(hero) => onChange({ ...value, hero })} />
      <Choice title="Chữ tên cô dâu chú rể" options={NAME_STYLES} value={value.names} onChange={(names) => onChange({ ...value, names })} />
    </section>
  );
}

function ZlTemplatePicker({ value, templates, onChange }: { value: string; templates: ZlTemplateOption[]; onChange: (v: string) => void }) {
  return (
    <section className="space-y-3">
      <label className="block">
        <span className={label}>Mẫu thiệp ZenLove</span>
        <select value={value} onChange={(e) => onChange(e.target.value)} className={input}>
          {!templates.some((t) => `${ZL_PREFIX}${t.id}` === value) && <option value={value}>{value} (chưa nhập trên máy chủ)</option>}
          {templates.map((t) => (
            <option key={t.id} value={`${ZL_PREFIX}${t.id}`}>
              {t.name} · {t.engine === "CANVAS" ? "thiết kế tự do" : "bố cục khối"}
            </option>
          ))}
        </select>
      </label>
      <p className="text-xs leading-relaxed text-muted">
        Đổi mẫu sẽ bỏ chữ/ảnh đã sửa trên thiệp. Xem toàn bộ mẫu ở{" "}
        <a href="/admin/thiep/zenlove" target="_blank" className="text-gold underline-offset-2 hover:underline">
          thư viện mẫu ZenLove
        </a>
        .
      </p>
      <p className="rounded-lg bg-surface px-3 py-2 text-xs leading-relaxed text-muted">
        Tên, nhà trai/nhà gái, ngày giờ, âm lịch (để trống = tự tính), địa điểm bên dưới tự điền vào thiệp – khung xem trước đổi ngay
        khi gõ. Ảnh trong tab “Ảnh &amp; nhạc” thay ảnh mẫu (ảnh Cover trước). Chữ khác của mẫu sửa bằng cách bấm vào thiệp hoặc ở tab
        “Chữ trên thiệp”.
      </p>
    </section>
  );
}

type Suggestion = { label: string; lat: number; lng: number };

/** "Số 1, Phường A, Quận B, Hà Nội, 100000, Việt Nam" → bỏ mã bưu chính và tên nước ở cuối */
function shortenAddress(name: string) {
  const parts = name.split(",").map((p) => p.trim()).filter(Boolean);
  while (parts.length > 1 && /^(việt nam|vietnam|\d{5,6})$/i.test(parts[parts.length - 1])) parts.pop();
  return parts.join(", ").slice(0, 200);
}

const round6 = (n: number) => Math.round(n * 1e6) / 1e6;

/** Địa chỉ + gợi ý OpenStreetMap (Nominatim, gọi từ trình duyệt) + bản đồ xem trước */
function AddressField({ event: e, onChange }: { event: InvitationEvent; onChange: (patch: Partial<InvitationEvent>) => void }) {
  // Tìm khi bấm "Tìm vị trí" (Nominatim không cho tự gợi ý theo từng phím gõ); n đổi mỗi lần bấm
  const [query, setQuery] = useState<{ q: string; n: number } | null>(null);
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [status, setStatus] = useState<"idle" | "loading" | "error" | "empty">("idle");
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const q = query?.q.trim() ?? "";
    if (q.length < 4) {
      setSuggestions([]);
      setStatus("idle");
      return;
    }
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setStatus("loading");
      try {
        const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=0&limit=5&countrycodes=vn&accept-language=vi&q=${encodeURIComponent(q)}`;
        const res = await fetch(url, { signal: controller.signal, headers: { Accept: "application/json" } });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data: unknown = await res.json();
        const list: Suggestion[] = [];
        for (const item of Array.isArray(data) ? data : []) {
          const r = (item ?? {}) as Record<string, unknown>;
          const lat = Number(r.lat);
          const lng = Number(r.lon);
          if (typeof r.display_name !== "string" || !Number.isFinite(lat) || !Number.isFinite(lng)) continue;
          if (Math.abs(lat) > 90 || Math.abs(lng) > 180) continue;
          list.push({ label: shortenAddress(r.display_name), lat: round6(lat), lng: round6(lng) });
        }
        setSuggestions(list);
        setStatus(list.length ? "idle" : "empty");
        setOpen(true);
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") return;
        setSuggestions([]);
        setStatus("error");
      }
    }, 0);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query]);
  const search = () => {
    setOpen(true);
    setQuery((prev) => ({ q: [e.address, e.address.trim() ? "" : e.venue].join(" ").trim(), n: (prev?.n ?? 0) + 1 }));
  };

  // Bản đồ xem trước cập nhật sau khi ngừng gõ
  const hasCoords = typeof e.lat === "number" && typeof e.lng === "number";
  const mapQ = hasCoords ? `${e.lat},${e.lng}` : [e.venue, e.address].map((v) => v.trim()).filter(Boolean).join(", ");
  const [previewQ, setPreviewQ] = useState(mapQ);
  useEffect(() => {
    const timer = setTimeout(() => setPreviewQ(mapQ), 500);
    return () => clearTimeout(timer);
  }, [mapQ]);

  const pick = (s: Suggestion) => {
    onChange({ address: s.label, lat: s.lat, lng: s.lng });
    setSuggestions([]);
    setOpen(false);
  };

  return (
    <div className="sm:col-span-6">
      <div className="relative">
        <Field title="Địa chỉ">
          <textarea
            rows={2}
            maxLength={200}
            value={e.address}
            placeholder="Gõ địa chỉ để chọn gợi ý trên bản đồ"
            onFocus={() => setOpen(true)}
            onBlur={() => setTimeout(() => setOpen(false), 150)}
            onChange={(ev) => {
              // Sửa tay thì toạ độ cũ không còn khớp
              onChange({ address: ev.target.value, lat: undefined, lng: undefined });
              setSuggestions([]);
              setStatus("idle");
            }}
            onKeyDown={(ev) => {
              if (ev.key === "Enter" && !ev.shiftKey) {
                ev.preventDefault();
                search();
              }
            }}
            className={input}
          />
        </Field>
        {open && (suggestions.length > 0 || status !== "idle") && (
          <ul className="absolute inset-x-0 z-10 mt-1 max-h-64 overflow-auto rounded-lg border border-line bg-card text-sm shadow-soft">
            {status === "loading" && <li className="px-3 py-2 text-muted">Đang tìm…</li>}
            {status === "error" && <li className="px-3 py-2 text-muted">Không tải được gợi ý, bạn vẫn có thể nhập tay.</li>}
            {status === "empty" && <li className="px-3 py-2 text-muted">Không thấy địa chỉ này – thử ghi rõ phường/xã, quận/huyện, tỉnh.</li>}
            {suggestions.map((s) => (
              <li key={`${s.lat},${s.lng},${s.label}`}>
                <button type="button" onMouseDown={(ev) => ev.preventDefault()} onClick={() => pick(s)} className="block w-full cursor-pointer px-3 py-2 text-left hover:bg-surface">
                  {s.label}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-3">
        <button
          type="button"
          // Giữ focus ở ô địa chỉ: blur sẽ đóng danh sách gợi ý vừa mở
          onMouseDown={(ev) => ev.preventDefault()}
          onClick={search}
          disabled={(e.address.trim() || e.venue.trim()).length < 4 || status === "loading"}
          className="label cursor-pointer rounded-full border border-line px-3.5 py-2 transition-colors hover:border-gold hover:text-gold disabled:cursor-default disabled:opacity-50"
        >
          {status === "loading" ? "Đang tìm…" : "Tìm vị trí"}
        </button>
        <span className="text-xs text-muted">Bản đồ dưới tự theo địa chỉ đầy đủ; bấm Tìm vị trí (hoặc Enter) để chọn đúng điểm và ghim.</span>
      </div>
      {hasCoords && <p className="mt-1 text-xs text-muted">Đã ghim vị trí theo gợi ý ({e.lat}, {e.lng}). Sửa địa chỉ sẽ bỏ ghim.</p>}
      {previewQ && (
        <div className="mt-3">
          <iframe
            title="Xem trước bản đồ"
            src={`https://maps.google.com/maps?q=${encodeURIComponent(previewQ)}&z=16&output=embed`}
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
            className="pointer-events-none h-45 w-full rounded-lg border border-line"
          />
          <a
            href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(previewQ)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="label mt-1 inline-block text-gold hover:text-ink"
          >
            Mở Google Maps
          </a>
        </div>
      )}
    </div>
  );
}

export function ContentForm({ value, onChange, zlTemplates, zlInfo }: Props) {
  const set = <K extends keyof InvitationContent>(key: K, v: InvitationContent[K]) => onChange({ ...value, [key]: v });
  const setEvent = (i: number, patch: Partial<InvitationEvent>) =>
    set("events", value.events.map((e, j) => (j === i ? { ...e, ...patch } : e)));
  const theme = getTemplate(value.template);
  const zl = isZlTemplate(value.template);
  // Thông tin chỉ đúng với mẫu đã lưu (đổi mẫu chưa lưu thì chưa biết mẫu mới dùng gì)
  const info = zl ? zlInfo : undefined;
  const showFamily = !info || info.usesFamily;
  const eventPlace = (i: number) =>
    !info ? null : i >= info.eventCount ? "Mẫu này không có chỗ hiện sự kiện này" : info.eventTitles[i] ? `Hiện ở khối “${sentence(info.eventTitles[i]!)}”` : i === 0 ? "Hiện ở ảnh bìa, lịch, đếm ngược" : null;

  return (
    <div className="space-y-10">
      {zl && <ZlTemplatePicker value={value.template} templates={zlTemplates ?? []} onChange={(template) => set("template", template)} />}
      {!zl && (
        <section>
          <h3 className={label}>
            Mẫu thiệp · <span className="text-ink">{theme.group} – {theme.name}</span>
          </h3>
          {/* Mỗi phong cách một thẻ; các ô màu bên trong là bản màu của phong cách đó */}
          <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {templateGroups().map(({ group, items }) => {
              const active = items.some((t) => t.id === value.template);
              return (
                <div
                  key={group}
                  className={`adm-lift rounded-xl border p-4 ${active ? "border-gold bg-card shadow-soft" : "border-line"}`}
                >
                  <p className="font-display text-xl">{group}</p>
                  <p className="mt-1 text-xs leading-relaxed text-muted">{items[0].description}</p>
                  <div className="mt-3 flex flex-wrap gap-2" role="radiogroup" aria-label={group}>
                    {items.map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        role="radio"
                        aria-checked={value.template === t.id}
                        title={t.name}
                        aria-label={`${group} – ${t.name}`}
                        onClick={() => onChange({ ...value, template: t.id, accent: null })}
                        className={`relative size-8 cursor-pointer overflow-hidden rounded-full ring-offset-2 ring-offset-card transition-shadow ${
                          value.template === t.id ? "ring-2 ring-gold" : "ring-1 ring-line hover:ring-gold/60"
                        }`}
                        style={{ background: `linear-gradient(135deg, ${t.family === "watercolor" ? t.wash[0] : t.bg} 50%, ${DEEP_FAMILIES.includes(t.family) ? t.deep : t.accent} 50%)` }}
                      />
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
          <div className="mt-4 flex items-center gap-4">
            <label className="flex items-center gap-3">
              <span className={label}>Màu nhấn</span>
              <input
                type="color"
                value={value.accent ?? theme.accent}
                onChange={(e) => set("accent", e.target.value)}
                className="h-9 w-14 cursor-pointer rounded border border-line bg-card"
              />
            </label>
            {value.accent && (
              <button type="button" onClick={() => set("accent", null)} className="label cursor-pointer text-muted hover:text-ink">
                Về màu mặc định
              </button>
            )}
          </div>
        </section>
      )}

      {!zl && <EffectsPicker value={value.effects} onChange={(effects) => set("effects", effects)} />}

      <section className="grid gap-5 sm:grid-cols-2">
        <Field title="Chú rể *">
          <input value={value.groomName} maxLength={60} onChange={(e) => set("groomName", e.target.value)} className={input} />
        </Field>
        <Field title="Cô dâu *">
          <input value={value.brideName} maxLength={60} onChange={(e) => set("brideName", e.target.value)} className={input} />
        </Field>
        {showFamily && (
          <>
            <Field title="Nhà trai">
              <textarea
                rows={4}
                maxLength={400}
                value={value.groomFamily}
                placeholder={"Ông Trần Văn A\nBà Nguyễn Thị B\nĐịa chỉ: …"}
                onChange={(e) => set("groomFamily", e.target.value)}
                className={input}
              />
            </Field>
            <Field title="Nhà gái">
              <textarea
                rows={4}
                maxLength={400}
                value={value.brideFamily}
                placeholder={"Ông Lê Văn C\nBà Phạm Thị D\nĐịa chỉ: …"}
                onChange={(e) => set("brideFamily", e.target.value)}
                className={input}
              />
            </Field>
          </>
        )}
        {!showFamily && <p className="text-sm text-muted sm:col-span-2">Mẫu này không có mục nhà trai/nhà gái.</p>}
        {!zl && (
          <Field title="Lời mời" className="sm:col-span-2">
            <textarea rows={3} maxLength={1000} value={value.message} onChange={(e) => set("message", e.target.value)} className={input} />
          </Field>
        )}
      </section>

      <section className="space-y-5">
        <div className="flex items-center justify-between">
          <h3 className={label}>Sự kiện ({value.events.length}/{MAX_EVENTS})</h3>
          {info && value.events.length < Math.min(info.eventCount, MAX_EVENTS) && (
            <button
              type="button"
              onClick={() =>
                set("events", [
                  ...value.events,
                  ...Array.from({ length: Math.min(info.eventCount, MAX_EVENTS) - value.events.length }, (_, k) => {
                    const title = info.eventTitles[value.events.length + k];
                    return { ...emptyEvent(), title: title ? sentence(title) : "" };
                  }),
                ])
              }
              className="label cursor-pointer text-gold hover:text-ink"
            >
              + Thêm đủ {info.eventCount} sự kiện của mẫu
            </button>
          )}
          {value.events.length < MAX_EVENTS && (
            <button
              type="button"
              onClick={() => set("events", [...value.events, emptyEvent()])}
              className="label cursor-pointer text-gold hover:text-ink"
            >
              + Thêm sự kiện
            </button>
          )}
        </div>
        {info && (
          <p className="rounded-lg bg-surface px-4 py-3 text-sm leading-relaxed text-muted">
            Mẫu này hiện {info.eventCount} sự kiện
            {info.eventTitles.some(Boolean) && `: ${info.eventTitles.map((t, i) => `${i + 1}. ${t ? sentence(t) : "sự kiện chính"}`).join(" · ")}`}. Nhập theo
            đúng thứ tự này; thiếu sự kiện nào thì chỗ đó dùng sự kiện 1. Âm lịch để trống sẽ tự tính.
          </p>
        )}
        {value.events.map((e, i) => (
          <div key={i} className="adm-in grid gap-4 rounded-xl border border-line bg-card p-5 sm:grid-cols-6">
            {eventPlace(i) && <p className="label text-gold sm:col-span-6">Sự kiện {i + 1} · {eventPlace(i)}</p>}
            <Field title="Tên sự kiện *" className="sm:col-span-6">
              <input
                value={e.title}
                maxLength={60}
                placeholder="Lễ vu quy / Lễ thành hôn / Tiệc cưới"
                onChange={(ev) => setEvent(i, { title: ev.target.value })}
                className={input}
              />
            </Field>
            <Field title="Ngày *" className="sm:col-span-3">
              <input type="date" value={e.date} onChange={(ev) => setEvent(i, { date: ev.target.value })} className={input} />
            </Field>
            <Field title="Giờ" className="sm:col-span-3">
              <input type="time" value={e.time} onChange={(ev) => setEvent(i, { time: ev.target.value })} className={input} />
            </Field>
            <Field title="Ngày âm lịch" className="sm:col-span-6">
              <input
                value={e.lunar}
                maxLength={80}
                placeholder="Tức ngày 01 tháng 11 năm Bính Ngọ"
                onChange={(ev) => setEvent(i, { lunar: ev.target.value })}
                className={input}
              />
            </Field>
            <Field title="Địa điểm" className="sm:col-span-6">
              <input
                value={e.venue}
                maxLength={120}
                placeholder="Tên nhà hàng / tư gia"
                onChange={(ev) => setEvent(i, { venue: ev.target.value })}
                className={input}
              />
            </Field>
            <AddressField event={e} onChange={(patch) => setEvent(i, patch)} />
            <Field title="Link Google Maps (tuỳ chọn)" className="sm:col-span-6">
              <input
                value={e.mapUrl}
                maxLength={500}
                placeholder="https://maps.app.goo.gl/…  (trống = tìm theo địa chỉ)"
                onChange={(ev) => setEvent(i, { mapUrl: ev.target.value })}
                className={input}
              />
            </Field>
            {value.events.length > 1 && (
              <button
                type="button"
                onClick={() => set("events", value.events.filter((_, j) => j !== i))}
                className="label cursor-pointer justify-self-start text-red-700 hover:text-red-800 sm:col-span-6"
              >
                Xoá sự kiện này
              </button>
            )}
          </div>
        ))}
      </section>

      <section className="space-y-3">
        <h3 className={label}>Tính năng cho khách</h3>
        {(
          [
            ["rsvpEnabled", "Xác nhận tham dự (RSVP)"],
            ["wishesEnabled", "Sổ lời chúc"],
          ] as const
        ).map(([key, text]) => (
          <label key={key} className="flex cursor-pointer items-center gap-3 text-sm">
            <input type="checkbox" checked={value[key]} onChange={(e) => set(key, e.target.checked)} className="size-4 accent-gold" />
            {text}
          </label>
        ))}
      </section>
    </div>
  );
}
