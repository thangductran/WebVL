"use client";

import { useActionState } from "react";
import { createInvitation } from "@/app/actions/invitation";
import { TEMPLATES, templateGroups } from "@/lib/invitation";
import { ZL_PREFIX } from "@/lib/zl/overrides";

type Props = {
  /** Mẫu ZenLove đã nhập trên máy chủ (STORAGE_DIR/zl-templates) */
  zlTemplates: { id: string; name: string }[];
  /** Chọn sẵn mẫu (vd. từ thư viện mẫu ZenLove: ?mau=zl:<id>) */
  defaultTemplate?: string;
};

export function CreateInvitationForm({ zlTemplates, defaultTemplate }: Props) {
  const [state, formAction, pending] = useActionState(createInvitation, null);
  return (
    <form action={formAction} className="grid gap-6 md:grid-cols-[1fr_1fr_200px_auto] md:items-end">
      <label className="block">
        <span className="label text-muted">Chú rể</span>
        <input name="groomName" required maxLength={60} className="field-input" />
      </label>
      <label className="block">
        <span className="label text-muted">Cô dâu</span>
        <input name="brideName" required maxLength={60} className="field-input" />
      </label>
      <label className="block">
        <span className="label text-muted">Mẫu</span>
        <select name="template" defaultValue={defaultTemplate ?? TEMPLATES[0].id} className="field-input">
          {templateGroups().map(({ group, items }) => (
            <optgroup key={group} label={group}>
              {items.map((t) => (
                <option key={t.id} value={t.id}>
                  {group} – {t.name}
                </option>
              ))}
            </optgroup>
          ))}
          {zlTemplates.length > 0 && (
            <optgroup label="Mẫu ZenLove">
              {zlTemplates.map((t) => (
                <option key={t.id} value={`${ZL_PREFIX}${t.id}`}>
                  ZenLove – {t.name}
                </option>
              ))}
            </optgroup>
          )}
        </select>
      </label>
      <button
        type="submit"
        disabled={pending}
        className="label inline-flex cursor-pointer items-center justify-center gap-2 border border-gold px-6 py-3.5 text-gold transition-colors hover:bg-gold hover:text-paper disabled:opacity-60"
      >
        {pending && <span aria-hidden className="size-3.5 animate-spin rounded-full border border-current border-t-transparent" />}
        {pending ? "Đang tạo…" : "Tạo thiệp"}
      </button>
      {state?.error && (
        <p role="alert" className="text-sm text-red-700 md:col-span-4">
          {state.error}
        </p>
      )}
    </form>
  );
}
