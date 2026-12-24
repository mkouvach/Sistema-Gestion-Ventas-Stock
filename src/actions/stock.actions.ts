"use server";

import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";

/**
 * 1. Registrar Movimiento:
 * - "VENTA_SUELTO": Registra los KG vendidos (ej: 0.5 kg, 1.5 kg) en el historial sin descontar bolsas.
 * - "SALIDA_UNIDAD": Venta de bolsa o artículo unitario (descuenta unidades enteras del stock).
 * - "ENTRADA": Compra / Ingreso de bolsas o artículos al depósito (suma unidades enteras al stock).
 */
export async function registerStockMovement(formData: FormData) {
  const productId = Number(formData.get("productId"));
  const type = String(formData.get("type")); // "VENTA_SUELTO" | "SALIDA_UNIDAD" | "ENTRADA"
  const rawQuantity = Number(formData.get("quantity"));
  const customReason = String(formData.get("reason") || "").trim();
  const paymentMethodRaw = String(formData.get("paymentMethod") || "").trim();
  const paymentMethod =
    type === "ENTRADA" ? null : paymentMethodRaw || "EFECTIVO";

  if (!productId || isNaN(rawQuantity) || rawQuantity <= 0) {
    throw new Error("Seleccioná un producto e ingresá una cantidad mayor a 0.");
  }

  await prisma.$transaction(async (tx) => {
    const product = await tx.product.findUnique({ where: { id: productId } });
    if (!product) throw new Error("Producto no encontrado");

    // CASO A: Venta de alimento suelto por peso (ej: 0.5 kg, 1.25 kg)
    if (type === "VENTA_SUELTO") {
      if (!product.allowLooseSale) {
        throw new Error(
          `El producto "${product.name}" se vende únicamente por unidad entera (no admite venta suelta por peso).`
        );
      }
      const kgSold = Number(rawQuantity.toFixed(3));
      const pricePerKg = product.loosePricePerKg || 0;
      const calculatedTotal = Math.round(kgSold * pricePerKg);

      await tx.stockMovement.create({
        data: {
          productId,
          type: "VENTA_SUELTO",
          quantity: kgSold,
          unit: "KG",
          affectsStock: false,
          unitPrice: pricePerKg,
          totalAmount: calculatedTotal,
          paymentMethod,
          reason: customReason || `Venta suelto: ${kgSold} kg`,
        },
      });
      return;
    }

    // CASO B: Entrada (+ bolsas/unidades) o Salida (- bolsas/unidades) -> Debe ser número entero!
    if (!Number.isInteger(rawQuantity)) {
      throw new Error(
        "Para venta por unidad/bolsa o compra de stock solo se permiten números enteros (sin decimales)."
      );
    }
    const intUnits = Math.round(rawQuantity);
    if (intUnits < 1) {
      throw new Error(
        "Para bolsas o artículos unitarios la cantidad debe ser un número entero mayor o igual a 1."
      );
    }

    const signedQuantity = type === "SALIDA_UNIDAD" ? -intUnits : intUnits;
    const newStock = product.currentStock + signedQuantity;

    if (newStock < 0) {
      throw new Error(
        `Stock insuficiente. Stock actual: ${product.currentStock}`
      );
    }

    const unitPriceUsed =
      type === "ENTRADA" ? product.costPrice : product.salePrice;
    const calculatedTotal = Math.round(intUnits * unitPriceUsed);

    await tx.stockMovement.create({
      data: {
        productId,
        type,
        quantity: signedQuantity,
        unit: "BOLSA/UNID",
        affectsStock: true,
        unitPrice: unitPriceUsed,
        totalAmount: calculatedTotal,
        paymentMethod,
        reason:
          customReason ||
          (type === "ENTRADA"
            ? `Ingreso de mercadería (+${intUnits} bolsas/unid.)`
            : `Venta por bolsa / unidad (${intUnits} unid.)`),
      },
    });

    await tx.product.update({
      where: { id: productId },
      data: { currentStock: newStock },
    });
  });

  revalidatePath("/");
}

/**
 * 2. Acción rápida Petshop: Abrir 1 Bolsa para venta suelta
 * Descuenta -1 del stock de bolsas y lo deja registrado en el historial.
 */
