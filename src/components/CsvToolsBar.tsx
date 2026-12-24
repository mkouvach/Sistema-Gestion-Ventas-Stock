"use client";

import { useRef, useTransition } from "react";
import {
  clearAllProductsAndMovements,
  CsvProductRow,
  importProductsFromCsv,
} from "@/actions/stock.actions";
import { useBuenaPataDialog } from "@/components/BuenaPataDialog";
import { Download, FileSpreadsheet, Trash2, Upload } from "lucide-react";

interface ExportableProduct {
  sku: string;
  name: string;
  category: { name: string };
  costPrice: number;
  salePrice: number;
  loosePricePerKg: number | null;
  bagWeightKg: number | null;
  currentStock: number;
  minStock: number;
}

export function CsvToolsBar({ products }: { products: ExportableProduct[] }) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isPending, startTransition] = useTransition();
  const { showAlert, showConfirm } = useBuenaPataDialog();

  const handleDownloadTemplate = () => {
    const headers =
      "SKU;Nombre;Categoria;Costo;PrecioBolsa;PrecioKgSuelto;KgBolsa;StockActual;StockMinimo";
    const sample1 =
      "EX-AD-20KG;Purina Excellent Perro Adulto Bolsa x 20kg;Alimento Perros;49000;65000;3600;20;8;2";
    const sample2 =
      "COR-EXT-5M;Correa Extensible 5 Metros Reforzada;Accesorios y Juguetes;8500;14900;;;10;3";

    const csvContent = `\uFEFF${headers}\n${sample1}\n${sample2}\n`;
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "plantilla_carga_buena_pata.csv";
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleExportCurrentCatalog = () => {
    const headers =
      "SKU;Nombre;Categoria;Costo;PrecioBolsa;PrecioKgSuelto;KgBolsa;StockActual;StockMinimo";
    const rows = products.map((p) =>
      [
        p.sku,
        p.name.replace(/;/g, ","),
        p.category.name.replace(/;/g, ","),
        p.costPrice,
        p.salePrice,
        p.loosePricePerKg ?? "",
        p.bagWeightKg ?? "",
        p.currentStock,
        p.minStock,
      ].join(";")
    );

    const csvContent = `\uFEFF${headers}\n${rows.join("\n")}\n`;
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `inventario_buena_pata_${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const text = await file.text();
    const lines = text
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);

    if (lines.length < 2) {
      await showAlert({
        title: "Archivo Vacío",
        message: "El archivo CSV está vacío o no tiene filas de productos.",
        variant: "error",
      });
      e.target.value = "";
      return;
    }

    const separator = lines[0].includes(";") ? ";" : ",";
    const parsedRows: CsvProductRow[] = [];

    for (let i = 1; i < lines.length; i++) {
      const cols = lines[i].split(separator).map((c) => c.trim());
      if (cols.length < 5 || !cols[0] || !cols[1]) continue;

      parsedRows.push({
        sku: cols[0],
        name: cols[1],
        categoryName: cols[2] || "General",
        costPrice: Number(cols[3]?.replace(",", ".") || 0),
        salePrice: Number(cols[4]?.replace(",", ".") || 0),
        loosePricePerKg: cols[5] ? Number(cols[5].replace(",", ".")) : null,
        bagWeightKg: cols[6] ? Number(cols[6].replace(",", ".")) : null,
        currentStock: Number(cols[7] || 0),
        minStock: Number(cols[8] || 2),
      });
    }

    if (parsedRows.length === 0) {
      await showAlert({
        title: "Formato Inválido",
        message:
          "No se encontraron filas válidas. Asegurate de usar el formato de la plantilla de Buena Pata.",
        variant: "error",
      });
      e.target.value = "";
      return;
    }

    startTransition(async () => {
      try {
        const res = await importProductsFromCsv(parsedRows);
        await showAlert({
          title: "¡Importación Exitosa!",
          message: `Se procesó la planilla correctamente:\n\n• Productos nuevos creados: ${res.createdCount}\n• Productos existentes actualizados: ${res.updatedCount}`,
          variant: "success",
        });
      } catch (err: unknown) {
        await showAlert({
          title: "Error al Importar",
          message: err instanceof Error ? err.message : "Error al importar CSV",
          variant: "error",
        });
      } finally {
        if (fileInputRef.current) fileInputRef.current.value = "";
      }
    });
  };

  const handleClearCatalog = async () => {
    const ok = await showConfirm({
      title: "Vaciar Datos de Prueba",
      message:
        "¿Querés borrar todos los productos y movimientos actuales para empezar a cargar el catálogo real de Buena Pata desde cero?\n\n(Las categorías y proveedores se conservarán).",
      confirmText: "Sí, vaciar catálogo",
      variant: "error",
    });
    if (!ok) return;

    startTransition(async () => {
      try {
        await clearAllProductsAndMovements();
      } catch (err: unknown) {
        await showAlert({
          title: "Error al vaciar catálogo",
          message:
            err instanceof Error ? err.message : "Error al vaciar catálogo",
          variant: "error",
        });
      }
    });
  };

  return (
    <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#E6D5C3] bg-[#FFFDF9] px-6 py-4 shadow-2xs">
      <div className="flex items-center gap-2.5 text-sm font-bold text-[#542811]">
        <FileSpreadsheet className="h-5 w-5 text-[#B91C2E]" />
        <span>Carga Masiva (Excel / CSV) y Limpieza:</span>
      </div>

      <div className="flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          onClick={handleDownloadTemplate}
          className="inline-flex items-center gap-2 rounded-xl border border-[#D8C3AE] bg-[#FAF5EE] px-4 py-2 text-sm font-bold text-[#542811] transition hover:bg-[#EFE5DC] cursor-pointer"
        >
          <Download className="h-4 w-4 text-[#7A523A]" />
          1. Bajar Plantilla Excel
        </button>

        <input
          ref={fileInputRef}
          type="file"
          accept=".csv"
          onChange={handleFileChange}
          className="hidden"
        />
        <button
          type="button"
          disabled={isPending}
          onClick={() => fileInputRef.current?.click()}
          className="inline-flex items-center gap-2 rounded-xl bg-[#542811] px-4 py-2 text-sm font-bold text-white transition hover:bg-[#3D1B0A] disabled:opacity-50 cursor-pointer"
        >
          <Upload className="h-4 w-4 text-[#F4A261]" />
          {isPending ? "Procesando..." : "2. Importar Excel (.CSV)"}
        </button>

        <button
          type="button"
          onClick={handleExportCurrentCatalog}
          className="inline-flex items-center gap-2 rounded-xl border border-[#D8C3AE] bg-white px-4 py-2 text-sm font-bold text-[#542811] transition hover:bg-[#FAF5EE] cursor-pointer"
        >
          <FileSpreadsheet className="h-4 w-4 text-[#166534]" />
          Exportar Stock a Excel
        </button>

        <button
          type="button"
          disabled={isPending || products.length === 0}
          onClick={handleClearCatalog}
          className="inline-flex items-center gap-2 rounded-xl border border-[#B91C2E]/30 bg-[#FFF5F5] px-4 py-2 text-sm font-bold text-[#B91C2E] transition hover:bg-[#FCE7E9] disabled:opacity-40 cursor-pointer"
        >
          <Trash2 className="h-4 w-4" />
          Vaciar Datos de Prueba
        </button>
      </div>
    </div>
  );
}
