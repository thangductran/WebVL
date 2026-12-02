import { createAlbum } from "@/app/actions/admin";
import { AdminTabs } from "@/components/admin/admin-tabs";
import { CleanupNotice } from "@/components/admin/cleanup-notice";
import { AlbumForm } from "@/components/admin/album-form";
import { AlbumOrder } from "@/components/admin/album-order";
import { FacebookSyncButton } from "@/components/admin/facebook-sync-button";
import { HomeCovers } from "@/components/admin/home-covers";
import { PlaylistManager } from "@/components/admin/playlist-manager";
import { SiteHeader } from "@/components/site/site-header";
import { FEATURED_ALBUMS, listAlbums } from "@/lib/albums";
import { requireStaff } from "@/lib/auth";
import { CATEGORIES } from "@/lib/categories";
import { db } from "@/lib/db";
import { facebookToken } from "@/lib/facebook";
import type { Permission } from "@/lib/permissions";
import { photoViewSelect } from "@/lib/photos";
import { hasPlaylists, loadPlaylists } from "@/lib/playlists";

export const metadata = { title: "Quản trị" };

type Props = { searchParams: Promise<{ "khong-du-quyen"?: string }> };

export default async function AdminPage({ searchParams }: Props) {
  const session = await requireStaff();
  const [albums, query] = await Promise.all([listAlbums(), searchParams]);
  // Danh sách phát (chỉ hạng mục có) + ảnh bìa đã chọn để hiện thumbnail
  const playlists = Object.fromEntries(
    await Promise.all(CATEGORIES.filter((c) => hasPlaylists(c.slug)).map(async (c) => [c.slug, await loadPlaylists(c.slug)] as const)),
  );
  const coverIds = Object.values(playlists).flatMap((list) => list.map((p) => p.coverPhotoId).filter((id): id is string => Boolean(id)));
  const playlistCovers = Object.fromEntries(
    (await db.photo.findMany({ where: { id: { in: coverIds } }, select: photoViewSelect })).map((p) => [p.id, p]),
  );
  const can = (p: Permission) => session.permissions.includes(p);

  return (
    <>
      <SiteHeader user={session} />
      <main className="mx-auto max-w-6xl px-5 pb-24 md:px-10">
        <h1 className="caps-display pt-12 pb-8 text-4xl md:pt-16 md:text-6xl">Quản trị</h1>
        <AdminTabs current="/admin" permissions={session.permissions} />
        {query["khong-du-quyen"] && (
          <p role="alert" className="mt-8 rounded-xl border border-red-700/40 px-5 py-4 text-sm text-red-700">
            Bạn không có quyền truy cập trang đó.
          </p>
        )}
        <CleanupNotice canEdit={can("edit")} />
        <HomeCovers canEdit={can("edit")} />

        {can("create") && (
          <section className="mt-10 border border-line p-6 md:p-8">
            <h2 className="label mb-6 text-gold">Tạo album mới</h2>
            <AlbumForm action={createAlbum} submitLabel="Tạo album" />
          </section>
        )}

        {CATEGORIES.map((c) => {
          const items = albums.filter((a) => a.category === c.slug);
          return (
            <section key={c.slug} className="mt-16">
              <div className="flex flex-col gap-4 border-b border-line pb-4 md:flex-row md:items-end md:justify-between">
                <h2 className="flex items-baseline gap-4">
                  <span className="font-display text-2xl text-gold">{c.index}</span>
                  <span className="font-display text-3xl uppercase tracking-[0.12em]">{c.title}</span>
                  <span className="label text-muted">{items.length} album</span>
                </h2>
                {c.facebook && can("create") ? (
                  <FacebookSyncButton
                    category={c.slug}
                    configured={Boolean(facebookToken(c))}
                    pageUrl={c.facebook.url}
                  />
                ) : (
                  <p className="label text-muted">{c.facebook ? "Chỉ xem" : "Upload thủ công"}</p>
                )}
              </div>

              {items.length ? (
                <AlbumOrder
                  category={c.slug}
                  albums={items.map(({ id, title, count, cover }) => ({ id, title, count, cover }))}
                  featured={hasPlaylists(c.slug) ? 0 : FEATURED_ALBUMS}
                  canEdit={can("edit")}
                />
              ) : (
                <p className="mt-6 text-sm text-muted">Chưa có album.</p>
              )}

              {playlists[c.slug] && (
                <PlaylistManager
                  key={JSON.stringify([playlists[c.slug], items.map((a) => [a.id, a.title, a.count, a.cover?.id])])}
                  category={c.slug}
                  albums={items.map(({ id, title, count, cover }) => ({ id, title, count, cover }))}
                  playlists={playlists[c.slug]}
                  covers={playlistCovers}
                  canCreate={can("create")}
                  canEdit={can("edit")}
                  canDelete={can("delete")}
                />
              )}
            </section>
          );
        })}
      </main>
    </>
  );
}
