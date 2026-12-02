"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createAlbumInPlaylist, createPlaylist, deletePlaylist, listPlaylistPhotos, reorderPlaylists, updatePlaylist } from "@/app/actions/playlists";
import { PhotoImg } from "@/components/gallery/photo-img";
import type { PhotoView } from "@/lib/photo-urls";

type Album = { id: string; title: string; count: number; cover: PhotoView | null };
type Playlist = { id: string; name: string; description: string; albumIds: string[]; coverPhotoId: string | null };

type Props = {
  category: string;
  albums: Album[];
  playlists: Playlist[];
  /** Ảnh bìa admin đã chọn (id → ảnh) để hiện thumbnail */
  covers: Record<string, PhotoView>;
  canCreate: boolean;
  canEdit: boolean;
  canDelete: boolean;
};

const button = "label cursor-pointer rounded-full border border-line px-4 py-2 text-[11px] transition-colors hover:border-gold hover:text-gold disabled:cursor-not-allowed disabled:opacity-40";

/**
 * Danh sách phát của hạng mục (vd. Concept: Sinh nhật, Mùa đông…): nhóm album, khách bấm để lọc lưới album
 * trên trang hạng mục. Mỗi danh sách: tên, album thuộc danh sách, ảnh bìa, thứ tự.
 */
export function PlaylistManager({ category, albums, playlists: initial, covers: initialCovers, canCreate, canEdit, canDelete }: Props) {
  const [playlists, setPlaylists] = useState(initial);
  const [covers, setCovers] = useState(initialCovers);
  const [name, setName] = useState("");
  const [status, setStatus] = useState<{ text: string; error?: boolean } | null>(null);
  const [pending, startTransition] = useTransition();

  function run(task: () => Promise<Playlist[]>, done: string) {
    startTransition(async () => {
      try {
        setPlaylists(await task());
        setStatus({ text: done });
      } catch (e) {
        setStatus({ text: e instanceof Error ? e.message : "Không lưu được – vui lòng tải lại trang.", error: true });
      }
    });
  }

  function move(index: number, step: -1 | 1) {
    const next = [...playlists];
    [next[index], next[index + step]] = [next[index + step], next[index]];
    run(() => reorderPlaylists(category, next.map((p) => p.id)), "Đã lưu thứ tự.");
  }

  return (
    <div className="mt-8 border border-line p-5 md:p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h3 className="label text-gold">Danh sách phát</h3>
        {status && (
          <p role="status" className={`text-xs ${status.error ? "text-red-700" : "text-gold"}`}>
            {status.text}
          </p>
        )}
      </div>
      <p className="mt-2 text-xs leading-relaxed text-muted">
        Nhóm album theo chủ đề (Sinh nhật, Mùa đông…) để gửi link riêng cho khách: link mở trang hạng mục chỉ với album của nhóm đó. Trang hạng mục mặc định
        vẫn hiện tất cả album. Album chưa có ảnh không hiện trên link.
      </p>

      {canCreate && (
        <form
          className="mt-5 flex flex-wrap gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            const value = name.trim();
            if (!value) return;
            run(() => createPlaylist(category, value), `Đã tạo "${value}".`);
            setName("");
          }}
        >
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={60}
            placeholder="Tên danh sách mới, vd. Sinh nhật"
            aria-label="Tên danh sách mới"
            className="min-w-0 flex-1 rounded-full border border-line bg-transparent px-5 py-2.5 text-sm outline-none focus:border-gold"
          />
          <button type="submit" disabled={pending || !name.trim()} className={button}>
            + Tạo danh sách
          </button>
        </form>
      )}

      {playlists.length === 0 ? (
        <p className="mt-6 text-sm text-muted">Chưa có danh sách nào.</p>
      ) : (
        <ul className="mt-6 space-y-5">
          {playlists.map((p, i) => (
            <PlaylistItem
              key={p.id}
              category={category}
              playlist={p}
              albums={albums}
              cover={(p.coverPhotoId && covers[p.coverPhotoId]) || albums.find((a) => p.albumIds.includes(a.id) && a.cover)?.cover || null}
              pending={pending}
              canCreate={canCreate}
              canEdit={canEdit}
              canDelete={canDelete}
              onMoveUp={i > 0 ? () => move(i, -1) : undefined}
              onMoveDown={i < playlists.length - 1 ? () => move(i, 1) : undefined}
              onUpdate={(patch, done, photo) => {
                if (photo) setCovers((c) => ({ ...c, [photo.id]: photo }));
                run(() => updatePlaylist(category, p.id, patch), done);
              }}
              onDelete={() => {
                if (confirm(`Xoá danh sách "${p.name}"? Album bên trong không bị xoá.`)) run(() => deletePlaylist(category, p.id), `Đã xoá "${p.name}".`);
              }}
            />
          ))}
        </ul>
      )}
    </div>
  );
}

