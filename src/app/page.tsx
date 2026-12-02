import { CategoryGate } from "@/components/home/category-gate";
import { getSession } from "@/lib/auth";
import { getCategoryCovers } from "@/lib/covers";

export default async function HomePage() {
  const session = await getSession();
  // Ảnh bìa: ảnh admin chọn từ album → ảnh mặc định trong public/ → không có thì hiện nền màu.
  const covers = await getCategoryCovers();
  return <CategoryGate user={session} covers={covers} />;
}
