"use client";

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

type Props = { value: InvitationContent; onChange: (next: InvitationContent) => void };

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

export function ContentForm({ value, onChange }: Props) {
  const set = <K extends keyof InvitationContent>(key: K, v: InvitationContent[K]) => onChange({ ...value, [key]: v });
  const setEvent = (i: number, patch: Partial<InvitationEvent>) =>
    set("events", value.events.map((e, j) => (j === i ? { ...e, ...patch } : e)));
  const theme = getTemplate(value.template);

  return (
    <div className="space-y-10">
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

      <EffectsPicker value={value.effects} onChange={(effects) => set("effects", effects)} />

      <section className="grid gap-5 sm:grid-cols-2">
        <Field title="Chú rể *">
          <input value={value.groomName} maxLength={60} onChange={(e) => set("groomName", e.target.value)} className={input} />
        </Field>
        <Field title="Cô dâu *">
          <input value={value.brideName} maxLength={60} onChange={(e) => set("brideName", e.target.value)} className={input} />
        </Field>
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
        <Field title="Lời mời" className="sm:col-span-2">
          <textarea rows={3} maxLength={1000} value={value.message} onChange={(e) => set("message", e.target.value)} className={input} />
        </Field>
      </section>

      <section className="space-y-5">
        <div className="flex items-center justify-between">
          <h3 className={label}>Sự kiện ({value.events.length}/{MAX_EVENTS})</h3>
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
        {value.events.map((e, i) => (
          <div key={i} className="adm-in grid gap-4 rounded-xl border border-line bg-card p-5 sm:grid-cols-6">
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
            <Field title="Địa chỉ" className="sm:col-span-6">
              <textarea rows={2} maxLength={200} value={e.address} onChange={(ev) => setEvent(i, { address: ev.target.value })} className={input} />
            </Field>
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
