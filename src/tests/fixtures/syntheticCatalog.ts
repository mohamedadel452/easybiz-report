import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import type { CatalogPayload } from '../../types/catalog';

export const SYNTHETIC_PRODUCTS_SEED = [
  {
    id: 1,
    name: 'TUBBEES  STRAWBERRY 50ml',
    barcode: '777394000215.0',
    category: 'AL MAS PARFUME',
    brand: 'AL MAS PARFUME',
    base_price: 450,
    cost_price: 290,
    min_limit: 5,
    description: 'عطر فاكهي لطيف مناسب للاستخدام اليومي',
    qty: 18,
    unitsSold: 42,
    revenue: 18900,
    lastSold: '2026-12-20',
  },
  {
    id: 2,
    name: 'Lattafa Khamrah 100ml',
    barcode: '6291108735411',
    category: 'عطور شرقية',
    brand: 'لطافة',
    base_price: 980,
    cost_price: 680,
    min_limit: 10,
    description: 'عطر دافئ بالفانيلا والقرفة والعنبر',
    qty: 6,
    unitsSold: 95,
    revenue: 93100,
    lastSold: '2026-12-21',
  },
  {
    id: 3,
    name: 'Assaf Wild Colt 200ml',
    barcode: '6287019820012',
    category: 'عطور النيش',
    brand: 'عساف',
    base_price: 1650,
    cost_price: 1120,
    min_limit: 4,
    description: 'ثبات عالي وفوحان قوي مناسبات',
    qty: 0,
    unitsSold: 30,
    revenue: 49500,
    lastSold: '2026-12-18',
  },
  {
    id: 4,
    name: 'مسك الطهارة الملكي 12ml',
    barcode: '6221000445512',
    category: 'مسك وعود',
    brand: 'إبراق',
    base_price: 220,
    cost_price: 110,
    min_limit: 8,
    description: 'مسك أبيض نقي خالي من الكحول',
    qty: 34,
    unitsSold: 120,
    revenue: 26400,
    lastSold: '2026-12-19',
  },
  {
    id: 5,
    name: 'Bad_Product',
    barcode: '',
    category: '',
    brand: '',
    base_price: 0,
    cost_price: 0,
    min_limit: 0,
    description: 'صنف تجريبي',
    qty: 0,
    unitsSold: 0,
    revenue: 0,
    lastSold: null,
  },
  {
    id: 6,
    name: 'Rasasi Hawas Ice 100ml',
    barcode: '614514331015',
    category: 'عطور صيفية',
    brand: 'رصاصي',
    base_price: 1390,
    cost_price: 1020,
    min_limit: 5,
    description: 'انتعاش بحري وأخشاب عطرية',
    qty: 14,
    unitsSold: 54,
    revenue: 75060,
    lastSold: '2026-12-15',
  },
];

/**
 * Builds a clean synthetic SQLite DB in a temp path containing BOTH allowlisted tables
 * AND forbidden PII/secret tables to test strict allowlist isolation.
 */
