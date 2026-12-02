"use client";

import { useState, useTransition } from "react";
import { listFacebookAlbumsAction, syncFacebook } from "@/app/actions/admin";
import type { FacebookAlbumInfo } from "@/lib/facebook";

type Props = { category: string; configured: boolean; pageUrl: string };

export function FacebookSyncButton({ category, configured, pageUrl }: Props) {
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<string | null>(null);
  const [albums, setAlbums] = useState<FacebookAlbumInfo[] | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [limit, setLimit] = useState("");

  function load() {
    startTransition(async () => {
      setMessage(null);
      const res = await listFacebookAlbumsAction(category);
      if (!res.ok) return setMessage(res.error);
      setAlbums(res.albums);
      setSelected(new Set());
    });
  }

  function toggle(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  }

  function sync() {
    startTransition(async () => {
      const limitPerAlbum = Number(limit) > 0 ? Number(limit) : undefined;
      const res = await syncFacebook(category, { albumIds: [...selected], limitPerAlbum });
      if (!res.ok) return setMessage(res.error);
      const { albums: n, photos, skipped, failed } = res.result;
      setMessage(`Xong: ${n} album, +${photos} ảnh mới, ${skipped} ảnh đã có${failed ? `, ${failed} ảnh lỗi` : ""}.`);
    });
  }

  return (
    <div className="flex flex-col items-start gap-2 md:items-end">
      <div className="flex items-center gap-5">
        <a href={pageUrl} target="_blank" rel="noopener noreferrer" className="label text-muted transition-colors hover:text-ink">
          Fanpage ↗
        </a>
        <button
          type="button"
          onClick={albums ? () => setAlbums(null) : load}
          disabled={!configured || pending}
          className="label cursor-pointer border border-line px-4 py-2 transition-colors enabled:hover:border-gold enabled:hover:text-gold disabled:cursor-not-allowed disabled:opacity-40"
        >
          {pending && !albums ? "Đang tải…" : albums ? "Đóng" : "Đồng bộ từ Facebook"}
        </button>
      </div>

      {albums && (
        <div className="flex w-full max-w-md flex-col gap-3 border border-line p-4 md:items-stretch">
          {albums.length === 0 ? (
            <p className="text-xs text-muted">Fanpage chưa có album.</p>
          ) : (
            <ul className="flex max-h-64 flex-col gap-2 overflow-y-auto">
              {albums.map((a) => (
                <li key={a.id}>
                  <label className="flex cursor-pointer items-center gap-3 text-sm">
                    <input type="checkbox" checked={selected.has(a.id)} onChange={() => toggle(a.id)} />
                    <span className="flex-1 truncate">{a.name}</span>
                    <span className="label text-muted">
                      {a.count} ảnh{a.synced ? " · đã có" : ""}
                    </span>
                  </label>
                </li>
              ))}
            </ul>
          )}
          <div className="flex items-center justify-between gap-3">
            <label className="label flex items-center gap-2 text-muted">
              Tối đa/album
              <input
                type="number"
                min={1}
                max={1000}
                value={limit}
                onChange={(e) => setLimit(e.target.value)}
                placeholder="tất cả"
                className="w-20 border border-line bg-transparent px-2 py-1 text-ink"
              />
            </label>
            <button
              type="button"
              onClick={sync}
              disabled={pending}
              className="label cursor-pointer border border-line px-4 py-2 transition-colors enabled:hover:border-gold enabled:hover:text-gold disabled:cursor-not-allowed disabled:opacity-40"
            >
              {pending ? "Đang đồng bộ…" : selected.size ? `Đồng bộ ${selected.size} album` : "Đồng bộ tất cả"}
            </button>
          </div>
        </div>
      )}

      {message && <p className="text-xs text-ink/80">{message}</p>}
    </div>
  );
}
