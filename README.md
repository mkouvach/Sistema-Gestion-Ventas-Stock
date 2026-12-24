# Sistema de Gestión de Ventas y Stock — Buena Pata

Aplicación web **full-stack** diseñada para la operación diaria de un pet shop / comercio minorista: control de inventario, registro de ventas (por unidad/bolsa y venta suelta por kilogramo), historial de movimientos (Kardex), administración de catálogo y herramientas de importación/exportación CSV.

---

## ✨ Funcionalidades principales

- **Control de stock y ventas:**
  - Registro de ingresos de mercadería, ventas por bolsa/unidad y **ventas de alimento suelto por peso (kg)**.
  - Acción rápida para **abrir una bolsa** destinada a venta suelta descontando automáticamente el stock.
  - Alertas de stock mínimo y validaciones transaccionales (evita ventas sin stock disponible).
- **Historial Kardex y caja:**
  - Trazabilidad de movimientos con precio unitario, importe total y medio de pago (`EFECTIVO`, `TRANSFERENCIA`, `TARJETA`).
  - **Anulación / reversión de movimientos:** revierte automáticamente el impacto en el stock si se cargó una operación por error.
- **Gestión de catálogo:**
  - ABM (alta, baja y modificación) de **productos**, **categorías** y **proveedores**.
  - **Ajuste masivo de precios por porcentaje** para actualizar listas rápidamente.
- **Herramientas CSV:**
  - Descarga de plantilla CSV, importación masiva de productos y exportación del inventario actual.
- **Respaldo y portabilidad:**
  - Script de inicio local con copia de seguridad automática de SQLite (`Iniciar_BuenaPata.bat`).
  - Script SQL adicional de referencia para migración a **SQL Server** (`database_sqlserver.sql`).

---

## 🛠️ Tecnologías utilizadas

- **Frontend:** Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS v4, Lucide React
- **Backend:** Node.js, Next.js Server Actions, TypeScript
- **ORM y Base de Datos:** Prisma ORM v6, SQLite (con esquema de referencia para SQL Server)

---

## 📁 Estructura del proyecto

```text
├── prisma/
│   ├── schema.prisma        # Modelo de datos (Category, Supplier, Product, StockMovement)
│   └── seed.ts              # Carga inicial de datos de prueba
├── src/
│   ├── actions/             # Server Actions transaccionales (ventas, stock, ABM, CSV)
│   ├── app/                 # Páginas y layout (Next.js App Router)
│   ├── components/          # Interfaz principal, catálogo, diálogos y herramientas CSV
│   └── lib/                 # Instancia de Prisma Client
├── database_sqlserver.sql   # Esquema de referencia para SQL Server
└── Iniciar_BuenaPata.bat    # Script de ejecución local con backup automático
```

---



## 📸 Capturas de pantalla

> *(Agregá acá 2 o 3 capturas de la pantalla principal, el catálogo y el registro de ventas en una carpeta `docs/` y enlazalas con `![Vista principal](docs/captura1.png)`.)*