export async function openBagForLooseSale(productId: number) {
  await prisma.$transaction(async (tx) => {
    const product = await tx.product.findUnique({ where: { id: productId } });
    if (!product) throw new Error("Producto no encontrado");
    if (product.currentStock < 1) {
      throw new Error("No quedan bolsas en stock para abrir.");
    }

    const newStock = product.currentStock - 1;

    await tx.product.update({
      where: { id: product.id },
      data: { currentStock: newStock },
    });

    const bagInfo = product.bagWeightKg ? ` de ${product.bagWeightKg}kg` : "";
    await tx.stockMovement.create({
      data: {
        productId: product.id,
        type: "APERTURA_BOLSA",
        quantity: -1,
        unit: "BOLSA/UNID",
        affectsStock: true,
        unitPrice: product.costPrice,
        reason: `Se abrió 1 bolsa${bagInfo} para venta suelta (quedan ${newStock} en stock)`,
      },
    });
  });

  revalidatePath("/");
}

/**
 * 2b. Anular / Revertir un Movimiento o Venta cargada por error
 * Si el movimiento afectó el stock (ej: venta de -1 bolsa, apertura de -1 bolsa o compra de +5 bolsas),
 * revierte exactamente la cantidad sobre currentStock antes de borrar el movimiento.
 */
export async function revertStockMovement(movementId: number) {
  await prisma.$transaction(async (tx) => {
    const movement = await tx.stockMovement.findUnique({
      where: { id: movementId },
      include: { product: true },
    });

    if (!movement) {
      throw new Error("El movimiento que intentás anular ya no existe.");
    }

    if (movement.affectsStock) {
      const restoredStock = Math.round(
        movement.product.currentStock - movement.quantity
      );
      if (restoredStock < 0) {
        throw new Error(
          `No se puede anular este ingreso porque dejaría el stock de "${movement.product.name}" en negativo (${restoredStock}).`
        );
      }

      await tx.product.update({
        where: { id: movement.productId },
        data: { currentStock: restoredStock },
      });
    }

    await tx.stockMovement.delete({
      where: { id: movementId },
    });
  });

  revalidatePath("/");
}

/**
 * 3. Crear Producto (Con validación de SKU duplicado y Precio x KG obligatorio si se vende suelto)
 */
export async function createProduct(formData: FormData) {
  const sku = String(formData.get("sku") || "").trim().toUpperCase();
  const name = String(formData.get("name") || "").trim();
  const costPrice = Number(formData.get("costPrice") || 0);
  const salePrice = Number(formData.get("salePrice") || 0);
  const initialStock = Math.round(Number(formData.get("initialStock") || 0));
  const minStock = Math.round(Number(formData.get("minStock") || 2));
  const categoryId = Number(formData.get("categoryId"));
  const supplierIdRaw = formData.get("supplierId");
  const supplierId = supplierIdRaw ? Number(supplierIdRaw) : null;

  const bagWeightRaw = formData.get("bagWeightKg");
  const bagWeightKg = bagWeightRaw ? Number(bagWeightRaw) : null;
  const loosePriceRaw = formData.get("loosePricePerKg");
  const loosePricePerKg = loosePriceRaw ? Number(loosePriceRaw) : null;

  if (!sku || !name || !categoryId) {
    throw new Error("El código SKU, Nombre y Categoría son obligatorios.");
  }

  if (costPrice < 0 || salePrice < 0 || initialStock < 0 || minStock < 0) {
    throw new Error("Los precios y cantidades de stock no pueden ser negativos.");
  }

  // Solo se habilita la venta suelta por KG si le cargaron un Precio x 1 KG Suelto mayor a 0.
  // Si dejan vacío el Precio x KG, significa que esa bolsa o artículo se vende únicamente cerrada/por unidad.
  const allowLooseSale = Boolean(loosePricePerKg && loosePricePerKg > 0);

  const duplicateSku = await prisma.product.findUnique({ where: { sku } });
  if (duplicateSku) {
    throw new Error(
      `Ya existe un producto con el código SKU "${sku}" (${duplicateSku.name}). Usá un código diferente.`
    );
  }

  await prisma.$transaction(async (tx) => {
    const product = await tx.product.create({
      data: {
        sku,
        name,
        costPrice,
        salePrice,
        currentStock: initialStock,
        minStock,
        categoryId,
        supplierId,
        allowLooseSale,
        bagWeightKg: bagWeightKg && bagWeightKg > 0 ? bagWeightKg : null,
        loosePricePerKg:
          loosePricePerKg && loosePricePerKg > 0 ? loosePricePerKg : null,
      },
    });

    if (initialStock > 0) {
      await tx.stockMovement.create({
        data: {
          productId: product.id,
          supplierId,
          type: "ENTRADA",
          quantity: initialStock,
          unit: "BOLSA/UNID",
          affectsStock: true,
          unitPrice: costPrice,
          totalAmount: Math.round(initialStock * costPrice),
          reason: `Stock inicial (+${initialStock} bolsas/unid.)`,
        },
      });
    }
  });

  revalidatePath("/");
}

