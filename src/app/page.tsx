import { prisma } from "@/lib/prisma";
import { BuenaPataWorkspace } from "@/components/BuenaPataWorkspace";

export const dynamic = "force-dynamic";

export default async function BuenaPataPage() {
  const [products, categories, suppliers, recentMovements] = await Promise.all([
    prisma.product.findMany({
      include: {
        category: true,
        supplier: true,
      },
      orderBy: { name: "asc" },
    }),
    prisma.category.findMany({ orderBy: { name: "asc" } }),
    prisma.supplier.findMany({ orderBy: { name: "asc" } }),
    prisma.stockMovement.findMany({
      take: 40,
      include: {
        product: {
          include: {
            category: true,
            supplier: true,
          },
        },
        supplier: true,
      },
      orderBy: { createdAt: "desc" },
    }),
  ]);

  return (
    <BuenaPataWorkspace
      products={products}
      categories={categories}
      suppliers={suppliers}
      recentMovements={recentMovements}
    />
  );
}