export function createSyntheticSqliteDb(targetDbPath: string): void {
  fs.mkdirSync(path.dirname(targetDbPath), { recursive: true });
  if (fs.existsSync(targetDbPath)) {
    fs.unlinkSync(targetDbPath);
  }

  const db = new DatabaseSync(targetDbPath);
  try {
    db.exec(`
      CREATE TABLE products (
        id INTEGER PRIMARY KEY,
        name TEXT NOT NULL,
        barcode TEXT,
        category TEXT,
        brand TEXT,
        base_price REAL DEFAULT 0,
        cost_price REAL DEFAULT 0,
        min_limit INTEGER DEFAULT 0,
        description TEXT,
        branch_id INTEGER DEFAULT 1
      );
      CREATE TABLE inventory (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        product_id INTEGER NOT NULL,
        branch_id INTEGER DEFAULT 1,
        batch_code TEXT,
        quantity INTEGER DEFAULT 0,
        expiry_date TEXT
      );
      CREATE TABLE invoices (
        id INTEGER PRIMARY KEY,
        invoice_number TEXT,
        customer_id INTEGER,
        total_amount REAL,
        net_amount REAL,
        status TEXT,
        date TEXT
      );
      CREATE TABLE invoice_items (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        invoice_id INTEGER NOT NULL,
        product_id INTEGER NOT NULL,
        quantity INTEGER NOT NULL,
        unit_price REAL NOT NULL,
        total_price REAL NOT NULL,
        unit_cost REAL
      );
      CREATE TABLE inventory_transactions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        document_id INTEGER,
        product_id INTEGER NOT NULL,
        type TEXT,
        quantity INTEGER NOT NULL,
        unit_cost REAL DEFAULT 0,
        date TEXT NOT NULL
      );
      -- Sensitive tables that MUST NEVER be extracted into the encrypted catalog
      CREATE TABLE users (id INTEGER PRIMARY KEY, username TEXT, password_hash TEXT);
      CREATE TABLE customers (id INTEGER PRIMARY KEY, name TEXT, phone TEXT, address TEXT);
      CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT);
    `);

    db.prepare(
      'INSERT INTO users (id, username, password_hash) VALUES (1, ?, ?)'
    ).run('FORBIDDEN_SUPER_USER', 'FORBIDDEN_HASH_SECRET_999');
    db.prepare(
      'INSERT INTO customers (id, name, phone, address) VALUES (1, ?, ?, ?)'
    ).run('FORBIDDEN_CUSTOMER_NAME', '01000000000', 'FORBIDDEN_SECRET_ADDRESS');
    db.prepare('INSERT INTO settings (key, value) VALUES (?, ?)').run(
      'telegram_token',
      'FORBIDDEN_BOT_TOKEN_XYZ'
    );

    const insertProduct = db.prepare(
      `INSERT INTO products (id, name, barcode, category, brand, base_price, cost_price, min_limit, description, branch_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`
    );
    const insertInv = db.prepare(
      `INSERT INTO inventory (product_id, branch_id, quantity) VALUES (?, 1, ?)`
    );
    const insertInvoice = db.prepare(
      `INSERT INTO invoices (id, invoice_number, customer_id, total_amount, net_amount, status, date)
       VALUES (?, ?, 1, ?, ?, ?, ?)`
    );
    const insertItem = db.prepare(
      `INSERT INTO invoice_items (invoice_id, product_id, quantity, unit_price, total_price, unit_cost)
       VALUES (?, ?, ?, ?, ?, ?)`
    );

    let invoiceId = 100;
    for (const p of SYNTHETIC_PRODUCTS_SEED) {
      insertProduct.run(
        p.id,
        p.name,
        p.barcode,
        p.category,
        p.brand,
        p.base_price,
        p.cost_price,
        p.min_limit,
        p.description
      );
      insertInv.run(p.id, p.qty);

      if (p.unitsSold > 0 && p.lastSold) {
        invoiceId++;
        insertInvoice.run(
          invoiceId,
          `INV-${invoiceId}`,
          p.revenue,
          p.revenue,
          'مكتملة',
          p.lastSold
        );
        insertItem.run(
          invoiceId,
          p.id,
          p.unitsSold,
          p.base_price,
          p.revenue,
          p.cost_price
        );
      }
    }

    // Add a draft invoice ('مسودة') that MUST be excluded from completed sales totals
    invoiceId++;
    insertInvoice.run(invoiceId, 'INV-DRAFT', 99999, 99999, 'مسودة', '2026-12-22');
    insertItem.run(invoiceId, 1, 500, 450, 225000, 290);

    // Add inventory_transactions: inbound stock-in across two months + outbound (must be excluded)
    const insertTx = db.prepare(
      `INSERT INTO inventory_transactions (document_id, product_id, type, quantity, unit_cost, date)
       VALUES (?, ?, ?, ?, ?, ?)`
    );
    insertTx.run(201, 1, 'إذن إضافة وارد 📥', 10, 290, '2026-11-12');
    insertTx.run(202, 2, 'إضافة', 5, 680, '2026-12-10');
    insertTx.run(203, 1, 'إذن صرف/تالف 📤', 4, 290, '2026-12-11');
  } finally {
    db.close();
  }
}