/**
 * 4. Editar / Actualizar Producto (Con validación de SKU duplicado y Precio x KG)
 */
export async function updateProduct(formData: FormData) {
  const id = Number(formData.get("id"));
  const sku = String(formData.get("sku") || "").trim().toUpperCase();
  const name = String(formData.get("name") || "").trim();
  const costPrice = Number(formData.get("costPrice") || 0);
  const salePrice = Number(formData.get("salePrice") || 0);
  const newStock = Math.round(Number(formData.get("currentStock") || 0));
  const minStock = Math.round(Number(formData.get("minStock") || 0));
  const categoryId = Number(formData.get("categoryId"));
  const supplierIdRaw = formData.get("supplierId");
  const supplierId = supplierIdRaw ? Number(supplierIdRaw) : null;

  const bagWeightRaw = formData.get("bagWeightKg");
  const bagWeightKg = bagWeightRaw ? Number(bagWeightRaw) : null;
  const loosePriceRaw = formData.get("loosePricePerKg");
  const loosePricePerKg = loosePriceRaw ? Number(loosePriceRaw) : null;

  if (!id || !sku || !name || !categoryId) {
    throw new Error("Datos incompletos para actualizar el producto.");
  }

  if (costPrice < 0 || salePrice < 0 || newStock < 0 || minStock < 0) {
    throw new Error("Los precios y cantidades de stock no pueden ser negativos.");
  }

  // Si dejan vacío el Precio x 1 KG Suelto, se vende únicamente por bolsa/unidad.
  const allowLooseSale = Boolean(loosePricePerKg && loosePricePerKg > 0);

  const duplicateSku = await prisma.product.findFirst({
    where: {
      sku,
      NOT: { id },
    },
  });
  if (duplicateSku) {
    throw new Error(
      `El código SKU "${sku}" ya está siendo usado por "${duplicateSku.name}".`
    );
  }

  await prisma.$transaction(async (tx) => {
    const existing = await tx.product.findUnique({ where: { id } });
    if (!existing) throw new Error("Producto no encontrado");

    const stockDiff = newStock - existing.currentStock;

    await tx.product.update({
      where: { id },
      data: {
        sku,
        name,
        costPrice,
        salePrice,
        currentStock: newStock,
        minStock,
        categoryId,
        supplierId,
        allowLooseSale,
        bagWeightKg: bagWeightKg && bagWeightKg > 0 ? bagWeightKg : null,
        loosePricePerKg:
          loosePricePerKg && loosePricePerKg > 0 ? loosePricePerKg : null,
      },
    });

    if (stockDiff !== 0) {
      await tx.stockMovement.create({
        data: {
          productId: id,
          type: stockDiff > 0 ? "ENTRADA" : "SALIDA_UNIDAD",
          quantity: stockDiff,
          unit: "BOLSA/UNID",
          affectsStock: true,
          unitPrice: costPrice,
          totalAmount: Math.round(Math.abs(stockDiff) * costPrice),
          reason: `Ajuste manual desde edición (${
            stockDiff > 0 ? `+${stockDiff}` : stockDiff
          } bolsas/unid.)`,
        },
      });
    }
  });

  revalidatePath("/");
}

