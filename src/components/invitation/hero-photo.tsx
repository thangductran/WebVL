"use client";

import { useEffect, useRef, useState } from "react";
import { PhotoImg } from "@/components/gallery/photo-img";
import type { HeroStyle } from "@/lib/invitation";
import type { PhotoView } from "@/lib/photo-urls";

type Props = {
  cover: PhotoView | null;
  photos: PhotoView[];
  style: HeroStyle;
  sizes: string;
  className: string;
};

const SLIDE_MS = 4500;
const MAX_SLIDES = 5;

/** Ảnh đầu thiệp: zoom chậm, trình chiếu nhiều ảnh, thị sai khi cuộn hoặc tĩnh */
export function HeroPhoto({ cover, photos, style, sizes, className }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const slides = cover ? [cover, ...photos.filter((p) => p.id !== cover.id)].slice(0, MAX_SLIDES) : [];
  const [active, setActive] = useState(0);
  const slideshow = style === "slideshow" && slides.length > 1;

  // Trình chiếu: đổi ảnh định kỳ (chỉ ở trình duyệt, sau khi hiển thị)
  useEffect(() => {
    if (!slideshow) return;
    const t = setInterval(() => setActive((i) => (i + 1) % slides.length), SLIDE_MS);
    return () => clearInterval(t);
  }, [slideshow, slides.length]);

  // Thị sai: ảnh trôi chậm hơn trang khi cuộn. Ghi thẳng vào biến CSS (không render lại React mỗi khung hình)
  useEffect(() => {
    const el = box.current;
    if (style !== "parallax" || !el) return;
    let scroller: HTMLElement | Window = window;
    for (let p = el.parentElement; p; p = p.parentElement) {
      const oy = getComputedStyle(p).overflowY;
      if (oy === "auto" || oy === "scroll") {
        scroller = p;
        break;
      }
    }
    let frame = 0;
    // Lấy vị trí ban đầu làm gốc → lúc chưa cuộn ảnh nằm đúng khung
    const origin = el.getBoundingClientRect().top;
    const update = () => {
      frame = 0;
      const top = el.getBoundingClientRect().top;
      // Ảnh phóng 1.18 → mỗi cạnh dư ~9% chiều cao; giới hạn độ trôi trong phần dư đó để không lộ mép
      const room = el.offsetHeight * 0.085;
      el.style.setProperty("--py", `${Math.max(-room, Math.min(room, (origin - top) * 0.14))}px`);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    scroller.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      scroller.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(frame);
    };
  }, [style]);

  if (!cover) return null;

  if (slideshow) {
    return (
      <div ref={box} className={`relative overflow-hidden ${className}`}>
        {slides.map((p, i) => (
          <div key={p.id} className={`inv-slide inv-kenburns ${i === active ? "is-active" : ""}`}>
            <PhotoImg photo={p} eager={i === 0} sizes={sizes} className="h-full w-full object-cover" alt="" />
          </div>
        ))}
        <div className="absolute inset-x-0 bottom-2 flex justify-center gap-1.5">
          {slides.map((p, i) => (
            <span key={p.id} className={`h-1 rounded-full bg-white/90 transition-all duration-500 ${i === active ? "w-5" : "w-1.5 opacity-60"}`} />
          ))}
        </div>
      </div>
    );
  }

  const motion = style === "kenburns" ? "inv-kenburns" : style === "parallax" ? "inv-parallax" : "";
  return (
    <div ref={box} className={`overflow-hidden ${motion} ${className}`}>
      <PhotoImg photo={cover} eager sizes={sizes} className="h-full w-full object-cover" alt="" />
    </div>
  );
}
