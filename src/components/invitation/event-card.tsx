// Thẻ sự kiện cưới + hai phần dùng lại được (nút chỉ đường, bản đồ nhúng).
// Mẫu cũ dùng EventCard; mẫu thư viện mới tự trình bày thông tin nhưng dùng chung DirectionsLink / EventMap.
import { dotDate, mapsEmbedUrl, mapsSearchUrl, weekdayName, type InvitationEvent } from "@/lib/invitation";

/** Có địa điểm (tên nơi tổ chức hoặc địa chỉ) → hiện chỉ đường + bản đồ */
export const hasPlace = (e: InvitationEvent) => Boolean(e.venue || e.address);

export function DirectionsLink({ event, className, children = "Chỉ đường" }: { event: InvitationEvent; className: string; children?: React.ReactNode }) {
  return (
    <a href={mapsSearchUrl(event)} target="_blank" rel="noopener noreferrer" className={className}>
      {children}
    </a>
  );
}

export function EventMap({ event, className }: { event: InvitationEvent; className: string }) {
  return (
    <iframe
      title={`Bản đồ ${event.venue || event.address}`}
      src={mapsEmbedUrl(event)}
      loading="lazy"
      referrerPolicy="no-referrer-when-downgrade"
      className={className}
    />
  );
}

export function EventCard({ event: e }: { event: InvitationEvent }) {
  const place = hasPlace(e);
  return (
    <div className="rounded-2xl bg-inv-surface p-6 text-center ring-1 ring-inv-accent/15">
      <p className="label text-inv-accent">{e.title}</p>
      {e.time && <p className="mt-4 font-display text-5xl leading-none lining-nums">{e.time}</p>}
      <p className="mt-3 text-sm">
        {weekdayName(e.date)}, {dotDate(e.date).replace(/ \. /g, "/")}
      </p>
      {e.lunar && <p className="mt-1 font-display text-lg italic text-inv-muted">{e.lunar}</p>}
      {place && (
        <>
          <div className="inv-line-grow mx-auto my-5 h-px w-12 bg-inv-accent/30" />
          {e.venue && <p className="font-display text-xl">{e.venue}</p>}
          {e.address && <p className="mt-1 text-sm whitespace-pre-line text-inv-muted">{e.address}</p>}
          <DirectionsLink
            event={e}
            className="label mt-5 inline-flex items-center gap-2 rounded-full border border-inv-accent/40 px-5 py-2.5 text-inv-accent transition-colors hover:bg-inv-accent hover:text-inv-surface"
          />
          <EventMap event={e} className="mt-5 aspect-4/3 w-full rounded-xl border-0 bg-inv-bg" />
        </>
      )}
    </div>
  );
}