export function createSyntheticPayload(): CatalogPayload {
  return {
    meta: {
      version: 1,
      generatedAt: '2026-12-24T12:00:00.000Z',
      dataThrough: '2026-12-21',
      currency: 'EGP',
      totalProducts: 4,
      totalStockUnits: 58,
      totalStockCostValue: 26340,
      totalStockRetailValue: 39340,
      categories: ['AL MAS PARFUME', 'عطور النيش', 'عطور شرقية', 'مسك وعود'],
      brands: ['AL MAS PARFUME', 'إبراق', 'عساف', 'لطافة'],
      categoryBrandOverlapRatio: 0.25,
      hasBiReport: true,
      stockInMonthly: [
        {
          month: '2026-12',
          receiptCount: 1,
          distinctProducts: 1,
          units: 5,
          costValue: 3400,
          retailValue: 4900,
          byCategory: [{ category: 'عطور شرقية', units: 5, costValue: 3400, retailValue: 4900 }],
        },
        {
          month: '2026-11',
          receiptCount: 1,
          distinctProducts: 1,
          units: 10,
          costValue: 2900,
          retailValue: 4500,
          byCategory: [{ category: 'AL MAS PARFUME', units: 10, costValue: 2900, retailValue: 4500 }],
        },
      ],
    },
    products: [
      {
        id: 1,
        name: 'TUBBEES STRAWBERRY 50ml',
        barcode: '777394000215',
        category: 'AL MAS PARFUME',
        brand: 'AL MAS PARFUME',
        categoryBrandSame: true,
        sizeMl: 50,
        basePrice: 450,
        costPrice: 290,
        profit: 160,
        marginPct: 35.6,
        minLimit: 5,
        stockQty: 18,
        stockStatus: 'in_stock',
        description: 'عطر فاكهي لطيف مناسب للاستخدام اليومي',
        unitsSold: 42,
        salesRevenue: 18900,
        lastSoldDate: '2026-12-20',
        needsReview: false,
        reviewReasons: [],
      },
      {
        id: 2,
        name: 'Lattafa Khamrah 100ml',
        barcode: '6291108735411',
        category: 'عطور شرقية',
        brand: 'لطافة',
        categoryBrandSame: false,
        sizeMl: 100,
        basePrice: 980,
        costPrice: 680,
        profit: 300,
        marginPct: 30.6,
        minLimit: 10,
        stockQty: 6,
        stockStatus: 'low_stock',
        description: 'عطر دافئ بالفانيلا والقرفة والعنبر',
        unitsSold: 95,
        salesRevenue: 93100,
        lastSoldDate: '2026-12-21',
        needsReview: false,
        reviewReasons: [],
      },
      {
        id: 3,
        name: 'Assaf Wild Colt 200ml',
        barcode: '6287019820012',
        category: 'عطور النيش',
        brand: 'عساف',
        categoryBrandSame: false,
        sizeMl: 200,
        basePrice: 1650,
        costPrice: 1120,
        profit: 530,
        marginPct: 32.1,
        minLimit: 4,
        stockQty: 0,
        stockStatus: 'out_of_stock',
        description: 'ثبات عالي وفوحان قوي مناسبات',
        unitsSold: 30,
        salesRevenue: 49500,
        lastSoldDate: '2026-12-18',
        needsReview: false,
        reviewReasons: [],
      },
      {
        id: 4,
        name: 'مسك الطهارة الملكي 12ml',
        barcode: '6221000445512',
        category: 'مسك وعود',
        brand: 'إبراق',
        categoryBrandSame: false,
        sizeMl: 12,
        basePrice: 220,
        costPrice: 110,
        profit: 110,
        marginPct: 50.0,
        minLimit: 8,
        stockQty: 34,
        stockStatus: 'in_stock',
        description: 'مسك أبيض نقي خالي من الكحول',
        unitsSold: 120,
        salesRevenue: 26400,
        lastSoldDate: '2026-12-19',
        needsReview: false,
        reviewReasons: [],
      },
    ],
  };
}
