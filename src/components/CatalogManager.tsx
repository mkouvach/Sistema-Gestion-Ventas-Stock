"use client";

import { useState, useTransition } from "react";
import {
  bulkAdjustPricesByPercent,
  createProduct,
  deleteProduct,
  updateProduct,
} from "@/actions/stock.actions";
import { OpenBagButton } from "@/components/OpenBagButton";
import { useBuenaPataDialog } from "@/components/BuenaPataDialog";
import {
  Edit3,
  Filter,
  PackagePlus,
  PawPrint,
  Scale,
  Search,
  Trash2,
  TrendingUp,
  X,
} from "lucide-react";

interface CategoryItem {
  id: number;
  name: string;
}

interface SupplierItem {
  id: number;
  name: string;
}

export interface ProductWithRelations {
  id: number;
  sku: string;
  name: string;
  costPrice: number;
  salePrice: number;
  currentStock: number;
  minStock: number;
  allowLooseSale: boolean;
  bagWeightKg: number | null;
  loosePricePerKg: number | null;
  categoryId: number;
  supplierId: number | null;
  category: CategoryItem;
  supplier: SupplierItem | null;
}

interface CatalogManagerProps {
  products: ProductWithRelations[];
  categories: CategoryItem[];
  suppliers: SupplierItem[];
  isDark?: boolean;
}

