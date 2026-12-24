"use client";

import React, { createContext, useCallback, useContext, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  HelpCircle,
  PawPrint,
  X,
} from "lucide-react";

type DialogVariant = "confirm" | "warning" | "error" | "success";

interface DialogOptions {
  title: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  variant?: DialogVariant;
}

interface DialogState extends DialogOptions {
  isConfirm: boolean;
  resolve: (value: boolean) => void;
}

interface DialogContextValue {
  showAlert: (options: DialogOptions | string) => Promise<void>;
  showConfirm: (options: DialogOptions | string) => Promise<boolean>;
}

const DialogContext = createContext<DialogContextValue | null>(null);

export function BuenaPataDialogProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [dialog, setDialog] = useState<DialogState | null>(null);

  const showAlert = useCallback((options: DialogOptions | string) => {
    const opts: DialogOptions =
      typeof options === "string"
        ? {
            title: "Aviso de Buena Pata",
            message: options,
            variant: "warning",
          }
        : options;

    return new Promise<void>((resolve) => {
      setDialog({
        ...opts,
        isConfirm: false,
        resolve: () => {
          setDialog(null);
          resolve();
        },
      });
    });
  }, []);

  const showConfirm = useCallback((options: DialogOptions | string) => {
    const opts: DialogOptions =
      typeof options === "string"
        ? {
            title: "Confirmar Acción",
            message: options,
            variant: "confirm",
          }
        : options;

    return new Promise<boolean>((resolve) => {
      setDialog({
        ...opts,
        isConfirm: true,
        resolve: (val: boolean) => {
          setDialog(null);
          resolve(val);
        },
      });
    });
  }, []);

  const variant = dialog?.variant || (dialog?.isConfirm ? "confirm" : "warning");

  return (
    <DialogContext.Provider value={{ showAlert, showConfirm }}>
      {children}

      {dialog && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-4 backdrop-blur-[2px] animate-in fade-in duration-150">
          <div className="w-full max-w-md overflow-hidden rounded-2xl border-2 border-[#542811] bg-[#FFFDF9] text-[#291811] shadow-2xl">
            {/* Encabezado estilo Cartel de Madera Buena Pata */}
            <div className="bp-wood-banner flex items-center justify-between border-b-2 border-[#321507] px-5 py-4 text-white">
              <div className="flex items-center gap-3">
                <div
                  className={`flex h-10 w-10 items-center justify-center rounded-xl border border-[#FFF8ED]/60 shadow-xs ${
                    variant === "error"
                      ? "bg-[#B91C2E]"
                      : variant === "success"
                      ? "bg-[#166534]"
                      : "bg-[#E0533C]"
                  }`}
                >
                  {variant === "error" || variant === "warning" ? (
                    <AlertTriangle className="h-5 w-5 text-white" />
                  ) : variant === "success" ? (
                    <CheckCircle2 className="h-5 w-5 text-white" />
                  ) : (
                    <HelpCircle className="h-5 w-5 text-white" />
                  )}
                </div>
                <div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-base font-extrabold tracking-tight text-white">
                      {dialog.title}
                    </span>
                  </div>
                  <span className="flex items-center gap-1 text-xs font-medium text-[#E5C9B0]">
                    <PawPrint className="h-3 w-3 text-[#E0533C]" />
                    Buena Pata Pet Shop
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => dialog.resolve(false)}
                className="rounded-lg bg-white/10 p-1.5 text-white transition hover:bg-white/20 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Franja fina roja estilo toldo */}
            <div className="h-1.5 w-full bg-[#B91C2E]" />

            {/* Cuerpo del Mensaje */}
            <div className="px-6 py-6">
              <p className="whitespace-pre-line text-base leading-relaxed font-medium text-[#291811]">
                {dialog.message}
              </p>

              {/* Botones centrados / alineados con la paleta del local */}
              <div className="mt-6 flex items-center justify-end gap-3 border-t border-[#EFE5DC] pt-4">
                {dialog.isConfirm ? (
                  <>
                    <button
                      type="button"
                      onClick={() => dialog.resolve(false)}
                      className="rounded-xl border border-[#D8C3AE] bg-white px-5 py-2.5 text-sm font-bold text-[#542811] transition hover:bg-[#FAF2E8] cursor-pointer"
                    >
                      {dialog.cancelText || "Cancelar"}
                    </button>
                    <button
                      type="button"
                      autoFocus
                      onClick={() => dialog.resolve(true)}
                      className={`rounded-xl px-6 py-2.5 text-sm font-extrabold text-white shadow-sm transition cursor-pointer ${
                        variant === "error"
                          ? "bg-[#B91C2E] hover:bg-[#991524]"
                          : "bg-[#B91C2E] hover:bg-[#991524]"
                      }`}
                    >
                      {dialog.confirmText || "Confirmar"}
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    autoFocus
                    onClick={() => dialog.resolve(true)}
                    className={`w-full rounded-xl px-6 py-3 text-base font-extrabold text-white shadow-sm transition sm:w-auto cursor-pointer ${
                      variant === "success"
                        ? "bg-[#166534] hover:bg-[#14532D]"
                        : "bg-[#B91C2E] hover:bg-[#991524]"
                    }`}
                  >
                    {dialog.confirmText || "Entendido"}
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </DialogContext.Provider>
  );
}

export function useBuenaPataDialog() {
  const ctx = useContext(DialogContext);
  if (!ctx) {
    throw new Error(
      "useBuenaPataDialog debe usarse dentro de BuenaPataDialogProvider"
    );
  }
  return ctx;
}