type ItemProps = {
  category: string;
  playlist: Playlist;
  albums: Album[];
  cover: PhotoView | null;
  pending: boolean;
  canCreate: boolean;
  canEdit: boolean;
  canDelete: boolean;
  onMoveUp?: () => void;
  onMoveDown?: () => void;
  onUpdate: (
    patch: { name?: string; description?: string; addAlbumIds?: string[]; removeAlbumIds?: string[]; coverPhotoId?: string | null },
    done: string,
    photo?: PhotoView,
  ) => void;
  onDelete: () => void;
};

function PlaylistItem({ category, playlist: p, albums, cover, pending, canCreate, canEdit, canDelete, onMoveUp, onMoveDown, onUpdate, onDelete }: ItemProps) {
  const router = useRouter();
  const [name, setName] = useState(p.name);
  const [description, setDescription] = useState(p.description);
  const [picking, setPicking] = useState<{ albumId: string; photos: PhotoView[] | null } | null>(null);
  const [adding, setAdding] = useState(false);
  const [newAlbum, setNewAlbum] = useState<{ open: boolean; title: string; busy: boolean; error?: string }>({ open: false, title: "", busy: false });
  const members = albums.filter((a) => p.albumIds.includes(a.id));
  const others = albums.filter((a) => !p.albumIds.includes(a.id));

  /** Tạo album mới trong danh sách rồi mở trang tải ảnh của album đó */
  async function createAlbum() {
    const title = newAlbum.title.trim();
    if (!title) return;
    setNewAlbum((s) => ({ ...s, busy: true, error: undefined }));
    try {
      const { albumId } = await createAlbumInPlaylist(category, p.id, title);
      router.push(`/admin/albums/${albumId}`);
    } catch (e) {
      setNewAlbum((s) => ({ ...s, busy: false, error: e instanceof Error ? e.message : "Không tạo được album." }));
    }
  }

  function saveName() {
    const value = name.trim();
    if (!value || value === p.name) return setName(p.name);
    onUpdate({ name: value }, "Đã đổi tên.");
  }

  function saveDescription() {
    const value = description.trim();
    if (value === p.description) return;
    onUpdate({ description: value }, "Đã lưu mô tả.");
  }

  function toggle(albumId: string) {
    // Chỉ gửi đúng album thêm / bỏ – server áp lên dữ liệu mới nhất
    onUpdate(p.albumIds.includes(albumId) ? { removeAlbumIds: [albumId] } : { addAlbumIds: [albumId] }, "Đã cập nhật album trong danh sách.");
  }

  async function openPicker(albumId: string) {
    setPicking({ albumId, photos: null });
    try {
      setPicking({ albumId, photos: await listPlaylistPhotos(category, albumId) });
    } catch {
      setPicking(null);
    }
  }

  return (
    <li className="border-t border-line pt-5 first:border-t-0 first:pt-0">
      <div className="flex flex-wrap items-start gap-4">
        <div className="relative aspect-square w-20 shrink-0 overflow-hidden rounded-xl bg-surface">
          {cover && <PhotoImg photo={cover} sizes="80px" className="h-full w-full object-cover" />}
        </div>
        <div className="min-w-0 flex-1">
          <input
            value={name}
            disabled={!canEdit}
            onChange={(e) => setName(e.target.value)}
            onBlur={saveName}
            onKeyDown={(e) => {
              if (e.key === "Enter") (e.target as HTMLInputElement).blur();
              if (e.key === "Escape") setName(p.name);
            }}
            maxLength={60}
            aria-label="Tên danh sách"
            className="w-full border-b border-transparent bg-transparent font-display text-2xl outline-none hover:border-line focus:border-gold disabled:hover:border-transparent"
          />
          <textarea
            value={description}
            disabled={!canEdit}
            onChange={(e) => setDescription(e.target.value)}
            onBlur={saveDescription}
            maxLength={300}
            rows={2}
            placeholder={canEdit ? "Mô tả ngắn hiện dưới tên trên thẻ (không bắt buộc)" : ""}
            aria-label="Mô tả danh sách"
            className="mt-1 w-full resize-y rounded-md border border-transparent bg-transparent px-1 py-1 text-sm leading-relaxed text-muted outline-none hover:border-line focus:border-gold disabled:hover:border-transparent"
          />
          <p className="label mt-1 text-muted">
            {members.length} album · <span className="normal-case tracking-normal">/{category}?ds={p.id}</span>
            <CopyLink path={`/${category}?ds=${encodeURIComponent(p.id)}`} />
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {canEdit && (
            <>
              <button type="button" className={button} disabled={pending || !onMoveUp} onClick={onMoveUp} aria-label="Lên trước">
                ↑
              </button>
              <button type="button" className={button} disabled={pending || !onMoveDown} onClick={onMoveDown} aria-label="Xuống sau">
                ↓
              </button>
            </>
          )}
          {canDelete && (
            <button type="button" className={`${button} hover:border-red-700 hover:text-red-700`} disabled={pending} onClick={onDelete}>
              Xoá
            </button>
          )}
        </div>
      </div>

      {canEdit && (
        <>
          <p className="label mt-5 text-muted">Album trong danh sách</p>
          <ul className="mt-3 grid grid-cols-3 gap-3 sm:grid-cols-5 lg:grid-cols-7">
            {members.map((a) => (
              <li key={a.id} className="group">
                <Link href={`/admin/albums/${a.id}`} className="relative block aspect-4/5 overflow-hidden rounded-lg bg-surface ring-1 ring-line">
                  {a.cover ? (
                    <PhotoImg photo={a.cover} sizes="120px" className="h-full w-full object-cover" />
                  ) : (
                    <span className="label absolute inset-0 flex items-center justify-center text-[10px] text-muted">Chưa có ảnh</span>
                  )}
                </Link>
                <p className="mt-1.5 truncate text-xs">{a.title}</p>
                <p className="label mt-0.5 flex items-center justify-between gap-2 text-[10px] whitespace-nowrap">
                  <Link href={`/admin/albums/${a.id}`} className="text-gold hover:text-ink">
                    {a.count ? `Tải ảnh (${a.count})` : "Tải ảnh lên"}
                  </Link>
                  <button
                    type="button"
                    disabled={pending}
                    onClick={() => toggle(a.id)}
                    aria-label={`Bỏ ${a.title} khỏi danh sách`}
                    className="cursor-pointer text-muted hover:text-red-700 disabled:cursor-wait"
                  >
                    Bỏ
                  </button>
                </p>
              </li>
            ))}
            {canCreate && (
              <li>
                {newAlbum.open ? (
                  <form
                    className="flex aspect-4/5 flex-col justify-center gap-2 rounded-lg border border-dashed border-gold p-2"
                    onSubmit={(e) => {
                      e.preventDefault();
                      createAlbum();
                    }}
                  >
                    <input
                      autoFocus
                      value={newAlbum.title}
                      onChange={(e) => setNewAlbum((s) => ({ ...s, title: e.target.value }))}
                      onKeyDown={(e) => e.key === "Escape" && setNewAlbum({ open: false, title: "", busy: false })}
                      maxLength={120}
                      placeholder="Tên album"
                      aria-label="Tên album mới"
                      className="w-full rounded-md border border-line bg-paper px-2 py-1.5 text-xs outline-none focus:border-gold"
                    />
                    <button type="submit" disabled={newAlbum.busy || !newAlbum.title.trim()} className="label cursor-pointer rounded-full bg-ink px-2 py-1.5 text-[10px] text-paper disabled:opacity-40">
                      {newAlbum.busy ? "Đang tạo…" : "Tạo & tải ảnh"}
                    </button>
                    {newAlbum.error && <p className="text-[10px] text-red-700">{newAlbum.error}</p>}
                  </form>
                ) : (
                  <button
                    type="button"
                    onClick={() => setNewAlbum({ open: true, title: "", busy: false })}
                    className="flex aspect-4/5 w-full cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-line text-muted transition-colors hover:border-gold hover:text-gold"
                  >
                    <span className="text-2xl leading-none">+</span>
                    <span className="label text-[10px]">Album mới</span>
                  </button>
                )}
              </li>
            )}
          </ul>

          {others.length > 0 && (
            <div className="mt-4">
              <button type="button" onClick={() => setAdding((v) => !v)} aria-expanded={adding} className={button}>
                {adding ? "Đóng" : `+ Thêm album có sẵn (${others.length})`}
              </button>
              {adding && (
                <ul className="mt-3 grid grid-cols-3 gap-3 sm:grid-cols-5 lg:grid-cols-7">
                  {others.map((a) => (
                    <li key={a.id}>
                      <button
                        type="button"
                        disabled={pending}
                        onClick={() => toggle(a.id)}
                        aria-label={`Thêm ${a.title} vào danh sách`}
                        className="group block w-full cursor-pointer text-left disabled:cursor-wait"
                      >
                        <span className="relative block aspect-4/5 overflow-hidden rounded-lg bg-surface opacity-60 ring-1 ring-line transition-opacity group-hover:opacity-100">
                          {a.cover && <PhotoImg photo={a.cover} sizes="120px" className="h-full w-full object-cover" />}
                          <span className="absolute inset-0 flex items-center justify-center text-3xl text-paper opacity-0 drop-shadow transition-opacity group-hover:opacity-100">+</span>
                        </span>
                        <span className="mt-1.5 block truncate text-xs">{a.title}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {members.some((a) => a.count > 0) && (
            <div className="mt-5">
              <p className="label text-muted">Ảnh bìa danh sách – chọn album rồi chọn ảnh</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {members.filter((a) => a.count > 0).map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => (picking?.albumId === a.id ? setPicking(null) : openPicker(a.id))}
                    className={`${button} ${picking?.albumId === a.id ? "border-gold text-gold" : ""}`}
                  >
                    {a.title}
                  </button>
                ))}
                {p.coverPhotoId && (
                  <button type="button" disabled={pending} className={button} onClick={() => onUpdate({ coverPhotoId: null }, "Đã dùng ảnh bìa mặc định.")}>
                    Dùng ảnh mặc định
                  </button>
                )}
              </div>
              {picking && (
                <div className="mt-3">
                  {picking.photos === null ? (
                    <p className="text-xs text-muted">Đang tải ảnh…</p>
                  ) : (
                    <ul className="grid max-h-80 grid-cols-4 gap-2 overflow-y-auto sm:grid-cols-6 lg:grid-cols-8">
                      {picking.photos.map((photo) => (
                        <li key={photo.id}>
                          <button
                            type="button"
                            disabled={pending}
                            onClick={() => {
                              onUpdate({ coverPhotoId: photo.id }, "Đã đổi ảnh bìa.", photo);
                              setPicking(null);
                            }}
                            aria-label="Chọn làm ảnh bìa"
                            className={`block aspect-square w-full cursor-pointer overflow-hidden rounded-md bg-surface hover:ring-2 hover:ring-gold ${p.coverPhotoId === photo.id ? "ring-2 ring-gold" : ""}`}
                          >
                            <PhotoImg photo={photo} sizes="100px" className="h-full w-full object-cover" />
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>
          )}
        </>
      )}
    </li>
  );
}

/** Sao chép link đầy đủ của danh sách (gửi cho khách qua Messenger/Zalo) */
function CopyLink({ path }: { path: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(new URL(path, location.origin).href);
          setCopied(true);
          setTimeout(() => setCopied(false), 1800);
        } catch {
          prompt("Sao chép link:", new URL(path, location.origin).href);
        }
      }}
      className="ml-3 cursor-pointer text-gold transition-colors hover:text-ink"
    >
      {copied ? "Đã chép ✓" : "Sao chép link"}
    </button>
  );
}
