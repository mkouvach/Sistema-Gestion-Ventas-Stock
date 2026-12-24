-- =============================================================================
-- SCRIPT SQL SERVER (T-SQL) PARA SQL SERVER MANAGEMENT STUDIO (SSMS)
-- Lógica Buena Pata Petshop:
-- • Stock controlado por Bolsas / Unidades enteras.
-- • Ventas por peso (0.5 kg, 1.5 kg) en StockMovement con unit='KG' y affectsStock=0.
-- • Campos totalAmount y paymentMethod para cierre de caja y facturación externa.
-- =============================================================================

IF NOT EXISTS (SELECT * FROM sys.databases WHERE name = 'PetshopStockDB')
BEGIN
    CREATE DATABASE PetshopStockDB;
END
GO

USE PetshopStockDB;
GO

-- 1. Tabla Categorias
CREATE TABLE Category (
    id INT IDENTITY(1,1) PRIMARY KEY,
    name NVARCHAR(100) NOT NULL UNIQUE,
    description NVARCHAR(255) NULL,
    createdAt DATETIME2 NOT NULL DEFAULT SYSDATETIME()
);

-- 2. Tabla Proveedores
CREATE TABLE Supplier (
    id INT IDENTITY(1,1) PRIMARY KEY,
    name NVARCHAR(150) NOT NULL,
    phone NVARCHAR(50) NULL,
    email NVARCHAR(100) NULL,
    notes NVARCHAR(500) NULL,
    createdAt DATETIME2 NOT NULL DEFAULT SYSDATETIME()
);

-- 3. Tabla Productos (Stock siempre en Bolsas / Unidades enteras)
CREATE TABLE Product (
    id INT IDENTITY(1,1) PRIMARY KEY,
    sku NVARCHAR(50) NOT NULL UNIQUE,
    name NVARCHAR(200) NOT NULL,
    costPrice DECIMAL(12, 2) NOT NULL DEFAULT 0,
    salePrice DECIMAL(12, 2) NOT NULL DEFAULT 0,
    currentStock INT NOT NULL DEFAULT 0,
    minStock INT NOT NULL DEFAULT 2,
    
    allowLooseSale BIT NOT NULL DEFAULT 0,
    bagWeightKg DECIMAL(8, 2) NULL,
    loosePricePerKg DECIMAL(12, 2) NULL,
    
    categoryId INT NOT NULL,
    supplierId INT NULL,
    createdAt DATETIME2 NOT NULL DEFAULT SYSDATETIME(),
    updatedAt DATETIME2 NOT NULL DEFAULT SYSDATETIME(),

    CONSTRAINT FK_Product_Category FOREIGN KEY (categoryId) REFERENCES Category(id),
    CONSTRAINT FK_Product_Supplier FOREIGN KEY (supplierId) REFERENCES Supplier(id)
);

-- 4. Tabla Movimientos y Ventas (Kardex + Datos para Facturación)
CREATE TABLE StockMovement (
    id INT IDENTITY(1,1) PRIMARY KEY,
    type NVARCHAR(30) NOT NULL CHECK (type IN ('ENTRADA', 'SALIDA_UNIDAD', 'APERTURA_BOLSA', 'VENTA_SUELTO')),
    quantity DECIMAL(12, 3) NOT NULL,
    unit NVARCHAR(20) NOT NULL DEFAULT 'BOLSA/UNID' CHECK (unit IN ('BOLSA/UNID', 'KG')),
    affectsStock BIT NOT NULL DEFAULT 1,
    unitPrice DECIMAL(12, 2) NULL,
    totalAmount DECIMAL(12, 2) NULL, -- Subtotal exacto en $ para facturación
    paymentMethod NVARCHAR(30) NULL CHECK (paymentMethod IN ('EFECTIVO', 'TRANSFERENCIA', 'TARJETA')),
    reason NVARCHAR(300) NOT NULL,
    createdAt DATETIME2 NOT NULL DEFAULT SYSDATETIME(),
    productId INT NOT NULL,
    supplierId INT NULL,

    CONSTRAINT FK_Movement_Product FOREIGN KEY (productId) REFERENCES Product(id) ON DELETE CASCADE,
    CONSTRAINT FK_Movement_Supplier FOREIGN KEY (supplierId) REFERENCES Supplier(id)
);
GO
