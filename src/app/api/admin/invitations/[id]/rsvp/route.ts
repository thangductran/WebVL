import { getAdminSession } from "@/lib/auth";
import { db } from "@/lib/db";

type Params = { params: Promise<{ id: string }> };

const SIDE: Record<string, string> = { groom: "Nhà trai", bride: "Nhà gái" };

/** Tải danh sách xác nhận tham dự (CSV, mở được bằng Excel) */
export async function GET(_req: Request, { params }: Params) {
  if (!(await getAdminSession())) return new Response("Unauthorized", { status: 401 });
  const { id } = await params;
  const inv = await db.invitation.findUnique({
    where: { id },
    select: { slug: true, rsvps: { orderBy: { createdAt: "asc" } } },
  });
  if (!inv) return new Response("Not found", { status: 404 });

  // Chặn công thức Excel (=, +, -, @) và escape dấu ngoặc kép
  const cell = (v: string | number) => {
    const s = String(v);
    return `"${(/^[=+\-@]/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"`;
  };
  const rows = [
    ["Thời gian", "Tên", "Điện thoại", "Tham dự", "Số người", "Khách của", "Ghi chú"],
    ...inv.rsvps.map((r) => [
      r.createdAt.toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" }),
      r.name,
      r.phone,
      r.attending ? "Có" : "Không",
      r.guests,
      SIDE[r.side] ?? "",
      r.note,
    ]),
  ];
  // BOM để Excel đọc đúng tiếng Việt
  const csv = "﻿" + rows.map((r) => r.map(cell).join(",")).join("\r\n");
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="rsvp-${inv.slug}.csv"`,
    },
  });
}
