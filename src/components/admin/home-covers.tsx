import { resetHomeCover } from "@/app/actions/admin";
import { CoverImage } from "@/components/gallery/cover-image";
import { CATEGORIES } from "@/lib/categories";
import { getCategoryCovers, getChosenCoverIds } from "@/lib/covers";

/** Ảnh bìa 3 hạng mục trên trang chủ, theo đúng thứ tự hiển thị */
export async function HomeCovers({ canEdit }: { canEdit: boolean }) {
  const [covers, chosen] = await Promise.all([getCategoryCovers(), getChosenCoverIds()]);
  return (
    <section className="mt-10 border border-line p-6 md:p-8">
      <h2 className="label text-gold">Ảnh bìa trang chủ</h2>
      <p className="mt-2 text-sm text-muted">
        Mở một album của hạng mục, rê chuột lên ảnh và bấm <strong className="font-medium text-ink">“Bìa trang chủ”</strong> để đổi ảnh bìa.
      </p>
      <ul className="mt-6 grid grid-cols-3 gap-3 md:gap-6">
        {CATEGORIES.map((c) => {
          const cover = covers[c.slug];
          const fromAlbum = Boolean(cover && "photo" in cover && chosen[c.slug]);
          return (
            <li key={c.slug}>
              <div className="relative aspect-3/4 overflow-hidden bg-surface">
                {cover ? (
                  <CoverImage cover={cover} sizes="(min-width: 768px) 25vw, 33vw" className="object-cover object-[50%_22%]" />
                ) : (
                  <span className="label absolute inset-0 flex items-center justify-center text-muted">Chưa có ảnh</span>
                )}
                <span className="absolute inset-x-0 bottom-0 bg-linear-to-t from-shade/70 p-3 text-ivory">
                  <span className="label block text-ivory/75">{c.index}</span>
                  <span className="caps-display text-lg md:text-2xl">{c.title}</span>
                </span>
              </div>
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs text-muted">{fromAlbum ? "Ảnh chọn từ album" : cover ? "Ảnh mặc định" : "—"}</p>
                {fromAlbum && canEdit && (
                  <form action={resetHomeCover.bind(null, c.slug)}>
                    <button type="submit" className="label cursor-pointer text-muted transition-colors hover:text-ink">
                      Về ảnh mặc định
                    </button>
                  </form>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
