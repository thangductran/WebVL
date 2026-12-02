"use client";

import { useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  DndContext,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import { SortableContext, arrayMove, rectSortingStrategy, sortableKeyboardCoordinates, useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { reorderAlbums } from "@/app/actions/admin";
import { PhotoImg } from "@/components/gallery/photo-img";
import type { PhotoView } from "@/lib/photo-urls";

export type AlbumOrderItem = { id: string; title: string; count: number; cover: PhotoView | null };

type Props = {
  category: string;
  albums: AlbumOrderItem[];
  /** Số album đầu (có ảnh) hiện ở khối nổi bật của trang hạng mục */
  featured: number;
  /** Không có quyền sửa: chỉ xem, không kéo được */
  canEdit: boolean;
};

/** Album của một hạng mục trên /admin: kéo thả để đổi thứ tự hiện trên trang hạng mục, album đầu lên khối nổi bật */
export function AlbumOrder({ category, albums: initial, featured, canEdit }: Props) {
  const [albums, setAlbums] = useState(initial);
  const [status, setStatus] = useState<{ text: string; error?: boolean } | null>(null);
  const [, startTransition] = useTransition();
  const router = useRouter();
  // Thả xong trình duyệt vẫn bắn click lên ảnh → bỏ qua click đó, click thường thì mở album
  const dragging = useRef(false);
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 5 } }),
    // Nhấn giữ để kéo trên màn hình cảm ứng, vuốt bình thường vẫn cuộn trang.
    useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  // Album trống không hiện trên trang hạng mục → không tính vào khối nổi bật
  const featuredIds = new Set(albums.filter((a) => a.count > 0).slice(0, featured).map((a) => a.id));

  function save(next: AlbumOrderItem[]) {
    const previous = albums;
    setAlbums(next);
    startTransition(async () => {
      try {
        await reorderAlbums(category, next.map((a) => a.id));
        setStatus({ text: "Đã lưu thứ tự – trang hạng mục cập nhật ngay." });
      } catch {
        setAlbums(previous);
        setStatus({ text: "Không lưu được thứ tự – vui lòng tải lại trang.", error: true });
      }
    });
  }

  function onDragEnd({ active, over }: DragEndEvent) {
    setTimeout(() => (dragging.current = false), 0);
    if (!over || active.id === over.id) return;
    save(arrayMove(albums, albums.findIndex((a) => a.id === active.id), albums.findIndex((a) => a.id === over.id)));
  }

  return (
    <>
      {canEdit && (
        <p className="mt-4 flex flex-wrap items-baseline justify-between gap-3 text-xs text-muted">
          <span>
            Kéo thả (giữ lâu trên điện thoại) để sắp xếp{featured > 0 ? ` – ${featured} album đầu có ảnh hiện ở khối nổi bật` : " – thứ tự hiện trong lưới album của trang hạng mục"}.
          </span>
          {status && (
            <span role="status" className={status.error ? "text-red-700" : "text-gold"}>
              {status.text}
            </span>
          )}
        </p>
      )}
      <DndContext
        // id cố định: nhiều danh sách trên một trang, id tự sinh lệch giữa server và client (hydration)
        id={`albums-${category}`}
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragStart={() => (dragging.current = true)}
        onDragCancel={() => (dragging.current = false)}
        onDragEnd={onDragEnd}
      >
        <SortableContext items={albums.map((a) => a.id)} strategy={rectSortingStrategy}>
          <ul className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {albums.map((album, i) => (
              <SortableAlbum
                key={album.id}
                album={album}
                index={i}
                featured={featuredIds.has(album.id)}
                sortable={canEdit}
                onOpen={() => !dragging.current && router.push(`/admin/albums/${album.id}`)}
                onTop={canEdit && i > 0 ? () => save([album, ...albums.filter((a) => a.id !== album.id)]) : undefined}
              />
            ))}
          </ul>
        </SortableContext>
      </DndContext>
    </>
  );
}

type SortableAlbumProps = {
  album: AlbumOrderItem;
  index: number;
  featured: boolean;
  sortable: boolean;
  onOpen: () => void;
  onTop?: () => void;
};

function SortableAlbum({ album, index, featured, sortable, onOpen, onTop }: SortableAlbumProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: album.id, disabled: !sortable });
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={`group relative ${isDragging ? "z-10 opacity-80" : ""}`}
    >
      <div
        {...attributes}
        {...listeners}
        onClick={onOpen}
        aria-label={sortable ? `Album ${album.title}, vị trí ${index + 1} – kéo để sắp xếp` : undefined}
        className={`relative aspect-4/5 overflow-hidden bg-surface ${sortable ? "cursor-grab touch-manipulation active:cursor-grabbing" : ""} ${isDragging ? "ring-2 ring-gold" : ""}`}
      >
        {album.cover && (
          <PhotoImg
            photo={album.cover}
            sizes="(min-width: 1024px) 25vw, 50vw"
            draggable={false}
            className="pointer-events-none h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
          />
        )}
        <span className="label absolute top-2 left-2 rounded-full bg-ink/70 px-2.5 py-1 text-[10px] text-paper">{index + 1}</span>
        {featured && <span className="label absolute top-2 right-2 rounded-full bg-gold px-2.5 py-1 text-[10px] text-paper">Nổi bật</span>}
        {onTop && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onTop();
            }}
            // Không để cảm biến kéo (chuột, chạm, phím) của ô album nhận thao tác trên nút
            onMouseDown={(e) => e.stopPropagation()}
            onTouchStart={(e) => e.stopPropagation()}
            onKeyDown={(e) => e.stopPropagation()}
            className="label absolute right-2 bottom-2 cursor-pointer rounded-full bg-paper/90 px-3 py-1.5 text-[10px] text-ink opacity-0 shadow transition-opacity group-hover:opacity-100 focus:opacity-100 max-md:opacity-100"
          >
            ↑ Lên đầu
          </button>
        )}
      </div>
      <Link href={`/admin/albums/${album.id}`} className="mt-3 block truncate text-sm transition-colors hover:text-gold">
        {album.title}
      </Link>
      <p className="label mt-1 text-muted">{album.count} ảnh</p>
    </li>
  );
}