/**
 * 4b. Aumento / Ajuste Masivo de Precios por Porcentaje (%)
 * Permite aumentar (ej: +10%, +15%) todos los productos de un Proveedor, de una Categoría o todo el catálogo.
 */
export async function bulkAdjustPricesByPercent(formData: FormData) {
  const percent = Number(formData.get("percent"));
  const targetType = String(formData.get("targetType") || "ALL"); // "ALL" | "CATEGORY" | "SUPPLIER"
  const targetId = Number(formData.get("targetId") || 0);

  if (isNaN(percent) || percent === 0 || percent < -90 || percent > 500) {
    throw new Error("Ingresá un porcentaje válido (por ejemplo: 10 o 15).");
  }

  const whereClause =
    targetType === "CATEGORY" && targetId > 0
      ? { categoryId: targetId }
      : targetType === "SUPPLIER" && targetId > 0
      ? { supplierId: targetId }
      : {};

  const multiplier = 1 + percent / 100;

  const updatedCount = await prisma.$transaction(async (tx) => {
    const matchingProducts = await tx.product.findMany({ where: whereClause });
    if (matchingProducts.length === 0) {
      throw new Error(
        "No hay productos asociados al filtro seleccionado para actualizar precios."
      );
    }

    for (const p of matchingProducts) {
      const nextCost = Math.round(p.costPrice * multiplier);
      const nextSale = Math.round(p.salePrice * multiplier);
      const nextLoose =
        p.loosePricePerKg && p.loosePricePerKg > 0
          ? Math.round(p.loosePricePerKg * multiplier)
          : null;

      await tx.product.update({
        where: { id: p.id },
        data: {
          costPrice: nextCost,
          salePrice: nextSale,
          loosePricePerKg: nextLoose,
        },
      });
    }

    return matchingProducts.length;
  });

  revalidatePath("/");
  return { updatedCount };
}

/**
 * 5. Eliminar un Producto individual
 */
export async function deleteProduct(productId: number) {
  await prisma.product.delete({
    where: { id: productId },
  });
  revalidatePath("/");
}

/**
 * 6. Crear, Editar y Eliminar Categoría (Con validación de nombres duplicados)
 */
export async function createCategory(formData: FormData) {
  const name = String(formData.get("name") || "").trim();
  const description = String(formData.get("description") || "").trim();

  if (!name) throw new Error("El nombre de la categoría es obligatorio.");

  const allCategories = await prisma.category.findMany();
  const duplicate = allCategories.find(
    (c) => c.name.toLowerCase() === name.toLowerCase()
  );
  if (duplicate) {
    throw new Error(`Ya existe una categoría llamada "${duplicate.name}".`);
  }

  await prisma.category.create({
    data: {
      name,
      description: description || null,
    },
  });

  revalidatePath("/");
}

export async function updateCategory(categoryId: number, newName: string) {
  const cleanName = newName.trim();
  if (!cleanName)
    throw new Error("El nombre de la categoría no puede estar vacío.");

  const allCategories = await prisma.category.findMany();
  const duplicate = allCategories.find(
    (c) => c.id !== categoryId && c.name.toLowerCase() === cleanName.toLowerCase()
  );
  if (duplicate) {
    throw new Error(`Ya existe otra categoría llamada "${duplicate.name}".`);
  }

  await prisma.category.update({
    where: { id: categoryId },
    data: { name: cleanName },
  });

  revalidatePath("/");
}

export async function deleteCategory(categoryId: number) {
  const productsInCategory = await prisma.product.count({
    where: { categoryId },
  });

  if (productsInCategory > 0) {
    throw new Error(
      `No se puede eliminar esta categoría porque tiene ${productsInCategory} producto(s) asociado(s). Si la escribiste mal, usá el botón Editar para corregir el nombre.`
    );
  }

  await prisma.category.delete({
    where: { id: categoryId },
  });

  revalidatePath("/");
}

/**
 * 7. Crear, Editar y Eliminar Proveedor
 */
export async function createSupplier(formData: FormData) {
  const name = String(formData.get("name") || "").trim();
  const phone = String(formData.get("phone") || "").trim();
  const notes = String(formData.get("notes") || "").trim();

  if (!name) throw new Error("El nombre del proveedor es obligatorio");

  await prisma.supplier.create({
    data: { name, phone: phone || null, notes: notes || null },
  });

  revalidatePath("/");
}

