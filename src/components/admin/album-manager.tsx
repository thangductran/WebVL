"use client";

import { useEffect, useRef, useState, useTransition } from "react";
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
import { deletePhoto, reorderPhotos, setCover, setHomeCover } from "@/app/actions/admin";
import { PhotoImg } from "@/components/gallery/photo-img";
import type { Permission } from "@/lib/permissions";
import type { PhotoView } from "@/lib/photo-urls";
import { uploadWithProgress } from "@/lib/upload";
import { UploadMeter } from "./upload-meter";

type Props = {
  albumId: string;
  /** Quyền của người đang xem: ẩn nút thêm / sửa / xoá khi thiếu (server vẫn kiểm tra lại) */
  permissions: readonly Permission[];
  initialPhotos: PhotoView[];
  initialCoverId: string | null;
  /** Báo thay đổi (thứ tự, cover, thêm/xoá ảnh) – dùng cho khung xem trước của thiệp cưới */
  onChange?: (photos: PhotoView[], coverId: string | null) => void;
  /** Album thuộc hạng mục trang chủ: cho chọn ảnh làm ảnh bìa của hạng mục (label = tên hạng mục) */
  homeCover?: { label: string; photoId: string | null };
};

export function AlbumManager({ albumId, permissions, initialPhotos, initialCoverId, onChange, homeCover }: Props) {
  const canCreate = permissions.includes("create");
  const canEdit = permissions.includes("edit");
  const canDelete = permissions.includes("delete");
  const [photos, setPhotos] = useState(initialPhotos);
  const [coverId, setCoverId] = useState(initialCoverId);
  const [homeCoverId, setHomeCoverId] = useState(homeCover?.photoId ?? null);
  useEffect(() => onChange?.(photos, coverId), [photos, coverId, onChange]);
  const [status, setStatus] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 5 } }),
    // Nhấn giữ để kéo trên màn hình cảm ứng, vuốt bình thường vẫn cuộn trang.
    useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  function run(task: () => Promise<void>, success: string) {
    startTransition(async () => {
      try {
        await task();
        setStatus(success);
      } catch {
        setStatus("Thao tác thất bại – vui lòng tải lại trang.");
      }
    });
  }

  function onDragEnd({ active, over }: DragEndEvent) {
    if (!over || active.id === over.id) return;
    const from = photos.findIndex((p) => p.id === active.id);
    const to = photos.findIndex((p) => p.id === over.id);
    const next = arrayMove(photos, from, to);
    setPhotos(next);
    run(() => reorderPhotos(albumId, next.map((p) => p.id)), "Đã lưu thứ tự.");
  }

  function remove(id: string) {
    if (!confirm("Xoá ảnh này?")) return;
    setPhotos((ps) => ps.filter((p) => p.id !== id));
    if (coverId === id) setCoverId(null);
    run(() => deletePhoto(id), "Đã xoá ảnh.");
  }

  function makeCover(id: string) {
    setCoverId(id);
    run(() => setCover(albumId, id), "Đã đặt ảnh cover.");
  }

  function makeHomeCover(id: string) {
    setHomeCoverId(id);
    run(() => setHomeCover(id), `Đã đặt làm ảnh bìa ${homeCover?.label} trên trang chủ.`);
  }

  return (
    <section className="mt-12">
      {canCreate && <Uploader albumId={albumId} onUploaded={(p) => setPhotos((ps) => [...ps, p])} />}

      <div className="mt-12 flex flex-wrap items-baseline justify-between gap-4 border-b border-line pb-4">
        <h2 className="label text-muted">{photos.length} ảnh{canEdit && " · kéo thả để sắp xếp"}</h2>
        {status && (
          <p role="status" className="text-xs text-gold">
            {status}
          </p>
        )}
      </div>

      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
        <SortableContext items={photos.map((p) => p.id)} strategy={rectSortingStrategy}>
          <ul className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
            {photos.map((photo, i) => (
              <SortablePhoto
                key={photo.id}
                photo={photo}
                index={i}
                isCover={photo.id === coverId}
                isHomeCover={photo.id === homeCoverId}
                onRemove={canDelete ? () => remove(photo.id) : undefined}
                onCover={canEdit ? () => makeCover(photo.id) : undefined}
                onHomeCover={homeCover && canEdit ? () => makeHomeCover(photo.id) : undefined}
                sortable={canEdit}
              />
            ))}
          </ul>
        </SortableContext>
      </DndContext>
    </section>
  );
}

type SortablePhotoProps = {
  photo: PhotoView;
  index: number;
  isCover: boolean;
  isHomeCover: boolean;
  /** Không có callback = người dùng không có quyền thao tác đó */
  onRemove?: () => void;
  onCover?: () => void;
  sortable: boolean;
  /** Có khi album thuộc hạng mục trang chủ */
  onHomeCover?: () => void;
};

