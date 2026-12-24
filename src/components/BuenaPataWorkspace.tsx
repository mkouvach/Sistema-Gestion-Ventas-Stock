"use client";

import { useState } from "react";
import {
  createCategory,
  createSupplier,
  deleteCategory,
  deleteSupplier,
  registerStockMovement,
  revertStockMovement,
  updateCategory,
  updateSupplier,
} from "@/actions/stock.actions";
import {
  CatalogManager,
  ProductWithRelations,
} from "@/components/CatalogManager";
import { CsvToolsBar } from "@/components/CsvToolsBar";
import { useBuenaPataDialog } from "@/components/BuenaPataDialog";
import {
  AlertTriangle,
  ArrowDownCircle,
  ArrowUpCircle,
  Banknote,
  BarChart3,
  Boxes,
  Calculator,
  Check,
  CreditCard,
  Edit3,
  FileSpreadsheet,
  FolderPlus,
  History,
  LayoutDashboard,
  Moon,
  PackageOpen,
  PawPrint,
  Receipt,
  RotateCcw,
  Scale,
  Smartphone,
  Sun,
  Trash2,
  Trophy,
  Truck,
  X,
} from "lucide-react";

interface CategoryItem {
  id: number;
  name: string;
  description: string | null;
}

interface SupplierItem {
  id: number;
  name: string;
  phone: string | null;
  notes: string | null;
}

interface MovementItem {
  id: number;
  type: string;
  quantity: number;
  unit: string;
  affectsStock: boolean;
  unitPrice: number | null;
  totalAmount: number | null;
  paymentMethod: string | null;
  reason: string;
  createdAt: Date | string;
  productId: number;
  product: ProductWithRelations;
}

interface BuenaPataWorkspaceProps {
  products: ProductWithRelations[];
  categories: CategoryItem[];
  suppliers: SupplierItem[];
  recentMovements: MovementItem[];
}

type SectionTab = "RESUMEN" | "PRODUCTOS" | "MOVIMIENTOS" | "PROVEEDORES";

