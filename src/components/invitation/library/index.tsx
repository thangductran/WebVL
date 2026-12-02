// Thư viện mẫu mới – Server Component dựng nội dung thiệp, truyền vào vỏ InvitationView qua children.
import "./library.css";
import { Fragment } from "react";
import type { InvitationView as InvitationData, WishView } from "@/lib/invitation";
import { LEGACY_SECTION_TYPES, type LibraryDesignId, type SectionType, type TemplateDefinition } from "@/lib/template/schema";
import { getRenderableSections } from "@/lib/template/sections";
import { atelier } from "./atelier";
import { crimsonCeremony } from "./crimson-ceremony";
import { maisonFleur } from "./maison-fleur";
import type { LibraryDesign } from "./shared";
import { still } from "./still";
import { verdant } from "./verdant";

export const LIBRARY_DESIGN_COMPONENTS: Record<LibraryDesignId, LibraryDesign> = {
  atelier,
  "maison-fleur": maisonFleur,
  "crimson-ceremony": crimsonCeremony,
  still,
  verdant,
};

export function getLibraryDesign(def: TemplateDefinition): LibraryDesign | undefined {
  return def.metadata.design ? LIBRARY_DESIGN_COMPONENTS[def.metadata.design] : undefined;
}

type Props = {
  def: TemplateDefinition;
  data: InvitationData;
  guest: string;
  wishes: WishView[];
  formsPreview: boolean;
};

export function LibraryDesignView({ def, data, guest, wishes, formsPreview }: Props) {
  const design = getLibraryDesign(def);
  if (!design) return null;
  const sections = getRenderableSections(def, LEGACY_SECTION_TYPES);
  // Section thực sự hiện ra (thêm điều kiện dữ liệu như renderer cũ) – dùng để đánh số và ghép cột
  const hasData: Partial<Record<SectionType, boolean>> = {
    events: data.events.length > 0,
    album: data.photos.length > 0,
    rsvp: data.rsvpEnabled,
    wishes: data.wishesEnabled,
  };
  const rendered = sections.map((s) => s.type).filter((t) => hasData[t] !== false);
  const ctx = { data, def, guest, wishes, formsPreview, rendered };
  return (
    <>
      {sections.map((s) => (
        <Fragment key={s.id}>{design.sections[s.type]?.(ctx, s) ?? null}</Fragment>
      ))}
    </>
  );
}