export async function updateSupplier(formData: FormData) {
  const id = Number(formData.get("id"));
  const name = String(formData.get("name") || "").trim();
  const phone = String(formData.get("phone") || "").trim();
  const notes = String(formData.get("notes") || "").trim();

  if (!id || !name) throw new Error("El nombre del proveedor es obligatorio");

  await prisma.supplier.update({
    where: { id },
    data: {
      name,
      phone: phone || null,
      notes: notes || null,
    },
  });

  revalidatePath("/");
}

export async function deleteSupplier(supplierId: number) {
  await prisma.$transaction([
    prisma.product.updateMany({
      where: { supplierId },
      data: { supplierId: null },
    }),
    prisma.stockMovement.updateMany({
      where: { supplierId },
      data: { supplierId: null },
    }),
    prisma.supplier.delete({
      where: { id: supplierId },
    }),
  ]);
  revalidatePath("/");
}

/**
 * 8. Importación Masiva desde Excel / CSV
 */
export interface CsvProductRow {
  sku: string;
  name: string;
  categoryName: string;
  costPrice: number;
  salePrice: number;
  loosePricePerKg?: number | null;
  bagWeightKg?: number | null;
  currentStock: number;
  minStock: number;
}

export async function importProductsFromCsv(rows: CsvProductRow[]) {
  if (!rows || rows.length === 0) {
    throw new Error("El archivo no contiene filas válidas para importar.");
  }

  let createdCount = 0;
  let updatedCount = 0;

  await prisma.$transaction(async (tx) => {
    for (const row of rows) {
      const sku = row.sku.trim().toUpperCase();
      const name = row.name.trim();
      const catName = (row.categoryName || "General").trim();

      if (!sku || !name) continue;

      let category = await tx.category.findUnique({
        where: { name: catName },
      });
      if (!category) {
        category = await tx.category.create({
          data: { name: catName },
        });
      }

      const loosePrice =
        row.loosePricePerKg && row.loosePricePerKg > 0
          ? row.loosePricePerKg
          : null;
      const bagWeight =
        row.bagWeightKg && row.bagWeightKg > 0 ? row.bagWeightKg : null;
      const allowLooseSale = Boolean(loosePrice || bagWeight);

      const existing = await tx.product.findUnique({ where: { sku } });

      if (existing) {
        await tx.product.update({
          where: { id: existing.id },
          data: {
            name,
            categoryId: category.id,
            costPrice: row.costPrice || 0,
            salePrice: row.salePrice || 0,
            loosePricePerKg: loosePrice,
            bagWeightKg: bagWeight,
            allowLooseSale,
            currentStock: Math.round(row.currentStock ?? existing.currentStock),
            minStock: Math.round(row.minStock ?? existing.minStock),
          },
        });
        updatedCount++;
      } else {
        const stock = Math.round(row.currentStock || 0);
        const created = await tx.product.create({
          data: {
            sku,
            name,
            categoryId: category.id,
            costPrice: row.costPrice || 0,
            salePrice: row.salePrice || 0,
            loosePricePerKg: loosePrice,
            bagWeightKg: bagWeight,
            allowLooseSale,
            currentStock: stock,
            minStock: Math.round(row.minStock || 2),
          },
        });

        if (stock > 0) {
          await tx.stockMovement.create({
            data: {
              productId: created.id,
              type: "ENTRADA",
              quantity: stock,
              unit: "BOLSA/UNID",
              affectsStock: true,
              unitPrice: row.costPrice || 0,
              reason: `Importación Excel/CSV (+${stock} bolsas/unid.)`,
            },
          });
        }
        createdCount++;
      }
    }
  });

  revalidatePath("/");
  return { createdCount, updatedCount };
}

/**
 * 9. Vaciar Datos de Prueba
 */
export async function clearAllProductsAndMovements() {
  await prisma.$transaction([
    prisma.stockMovement.deleteMany(),
    prisma.product.deleteMany(),
  ]);
  revalidatePath("/");
}
