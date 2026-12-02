import Link from "next/link";
import { notFound } from "next/navigation";
import { AlbumCard } from "@/components/gallery/album-card";
import { CategoryHero } from "@/components/gallery/category-hero";
import { FeaturedAlbum } from "@/components/gallery/featured-album";
import { ContactCta } from "@/components/site/contact-cta";
import { PageTransition } from "@/components/site/page-transition";
import { SectionHeading } from "@/components/site/section-heading";
import { SiteFooter } from "@/components/site/site-footer";
import { SiteHeader } from "@/components/site/site-header";
import { TransitionLink } from "@/components/site/transition-link";
import { FEATURED_ALBUMS, listAlbums } from "@/lib/albums";
import { getSession } from "@/lib/auth";
import { CATEGORIES, getCategory, messengerUrl } from "@/lib/categories";
import { getCategoryCovers } from "@/lib/covers";
import { hasPlaylists, playlistViews } from "@/lib/playlists";

type Props = { params: Promise<{ category: string }>; searchParams: Promise<{ ds?: string | string[] }> };

const FEATURED = FEATURED_ALBUMS;

export async function generateMetadata({ params }: Props) {
  const { category } = await params;
  const found = getCategory(category);
  return { title: found?.title, description: found?.description };
}

export default async function CategoryPage({ params, searchParams }: Props) {
  const { category: slug } = await params;
  const category = getCategory(slug);
  if (!category) notFound();

  const session = await getSession();
  const albums = (await listAlbums(slug)).filter((a) => a.count > 0);
  // Hạng mục có danh sách phát (Concept): không có khối album nổi bật – mọi album nằm trong lưới bên dưới
  const featuredCount = hasPlaylists(slug) ? 0 : FEATURED;
  const featured = albums.slice(0, featuredCount);
  const rest = albums.slice(featuredCount);
  const totalPhotos = albums.reduce((sum, a) => sum + a.count, 0);
  const booking = messengerUrl(category);
  const cover = (await getCategoryCovers())[slug] ?? null;

  // Danh sách phát (vd. Concept: Sinh nhật, Mùa đông…): link ?ds=<id> → chỉ album của danh sách đó
  const playlists = await playlistViews(slug, albums);
  const ds = (await searchParams).ds;
  const active = playlists.find((p) => p.id === (Array.isArray(ds) ? ds[0] : ds)) ?? null;
  const albumGrid = (items: typeof albums) => (
    <div className="mt-14 grid gap-6 sm:grid-cols-2 lg:grid-cols-3 lg:gap-8">
      {items.map((album) => (
        <AlbumCard key={album.id} album={album} eyebrow={category.title} />
      ))}
    </div>
  );

  return (
    <>
      <SiteHeader user={session} current={slug} bookingUrl={booking} />
      <PageTransition>
      <main>
        <CategoryHero
          category={category}
          cover={cover}
          albums={albums}
          totalPhotos={totalPhotos}
          bookingUrl={booking}
        />

        {albums.length === 0 && (
          <p className="pb-10 text-center font-display text-2xl text-muted">Album đang được cập nhật.</p>
        )}

        {/* Album nổi bật */}
        {featured.length > 0 && (
          <section id="albums" className="mx-auto max-w-350 scroll-mt-28 space-y-8 px-5 md:px-10">
            {featured.map((album, i) => (
              <FeaturedAlbum
                key={album.id}
                album={album}
                eyebrow={i === 0 ? "Album mới nhất" : "Album nổi bật"}
                description={category.description}
                categoryTitle={category.title}
                reverse={i % 2 === 1}
              />
            ))}
          </section>
        )}

        {/* Không có khối nổi bật: nút "Xem album" ở đầu trang cuộn tới lưới album */}
        {featured.length === 0 && albums.length > 0 && <div id="albums" aria-hidden className="scroll-mt-28" />}

        {/* Một danh sách phát đang mở */}
        {active && (
          <section id="album-khac" className="mx-auto max-w-350 scroll-mt-28 px-5 pt-28 md:px-10">
            <SectionHeading title={active.name} italic={`${active.albumIds.length} album · danh sách phát`} />
            {active.description && (
              <p className="mx-auto mt-5 max-w-xl text-center text-sm leading-relaxed whitespace-pre-line text-muted">{active.description}</p>
            )}
            <p className="mt-8 text-center">
              <Link href={`/${slug}#album-khac`} scroll={false} className="label text-muted transition-colors hover:text-gold">
                ← Tất cả album
              </Link>
            </p>
            {albumGrid(albums.filter((a) => active.albumIds.includes(a.id)))}
          </section>
        )}

        {/* Concept (hạng mục có danh sách phát): mọi album tự xếp thành lưới, không tiêu đề */}
        {!active && featuredCount === 0 && rest.length > 0 && (
          <section id="album-khac" className="mx-auto max-w-350 scroll-mt-28 px-5 pt-16 md:px-10">
            {albumGrid(rest)}
          </section>
        )}

        {/* Hạng mục khác: album ngoài khối nổi bật */}
        {!active && featuredCount > 0 && rest.length > 0 && (
          <section id="album-khac" className="mx-auto max-w-350 scroll-mt-28 px-5 pt-28 md:px-10">
            <SectionHeading title={`${rest.length} album khác`} italic={`trong bộ sưu tập ${category.title.toLowerCase()}`} />
            {albumGrid(rest)}
          </section>
        )}

        {/* Hạng mục khác */}
        <nav aria-label="Hạng mục khác" className="mx-auto mt-24 flex max-w-350 flex-wrap justify-center gap-3 px-5 md:px-10">
          {CATEGORIES.filter((c) => c.slug !== slug).map((c) => (
            <TransitionLink
              key={c.slug}
              href={`/${c.slug}`}
              type="nav-lateral"
              className="label rounded-full border border-line px-6 py-3.5 text-muted transition-colors hover:border-gold hover:text-gold"
            >
              {c.index} · {c.title} →
            </TransitionLink>
          ))}
        </nav>

        <ContactCta category={category} />
      </main>
      <SiteFooter />
      </PageTransition>
    </>
  );
}
