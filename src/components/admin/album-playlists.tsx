"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { setAlbumInPlaylist } from "@/app/actions/playlists";

type Props = {
  albumId: string;
  playlists: { id: string; name: string }[];
  /** id danh sách đang chứa album */
  initial: string[];
  canEdit: boolean;
};

/** Trang album (hạng mục có danh sách phát): bấm để đưa album vào / bỏ khỏi từng danh sách */
export function AlbumPlaylists({ albumId, playlists, initial, canEdit }: Props) {
  const [selected, setSelected] = useState(initial);
  const [status, setStatus] = useState<{ text: string; error?: boolean } | null>(null);
  const [pending, startTransition] = useTransition();

  function toggle(id: string) {
    const previous = selected;
    const on = !selected.includes(id);
    setSelected(on ? [...selected, id] : selected.filter((x) => x !== id));
    startTransition(async () => {
      try {
        // Đồng bộ lại theo dữ liệu mới nhất trên server (có thể đã đổi ở tab khác)
        const fresh = await setAlbumInPlaylist(albumId, id, on);
        setSelected(fresh.filter((p) => p.albumIds.includes(albumId)).map((p) => p.id));
        setStatus({ text: "Đã lưu." });
      } catch (e) {
        setSelected(previous);
        setStatus({ text: e instanceof Error ? e.message : "Không lưu được.", error: true });
      }
    });
  }

  return (
    <section className="mt-6 border border-line p-6 md:p-8">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h2 className="label text-gold">Danh sách phát</h2>
        {status && (
          <p role="status" className={`text-xs ${status.error ? "text-red-700" : "text-gold"}`}>
            {status.text}
          </p>
        )}
      </div>
      {playlists.length === 0 ? (
        <p className="mt-3 text-sm text-muted">
          Chưa có danh sách nào –{" "}
          <Link href="/admin" className="text-gold hover:text-ink">
            tạo ở trang Quản trị
          </Link>
          .
        </p>
      ) : (
        <ul className="mt-4 flex flex-wrap gap-2">
          {playlists.map((p) => {
            const on = selected.includes(p.id);
            return (
              <li key={p.id}>
                <button
                  type="button"
                  disabled={!canEdit || pending}
                  onClick={() => toggle(p.id)}
                  aria-pressed={on}
                  className={`label cursor-pointer rounded-full border px-4 py-2 text-[11px] transition-colors disabled:cursor-not-allowed ${on ? "border-gold bg-gold text-paper" : "border-line text-muted hover:border-gold hover:text-gold"}`}
                >
                  {on ? "✓ " : "+ "}
                  {p.name}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
