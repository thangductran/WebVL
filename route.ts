import { NextRequest, NextResponse } from "next/server";
import chromium from "@sparticuz/chromium";
import { chromium as playwright } from "playwright-core";

export const runtime = "nodejs"; // Bắt buộc, không dùng edge
export const dynamic = "force-dynamic"; // hoặc dùng revalidate bên dưới
export const maxDuration = 60; // Vercel Pro / Hobby tùy gói

interface TemplateItem {
  title: string;
  thumbnailUrl: string;
  demoUrl: string;
}

interface ScrapeResponse {
  success: boolean;
  data?: TemplateItem[];
  error?: string;
  scrapedAt?: string;
  count?: number;
}

export async function GET(request: NextRequest) {
  let browser = null;

  try {
    // 1. Khởi tạo browser tối ưu cho serverless
    browser = await playwright.launch({
      args: chromium.args,
      executablePath: await chromium.executablePath(),
      headless: true,
    });

    const page = await browser.newPage();

    // Set viewport & user-agent hợp lý
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.setExtraHTTPHeaders({
      "User-Agent":
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
    });

    // 2. Truy cập trang
    await page.goto("https://zenlove.me/templates", {
      waitUntil: "networkidle",
      timeout: 45000,
    });

    // 3. Đợi các phần tử mẫu thiệp render xong
    await page.waitForSelector(".template-item-v3", {
      state: "visible",
      timeout: 20000,
    });

    // (Tuỳ chọn) Click "Tải thêm mẫu" vài lần nếu muốn lấy nhiều hơn
    // for (let i = 0; i < 2; i++) {
    //   const loadMore = page.locator('button:has-text("Tải thêm mẫu"), a:has-text("Tải thêm mẫu")');
    //   if (await loadMore.count() > 0) {
    //     await loadMore.first().click();
    //     await page.waitForTimeout(1500);
    //   }
    // }

    // 4. Trích xuất dữ liệu
    const templates: TemplateItem[] = await page.evaluate(() => {
      const items = Array.from(document.querySelectorAll(".template-item-v3"));

      return items
        .map((item) => {
          const link = item.querySelector(
            'a[href*="/template-preview/"]'
          ) as HTMLAnchorElement | null;
          const img = item.querySelector("img") as HTMLImageElement | null;

          if (!link || !img) return null;

          // Title ưu tiên lấy từ aria-label hoặc alt
          const ariaLabel = link.getAttribute("aria-label") || "";
          const alt = img.alt || "";
          let title = ariaLabel.replace(/^Xem mẫu\s*/i, "").trim();

          if (!title) {
            // Fallback: lấy phần sau dấu "-" trong alt
            const match = alt.match(/-\s*(.+?)\s*\|\s*Zenlove/i);
            title = match ? match[1].trim() : alt || "Untitled";
          }

          const thumbnailUrl = img.src || img.getAttribute("data-src") || "";
          const demoUrl = link.href.startsWith("http")
            ? link.href
            : `https://zenlove.me${link.getAttribute("href")}`;

          return {
            title,
            thumbnailUrl,
            demoUrl,
          };
        })
        .filter((item): item is TemplateItem => item !== null);
    });

    // 5. Đóng browser ngay lập tức
    await browser.close();
    browser = null;

    if (templates.length === 0) {
      return NextResponse.json(
        {
          success: false,
          error: "Không tìm thấy mẫu thiệp nào. Có thể cấu trúc HTML đã thay đổi.",
        } satisfies ScrapeResponse,
        { status: 404 }
      );
    }

    const response: ScrapeResponse = {
      success: true,
      data: templates,
      count: templates.length,
      scrapedAt: new Date().toISOString(),
    };

    return NextResponse.json(response, {
      status: 200,
      headers: {
        // Cache 1 giờ trên CDN + stale-while-revalidate
        "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
      },
    });
  } catch (error: any) {
    // Đảm bảo luôn đóng browser khi lỗi
    if (browser) {
      try {
        await browser.close();
      } catch (_) {}
    }

    console.error("[scrape-templates] Error:", error);

    const message =
      error?.name === "TimeoutError"
        ? "Timeout khi tải trang hoặc chờ selector. Thử lại sau."
        : error?.message || "Lỗi không xác định khi scrape";

    return NextResponse.json(
      {
        success: false,
        error: message,
      } satisfies ScrapeResponse,
      { status: 500 }
    );
  }
}