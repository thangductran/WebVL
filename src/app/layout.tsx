import type { Metadata, Viewport } from "next";
import { Be_Vietnam_Pro, Cormorant_Garamond, Dancing_Script } from "next/font/google";
import "./globals.css";

const cormorant = Cormorant_Garamond({
  subsets: ["latin", "vietnamese"],
  weight: ["300", "400", "500"],
  style: ["normal", "italic"],
  variable: "--font-cormorant",
  display: "swap",
});

const beVietnam = Be_Vietnam_Pro({
  subsets: ["latin", "vietnamese"],
  weight: ["300", "400", "500"],
  variable: "--font-be-vietnam",
  display: "swap",
});

// Chữ viết tay cho tên cô dâu chú rể (mẫu thiệp Hoa lá)
const dancing = Dancing_Script({
  subsets: ["latin", "vietnamese"],
  weight: ["400", "600"],
  variable: "--font-dancing",
  display: "swap",
});

export const metadata: Metadata = {
  title: { default: "Ngọc Xinh Studio", template: "%s — Ngọc Xinh Studio" },
  description: "Ngọc Xinh Studio — Ảnh cưới, Make up và Ảnh concept.",
};

export const viewport: Viewport = {
  themeColor: "#fbf8f3",
};

// Trình duyệt nhúng trong app (Messenger, Facebook, Instagram, Zalo…; trên iOS là WKWebView – UA không có "Safari/"):
// hiệu ứng View Transition khi chuyển trang phía client để lại màn hình trắng. Gỡ API trước khi React chạy →
// React bắt lỗi và áp thay đổi ngay, không hiệu ứng. Trình duyệt thường giữ nguyên hiệu ứng.
const DISABLE_VIEW_TRANSITIONS_IN_APP = `(function(){try{var u=navigator.userAgent;if(/FBAN|FBAV|FB_IAB|Instagram|Zalo|Line\\//.test(u)||(/iPhone|iPad|iPod/.test(u)&&!/Safari\\//.test(u))){delete Document.prototype.startViewTransition}}catch(e){}})()`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="vi" className={`${cormorant.variable} ${beVietnam.variable} ${dancing.variable}`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: DISABLE_VIEW_TRANSITIONS_IN_APP }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
