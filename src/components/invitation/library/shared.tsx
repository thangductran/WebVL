// Kiểu dữ liệu + helper dùng chung cho thư viện mẫu mới. Mỗi thiết kế tự quyết định bố cục – ở đây chỉ có dữ liệu.
import type { ReactNode } from "react";
import { parseDate, weekdayName, type InvitationEvent, type InvitationView as InvitationData, type WishView } from "@/lib/invitation";
import type { LibraryDesignId, SectionDefinition, SectionType, TemplateDefinition } from "@/lib/template/schema";

export type DesignContext = {
  data: InvitationData;
  def: TemplateDefinition;
  guest: string;
  wishes: WishView[];
  /** Xem trước: form RSVP / lời chúc không gửi thật */
  formsPreview: boolean;
  /** Loại section thực sự được vẽ, theo thứ tự (để đánh số, ghép cột) */
  rendered: SectionType[];
};

export type SectionRenderer = (ctx: DesignContext, section: SectionDefinition) => ReactNode;

export type LibraryDesign = {
  id: LibraryDesignId;
  /** Lớp gốc .tl-<id> + khung (độ rộng) cho thẻ article của vỏ InvitationView */
  stageClassName: string;
  sections: Partial<Record<SectionType, SectionRenderer>>;
};

/** Tiêu đề section: config của TemplateDefinition, thiếu thì dùng chữ mặc định của thiết kế */
export function heading(section: SectionDefinition, fallback: { eyebrow: string; title: string }) {
  const c = section.config as { eyebrow?: unknown; title?: unknown };
  return {
    eyebrow: typeof c.eyebrow === "string" && c.eyebrow ? c.eyebrow : fallback.eyebrow,
    title: typeof c.title === "string" && c.title ? c.title : fallback.title,
  };
}

/** Ngày dạng từng phần (giờ Việt Nam – đã chuẩn hoá ở lib/invitation) */
export function dateParts(date: string | undefined) {
  const p = date ? parseDate(date) : null;
  if (!p || !date) return null;
  return {
    day: String(p.d).padStart(2, "0"),
    month: String(p.m).padStart(2, "0"),
    year: String(p.y),
    weekday: weekdayName(date),
    monthName: `Tháng ${p.m}`,
  };
}

export const firstEvent = (data: InvitationData): InvitationEvent | undefined => data.events[0];

/** Chữ cái đầu tên (bỏ dấu chuẩn hoá – giữ nguyên chữ hoa có dấu) */
export const monogram = (groom: string, bride: string) => [groom, bride].map((n) => n.trim().split(/\s+/).at(-1)?.[0]?.toUpperCase() ?? "").join("");

/** Có section loại t trong danh sách đang vẽ */
export const isRendered = (ctx: DesignContext, t: SectionType) => ctx.rendered.includes(t);

/** RSVP / lời chúc: section bật VÀ thiệp bật tính năng (như renderer cũ) */
export const showRsvp = (ctx: DesignContext) => ctx.data.rsvpEnabled && isRendered(ctx, "rsvp");
export const showWishes = (ctx: DesignContext) => ctx.data.wishesEnabled && isRendered(ctx, "wishes");

/** Số thứ tự của section trong các section đang vẽ (không tính Hero / footer) – "01", "02"… */
export function sectionNumber(ctx: DesignContext, type: SectionType) {
  const body: SectionType[] = ctx.rendered.filter((t) => t !== "hero" && t !== "footer");
  return String(body.indexOf(type) + 1).padStart(2, "0");
}