export function BuenaPataWorkspace({
  products,
  categories,
  suppliers,
  recentMovements,
}: BuenaPataWorkspaceProps) {
  const [activeTab, setActiveTab] = useState<SectionTab>("RESUMEN");
  const [isDark, setIsDark] = useState(false);

  const [selectedProdId, setSelectedProdId] = useState<number>(
    products[0]?.id ?? 0
  );
  const [moveType, setMoveType] = useState<string>(
    products[0]?.allowLooseSale ? "VENTA_SUELTO" : "SALIDA_UNIDAD"
  );
  const [paymentMethod, setPaymentMethod] = useState<string>("EFECTIVO");
  const [quantityInput, setQuantityInput] = useState<string>(
    products[0]?.allowLooseSale ? "0.5" : "1"
  );
  const [pesosHelper, setPesosHelper] = useState<string>("");
  const [historyFilter, setHistoryFilter] = useState<string>("ALL");
  const [formError, setFormError] = useState<string | null>(null);
  const [formSuccess, setFormSuccess] = useState<string | null>(null);
  const [showEndOfDayHistory, setShowEndOfDayHistory] = useState<boolean>(false);
  const [showExcelTools, setShowExcelTools] = useState<boolean>(false);
  const [editingCategoryId, setEditingCategoryId] = useState<number | null>(null);
  const [editingCategoryName, setEditingCategoryName] = useState<string>("");
  const [editingSupplier, setEditingSupplier] = useState<SupplierItem | null>(
    null
  );
  const { showAlert, showConfirm } = useBuenaPataDialog();

  const selectedProduct =
    products.find((p) => p.id === Number(selectedProdId)) || products[0];

  // ¿La operación actual permite decimales (KG) o exige números enteros (Bolsas/Unidades)?
  const allowsDecimals = Boolean(
    selectedProduct?.allowLooseSale && moveType === "VENTA_SUELTO"
  );

  // Validaciones en tiempo real
  const numericQty = Number(quantityInput) || 0;
  const isDecimalError = !allowsDecimals && !Number.isInteger(numericQty);
  const isOutOfStockError =
    moveType === "SALIDA_UNIDAD" &&
    selectedProduct &&
    numericQty > selectedProduct.currentStock;
  const isInvalidQty = numericQty <= 0 || isDecimalError || isOutOfStockError;

  const lowStockProducts = products.filter((p) => p.currentStock <= p.minStock);
  const totalLooseKgSold = recentMovements
    .filter((m) => m.type === "VENTA_SUELTO")
    .reduce((acc, m) => acc + m.quantity, 0);
  const totalInventoryCost = products.reduce(
    (acc, p) => acc + p.currentStock * p.costPrice,
    0
  );

  // Totales de Ventas para Cierre de Caja y Facturación (ARCA / Contador)
  const salesMovements = recentMovements.filter(
    (m) => m.type === "VENTA_SUELTO" || m.type === "SALIDA_UNIDAD"
  );

  const getMovementTotal = (m: MovementItem) => {
    if (m.totalAmount !== null && m.totalAmount !== undefined) {
      return m.totalAmount;
    }
    if (m.unitPrice) {
      return Math.round(Math.abs(m.quantity) * m.unitPrice);
    }
    return 0;
  };

  const totalSalesAll = salesMovements.reduce(
    (acc, m) => acc + getMovementTotal(m),
    0
  );
  const totalSalesElectronic = salesMovements
    .filter(
      (m) =>
        m.paymentMethod === "TRANSFERENCIA" || m.paymentMethod === "TARJETA"
    )
    .reduce((acc, m) => acc + getMovementTotal(m), 0);
  const totalSalesCash = salesMovements
    .filter((m) => !m.paymentMethod || m.paymentMethod === "EFECTIVO")
    .reduce((acc, m) => acc + getMovementTotal(m), 0);

  // 1. VENTAS DEL DÍA DE HOY (Caja diaria en tiempo real)
  const todayStr = new Date().toDateString();
  const todaySales = salesMovements.filter(
    (m) => new Date(m.createdAt).toDateString() === todayStr
  );
  const todayRevenue = todaySales.reduce(
    (acc, m) => acc + getMovementTotal(m),
    0
  );
  const todayCash = todaySales
    .filter((m) => !m.paymentMethod || m.paymentMethod === "EFECTIVO")
    .reduce((acc, m) => acc + getMovementTotal(m), 0);
  const todayElectronic = todaySales
    .filter(
      (m) =>
        m.paymentMethod === "TRANSFERENCIA" || m.paymentMethod === "TARJETA"
    )
    .reduce((acc, m) => acc + getMovementTotal(m), 0);

  // 2. RANKING DE PRODUCTOS MÁS VENDIDOS (Ordenado por facturación total $)
  const topSellingProducts = products
    .map((prod) => {
      const prodSales = salesMovements.filter((m) => m.productId === prod.id);
      const revenue = prodSales.reduce(
        (acc, m) => acc + getMovementTotal(m),
        0
      );
      const kgSold = prodSales
        .filter((m) => m.type === "VENTA_SUELTO")
        .reduce((acc, m) => acc + m.quantity, 0);
      const unitsSold = prodSales
        .filter((m) => m.type === "SALIDA_UNIDAD")
        .reduce((acc, m) => acc + Math.abs(m.quantity), 0);

      return {
        id: prod.id,
        name: prod.name,
        categoryName: prod.category.name,
        allowLooseSale: prod.allowLooseSale,
        revenue,
        kgSold: Number(kgSold.toFixed(2)),
        unitsSold,
        salesCount: prodSales.length,
      };
    })
    .filter((item) => item.salesCount > 0)
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 5);

  const maxTopRevenue = Math.max(
    ...topSellingProducts.map((p) => p.revenue),
    1
  );

  // Exportar Ventas a Excel (CSV) para Facturación / Contador
  const handleExportSalesCsv = () => {
    const headers =
      "Fecha;Hora;SKU;Producto;Operacion;Cantidad;Unidad;PrecioUnitario;Total ($);MedioDePago;Detalle";
    const rows = salesMovements.map((m) => {
      const dt = new Date(m.createdAt);
      const fecha = dt.toLocaleDateString("es-AR");
      const hora = dt.toLocaleTimeString("es-AR", {
        hour: "2-digit",
        minute: "2-digit",
      });
      const tipo =
        m.type === "VENTA_SUELTO" ? "Venta Suelto (KG)" : "Venta Bolsa/Unidad";
      const cant = Math.abs(m.quantity);
      const total = getMovementTotal(m);
      return [
        fecha,
        hora,
        m.product.sku,
        m.product.name.replace(/;/g, ","),
        tipo,
        cant,
        m.unit,
        m.unitPrice ?? 0,
        total,
        m.paymentMethod || "EFECTIVO",
        m.reason.replace(/;/g, ","),
      ].join(";");
    });

    const csvContent = `\uFEFF${headers}\n${rows.join("\n")}\n`;
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `ventas_facturacion_buena_pata_${new Date()
      .toISOString()
      .slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const liveEstimatedTotal = (() => {
    if (!selectedProduct || numericQty <= 0) return 0;
    if (moveType === "VENTA_SUELTO") {
      return Math.round(numericQty * (selectedProduct.loosePricePerKg || 0));
    }
    if (moveType === "SALIDA_UNIDAD") {
      return Math.round(numericQty * selectedProduct.salePrice);
    }
    return Math.round(numericQty * selectedProduct.costPrice);
  })();

  const handlePesosToKgChange = (val: string) => {
    setPesosHelper(val);
    const amountPesos = Number(val);
    if (
      selectedProduct &&
      selectedProduct.loosePricePerKg &&
      selectedProduct.loosePricePerKg > 0 &&
      amountPesos > 0
    ) {
      const calculatedKg = (
        amountPesos / selectedProduct.loosePricePerKg
      ).toFixed(3);
      setQuantityInput(String(Number(calculatedKg)));
      setMoveType("VENTA_SUELTO");
    }
  };

  // Estadísticas por categoría para el gráfico visual del Resumen
  const totalAllBags = Math.max(
    products.reduce((acc, p) => acc + p.currentStock, 0),
    1
  );
  const categoryStats = categories.map((cat) => {
    const catProds = products.filter((p) => p.categoryId === cat.id);
    const totalBags = catProds.reduce((acc, p) => acc + p.currentStock, 0);
    const totalValue = catProds.reduce(
      (acc, p) => acc + p.currentStock * p.salePrice,
      0
    );
    const sharePct = Math.round((totalBags / totalAllBags) * 100);
    return {
      id: cat.id,
      name: cat.name,
      productCount: catProds.length,
      totalBags,
      totalValue,
      sharePct,
    };
  });
  const maxCategoryBags = Math.max(
    ...categoryStats.map((c) => c.totalBags),
    1
  );

  const filteredMovements = recentMovements.filter((m) => {
    if (historyFilter === "ALL") return true;
    if (historyFilter === "TO_INVOICE") {
      return (
        (m.type === "VENTA_SUELTO" || m.type === "SALIDA_UNIDAD") &&
        (m.paymentMethod === "TRANSFERENCIA" || m.paymentMethod === "TARJETA")
      );
    }
    return m.type === historyFilter;
  });

  return (
    <div
      className={`min-h-screen pb-20 transition-colors duration-200 ${
        isDark
          ? "bg-[#170E09] text-[#FAF5EE]"
          : "bg-[#FAF5EE] text-[#291811]"
      }`}
    >
      {/* ENCABEZADO BUENA PATA */}
      <header className="shadow-md">
        <div className="bp-wood-banner relative overflow-hidden border-b-2 border-[#321507] text-[#FFFDF9]">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-6 py-5">
            <div className="flex items-center gap-4">
              <div className="flex h-15 w-15 items-center justify-center rounded-2xl border-2 border-[#FFF8ED] bg-[#E0533C] text-[#FFFDF9] shadow-md">
                <PawPrint className="h-8 w-8 rotate-[-12deg]" />
              </div>

              <div>
                <div className="bp-sign-logo flex items-baseline gap-2.5">
                  <span className="text-2xl font-bold tracking-wide text-[#F7E6D0] lowercase">
                    buena
                  </span>
                  <span className="text-4xl font-bold tracking-wide text-white uppercase drop-shadow-xs">
                    PATA
                  </span>
                  <span className="ml-2 rounded-full border border-[#FFF8ED]/40 bg-[#E0533C] px-3 py-1 text-xs font-bold tracking-wider text-white uppercase">
                    Pet Shop
                  </span>
                </div>
                <p className="mt-0.5 text-sm text-[#E5C9B0]">
                  Sistema de Gestión de Stock • Bolsas, Ventas por Peso (KG) y Proveedores
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3.5">
              <div
                className="hidden items-center gap-2.5 md:flex"
                aria-hidden="true"
              >
                <span className="flex h-8 w-8 translate-y-2 rotate-[-18deg] items-center justify-center rounded-full border-2 border-[#FFF8ED] bg-[#E0533C] shadow-xs">
                  <PawPrint className="h-4 w-4 text-white" />
                </span>
                <span className="flex h-9 w-9 -translate-y-1 rotate-[12deg] items-center justify-center rounded-full border-2 border-[#FFF8ED] bg-[#E0533C] shadow-xs">
                  <PawPrint className="h-4.5 w-4.5 text-white" />
                </span>
              </div>

              {/* Botón Interactivo Modo Claro / Oscuro */}
              <button
                type="button"
                onClick={() => setIsDark(!isDark)}
                className="inline-flex items-center gap-2 rounded-xl border border-[#8A4B29] bg-[#361709] px-4 py-2.5 text-sm font-bold text-[#FBE9D7] transition hover:bg-[#240F05] cursor-pointer"
                title="Cambiar entre fondo claro y oscuro"
              >
                {isDark ? (
                  <>
                    <Sun className="h-5 w-5 text-[#F4A261]" />
                    <span>Modo Claro</span>
                  </>
                ) : (
                  <>
                    <Moon className="h-5 w-5 text-[#F4A261]" />
                    <span>Modo Oscuro</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>

        {/* BARRA DE NAVEGACIÓN POR SECCIONES */}
        <div className="bp-crimson-awning border-b-4 border-white px-6 text-white shadow-xs">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3">
            <nav className="flex flex-wrap items-center gap-2 py-3">
              <button
                type="button"
                onClick={() => setActiveTab("RESUMEN")}
                className={`inline-flex items-center gap-2.5 rounded-xl px-5 py-2.5 text-sm font-extrabold transition cursor-pointer ${
                  activeTab === "RESUMEN"
                    ? "bg-white text-[#B91C2E] shadow-md"
                    : "text-white hover:bg-white/15"
                }`}
              >
                <LayoutDashboard className="h-5 w-5" />
                Inicio / Resumen
                {lowStockProducts.length > 0 && (
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs font-black ${
                      activeTab === "RESUMEN"
                        ? "bg-[#B91C2E] text-white"
                        : "bg-white text-[#B91C2E]"
                    }`}
                  >
                    {lowStockProducts.length}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => setActiveTab("PRODUCTOS")}
                className={`inline-flex items-center gap-2.5 rounded-xl px-5 py-2.5 text-sm font-extrabold transition cursor-pointer ${
                  activeTab === "PRODUCTOS"
                    ? "bg-white text-[#B91C2E] shadow-md"
                    : "text-white hover:bg-white/15"
                }`}
              >
                <Boxes className="h-5 w-5" />
                Productos y Stock ({products.length})
              </button>

              <button
                type="button"
                onClick={() => setActiveTab("MOVIMIENTOS")}
                className={`inline-flex items-center gap-2.5 rounded-xl px-5 py-2.5 text-sm font-extrabold transition cursor-pointer ${
                  activeTab === "MOVIMIENTOS"
                    ? "bg-white text-[#B91C2E] shadow-md"
                    : "text-white hover:bg-white/15"
                }`}
              >
                <Scale className="h-5 w-5" />
                Movimientos y Ventas
              </button>

              <button
                type="button"
                onClick={() => setActiveTab("PROVEEDORES")}
                className={`inline-flex items-center gap-2.5 rounded-xl px-5 py-2.5 text-sm font-extrabold transition cursor-pointer ${
                  activeTab === "PROVEEDORES"
                    ? "bg-white text-[#B91C2E] shadow-md"
                    : "text-white hover:bg-white/15"
                }`}
              >
                <Truck className="h-5 w-5" />
                Proveedores y Categorías
              </button>
            </nav>

            <span className="hidden text-sm font-bold text-[#FFE4E6] lg:inline">
              Sucursal Buena Pata
            </span>
          </div>
        </div>
      </header>

      {/* CONTENIDO PRINCIPAL SEGÚN LA SECCIÓN ELEGIDA */}
      <main className="mx-auto max-w-7xl space-y-7 px-6 pt-8">
        {/* ================================================================= */}
        {/* SECCIÓN 1: INICIO / RESUMEN                                       */}
        {/* ================================================================= */}
        {activeTab === "RESUMEN" && (
          <div className="space-y-7">
            <section className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {/* Tarjeta 1: Ventas del Día de Hoy */}
              <div
                onClick={() => setActiveTab("MOVIMIENTOS")}
                className={`cursor-pointer rounded-2xl border p-6 shadow-xs transition hover:-translate-y-0.5 ${
                  isDark
                    ? "border-[#4A2E20] bg-[#24160E] hover:border-[#E0533C]"
                    : "border-[#E6D5C3] bg-[#FFFDF9] hover:border-[#B91C2E]"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold uppercase tracking-wider text-[#A37B5C]">
                    Ventas de Hoy
                  </span>
                  <div className="rounded-xl bg-[#E7F5EC] p-2.5 text-[#166534]">
                    <Banknote className="h-6 w-6" />
                  </div>
                </div>
                <p className="mt-3 text-4xl font-black text-[#166534]">
                  ${todayRevenue.toLocaleString("es-AR")}
                </p>
                <p className="mt-2 text-xs font-bold text-[#A37B5C]">
                  {todaySales.length} venta(s) hoy • Efvo: $
                  {todayCash.toLocaleString("es-AR")} | Digital: $
                  {todayElectronic.toLocaleString("es-AR")}
                </p>
              </div>

              <div
                onClick={() => setActiveTab("MOVIMIENTOS")}
                className={`cursor-pointer rounded-2xl border p-6 shadow-xs transition hover:-translate-y-0.5 ${
                  isDark
                    ? "border-[#4A2E20] bg-[#24160E] hover:border-[#E0533C]"
                    : "border-[#E6D5C3] bg-[#FFFDF9] hover:border-[#B91C2E]"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold uppercase tracking-wider text-[#A37B5C]">
                    Ventas Suelto (KG)
                  </span>
                  <div className="rounded-xl bg-[#FFF0E6] p-2.5 text-[#E0533C]">
                    <Scale className="h-6 w-6" />
                  </div>
                </div>
                <p className="mt-3 text-4xl font-black">
                  {Number(totalLooseKgSold.toFixed(2))} kg
                </p>
                <p className="mt-2 text-sm font-bold text-[#E0533C]">
                  Registrar venta o movimiento →
                </p>
              </div>

              <div
                onClick={() => setActiveTab("PRODUCTOS")}
                className={`cursor-pointer rounded-2xl border p-6 shadow-xs transition hover:-translate-y-0.5 ${
                  lowStockProducts.length > 0
                    ? isDark
                      ? "border-[#B91C2E] bg-[#3A1217]"
                      : "border-[#B91C2E]/40 bg-[#FDF2F3]"
                    : isDark
                    ? "border-[#4A2E20] bg-[#24160E]"
                    : "border-[#E6D5C3] bg-[#FFFDF9]"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold uppercase tracking-wider text-[#E0533C]">
                    Alertas Stock Bajo
                  </span>
                  <div className="rounded-xl bg-[#B91C2E] p-2.5 text-white">
                    <AlertTriangle className="h-6 w-6" />
                  </div>
                </div>
                <p className="mt-3 text-4xl font-black text-[#E0533C]">
                  {lowStockProducts.length}
                </p>
                <p className="mt-2 text-sm font-semibold text-[#E0533C]">
                  Bolsas o artículos para reponer
                </p>
              </div>

              <div
                className={`rounded-2xl border p-6 shadow-xs ${
                  isDark
                    ? "border-[#4A2E20] bg-[#24160E]"
                    : "border-[#E6D5C3] bg-[#FFFDF9]"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold uppercase tracking-wider text-[#A37B5C]">
                    Stock Valorizado
                  </span>
                  <div className="rounded-xl bg-[#EFE5DC] p-2.5 text-[#542811]">
                    <Truck className="h-6 w-6" />
                  </div>
                </div>
                <p className="mt-3 text-4xl font-black">
                  ${totalInventoryCost.toLocaleString("es-AR")}
                </p>
                <p className="mt-2 text-sm text-[#A37B5C]">
                  Capital en bolsas y artículos a costo
                </p>
              </div>
            </section>

            {/* Banner de Alertas de Reposición */}
            {lowStockProducts.length > 0 && (
              <section
                className={`rounded-2xl border-2 p-6 shadow-xs ${
                  isDark
                    ? "border-[#B91C2E]/60 bg-[#2E1014]"
                    : "border-[#B91C2E]/30 bg-[#FFF5F5]"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 text-base font-extrabold text-[#E0533C]">
                    <AlertTriangle className="h-6 w-6 text-[#B91C2E]" />
                    <span>
                      Productos en Stock Mínimo o Crítico ({lowStockProducts.length}):
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab("MOVIMIENTOS")}
                    className="rounded-xl bg-[#B91C2E] px-4 py-2 text-sm font-bold text-white transition hover:bg-[#991524] cursor-pointer"
                  >
                    + Registrar Entrada de Mercadería
                  </button>
                </div>

                <div className="mt-4 flex flex-wrap gap-3">
                  {lowStockProducts.map((item) => (
                    <span
                      key={item.id}
                      className={`inline-flex items-center gap-2.5 rounded-xl border px-4 py-2.5 text-sm font-medium shadow-2xs ${
                        isDark
                          ? "border-[#B91C2E]/40 bg-[#1C0B0E] text-[#FAF5EE]"
                          : "border-[#B91C2E]/25 bg-white text-[#8F1322]"
                      }`}
                    >
                      <strong className="text-base">{item.name}:</strong> Quedan{" "}
                      <span className="rounded-lg bg-[#B91C2E] px-2.5 py-1 text-sm font-extrabold text-white">
                        {item.currentStock} bolsas/unid.
                      </span>{" "}
                      (Mín: {item.minStock})
                    </span>
                  ))}
                </div>
              </section>
            )}

            {/* RANKING DE MÁS VENDIDOS + ÚLTIMOS MOVIMIENTOS */}
            <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <div
                className={`rounded-2xl border p-6 shadow-xs lg:col-span-7 ${
                  isDark
                    ? "border-[#4A2E20] bg-[#24160E]"
                    : "border-[#E6D5C3] bg-[#FFFDF9]"
                }`}
              >
                <div className="mb-6 flex items-center justify-between border-b border-[#EFE5DC]/20 pb-4">
                  <div className="flex items-center gap-3">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#B91C2E] text-white">
                      <Trophy className="h-6 w-6" />
                    </div>
                    <div>
                      <h2 className="text-xl font-extrabold">
                        Ranking: Productos Más Vendidos
                      </h2>
                      <p className="text-sm text-[#A37B5C]">
                        Los alimentos y artículos con mayor facturación y salida en Buena Pata
                      </p>
                    </div>
                  </div>
                </div>

                {topSellingProducts.length === 0 ? (
                  <div className="py-10 text-center text-base text-[#A37B5C]">
                    Todavía no hay ventas registradas para armar el ranking.
                  </div>
                ) : (
                  <div className="space-y-6">
                    {topSellingProducts.map((item, idx) => {
                      const widthPct = Math.round(
                        (item.revenue / maxTopRevenue) * 100
                      );

                      const detailsParts: string[] = [];
                      if (item.kgSold > 0) {
                        detailsParts.push(`${item.kgSold} kg sueltos`);
                      }
                      if (item.unitsSold > 0) {
                        detailsParts.push(
                          `${item.unitsSold} ${
                            item.allowLooseSale ? "bolsa(s)" : "unid."
                          }`
                        );
                      }
                      const detailsLabel = detailsParts.join(" + ");

                      return (
                        <div key={item.id} className="space-y-2">
                          <div className="flex flex-wrap items-baseline justify-between gap-2">
                            <div className="flex items-center gap-2.5">
                              <span
                                className={`flex h-7 w-7 items-center justify-center rounded-lg text-sm font-black ${
                                  idx === 0
                                    ? "bg-[#B91C2E] text-white"
                                    : idx === 1
                                    ? "bg-[#E0533C] text-white"
                                    : "bg-[#542811] text-[#FFFDF9]"
                                }`}
                              >
                                #{idx + 1}
                              </span>
                              <span className="text-base font-extrabold">
                                {item.name}
                              </span>
                            </div>

                            <span className="text-sm font-bold text-[#A37B5C]">
                              <strong
                                className={
                                  isDark ? "text-white" : "text-[#291811]"
                                }
                              >
                                {detailsLabel}
                              </strong>{" "}
                              •{" "}
                              <strong className="text-base text-[#166534]">
                                ${item.revenue.toLocaleString("es-AR")}
                              </strong>
                            </span>
                          </div>

                          <div
                            className={`relative h-9 w-full overflow-hidden rounded-xl border ${
                              isDark
                                ? "border-[#3B2316] bg-[#140B07]"
                                : "border-[#E6D5C3] bg-[#FAF2E8]"
                            }`}
                          >
                            <div
                              className="flex h-full items-center justify-between rounded-xl bg-gradient-to-r from-[#B91C2E] to-[#E0533C] px-3.5 text-sm font-extrabold text-white shadow-xs transition-all duration-500"
                              style={{ width: `${Math.max(widthPct, 22)}%` }}
                            >
                              <span>{detailsLabel}</span>
                              <span>${item.revenue.toLocaleString("es-AR")}</span>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div
                className={`rounded-2xl border p-6 shadow-xs lg:col-span-5 ${
                  isDark
                    ? "border-[#4A2E20] bg-[#24160E]"
                    : "border-[#E6D5C3] bg-[#FFFDF9]"
                }`}
              >
                <div className="mb-5 flex items-center justify-between border-b border-[#EFE5DC]/20 pb-4">
                  <div className="flex items-center gap-2.5">
                    <History className="h-6 w-6 text-[#B91C2E]" />
                    <h2 className="text-xl font-extrabold">
                      Últimos Movimientos
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab("MOVIMIENTOS")}
                    className="text-sm font-bold text-[#E0533C] hover:underline cursor-pointer"
                  >
                    Ver todos →
                  </button>
                </div>

                <div className="space-y-3.5">
                  {recentMovements.slice(0, 5).map((m) => (
                    <div
                      key={m.id}
                      className={`flex items-center justify-between rounded-xl border px-4 py-3.5 ${
                        isDark
                          ? "border-[#3B2316] bg-[#1A0F0A]"
                          : "border-[#EFE5DC] bg-[#FAF5EE]"
                      }`}
                    >
                      <div className="pr-3">
                        <div className="text-base font-bold">
                          {m.product.name}
                        </div>
                        <div className="mt-0.5 text-sm text-[#A37B5C]">
                          {m.reason}
                        </div>
                      </div>
                      <span
                        className={`whitespace-nowrap rounded-xl px-3 py-1.5 text-sm font-extrabold ${
                          m.type === "VENTA_SUELTO"
                            ? "bg-[#FFF0EB] text-[#C83E26]"
                            : m.quantity > 0
                            ? "bg-[#E7F5EC] text-[#166534]"
                            : "bg-[#FDF2F3] text-[#B91C2E]"
                        }`}
                      >
                        {m.type === "VENTA_SUELTO"
                          ? `${m.quantity} KG`
                          : `${m.quantity > 0 ? `+${m.quantity}` : m.quantity} ${
                              m.product.allowLooseSale ? "BOLSAS" : "UNID."
                            }`}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </section>
          </div>
        )}

        {/* ================================================================= */}
        {/* SECCIÓN 2: PRODUCTOS Y STOCK                                      */}
        {/* ================================================================= */}
        {activeTab === "PRODUCTOS" && (
          <div className="space-y-4">
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setShowExcelTools(!showExcelTools)}
                className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2 text-xs font-bold transition cursor-pointer ${
                  isDark
                    ? "border-[#4A2E20] bg-[#24160E] text-[#E5C9B0] hover:bg-[#2F1C12]"
                    : "border-[#E6D5C3] bg-[#FFFDF9] text-[#7A523A] hover:bg-[#FAF2E8]"
                }`}
              >
                <FileSpreadsheet className="h-4 w-4 text-[#E0533C]" />
                {showExcelTools
                  ? "Ocultar Opciones de Excel"
                  : "Importar / Exportar Excel"}
              </button>
            </div>

            {showExcelTools && <CsvToolsBar products={products} />}

            <CatalogManager
              products={products}
              categories={categories}
              suppliers={suppliers}
              isDark={isDark}
            />
          </div>
        )}

        {/* ================================================================= */}
        {/* SECCIÓN 3: MOVIMIENTOS Y VENTAS (Mostrador Rápido y Despejado)    */}
        {/* ================================================================= */}
        {activeTab === "MOVIMIENTOS" && (
          <div className="mx-auto max-w-2xl space-y-6">
            {/* CAJA PRINCIPAL DE MOSTRADOR: Limpia, centrada y rápida */}
            <div
              className={`rounded-2xl border p-7 shadow-sm ${
                isDark
                  ? "border-[#4A2E20] bg-[#24160E]"
                  : "border-[#E6D5C3] bg-[#FFFDF9]"
              }`}
            >
              <div className="mb-6 flex items-center gap-3 border-b border-[#EFE5DC]/30 pb-4">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#B91C2E] text-white">
                  <Scale className="h-6 w-6" />
                </div>
                <h2 className="text-2xl font-extrabold">
                  Registrar Compra/Venta
                </h2>
              </div>

              {formError && (
                <div className="mb-5 rounded-xl border border-[#B91C2E] bg-[#FDF2F3] px-4 py-3 text-sm font-bold text-[#B91C2E]">
                  ⚠️ {formError}
                </div>
              )}

              {formSuccess && (
                <div className="mb-5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#166534]/30 bg-[#E7F5EC] px-4 py-3 text-sm font-bold text-[#166534]">
                  <span>✅ {formSuccess}</span>
                  {recentMovements[0] && (
                    <button
                      type="button"
                      onClick={async () => {
                        const latest = recentMovements[0];
                        const ok = await showConfirm({
                          title: "Deshacer Última Operación",
                          message: `¿Querés anular la última operación registrada de "${latest.product.name}"?\n\nSi descontó o sumó bolsas, el stock se restaurará automáticamente.`,
                          confirmText: "Sí, deshacer",
                          variant: "error",
                        });
                        if (!ok) return;
                        try {
                          await revertStockMovement(latest.id);
                          setFormSuccess(
                            "Última operación anulada y stock restaurado."
                          );
                        } catch (err: unknown) {
                          setFormError(
                            err instanceof Error
                              ? err.message
                              : "Error al anular operación."
                          );
                        }
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#166534]/40 bg-white px-2.5 py-1 text-xs font-extrabold text-[#B91C2E] hover:bg-[#FDF2F3] cursor-pointer"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      Deshacer última operación
                    </button>
                  )}
                </div>
              )}

              <form
                action={async (formData) => {
                  setFormError(null);
                  setFormSuccess(null);
                  if (isDecimalError) {
                    setFormError(
                      "Este producto/operación solo admite cantidades enteras."
                    );
                    return;
                  }
                  if (isOutOfStockError) {
                    setFormError(
                      `Stock insuficiente. Solo quedan ${selectedProduct?.currentStock} disponibles.`
                    );
                    return;
                  }
                  try {
                    await registerStockMovement(formData);
                    setFormSuccess("Registrado correctamente.");
                    setPesosHelper("");
                  } catch (err: unknown) {
                    setFormError(
                      err instanceof Error
                        ? err.message
                        : "Error al registrar."
                    );
                  }
                }}
                className="space-y-5"
              >
                <div>
                  <label className="block text-sm font-bold">Producto</label>
                  <select
                    name="productId"
                    value={selectedProdId}
                    onChange={(e) => {
                      const newId = Number(e.target.value);
                      setSelectedProdId(newId);
                      setPesosHelper("");
                      setFormError(null);
                      setFormSuccess(null);

                      const newProd = products.find((p) => p.id === newId);
                      if (newProd && !newProd.allowLooseSale) {
                        if (moveType === "VENTA_SUELTO") {
                          setMoveType("SALIDA_UNIDAD");
                        }
                        setQuantityInput((prev) =>
                          String(Math.max(1, Math.round(Number(prev) || 1)))
                        );
                      } else if (newProd && newProd.allowLooseSale) {
                        if (moveType !== "VENTA_SUELTO") {
                          setQuantityInput((prev) =>
                            String(Math.max(1, Math.round(Number(prev) || 1)))
                          );
                        }
                      }
                    }}
                    required
                    className={`mt-1.5 w-full rounded-xl border px-4 py-3.5 text-lg font-semibold focus:border-[#B91C2E] focus:outline-none ${
                      isDark
                        ? "border-[#543422] bg-[#1A0F0A] text-white"
                        : "border-[#D8C3AE] bg-white text-[#291811]"
                    }`}
                  >
                    {products.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} — (Stock: {p.currentStock})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="block text-sm font-bold">Operación</label>
                    <select
                      name="type"
                      value={moveType}
                      onChange={(e) => {
                        const nextType = e.target.value;
                        setMoveType(nextType);
                        setFormError(null);
                        setFormSuccess(null);
                        if (nextType !== "VENTA_SUELTO") {
                          setQuantityInput((prev) =>
                            String(Math.max(1, Math.round(Number(prev) || 1)))
                          );
                        } else {
                          setQuantityInput("0.5");
                        }
                      }}
                      required
                      className={`mt-1.5 w-full rounded-xl border px-4 py-3.5 text-base font-semibold focus:border-[#B91C2E] focus:outline-none ${
                        isDark
                          ? "border-[#543422] bg-[#1A0F0A] text-white"
                          : "border-[#D8C3AE] bg-white text-[#291811]"
                      }`}
                    >
                      {selectedProduct?.allowLooseSale && (
                        <option value="VENTA_SUELTO">
                          ⚖️ Venta Suelto (KG)
                        </option>
                      )}
                      <option value="SALIDA_UNIDAD">
                        📦{" "}
                        {selectedProduct?.allowLooseSale
                          ? "Venta por Bolsa"
                          : "Venta por Unidad"}
                      </option>
                      <option value="ENTRADA">🚚 Compra (+Stock)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-bold">Cantidad</label>
                    <input
                      type="number"
                      name="quantity"
                      value={quantityInput}
                      onKeyDown={(e) => {
                        if (
                          !allowsDecimals &&
                          (e.key === "." || e.key === ",")
                        ) {
                          e.preventDefault();
                        }
                      }}
                      onChange={(e) => {
                        const raw = e.target.value;
                        setFormError(null);
                        setFormSuccess(null);
                        if (!allowsDecimals) {
                          const cleanInt = raw.replace(/[.,].*$/, "");
                          setQuantityInput(cleanInt);
                        } else {
                          setQuantityInput(raw);
                        }
                      }}
                      step={allowsDecimals ? "0.001" : "1"}
                      min={allowsDecimals ? "0.001" : "1"}
                      required
                      className={`mt-1.5 w-full rounded-xl border px-4 py-3.5 text-lg font-bold focus:outline-none ${
                        isOutOfStockError || isDecimalError
                          ? "border-[#B91C2E] bg-[#FDF2F3] text-[#B91C2E]"
                          : isDark
                          ? "border-[#543422] bg-[#1A0F0A] text-white focus:border-[#B91C2E]"
                          : "border-[#D8C3AE] bg-white text-[#291811] focus:border-[#B91C2E]"
                      }`}
                    />
                    {isOutOfStockError && (
                      <p className="mt-1 text-xs font-bold text-[#B91C2E]">
                        ⚠️ Stock insuficiente (Disponibles:{" "}
                        {selectedProduct?.currentStock})
                      </p>
                    )}
                  </div>
                </div>

                {/* Medio de Pago */}
                {moveType !== "ENTRADA" && (
                  <div>
                    <label className="block text-sm font-bold">
                      Medio de Pago
                    </label>
                    <div className="mt-1.5 grid grid-cols-3 gap-2.5">
                      <input
                        type="hidden"
                        name="paymentMethod"
                        value={paymentMethod}
                      />
                      <button
                        type="button"
                        onClick={() => setPaymentMethod("EFECTIVO")}
                        className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-3 text-sm font-bold transition cursor-pointer ${
                          paymentMethod === "EFECTIVO"
                            ? "border-[#166534] bg-[#166534] text-white"
                            : isDark
                            ? "border-[#543422] bg-[#1A0F0A] text-[#E5C9B0]"
                            : "border-[#D8C3AE] bg-white text-[#542811]"
                        }`}
                      >
                        <Banknote className="h-4 w-4" />
                        Efectivo
                      </button>

                      <button
                        type="button"
                        onClick={() => setPaymentMethod("TRANSFERENCIA")}
                        className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-3 text-sm font-bold transition cursor-pointer ${
                          paymentMethod === "TRANSFERENCIA"
                            ? "border-[#E0533C] bg-[#E0533C] text-white"
                            : isDark
                            ? "border-[#543422] bg-[#1A0F0A] text-[#E5C9B0]"
                            : "border-[#D8C3AE] bg-white text-[#542811]"
                        }`}
                      >
                        <Smartphone className="h-4 w-4" />
                        Transf. / QR
                      </button>

                      <button
                        type="button"
                        onClick={() => setPaymentMethod("TARJETA")}
                        className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-3 text-sm font-bold transition cursor-pointer ${
                          paymentMethod === "TARJETA"
                            ? "border-[#B91C2E] bg-[#B91C2E] text-white"
                            : isDark
                            ? "border-[#543422] bg-[#1A0F0A] text-[#E5C9B0]"
                            : "border-[#D8C3AE] bg-white text-[#542811]"
                        }`}
                      >
                        <CreditCard className="h-4 w-4" />
                        Tarjeta
                      </button>
                    </div>
                  </div>
                )}

                {/* Subtotal en vivo + Conversor rápido de $ a KG */}
                {selectedProduct && (
                  <div
                    className={`rounded-xl border p-4 ${
                      isDark
                        ? "border-[#E0533C]/40 bg-[#1A0F0A]"
                        : "border-[#E0533C]/30 bg-[#FFF5F0]"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-2 text-base font-bold text-[#E0533C]">
                        <Calculator className="h-5 w-5" />
                        Total:
                      </span>
                      <span className="text-3xl font-black text-[#B91C2E]">
                        ${liveEstimatedTotal.toLocaleString("es-AR")}
                      </span>
                    </div>

                    {allowsDecimals && selectedProduct.loosePricePerKg && (
                      <div className="mt-3 flex items-center gap-2 border-t border-[#E0533C]/20 pt-3">
                        <span className="whitespace-nowrap text-xs font-bold text-[#A37B5C]">
                          Calcular por $:
                        </span>
                        <input
                          type="number"
                          value={pesosHelper}
                          onChange={(e) =>
                            handlePesosToKgChange(e.target.value)
                          }
                          placeholder="Ej: 4000 (calcula los KG solo)"
                          className={`w-full rounded-lg border px-3 py-1.5 text-sm ${
                            isDark
                              ? "border-[#543422] bg-[#24160E] text-white"
                              : "border-[#D8C3AE] bg-white text-[#291811]"
                          }`}
                        />
                      </div>
                    )}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={products.length === 0 || isInvalidQty}
                  className="w-full rounded-xl bg-[#B91C2E] px-5 py-4 text-lg font-extrabold text-white shadow-sm transition hover:bg-[#991524] disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
                >
                  Registrar Compra/Venta
                </button>
              </form>
            </div>

            {/* BOTÓN DISCRETO PARA ABRIR EL CIERRE DE JORNADA / FACTURACIÓN */}
            <div className="flex justify-center pt-2">
              <button
                type="button"
                onClick={() => setShowEndOfDayHistory(!showEndOfDayHistory)}
                className={`inline-flex items-center gap-2.5 rounded-xl border px-5 py-3 text-sm font-bold shadow-2xs transition cursor-pointer ${
                  isDark
                    ? "border-[#4A2E20] bg-[#24160E] text-[#E5C9B0] hover:bg-[#2F1C12]"
                    : "border-[#D8C3AE] bg-white text-[#542811] hover:bg-[#FAF2E8]"
                }`}
              >
                <Receipt className="h-4 w-4 text-[#E0533C]" />
                {showEndOfDayHistory
                  ? "Ocultar Cierre de Jornada e Historial"
                  : `Ver Cierre de Jornada, Facturación e Historial (${recentMovements.length})`}
              </button>
            </div>

            {/* PANEL DESPLEGABLE (ESCONDIDO POR DEFECTO) PARA FIN DE JORNADA */}
            {showEndOfDayHistory && (
              <div className="space-y-6 pt-2">
                {/* Resumen Cierre de Caja */}
                <section
                  className={`rounded-2xl border p-6 shadow-xs ${
                    isDark
                      ? "border-[#4A2E20] bg-[#24160E]"
                      : "border-[#E6D5C3] bg-[#FFFDF9]"
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#EFE5DC]/30 pb-4">
                    <div>
                      <h3 className="text-lg font-extrabold">
                        Resumen de Cierre y Facturación
                      </h3>
                      <p className="text-xs text-[#A37B5C]">
                        Totales acumulados para cierre de jornada y ARCA
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={handleExportSalesCsv}
                      disabled={salesMovements.length === 0}
                      className="inline-flex items-center gap-2 rounded-xl bg-[#166534] px-4 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-[#14532D] disabled:opacity-40 cursor-pointer"
                    >
                      <FileSpreadsheet className="h-4 w-4" />
                      Exportar Ventas a Excel
                    </button>
                  </div>

                  <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <div
                      className={`rounded-xl border p-3.5 ${
                        isDark
                          ? "border-[#3B2316] bg-[#1A0F0A]"
                          : "border-[#E6D5C3] bg-[#FAF5EE]"
                      }`}
                    >
                      <span className="text-xs font-bold text-[#A37B5C]">
                        Total Ventas
                      </span>
                      <p className="mt-1 text-2xl font-black">
                        ${totalSalesAll.toLocaleString("es-AR")}
                      </p>
                    </div>

                    <div
                      onClick={() =>
                        setHistoryFilter(
                          historyFilter === "TO_INVOICE" ? "ALL" : "TO_INVOICE"
                        )
                      }
                      className={`cursor-pointer rounded-xl border p-3.5 ${
                        isDark
                          ? "border-[#E0533C]/40 bg-[#2C140E]"
                          : "border-[#E0533C]/40 bg-[#FFF5F0]"
                      }`}
                    >
                      <span className="text-xs font-bold text-[#E0533C]">
                        Transf. / Tarjeta (A Facturar)
                      </span>
                      <p className="mt-1 text-2xl font-black text-[#B91C2E]">
                        ${totalSalesElectronic.toLocaleString("es-AR")}
                      </p>
                    </div>

                    <div
                      className={`rounded-xl border p-3.5 ${
                        isDark
                          ? "border-[#3B2316] bg-[#1A0F0A]"
                          : "border-[#E6D5C3] bg-[#FAF5EE]"
                      }`}
                    >
                      <span className="text-xs font-bold text-[#A37B5C]">
                        Efectivo
                      </span>
                      <p className="mt-1 text-2xl font-black text-[#166534]">
                        ${totalSalesCash.toLocaleString("es-AR")}
                      </p>
                    </div>
                  </div>
                </section>

                {/* Tabla Historial */}
                <div
                  className={`overflow-hidden rounded-2xl border shadow-xs ${
                    isDark
                      ? "border-[#4A2E20] bg-[#24160E]"
                      : "border-[#E6D5C3] bg-[#FFFDF9]"
                  }`}
                >
                  <div
                    className={`flex flex-wrap items-center justify-between gap-3 border-b px-6 py-4 ${
                      isDark
                        ? "border-[#3B2316] bg-[#2F1C12]"
                        : "border-[#EFE5DC] bg-[#F7EDE2]"
                    }`}
                  >
                    <h3 className="text-base font-extrabold">
                      Historial Detallado ({filteredMovements.length})
                    </h3>

                    <select
                      value={historyFilter}
                      onChange={(e) => setHistoryFilter(e.target.value)}
                      className={`rounded-xl border px-3 py-1.5 text-xs font-bold ${
                        isDark
                          ? "border-[#543422] bg-[#1A0F0A] text-white"
                          : "border-[#D8C3AE] bg-white text-[#542811]"
                      }`}
                    >
                      <option value="ALL">Todos</option>
                      <option value="TO_INVOICE">
                        Solo Transf. / Tarjeta (A Facturar)
                      </option>
                      <option value="VENTA_SUELTO">Ventas Suelto (KG)</option>
                      <option value="SALIDA_UNIDAD">Ventas Bolsa/Unid.</option>
                      <option value="ENTRADA">Compras (+Stock)</option>
                    </select>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead
                        className={`border-b text-xs font-bold uppercase ${
                          isDark
                            ? "border-[#3B2316] bg-[#1F120B] text-[#E5C9B0]"
                            : "border-[#E6D5C3] bg-[#FAF2E8] text-[#542811]"
                        }`}
                      >
                        <tr>
                          <th className="px-4 py-3">Fecha</th>
                          <th className="px-4 py-3">Producto</th>
                          <th className="px-4 py-3 text-right">Cantidad</th>
                          <th className="px-4 py-3 text-right">Total ($)</th>
                          <th className="px-4 py-3 text-center">Pago</th>
                          <th className="px-4 py-3 text-right">Acción</th>
                        </tr>
                      </thead>
                      <tbody
                        className={`divide-y ${
                          isDark ? "divide-[#3B2316]" : "divide-[#EFE5DC]"
                        }`}
                      >
                        {filteredMovements.map((m) => {
                          const isLooseSale = m.type === "VENTA_SUELTO";
                          const isOpenBag = m.type === "APERTURA_BOLSA";
                          const total = getMovementTotal(m);

                          return (
                            <tr
                              key={m.id}
                              className={
                                isDark
                                  ? "hover:bg-[#2F1C12]"
                                  : "hover:bg-[#FAF5EE]"
                              }
                            >
                              <td className="whitespace-nowrap px-4 py-3 text-xs text-[#A37B5C]">
                                {new Date(m.createdAt).toLocaleString("es-AR", {
                                  day: "2-digit",
                                  month: "2-digit",
                                  hour: "2-digit",
                                  minute: "2-digit",
                                })}
                              </td>
                              <td className="px-4 py-3 font-bold">
                                <div>{m.product.name}</div>
                                <div className="text-xs font-normal text-[#A37B5C]">
                                  {m.reason}
                                </div>
                              </td>
                              <td
                                className={`whitespace-nowrap px-4 py-3 text-right font-extrabold ${
                                  isLooseSale
                                    ? "text-[#E0533C]"
                                    : m.quantity > 0
                                    ? "text-[#22C55E]"
                                    : "text-[#B91C2E]"
                                }`}
                              >
                                {isLooseSale
                                  ? `${m.quantity} KG`
                                  : `${m.quantity > 0 ? `+${m.quantity}` : m.quantity} ${
                                      m.product.allowLooseSale
                                        ? "BOLSA(S)"
                                        : "UNID."
                                    }`}
                              </td>
                              <td className="whitespace-nowrap px-4 py-3 text-right font-black">
                                {isOpenBag || total === 0
                                  ? "—"
                                  : `$${total.toLocaleString("es-AR")}`}
                              </td>
                              <td className="px-4 py-3 text-center text-xs font-bold">
                                {m.paymentMethod || "—"}
                              </td>
                              <td className="px-4 py-3 text-right">
                                <button
                                  type="button"
                                  onClick={async () => {
                                    const stockMsg = m.affectsStock
                                      ? `\n\nEl stock de "${m.product.name}" se revertirá automáticamente (${
                                          m.quantity < 0
                                            ? `+${Math.abs(m.quantity)}`
                                            : `-${m.quantity}`
                                        } bolsas/unid.).`
                                      : "";
                                    const ok = await showConfirm({
                                      title: "Anular Operación",
                                      message: `¿Confirmás anular esta operación de "${m.product.name}"?${stockMsg}`,
                                      confirmText: "Sí, anular",
                                      variant: "error",
                                    });
                                    if (!ok) return;
                                    try {
                                      await revertStockMovement(m.id);
                                    } catch (err: unknown) {
                                      await showAlert({
                                        title: "No se pudo anular",
                                        message:
                                          err instanceof Error
                                            ? err.message
                                            : "Error al anular movimiento",
                                        variant: "error",
                                      });
                                    }
                                  }}
                                  title="Anular operación y revertir stock"
                                  className="inline-flex items-center gap-1 rounded-lg border border-[#B91C2E]/30 bg-white px-2.5 py-1 text-xs font-bold text-[#B91C2E] transition hover:bg-[#FDF2F3] cursor-pointer"
                                >
                                  <RotateCcw className="h-3.5 w-3.5" />
                                  Anular
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ================================================================= */}
        {/* SECCIÓN 4: PROVEEDORES Y CATEGORÍAS                               */}
        {/* ================================================================= */}
        {activeTab === "PROVEEDORES" && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* PROVEEDORES */}
            <div
              className={`rounded-2xl border p-6 shadow-xs lg:col-span-7 ${
                isDark
                  ? "border-[#4A2E20] bg-[#24160E]"
                  : "border-[#E6D5C3] bg-[#FFFDF9]"
              }`}
            >
              <div className="mb-5 flex items-center gap-3 border-b border-[#EFE5DC]/20 pb-4">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#E0533C] text-white">
                  <Truck className="h-6 w-6" />
                </div>
                <div>
                  <h2 className="text-xl font-extrabold">
                    Proveedores de Buena Pata ({suppliers.length})
                  </h2>
                  <p className="text-sm text-[#A37B5C]">
                    Podés editar sus datos o eliminarlos si ya no trabajás con ellos
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {suppliers.map((s) => {
                  const isEditingThis = editingSupplier?.id === s.id;
                  return (
                    <div
                      key={s.id}
                      className={`rounded-xl border p-4 ${
                        isDark
                          ? "border-[#3B2316] bg-[#1A0F0A]"
                          : "border-[#E6D5C3] bg-[#FAF5EE]"
                      }`}
                    >
                      {isEditingThis ? (
                        <form
                          action={async (formData) => {
                            try {
                              await updateSupplier(formData);
                              setEditingSupplier(null);
                            } catch (err: unknown) {
                              await showAlert({
                                title: "No se pudo actualizar el proveedor",
                                message:
                                  err instanceof Error
                                    ? err.message
                                    : "Error al actualizar proveedor",
                                variant: "warning",
                              });
                            }
                          }}
                          className="space-y-2.5"
                        >
                          <input type="hidden" name="id" value={s.id} />
                          <input
                            type="text"
                            name="name"
                            defaultValue={s.name}
                            required
                            placeholder="Nombre"
                            className={`w-full rounded-lg border px-2.5 py-1.5 text-sm font-bold ${
                              isDark
                                ? "border-[#543422] bg-[#24160E] text-white"
                                : "border-[#D8C3AE] bg-white text-[#291811]"
                            }`}
                          />
                          <input
                            type="text"
                            name="phone"
                            defaultValue={s.phone ?? ""}
                            placeholder="Teléfono / WhatsApp"
                            className={`w-full rounded-lg border px-2.5 py-1.5 text-sm ${
                              isDark
                                ? "border-[#543422] bg-[#24160E] text-white"
                                : "border-[#D8C3AE] bg-white text-[#291811]"
                            }`}
                          />
                          <input
                            type="text"
                            name="notes"
                            defaultValue={s.notes ?? ""}
                            placeholder="Notas / días de entrega"
                            className={`w-full rounded-lg border px-2.5 py-1.5 text-sm ${
                              isDark
                                ? "border-[#543422] bg-[#24160E] text-white"
                                : "border-[#D8C3AE] bg-white text-[#291811]"
                            }`}
                          />
                          <div className="flex justify-end gap-2 pt-1">
                            <button
                              type="button"
                              onClick={() => setEditingSupplier(null)}
                              className="rounded-lg border border-[#D8C3AE] px-2.5 py-1 text-xs font-bold text-[#A37B5C] cursor-pointer"
                            >
                              Cancelar
                            </button>
                            <button
                              type="submit"
                              className="rounded-lg bg-[#166534] px-3 py-1 text-xs font-bold text-white cursor-pointer"
                            >
                              Guardar
                            </button>
                          </div>
                        </form>
                      ) : (
                        <div>
                          <div className="flex items-start justify-between gap-2">
                            <div className="text-base font-bold">{s.name}</div>
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => setEditingSupplier(s)}
                                title="Editar proveedor"
                                className="rounded-lg p-1.5 text-[#E0533C] transition hover:bg-[#E0533C]/10 cursor-pointer"
                              >
                                <Edit3 className="h-4 w-4" />
                              </button>
                              <button
                                type="button"
                                onClick={async () => {
                                  const ok = await showConfirm({
                                    title: "Eliminar Proveedor",
                                    message: `¿Seguro que querés eliminar al proveedor "${s.name}"?\n\nLos productos que tenga asignados quedarán sin proveedor.`,
                                    confirmText: "Sí, eliminar",
                                    variant: "error",
                                  });
                                  if (!ok) return;
                                  try {
                                    await deleteSupplier(s.id);
                                  } catch (err: unknown) {
                                    await showAlert({
                                      title: "No se pudo eliminar",
                                      message:
                                        err instanceof Error
                                          ? err.message
                                          : "Error al eliminar proveedor",
                                      variant: "error",
                                    });
                                  }
                                }}
                                title="Eliminar proveedor"
                                className="rounded-lg p-1.5 text-[#B91C2E] transition hover:bg-[#B91C2E]/10 cursor-pointer"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </div>
                          </div>
                          {s.phone && (
                            <div className="mt-1 text-sm font-semibold text-[#E0533C]">
                              Tel: {s.phone}
                            </div>
                          )}
                          {s.notes && (
                            <div className="mt-1.5 text-sm text-[#A37B5C] italic">
                              {s.notes}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              <form
                action={createSupplier}
                className="mt-6 space-y-4 border-t border-[#EFE5DC]/20 pt-5"
              >
                <h3 className="text-sm font-bold uppercase text-[#E0533C]">
                  Agregar Nuevo Proveedor
                </h3>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <input
                    type="text"
                    name="name"
                    placeholder="Nombre de distribuidora"
                    required
                    className={`w-full rounded-xl border px-3.5 py-2.5 text-base ${
                      isDark
                        ? "border-[#543422] bg-[#1A0F0A] text-white"
                        : "border-[#D8C3AE] bg-white text-[#291811]"
                    }`}
                  />
                  <input
                    type="text"
                    name="phone"
                    placeholder="Teléfono / WhatsApp"
                    className={`w-full rounded-xl border px-3.5 py-2.5 text-base ${
                      isDark
                        ? "border-[#543422] bg-[#1A0F0A] text-white"
                        : "border-[#D8C3AE] bg-white text-[#291811]"
                    }`}
                  />
                </div>
                <input
                  type="text"
                  name="notes"
                  placeholder="Días de reparto o marcas que trabaja"
                  className={`w-full rounded-xl border px-3.5 py-2.5 text-base ${
                    isDark
                      ? "border-[#543422] bg-[#1A0F0A] text-white"
                      : "border-[#D8C3AE] bg-white text-[#291811]"
                  }`}
                />
                <button
                  type="submit"
                  className="rounded-xl bg-[#B91C2E] px-6 py-3 text-sm font-bold text-white transition hover:bg-[#991524] cursor-pointer"
                >
                  + Guardar Proveedor
                </button>
              </form>
            </div>

            {/* CATEGORÍAS */}
            <div
              className={`rounded-2xl border p-6 shadow-xs lg:col-span-5 ${
                isDark
                  ? "border-[#4A2E20] bg-[#24160E]"
                  : "border-[#E6D5C3] bg-[#FFFDF9]"
              }`}
            >
              <div className="mb-5 flex items-center gap-3 border-b border-[#EFE5DC]/20 pb-4">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#542811] text-white">
                  <FolderPlus className="h-6 w-6" />
                </div>
                <div>
                  <h2 className="text-xl font-extrabold">
                    Categorías del Local ({categories.length})
                  </h2>
                  <p className="text-sm text-[#A37B5C]">
                    Podés corregir el nombre con el lápiz o eliminar categorías vacías
                  </p>
                </div>
              </div>

              <div className="mb-5 space-y-2.5">
                {categories.map((cat) => {
                  const isEditingCat = editingCategoryId === cat.id;
                  const prodCount = products.filter(
                    (p) => p.categoryId === cat.id
                  ).length;

                  return (
                    <div
                      key={cat.id}
                      className={`flex items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-sm font-bold ${
                        isDark
                          ? "border-[#543422] bg-[#1A0F0A] text-[#E5C9B0]"
                          : "border-[#E6D5C3] bg-[#FAF2E8] text-[#542811]"
                      }`}
                    >
                      {isEditingCat ? (
                        <div className="flex flex-1 items-center gap-2">
                          <input
                            type="text"
                            value={editingCategoryName}
                            onChange={(e) =>
                              setEditingCategoryName(e.target.value)
                            }
                            className={`flex-1 rounded-lg border px-2.5 py-1 text-sm font-bold ${
                              isDark
                                ? "border-[#543422] bg-[#24160E] text-white"
                                : "border-[#D8C3AE] bg-white text-[#291811]"
                            }`}
                          />
                          <button
                            type="button"
                            onClick={async () => {
                              try {
                                await updateCategory(
                                  cat.id,
                                  editingCategoryName
                                );
                                setEditingCategoryId(null);
                              } catch (err: unknown) {
                                await showAlert({
                                  title: "No se pudo renombrar la categoría",
                                  message:
                                    err instanceof Error
                                      ? err.message
                                      : "Error al renombrar categoría",
                                  variant: "warning",
                                });
                              }
                            }}
                            title="Guardar nombre"
                            className="rounded-lg bg-[#166534] p-1.5 text-white cursor-pointer"
                          >
                            <Check className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingCategoryId(null)}
                            title="Cancelar"
                            className="rounded-lg bg-[#B91C2E]/20 p-1.5 text-[#B91C2E] cursor-pointer"
                          >
                            <X className="h-4 w-4" />
                          </button>
                        </div>
                      ) : (
                        <>
                          <div>
                            <span>{cat.name}</span>
                            <span className="ml-2 text-xs font-medium text-[#A37B5C]">
                              ({prodCount} prod.)
                            </span>
                          </div>

                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingCategoryId(cat.id);
                                setEditingCategoryName(cat.name);
                              }}
                              title="Editar nombre de categoría"
                              className="rounded-lg p-1.5 text-[#E0533C] transition hover:bg-[#E0533C]/10 cursor-pointer"
                            >
                              <Edit3 className="h-4 w-4" />
                            </button>

                            <button
                              type="button"
                              onClick={async () => {
                                if (prodCount > 0) {
                                  await showAlert({
                                    title: "Categoría con Productos Asociados",
                                    message: `La categoría "${cat.name}" tiene ${prodCount} producto(s) cargado(s).\n\nSi la escribiste mal, usá el botón del lápiz (Editar) para corregir el nombre sin perder los productos.`,
                                    variant: "warning",
                                  });
                                  return;
                                }
                                const ok = await showConfirm({
                                  title: "Eliminar Categoría",
                                  message: `¿Confirmás eliminar la categoría vacía "${cat.name}"?`,
                                  confirmText: "Sí, eliminar",
                                  variant: "error",
                                });
                                if (!ok) return;
                                try {
                                  await deleteCategory(cat.id);
                                } catch (err: unknown) {
                                  await showAlert({
                                    title: "No se pudo eliminar",
                                    message:
                                      err instanceof Error
                                        ? err.message
                                        : "Error al eliminar categoría",
                                    variant: "error",
                                  });
                                }
                              }}
                              title="Eliminar categoría"
                              className="rounded-lg p-1.5 text-[#B91C2E] transition hover:bg-[#B91C2E]/10 cursor-pointer"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  );
                })}
              </div>

              <form
                action={async (formData) => {
                  try {
                    await createCategory(formData);
                  } catch (err: unknown) {
                    await showAlert({
                      title: "No se pudo crear la categoría",
                      message:
                        err instanceof Error
                          ? err.message
                          : "Error al crear categoría",
                      variant: "warning",
                    });
                  }
                }}
                className="space-y-4 border-t border-[#EFE5DC]/20 pt-5"
              >
                <h3 className="text-sm font-bold uppercase text-[#E0533C]">
                  Crear Nueva Categoría
                </h3>
                <input
                  type="text"
                  name="name"
                  placeholder="Ej: Aves y Peces, Camas y Cuchas, Golosinas..."
                  required
                  className={`w-full rounded-xl border px-3.5 py-2.5 text-base ${
                    isDark
                      ? "border-[#543422] bg-[#1A0F0A] text-white"
                      : "border-[#D8C3AE] bg-white text-[#291811]"
                  }`}
                />
                <button
                  type="submit"
                  className="w-full rounded-xl bg-[#542811] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#3D1B0A] cursor-pointer"
                >
                  + Crear Categoría
                </button>
              </form>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
