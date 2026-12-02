"use client";

import { useActionState } from "react";
import type { FormState } from "@/lib/form-state";
import { PERMISSION_LABELS, PERMISSIONS, type Permission } from "@/lib/permissions";

type Props = {
  action: (state: FormState, form: FormData) => Promise<FormState>;
  submitLabel: string;
  /** Có defaults = sửa người dùng (không đổi email; mật khẩu để trống = giữ nguyên) */
  defaults?: { name: string; email: string; permissions: Permission[] };
  /** Tài khoản ADMIN luôn toàn quyền: ẩn ô chọn quyền */
  fullAccess?: boolean;
  /** Quyền được phép cấp (người không phải ADMIN chỉ cấp quyền mình có) */
  grantable: readonly Permission[];
  /** Không cho đổi quyền (vd. tự sửa chính mình) */
  lockPermissions?: boolean;
};

export function UserForm({ action, submitLabel, defaults, fullAccess, grantable, lockPermissions }: Props) {
  const [state, formAction, pending] = useActionState(action, null);
  const editing = Boolean(defaults);

  return (
    <form action={formAction} className="grid gap-6 md:grid-cols-3 md:items-end">
      <label className="block">
        <span className="label text-muted">Tên</span>
        <input name="name" required maxLength={80} defaultValue={defaults?.name} className="field-input" />
      </label>
      <label className="block">
        <span className="label text-muted">Email</span>
        <input
          name="email"
          type="email"
          required={!editing}
          maxLength={120}
          defaultValue={defaults?.email}
          readOnly={editing}
          autoComplete="off"
          className="field-input read-only:opacity-60"
        />
      </label>
      <label className="block">
        <span className="label text-muted">{editing ? "Mật khẩu mới (để trống = giữ nguyên)" : "Mật khẩu (≥ 8 ký tự)"}</span>
        <input name="password" type="password" required={!editing} minLength={8} maxLength={72} autoComplete="new-password" className="field-input" />
      </label>

      {!fullAccess && (
        <fieldset disabled={lockPermissions} className="md:col-span-3">
          <legend className="label text-muted">Quyền</legend>
          <div className="mt-3 flex flex-wrap gap-x-8 gap-y-3">
            {PERMISSIONS.map((p) => (
              <label key={p} className="flex cursor-pointer items-center gap-3 text-sm">
                <input
                  type="checkbox"
                  name="permissions"
                  value={p}
                  defaultChecked={defaults?.permissions.includes(p)}
                  disabled={!grantable.includes(p)}
                  className="size-4 accent-gold"
                />
                {PERMISSION_LABELS[p]}
              </label>
            ))}
          </div>
        </fieldset>
      )}

      <button
        type="submit"
        disabled={pending}
        className="label cursor-pointer justify-self-start border border-gold px-6 py-3.5 text-gold transition-colors hover:bg-gold hover:text-paper disabled:opacity-60"
      >
        {pending ? "Đang lưu…" : submitLabel}
      </button>
      {state?.error && <p role="alert" className="text-sm text-red-700 md:col-span-3">{state.error}</p>}
      {state?.ok && <p className="text-sm text-gold md:col-span-3">Đã lưu.</p>}
    </form>
  );
}
