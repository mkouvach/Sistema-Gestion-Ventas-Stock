import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const existingCategories = await prisma.category.count();
  if (existingCategories > 0) {
    console.log("La base de datos ya tiene datos cargados. No se sobrescriben.");
    return;
  }

  console.log("Cargando datos iniciales de Buena Pata...");

  // 1. Categorías
  const [catPerros, catGatos, catAccesorios, catFarmacia] = await Promise.all([
    prisma.category.create({
      data: { name: "Alimento Perros", description: "Bolsas de alimento balanceado para perros" },
    }),
    prisma.category.create({
      data: { name: "Alimento Gatos", description: "Bolsas de alimento balanceado para gatos" },
    }),
    prisma.category.create({
      data: { name: "Accesorios y Juguetes", description: "Collares, correas, comederos, camas y juguetes" },
    }),
    prisma.category.create({
      data: { name: "Farmacia e Higiene", description: "Pipetas, antiparasitarios, shampoo y piedras sanitarias" },
    }),
  ]);

  // 2. Proveedores
  const [provRoyal, provMayoristaPet] = await Promise.all([
    prisma.supplier.create({
      data: {
        name: "Distribuidora Nutrición Animal S.A.",
        phone: "11-4555-8899",
        email: "pedidos@nutricionanimal.com.ar",
        notes: "Reparto martes y viernes. Bolsas Royal Canin, Pro Plan y Purina.",
      },
    }),
    prisma.supplier.create({
      data: {
        name: "Mayorista Mundo Mascota",
        phone: "11-5222-3344",
        email: "ventas@mundomascota.com.ar",
        notes: "Accesorios, pipetas y piedras sanitarias.",
      },
    }),
  ]);

  // 3. Productos
  const royalBolsa = await prisma.product.create({
    data: {
      sku: "RC-AD-15KG",
      name: "Royal Canin Mini Adulto x 15kg",
      costPrice: 69000,
      salePrice: 89500,
      currentStock: 6,
      minStock: 2,
      allowLooseSale: true,
      bagWeightKg: 15,
      loosePricePerKg: 6500,
      categoryId: catPerros.id,
      supplierId: provRoyal.id,
    },
  });

  const dogChowBolsa = await prisma.product.create({
    data: {
      sku: "DC-AD-21KG",
      name: "Purina Dog Chow Adulto x 21kg",
      costPrice: 48000,
      salePrice: 63000,
      currentStock: 5,
      minStock: 2,
      allowLooseSale: true,
      bagWeightKg: 21,
      loosePricePerKg: 3400,
      categoryId: catPerros.id,
      supplierId: provRoyal.id,
    },
  });

  const catChowBolsa = await prisma.product.create({
    data: {
      sku: "CC-PES-15KG",
      name: "Purina Cat Chow Adulto Pescado x 15kg",
      costPrice: 57000,
      salePrice: 74000,
      currentStock: 2,
      minStock: 2,
      allowLooseSale: true,
      bagWeightKg: 15,
      loosePricePerKg: 5400,
      categoryId: catGatos.id,
      supplierId: provRoyal.id,
    },
  });

  const pipeta = await prisma.product.create({
    data: {
      sku: "PIP-PERRO-M",
      name: "Pipeta Antipulgas Perro Mediano (10 a 20kg)",
      costPrice: 4200,
      salePrice: 7500,
      currentStock: 2,
      minStock: 5,
      allowLooseSale: false,
      categoryId: catFarmacia.id,
      supplierId: provMayoristaPet.id,
    },
  });

  const collar = await prisma.product.create({
    data: {
      sku: "ACC-COLLAR-L",
      name: "Collar Reforzado con Hebilla Metálica Talle L",
      costPrice: 3500,
      salePrice: 6900,
      currentStock: 14,
      minStock: 3,
      allowLooseSale: false,
      categoryId: catAccesorios.id,
      supplierId: provMayoristaPet.id,
    },
  });

  // 4. Movimientos de ejemplo con Medio de Pago e Importe Total ($)
  await prisma.stockMovement.createMany({
    data: [
      {
        productId: royalBolsa.id,
        supplierId: provRoyal.id,
        type: "ENTRADA",
        quantity: 7,
        unit: "BOLSA/UNID",
        affectsStock: true,
        unitPrice: 69000,
        totalAmount: 483000,
        paymentMethod: null,
        reason: "Compra proveedor Factura A-0012 (+7 bolsas)",
      },
      {
        productId: royalBolsa.id,
        type: "APERTURA_BOLSA",
        quantity: -1,
        unit: "BOLSA/UNID",
        affectsStock: true,
        unitPrice: 69000,
        totalAmount: null,
        paymentMethod: null,
        reason: "Se abrió 1 bolsa de 15kg para venta suelta (quedan 6 en stock)",
      },
      {
        productId: royalBolsa.id,
        type: "VENTA_SUELTO",
        quantity: 0.5,
        unit: "KG",
        affectsStock: false,
        unitPrice: 6500,
        totalAmount: 3250,
        paymentMethod: "EFECTIVO",
        reason: "Venta suelto: 0.5 kg",
      },
      {
        productId: royalBolsa.id,
        type: "VENTA_SUELTO",
        quantity: 1.5,
        unit: "KG",
        affectsStock: false,
        unitPrice: 6500,
        totalAmount: 9750,
        paymentMethod: "TRANSFERENCIA",
        reason: "Venta suelto: 1.5 kg (MercadoPago / QR)",
      },
      {
        productId: catChowBolsa.id,
        type: "VENTA_SUELTO",
        quantity: 1.0,
        unit: "KG",
        affectsStock: false,
        unitPrice: 5400,
        totalAmount: 5400,
        paymentMethod: "TRANSFERENCIA",
        reason: "Venta suelto: 1 kg",
      },
      {
        productId: pipeta.id,
        type: "SALIDA_UNIDAD",
        quantity: -1,
        unit: "BOLSA/UNID",
        affectsStock: true,
        unitPrice: 7500,
        totalAmount: 7500,
        paymentMethod: "TARJETA",
        reason: "Venta mostrador (1 unidad)",
      },
    ],
  });

  console.log("Seed con datos de facturación completado con éxito!");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
