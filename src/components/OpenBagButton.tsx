"use client";

import { useTransition } from "react";
import { openBagForLooseSale } from "@/actions/stock.actions";
import { useBuenaPataDialog } from "@/components/BuenaPataDialog";
import { PackageOpen } from "lucide-react";

interface OpenBagButtonProps {
  productId: number;
  productName: string;
  bagWeightKg: number | null;
  disabled: boolean;
}

export function OpenBagButton({
  productId,
  productName,
  bagWeightKg,
  disabled,
}: OpenBagButtonProps) {
  const [isPending, startTransition] = useTransition();
  const { showConfirm, showAlert } = useBuenaPataDialog();

  const handleOpenBag = async () => {
    const weightText = bagWeightKg ? ` (${bagWeightKg}kg)` : "";
    const ok = await showConfirm({
      title: "Abrir Bolsa para Venta Suelta",
      message: `¿Abrieron una bolsa de "${productName}"${weightText} en el local?\n\nSe descontará -1 bolsa del stock actual.`,
      confirmText: "Sí, descontar 1 bolsa",
      variant: "confirm",
    });
    if (!ok) return;

    startTransition(async () => {
      try {
        await openBagForLooseSale(productId);
      } catch (err: unknown) {
        await showAlert({
          title: "No se pudo abrir la bolsa",
          message:
            err instanceof Error ? err.message : "Error al descontar la bolsa",
          variant: "error",
        });
      }
    });
  };

  return (
    <button
      type="button"
      onClick={handleOpenBag}
      disabled={disabled || isPending}
      title="Descuenta 1 bolsa del stock cuando se abre para vender suelto"
      className="inline-flex items-center gap-2 rounded-xl border border-[#783A19]/20 bg-[#542811] px-3.5 py-2 text-sm font-bold text-[#FFFDF9] shadow-xs transition hover:bg-[#3D1B0A] disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
    >
      <PackageOpen className="h-4 w-4 text-[#F4A261]" />
      {isPending ? "Descontando..." : "Abrir 1 Bolsa (-1)"}
    </button>
  );
}