export function CatalogManager({
  products,
  categories,
  suppliers,
  isDark = false,
}: CatalogManagerProps) {
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("ALL");
  const [filterMode, setFilterMode] = useState<"ALL" | "LOW_STOCK">("ALL");
  const [showNewForm, setShowNewForm] = useState(false);
  const [showBulkPriceForm, setShowBulkPriceForm] = useState(false);
  const [bulkTargetType, setBulkTargetType] = useState<string>("ALL");
  const [editingProduct, setEditingProduct] =
    useState<ProductWithRelations | null>(null);
  const [newFormCatId, setNewFormCatId] = useState<number>(
    categories[0]?.id ?? 0
  );
  const [editFormCatId, setEditFormCatId] = useState<number>(0);
  const [isPending, startTransition] = useTransition();
  const { showAlert, showConfirm } = useBuenaPataDialog();

  // Detecta si la categoría seleccionada corresponde a Alimentos / Balanceados (que usan bolsas y venta por KG)
  const checkIsFoodCategory = (catId: number) => {
    const cat = categories.find((c) => c.id === Number(catId));
    if (!cat) return false;
    const lower = cat.name.toLowerCase();
    return (
      lower.includes("alimento") ||
      lower.includes("balanceado") ||
      lower.includes("comida")
    );
  };

  const isNewProdFood = checkIsFoodCategory(newFormCatId);
  const isEditProdFood = checkIsFoodCategory(editFormCatId);

  const filteredProducts = products.filter((p) => {
    const matchesSearch =
      p.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      p.sku.toLowerCase().includes(searchTerm.toLowerCase());

    const matchesCategory =
      selectedCategory === "ALL" || p.categoryId === Number(selectedCategory);

    const matchesMode =
      filterMode === "ALL" ||
      (filterMode === "LOW_STOCK" && p.currentStock <= p.minStock);

    return matchesSearch && matchesCategory && matchesMode;
  });

  const handleDelete = async (product: ProductWithRelations) => {
    const ok = await showConfirm({
      title: "Eliminar Producto",
      message: `¿Seguro que querés eliminar "${product.name}" (SKU: ${product.sku}) del catálogo de Buena Pata?`,
      confirmText: "Sí, eliminar",
      variant: "error",
    });
    if (!ok) return;

    startTransition(async () => {
      try {
        await deleteProduct(product.id);
      } catch (err: unknown) {
        await showAlert({
          title: "No se pudo eliminar",
          message:
            err instanceof Error ? err.message : "Error al eliminar producto",
          variant: "error",
        });
      }
    });
  };

  const handleEditSubmit = async (formData: FormData) => {
    startTransition(async () => {
      try {
        await updateProduct(formData);
        setEditingProduct(null);
      } catch (err: unknown) {
        await showAlert({
          title: "Revisá los datos del producto",
          message:
            err instanceof Error
              ? err.message
              : "Error al actualizar producto",
          variant: "warning",
        });
      }
    });
  };

  const handleCreateSubmit = async (formData: FormData) => {
    startTransition(async () => {
      try {
        await createProduct(formData);
        setShowNewForm(false);
      } catch (err: unknown) {
        await showAlert({
          title: "No se pudo crear el producto",
          message:
            err instanceof Error ? err.message : "Error al crear producto",
          variant: "warning",
        });
      }
    });
  };

  return (
    <div className="space-y-6">
      {/* Botón Desplegable para Nuevo Producto */}
      <div
        className={`rounded-2xl border p-6 shadow-xs transition ${isDark
            ? "border-[#4A2E20] bg-[#24160E]"
            : "border-[#E6D5C3] bg-[#FFFDF9]"
          }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#542811] text-[#FFFDF9]">
              <PackagePlus className="h-6 w-6" />
            </div>
            <div>
              <h2
                className={`text-lg font-extrabold ${isDark ? "text-[#FAF5EE]" : "text-[#291811]"
                  }`}
              >
                Alta y Gestión de Productos
              </h2>
              <p
                className={`text-sm ${isDark ? "text-[#C8B29E]" : "text-[#7A523A]"
                  }`}
              >
                El stock se controla en bolsas o unidades. Si se vende suelto, indicá el precio por KG.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                setShowBulkPriceForm(!showBulkPriceForm);
                if (!showBulkPriceForm) setShowNewForm(false);
              }}
              className={`inline-flex items-center gap-2 rounded-xl border px-4 py-3 text-sm font-bold transition cursor-pointer ${
                isDark
                  ? "border-[#543422] bg-[#1A0F0A] text-[#F4A261] hover:bg-[#3B2316]"
                  : "border-[#D8C3AE] bg-[#FAF2E8] text-[#542811] hover:bg-[#EFE5DC]"
              }`}
            >
              <TrendingUp className="h-5 w-5 text-[#E0533C]" />
              {showBulkPriceForm
                ? "Cerrar Ajuste %"
                : "Actualizar Precios por %"}
            </button>

            <button
              type="button"
              onClick={() => {
                setShowNewForm(!showNewForm);
                if (!showNewForm) setShowBulkPriceForm(false);
              }}
              className="inline-flex items-center gap-2 rounded-xl bg-[#B91C2E] px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-[#991524] cursor-pointer"
            >
              <PackagePlus className="h-5 w-5" />
              {showNewForm ? "Cerrar Formulario" : "+ Nuevo Producto"}
            </button>
          </div>
        </div>

        {/* Panel Desplegable: Aumento / Ajuste Masivo de Precios por % */}
        {showBulkPriceForm && (
          <form
            action={async (formData) => {
              const pct = formData.get("percent");
              const ok = await showConfirm({
                title: "Confirmar Ajuste de Precios",
                message: `¿Confirmás aplicar un ${pct}% de ajuste a los precios (costo, bolsa y kg suelto) del grupo seleccionado?`,
                confirmText: "Sí, actualizar precios",
                variant: "confirm",
              });
              if (!ok) return;
              startTransition(async () => {
                try {
                  const res = await bulkAdjustPricesByPercent(formData);
                  await showAlert({
                    title: "¡Precios Actualizados!",
                    message: `Se actualizaron correctamente los precios de ${res.updatedCount} producto(s).`,
                    variant: "success",
                  });
                  setShowBulkPriceForm(false);
                } catch (err: unknown) {
                  await showAlert({
                    title: "No se pudieron actualizar los precios",
                    message:
                      err instanceof Error
                        ? err.message
                        : "Error al actualizar precios",
                    variant: "warning",
                  });
                }
              });
            }}
            className={`mt-6 space-y-4 border-t pt-5 ${
              isDark ? "border-[#3B2316]" : "border-[#EFE5DC]"
            }`}
          >
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
              <div>
                <label className="block text-sm font-bold text-[#E0533C]">
                  Porcentaje (%) — Ej: 10 o 15
                </label>
                <input
                  type="number"
                  name="percent"
                  step="0.5"
                  placeholder="Ej: 10 para +10%"
                  required
                  className={`mt-1.5 w-full rounded-xl border px-3.5 py-2.5 text-base font-bold ${
                    isDark
                      ? "border-[#543422] bg-[#1A0F0A] text-white"
                      : "border-[#D8C3AE] bg-white text-[#291811]"
                  }`}
                />
              </div>

              <div>
                <label className="block text-sm font-bold">Aplicar a:</label>
                <select
                  name="targetType"
                  value={bulkTargetType}
                  onChange={(e) => setBulkTargetType(e.target.value)}
                  className={`mt-1.5 w-full rounded-xl border px-3.5 py-2.5 text-base ${
                    isDark
                      ? "border-[#543422] bg-[#1A0F0A] text-white"
                      : "border-[#D8C3AE] bg-white text-[#291811]"
                  }`}
                >
                  <option value="ALL">Todo el catálogo</option>
                  <option value="CATEGORY">Una Categoría específica</option>
                  <option value="SUPPLIER">Un Proveedor específico</option>
                </select>
              </div>

              <div>
                {bulkTargetType === "CATEGORY" && (
                  <>
                    <label className="block text-sm font-bold">
                      Elegir Categoría
                    </label>
                    <select
                      name="targetId"
                      className={`mt-1.5 w-full rounded-xl border px-3.5 py-2.5 text-base ${
                        isDark
                          ? "border-[#543422] bg-[#1A0F0A] text-white"
                          : "border-[#D8C3AE] bg-white text-[#291811]"
                      }`}
                    >
                      {categories.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </>
                )}

                {bulkTargetType === "SUPPLIER" && (
                  <>
                    <label className="block text-sm font-bold">
                      Elegir Proveedor
                    </label>
                    <select
                      name="targetId"
                      className={`mt-1.5 w-full rounded-xl border px-3.5 py-2.5 text-base ${
                        isDark
                          ? "border-[#543422] bg-[#1A0F0A] text-white"
                          : "border-[#D8C3AE] bg-white text-[#291811]"
                      }`}
                    >
                      {suppliers.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                  </>
                )}
              </div>

              <div className="flex items-end">
                <button
                  type="submit"
                  disabled={isPending}
                  className="w-full rounded-xl bg-[#542811] px-5 py-2.5 text-base font-bold text-white transition hover:bg-[#3D1B0A] cursor-pointer"
                >
                  {isPending ? "Aplicando..." : "Aplicar Ajuste %"}
                </button>
              </div>
            </div>
          </form>
        )}

        {showNewForm && (
          <form
            action={handleCreateSubmit}
            className={`mt-6 space-y-5 border-t pt-6 ${
              isDark ? "border-[#3B2316]" : "border-[#EFE5DC]"
            }`}
          >
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
              <div>
                <label className="block text-sm font-bold">Categoría</label>
                <select
                  name="categoryId"
                  value={newFormCatId}
                  onChange={(e) => setNewFormCatId(Number(e.target.value))}
                  required
                  className={`mt-1.5 w-full rounded-xl border px-3.5 py-2.5 text-base font-semibold ${
                    isDark
                      ? "border-[#543422] bg-[#1A0F0A] text-white"
                      : "border-[#D8C3AE] bg-white text-[#291811]"
                  }`}
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-bold text-[#B91C2E]">
                  Código / SKU
                </label>
                <input
                  type="text"
                  name="sku"
                  placeholder={isNewProdFood ? "Ej: PRO-AD-21KG" : "Ej: JUG-HUESO-M"}
                  required
                  className={`mt-1.5 w-full rounded-xl border px-3.5 py-2.5 text-base ${
                    isDark
                      ? "border-[#543422] bg-[#1A0F0A] text-white"
                      : "border-[#D8C3AE] bg-white text-[#291811]"
                  }`}
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-sm font-bold text-[#B91C2E]">
                  Nombre del Producto
                </label>
                <input
                  type="text"
                  name="name"
                  placeholder={
                    isNewProdFood
                      ? "Ej: Purina Pro Plan Adulto x 21kg"
                      : "Ej: Juguete Mordillo Goma Maciza"
                  }
                  required
                  className={`mt-1.5 w-full rounded-xl border px-3.5 py-2.5 text-base ${
                    isDark
                      ? "border-[#543422] bg-[#1A0F0A] text-white"
                      : "border-[#D8C3AE] bg-white text-[#291811]"
                  }`}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              <div>
                <label className="block text-sm font-bold">
                  {isNewProdFood ? "Costo por Bolsa ($)" : "Costo Unitario ($)"}
                </label>
                <input
                  type="number"
                  name="costPrice"
                  step="0.01"
                  defaultValue="0"
                  required
                  className={`mt-1.5 w-full rounded-xl border px-3.5 py-2.5 text-base ${
                    isDark
                      ? "border-[#543422] bg-[#1A0F0A] text-white"
                      : "border-[#D8C3AE] bg-white text-[#291811]"
                  }`}
                />
              </div>

              <div>
                <label className="block text-sm font-bold">
                  {isNewProdFood ? "Precio por Bolsa ($)" : "Precio Venta ($)"}
                </label>
                <input
                  type="number"
                  name="salePrice"
                  step="0.01"
                  defaultValue="0"
                  required
                  className={`mt-1.5 w-full rounded-xl border px-3.5 py-2.5 text-base ${
                    isDark
                      ? "border-[#543422] bg-[#1A0F0A] text-white"
                      : "border-[#D8C3AE] bg-white text-[#291811]"
                  }`}
                />
              </div>

              <div>
                <label className="block text-sm font-bold">
                  {isNewProdFood
                    ? "Stock Inicial (Bolsas)"
                    : "Stock Inicial (Unid.)"}
                </label>
                <input
                  type="number"
                  name="initialStock"
                  step="1"
                  min="0"
                  defaultValue="0"
                  className={`mt-1.5 w-full rounded-xl border px-3.5 py-2.5 text-base ${
                    isDark
                      ? "border-[#543422] bg-[#1A0F0A] text-white"
                      : "border-[#D8C3AE] bg-white text-[#291811]"
                  }`}
                />
              </div>

              <div>
                <label className="block text-sm font-bold">
                  Stock Mínimo (Alerta)
                </label>
                <input
                  type="number"
                  name="minStock"
                  step="1"
                  min="0"
                  defaultValue="2"
                  className={`mt-1.5 w-full rounded-xl border px-3.5 py-2.5 text-base ${
                    isDark
                      ? "border-[#543422] bg-[#1A0F0A] text-white"
                      : "border-[#D8C3AE] bg-white text-[#291811]"
                  }`}
                />
              </div>
            </div>

            {/* Campos exclusivos para Alimentos (Se ocultan si es Juguete, Accesorio, Farmacia, etc.) */}
            {isNewProdFood && (
              <div className="grid grid-cols-1 gap-4 rounded-xl border border-[#E0533C]/30 bg-[#FFF5F2]/60 p-4 sm:grid-cols-3">
                <div>
                  <label className="block text-sm font-bold text-[#E0533C]">
                    Kg de la Bolsa (Opcional)
                  </label>
                  <input
                    type="number"
                    name="bagWeightKg"
                    step="0.5"
                    placeholder="Ej: 15 o 21"
                    className={`mt-1.5 w-full rounded-xl border px-3.5 py-2.5 text-base ${
                      isDark
                        ? "border-[#E0533C]/50 bg-[#2C1810] text-white"
                        : "border-[#E0533C]/50 bg-white text-[#291811]"
                    }`}
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-sm font-bold text-[#E0533C]">
                    Precio x 1 KG Suelto ($) — Dejar vacío si no se vende suelto
                  </label>
                  <input
                    type="number"
                    name="loosePricePerKg"
                    step="0.01"
                    placeholder="Ej: 6500 (Dejar vacío si solo se vende por bolsa)"
                    className={`mt-1.5 w-full rounded-xl border px-3.5 py-2.5 text-base ${
                      isDark
                        ? "border-[#E0533C]/50 bg-[#2C1810] text-white"
                        : "border-[#E0533C]/50 bg-white text-[#291811]"
                    }`}
                  />
                </div>
              </div>
            )}

            <div className="flex items-center justify-between gap-4 pt-2">
              <div className="flex-1">
                <select
                  name="supplierId"
                  className={`w-full rounded-xl border px-3.5 py-2.5 text-sm ${
                    isDark
                      ? "border-[#543422] bg-[#1A0F0A] text-[#E5C9B0]"
                      : "border-[#D8C3AE] bg-white text-[#542811]"
                  }`}
                >
                  <option value="">-- Proveedor Habitual (Opcional) --</option>
                  {suppliers.map((s) => (
                    <option key={s.id} value={s.id}>
                      Proveedor: {s.name}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="submit"
                disabled={isPending}
                className="rounded-xl bg-[#542811] px-6 py-3 text-base font-bold text-[#FFFDF9] shadow-sm transition hover:bg-[#3D1B0A] cursor-pointer"
              >
                {isPending ? "Guardando..." : "Guardar Producto"}
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Tabla Principal */}
      <section
        className={`overflow-hidden rounded-2xl border shadow-xs ${isDark
            ? "border-[#4A2E20] bg-[#24160E]"
            : "border-[#E6D5C3] bg-[#FFFDF9]"
          }`}
      >
        <div
          className={`border-b px-6 py-5 ${isDark
              ? "border-[#3B2316] bg-[#2F1C12]"
              : "border-[#EFE5DC] bg-[#F7EDE2]"
            }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <PawPrint className="h-6 w-6 text-[#B91C2E]" />
              <div>
                <h2
                  className={`text-xl font-extrabold ${isDark ? "text-[#FAF5EE]" : "text-[#291811]"
                    }`}
                >
                  Inventario de Productos ({filteredProducts.length})
                </h2>
                <p
                  className={`text-sm ${isDark ? "text-[#C8B29E]" : "text-[#6E4730]"
                    }`}
                >
                  Cuando se abre una bolsa en el local para vender por peso, presioná{" "}
                  <strong>&quot;Abrir 1 Bolsa (-1)&quot;</strong>
                </p>
              </div>
            </div>

            {/* Buscador y Filtros */}
            <div className="flex flex-wrap items-center gap-3">
              <div className="relative">
                <Search className="pointer-events-none absolute top-3 left-3.5 h-4 w-4 text-[#8C6B53]" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Buscar SKU o nombre..."
                  className={`w-64 rounded-xl border py-2 pr-3.5 pl-10 text-sm font-medium focus:border-[#B91C2E] focus:outline-none ${isDark
                      ? "border-[#543422] bg-[#1A0F0A] text-white"
                      : "border-[#D8C3AE] bg-white text-[#291811]"
                    }`}
                />
              </div>

              <div className="flex items-center gap-2">
                <Filter className="h-4 w-4 text-[#E0533C]" />
                <select
                  value={selectedCategory}
                  onChange={(e) => setSelectedCategory(e.target.value)}
                  className={`rounded-xl border px-3.5 py-2 text-sm font-semibold focus:border-[#B91C2E] focus:outline-none ${isDark
                      ? "border-[#543422] bg-[#1A0F0A] text-white"
                      : "border-[#D8C3AE] bg-white text-[#542811]"
                    }`}
                >
                  <option value="ALL">Todas las categorías</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div
                className={`flex rounded-xl border p-1 text-sm font-bold ${isDark
                    ? "border-[#543422] bg-[#1A0F0A]"
                    : "border-[#D8C3AE] bg-white"
                  }`}
              >
                <button
                  type="button"
                  onClick={() => setFilterMode("ALL")}
                  className={`rounded-lg px-3 py-1.5 transition cursor-pointer ${filterMode === "ALL"
                      ? "bg-[#542811] text-white"
                      : isDark
                        ? "text-[#E5C9B0]"
                        : "text-[#542811]"
                    }`}
                >
                  Todos
                </button>
                <button
                  type="button"
                  onClick={() => setFilterMode("LOW_STOCK")}
                  className={`rounded-lg px-3 py-1.5 transition cursor-pointer ${filterMode === "LOW_STOCK"
                      ? "bg-[#B91C2E] text-white"
                      : "text-[#B91C2E]"
                    }`}
                >
                  Stock Bajo
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Tabla */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-base">
            <thead
              className={`border-b text-sm font-bold uppercase ${isDark
                  ? "border-[#3B2316] bg-[#1F120B] text-[#E5C9B0]"
                  : "border-[#E6D5C3] bg-[#FAF2E8] text-[#542811]"
                }`}
            >
              <tr>
                <th className="px-5 py-4">SKU</th>
                <th className="px-5 py-4">Producto</th>
                <th className="px-5 py-4">Categoría</th>
                <th className="px-5 py-4 text-right">Costo</th>
                <th className="px-5 py-4 text-right">Precio Bolsa / Unid.</th>
                <th className="px-5 py-4 text-right">Precio x KG Suelto</th>
                <th className="px-5 py-4 text-center">Stock</th>
                <th className="px-5 py-4 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody
              className={`divide-y ${isDark ? "divide-[#3B2316]" : "divide-[#EFE5DC]"
                }`}
            >
              {filteredProducts.length === 0 ? (
                <tr>
                  <td
                    colSpan={8}
                    className="px-6 py-12 text-center text-base text-[#8C6B53]"
                  >
                    No hay productos que coincidan con el filtro.
                  </td>
                </tr>
              ) : (
                filteredProducts.map((product) => {
                  const isLow = product.currentStock <= product.minStock;
                  return (
                    <tr
                      key={product.id}
                      className={
                        isLow
                          ? isDark
                            ? "bg-[#3D1218]/60 hover:bg-[#3D1218]"
                            : "bg-[#FDF2F3] hover:bg-[#FCE7E9]"
                          : isDark
                            ? "hover:bg-[#2F1C12]"
                            : "hover:bg-[#FAF5EE]"
                      }
                    >
                      <td className="px-5 py-4 font-mono text-sm font-bold text-[#A37B5C]">
                        {product.sku}
                      </td>
                      <td className="px-5 py-4">
                        <div
                          className={`text-base font-bold ${isDark ? "text-[#FAF5EE]" : "text-[#291811]"
                            }`}
                        >
                          {product.name}
                        </div>
                        {product.supplier && (
                          <div className="mt-0.5 text-sm text-[#A37B5C]">
                            Prov: {product.supplier.name}
                          </div>
                        )}
                      </td>
                      <td className="px-5 py-4">
                        <span
                          className={`inline-block rounded-lg border px-3 py-1 text-sm font-semibold ${isDark
                              ? "border-[#543422] bg-[#2F1C12] text-[#E5C9B0]"
                              : "border-[#E6D5C3] bg-[#FAF2E8] text-[#542811]"
                            }`}
                        >
                          {product.category.name}
                        </span>
                      </td>
                      <td className="px-5 py-4 text-right text-base text-[#A37B5C]">
                        ${product.costPrice.toLocaleString("es-AR")}
                      </td>
                      <td
                        className={`px-5 py-4 text-right text-base font-bold ${isDark ? "text-white" : "text-[#291811]"
                          }`}
                      >
                        ${product.salePrice.toLocaleString("es-AR")}
                      </td>
                      <td className="px-5 py-4 text-right">
                        {product.allowLooseSale && product.loosePricePerKg ? (
                          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E0533C]/40 bg-[#FFF0EB] px-3 py-1 text-sm font-bold text-[#B91C2E]">
                            <Scale className="h-4 w-4 text-[#E0533C]" />$
                            {product.loosePricePerKg.toLocaleString("es-AR")} /kg
                          </span>
                        ) : (
                          <span className="text-sm text-[#A38773]">
                            Por unidad
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-4 text-center">
                        <span
                          className={`inline-flex items-center gap-1 rounded-xl px-3.5 py-1.5 text-sm font-extrabold ${isLow
                              ? "bg-[#B91C2E] text-white shadow-2xs"
                              : "bg-[#E7F5EC] text-[#166534]"
                            }`}
                        >
                          {product.currentStock}{" "}
                          {product.allowLooseSale ? "BOLSAS" : "UNID."}
                        </span>
                        <div className="mt-1 text-xs font-medium text-[#A37B5C]">
                          Mín: {product.minStock}
                        </div>
                      </td>
                      <td className="px-5 py-4 text-right">
                        <div className="flex items-center justify-end gap-2">
                          {product.allowLooseSale && (
                            <OpenBagButton
                              productId={product.id}
                              productName={product.name}
                              bagWeightKg={product.bagWeightKg}
                              disabled={product.currentStock < 1}
                            />
                          )}

                          <button
                            type="button"
                            onClick={() => {
                              setEditingProduct(product);
                              setEditFormCatId(product.categoryId);
                            }}
                            title="Editar precios, nombre o stock"
                            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-sm font-bold transition cursor-pointer ${isDark
                                ? "border-[#543422] bg-[#1A0F0A] text-[#FAF5EE] hover:bg-[#3B2316]"
                                : "border-[#D8C3AE] bg-white text-[#542811] hover:bg-[#FAF2E8]"
                              }`}
                          >
                            <Edit3 className="h-4 w-4 text-[#E0533C]" />
                            Editar
                          </button>

                          <button
                            type="button"
                            disabled={isPending}
                            onClick={() => handleDelete(product)}
                            title="Eliminar producto"
                            className="inline-flex items-center justify-center rounded-xl border border-[#B91C2E]/30 bg-white/90 p-2 text-[#B91C2E] transition hover:bg-[#FDF2F3] cursor-pointer"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Modal de Edición de Producto */}
      {editingProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-2xl overflow-hidden rounded-2xl border-2 border-[#542811] bg-[#FFFDF9] text-[#291811] shadow-2xl">
            <div className="bp-wood-banner flex items-center justify-between px-6 py-5 text-white">
              <div>
                <h3 className="text-lg font-extrabold">
                  Editar Producto — Buena Pata
                </h3>
                <p className="text-sm text-[#E5C9B0]">
                  Actualizá precios, stock o configuración de venta por peso
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingProduct(null)}
                className="rounded-lg bg-white/10 p-2 text-white hover:bg-white/20 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form action={handleEditSubmit} className="space-y-5 p-6">
              <input type="hidden" name="id" value={editingProduct.id} />

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-sm font-bold text-[#4A2511]">
                    Categoría
                  </label>
                  <select
                    name="categoryId"
                    value={editFormCatId}
                    onChange={(e) => setEditFormCatId(Number(e.target.value))}
                    className="mt-1.5 w-full rounded-xl border border-[#D8C3AE] bg-white px-3.5 py-2.5 text-base font-semibold"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-bold text-[#4A2511]">
                    Proveedor
                  </label>
                  <select
                    name="supplierId"
                    defaultValue={editingProduct.supplierId ?? ""}
                    className="mt-1.5 w-full rounded-xl border border-[#D8C3AE] bg-white px-3.5 py-2.5 text-base"
                  >
                    <option value="">-- Sin proveedor asignado --</option>
                    {suppliers.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className="block text-sm font-bold text-[#4A2511]">
                    SKU / Código
                  </label>
                  <input
                    type="text"
                    name="sku"
                    defaultValue={editingProduct.sku}
                    required
                    className="mt-1.5 w-full rounded-xl border border-[#D8C3AE] bg-white px-3.5 py-2.5 text-base"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-sm font-bold text-[#4A2511]">
                    Nombre del Producto
                  </label>
                  <input
                    type="text"
                    name="name"
                    defaultValue={editingProduct.name}
                    required
                    className="mt-1.5 w-full rounded-xl border border-[#D8C3AE] bg-white px-3.5 py-2.5 text-base"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                <div>
                  <label className="block text-sm font-bold text-[#4A2511]">
                    {isEditProdFood ? "Costo Bolsa ($)" : "Costo Unitario ($)"}
                  </label>
                  <input
                    type="number"
                    name="costPrice"
                    step="0.01"
                    defaultValue={editingProduct.costPrice}
                    required
                    className="mt-1.5 w-full rounded-xl border border-[#D8C3AE] bg-white px-3.5 py-2.5 text-base"
                  />
                </div>

                <div>
                  <label className="block text-sm font-bold text-[#4A2511]">
                    {isEditProdFood ? "Precio Bolsa ($)" : "Precio Venta ($)"}
                  </label>
                  <input
                    type="number"
                    name="salePrice"
                    step="0.01"
                    defaultValue={editingProduct.salePrice}
                    required
                    className="mt-1.5 w-full rounded-xl border border-[#D8C3AE] bg-white px-3.5 py-2.5 text-base"
                  />
                </div>

                <div>
                  <label className="block text-sm font-bold text-[#4A2511]">
                    {isEditProdFood ? "Stock (Bolsas)" : "Stock (Unid.)"}
                  </label>
                  <input
                    type="number"
                    name="currentStock"
                    step="1"
                    min="0"
                    defaultValue={editingProduct.currentStock}
                    required
                    className="mt-1.5 w-full rounded-xl border border-[#D8C3AE] bg-white px-3.5 py-2.5 text-base font-bold"
                  />
                </div>

                <div>
                  <label className="block text-sm font-bold text-[#4A2511]">
                    Stock Mínimo
                  </label>
                  <input
                    type="number"
                    name="minStock"
                    step="1"
                    min="0"
                    defaultValue={editingProduct.minStock}
                    required
                    className="mt-1.5 w-full rounded-xl border border-[#D8C3AE] bg-white px-3.5 py-2.5 text-base"
                  />
                </div>
              </div>

              {/* Solo se muestran los campos de bolsa y precio por KG si la categoría es de Alimentos */}
              {isEditProdFood && (
                <div className="grid grid-cols-1 gap-4 rounded-xl border border-[#E0533C]/40 bg-[#FFF5F2] p-4 sm:grid-cols-2">
                  <div>
                    <label className="block text-sm font-bold text-[#B91C2E]">
                      Kg de la Bolsa (Opcional)
                    </label>
                    <input
                      type="number"
                      name="bagWeightKg"
                      step="0.5"
                      defaultValue={editingProduct.bagWeightKg ?? ""}
                      placeholder="Ej: 15 o 21"
                      className="mt-1.5 w-full rounded-xl border border-[#E0533C]/50 bg-white px-3.5 py-2.5 text-base"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-bold text-[#B91C2E]">
                      Precio x 1 KG Suelto ($)
                    </label>
                    <input
                      type="number"
                      name="loosePricePerKg"
                      step="0.01"
                      defaultValue={editingProduct.loosePricePerKg ?? ""}
                      placeholder="Vacío si no se vende suelto"
                      className="mt-1.5 w-full rounded-xl border border-[#E0533C]/50 bg-white px-3.5 py-2.5 text-base"
                    />
                  </div>
                </div>
              )}

              <div className="flex items-center justify-end gap-3 border-t border-[#EFE5DC] pt-5">
                <button
                  type="button"
                  onClick={() => setEditingProduct(null)}
                  className="rounded-xl border border-[#D8C3AE] bg-white px-5 py-2.5 text-sm font-bold text-[#542811] hover:bg-[#FAF5EE] cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isPending}
                  className="rounded-xl bg-[#B91C2E] px-6 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-[#991524] disabled:opacity-50 cursor-pointer"
                >
                  {isPending ? "Guardando..." : "Guardar Cambios"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
