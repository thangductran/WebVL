import Image from "next/image";
import type { CoverSource } from "@/lib/categories";
import { PhotoImg } from "./photo-img";

type Props = { cover: CoverSource; sizes: string; className: string; alt?: string };

/** Ảnh bìa hạng mục phủ kín khung cha: ảnh chọn từ album (srcset WebP) hoặc ảnh mặc định trong public/ */
export function CoverImage({ cover, sizes, className, alt = "" }: Props) {
  if ("photo" in cover) {
    return <PhotoImg photo={cover.photo} eager sizes={sizes} alt={alt} className={`absolute inset-0 h-full w-full ${className}`} />;
  }
  return <Image src={cover.src} alt={alt} fill priority sizes={sizes} className={className} />;
}