function SortablePhoto({ photo, index, isCover, isHomeCover, onRemove, onCover, onHomeCover, sortable }: SortablePhotoProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: photo.id, disabled: !sortable });

  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={`group relative aspect-square overflow-hidden bg-surface ${isDragging ? "z-10 opacity-80 ring-1 ring-gold" : ""}`}
    >
      <div {...attributes} {...listeners} aria-label={`Ảnh ${index + 1}${sortable ? ", kéo để sắp xếp" : ""}`} className={`adm-pop h-full w-full ${sortable ? "cursor-grab active:cursor-grabbing" : ""}`}>
        <PhotoImg photo={photo} sizes="(min-width: 1024px) 20vw, 50vw" draggable={false} className="pointer-events-none h-full w-full object-cover" />
      </div>
      <span className="label pointer-events-none absolute top-2 left-2 bg-paper/85 px-2 py-1">{index + 1}</span>
      <span className="pointer-events-none absolute top-2 right-2 flex flex-col items-end gap-1">
        {isCover && <span className="label bg-gold px-2 py-1 text-paper">Cover</span>}
        {isHomeCover && <span className="label bg-ink px-2 py-1 text-paper">Bìa trang chủ</span>}
      </span>
      <div className="absolute inset-x-0 bottom-0 flex flex-wrap justify-between gap-x-2 bg-linear-to-t from-paper/95 p-2 transition-opacity pointer-fine:opacity-0 pointer-fine:group-hover:opacity-100 pointer-fine:group-focus-within:opacity-100">
        {onCover && (
          <button type="button" onClick={onCover} className="label cursor-pointer p-1 hover:text-gold">
            Đặt cover
          </button>
        )}
        {onHomeCover && !isHomeCover && (
          <button type="button" onClick={onHomeCover} className="label cursor-pointer p-1 hover:text-gold">
            Bìa trang chủ
          </button>
        )}
        {onRemove && (
          <button type="button" onClick={onRemove} className="label cursor-pointer p-1 text-red-700 hover:text-red-800">
            Xoá
          </button>
        )}
      </div>
    </li>
  );
}

type Progress = {
  done: number;
  total: number;
  errors: string[];
  /** Ảnh đang gửi */
  current: string;
  /** Byte đã gửi / tổng byte của mọi ảnh trong lượt này */
  sent: number;
  bytes: number;
  bytesPerSec: number;
  /** Ảnh hiện tại đã gửi xong, máy chủ đang tối ưu */
  processing: boolean;
};

type UploadResponse = { photos?: PhotoView[]; errors?: string[]; error?: string };

function Uploader({ albumId, onUploaded }: { albumId: string; onUploaded: (photo: PhotoView) => void }) {
  const [progress, setProgress] = useState<Progress | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const uploading = progress !== null && progress.done < progress.total;

  // Tải tuần tự từng ảnh để hiển thị tiến độ và tránh request quá lớn.
  async function upload(files: File[]) {
    const images = files.filter((f) => f.type.startsWith("image/"));
    if (!images.length || uploading) return;

    const errors: string[] = [];
    const bytes = images.reduce((sum, f) => sum + f.size, 0);
    let before = 0; // byte của các ảnh đã gửi xong
    const base = { total: images.length, bytes, bytesPerSec: 0, processing: false };
    setProgress({ ...base, done: 0, errors, current: images[0].name, sent: 0 });

    for (const [i, file] of images.entries()) {
      const body = new FormData();
      body.append("files", file);
      const res = await uploadWithProgress<UploadResponse>(`/api/admin/albums/${albumId}/photos`, body, (p) => {
        // Request gồm cả phần đầu multipart → quy đổi theo tỉ lệ để khớp dung lượng file
        const fraction = p.total ? Math.min(1, p.loaded / p.total) : 0;
        setProgress({
          ...base,
          done: i,
          errors: [...errors],
          current: file.name,
          sent: before + fraction * file.size,
          bytesPerSec: p.bytesPerSec,
          processing: p.processing,
        });
      });
      if (res.status === 0) errors.push(`${file.name}: mất kết nối`);
      else {
        res.json?.photos?.forEach(onUploaded);
        if (res.json?.errors?.length) errors.push(...res.json.errors);
        else if (!res.ok) errors.push(`${file.name}: ${res.json?.error ?? `lỗi máy chủ (${res.status})`}`);
      }
      before += file.size;
      setProgress((prev) => ({
        ...base,
        done: i + 1,
        errors: [...errors],
        current: images[i + 1]?.name ?? file.name,
        sent: before,
        bytesPerSec: prev?.bytesPerSec ?? 0,
      }));
    }
    if (inputRef.current) inputRef.current.value = "";
  }

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setDragOver(true);
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragOver(false);
        upload([...e.dataTransfer.files]);
      }}
      className={`border border-dashed px-6 py-12 text-center transition-colors ${dragOver ? "border-gold bg-gold/5" : "border-line"}`}
    >
      <p className="font-display text-2xl md:text-3xl">Kéo thả ảnh vào đây</p>
      <p className="mt-3 text-sm text-muted">JPG, PNG, WebP, AVIF, TIFF · tối đa 40MB/ảnh · tự động tối ưu nhiều kích cỡ</p>
      <label className="label mt-8 inline-block cursor-pointer border border-line px-6 py-3 transition-colors hover:border-gold hover:text-gold has-disabled:cursor-wait has-disabled:opacity-50">
        Chọn ảnh từ máy
        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/avif,image/tiff"
          multiple
          disabled={uploading}
          className="sr-only"
          onChange={(e) => upload([...(e.target.files ?? [])])}
        />
      </label>

      {progress && (
        <div className="mx-auto mt-8 max-w-md text-left">
          {uploading ? (
            <UploadMeter
              label={`Ảnh ${progress.done + 1}/${progress.total} · ${progress.current}`}
              percent={(progress.sent / progress.bytes) * 100}
              bytesPerSec={progress.bytesPerSec}
              remainingBytes={progress.bytes - progress.sent}
              processing={progress.processing}
              processingText="Đang tối ưu ảnh…"
            />
          ) : (
            <p className="label text-center text-muted">
              Đã tải {progress.done - progress.errors.length}/{progress.total} ảnh
            </p>
          )}
          {progress.errors.map((err) => (
            <p key={err} className="mt-2 text-xs text-red-700">
              {err}
            </p>
          ))}
        </div>
      )}
    </div>
  );
}
