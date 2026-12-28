import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import zlib from 'node:zlib';

export const MAGIC_HEADER = Buffer.from('EBC1', 'ascii');
export const DEFAULT_PBKDF2_ITERATIONS = 600_000;
export const MIN_PASSWORD_LENGTH = 16;

const TEST_PRODUCT_NAMES = new Set(['bad', 'bad_product', 'no product', 'test']);

export function normalizeDigits(input) {
  const arabicIndic = '٠١٢٣٤٥٦٧٨٩';
  const easternArabic = '۰۱۲۳۴۵۶۷۸۹';
  let out = '';
  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    const i1 = arabicIndic.indexOf(ch);
    if (i1 !== -1) {
      out += String(i1);
      continue;
    }
    const i2 = easternArabic.indexOf(ch);
    if (i2 !== -1) {
      out += String(i2);
      continue;
    }
    out += ch;
  }
  return out;
}

export function cleanSpaces(value) {
  if (typeof value !== 'string') return '';
  return value.replace(/\s+/g, ' ').trim();
}

export function cleanBarcode(value) {
  if (value === null || value === undefined) return '';
  let raw = normalizeDigits(String(value)).trim();
  if (/^\d+\.0+$/.test(raw)) {
    raw = raw.replace(/\.0+$/, '');
  }
  return raw;
}

export function extractSizeMl(name) {
  const match = normalizeDigits(name).match(
    /(?:^|[^\d])(\d{2,4})\s*(?:ml\b|مل(?![\u0600-\u06FF]))/i
  );
  if (!match?.[1]) return null;
  const parsed = Number.parseInt(match[1], 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

export function normalizeUsername(username) {
  return String(username || 'admin').trim().toLowerCase();
}

export function deriveKeyMaterial(username, password) {
  return Buffer.from(`${normalizeUsername(username)}\0${password}`, 'utf8');
}

export function computeStockStatus(stockQty, minLimit) {
  if (stockQty <= 0) return 'out_of_stock';
  if (minLimit > 0 && stockQty <= minLimit) return 'low_stock';
  return 'in_stock';
}

/**
 * Extract allowlisted read-only catalog data from an EasyBiz SQLite backup.
 * Strictly ignores PII/secret tables (users, customers, audit_logs, settings).
 */
export function extractCatalogFromSqlite(dbPath, options = {}) {
  if (!fs.existsSync(dbPath)) {
    throw new Error(`Database file not found: ${dbPath}`);
  }

  const db = new DatabaseSync(dbPath, { readOnly: true });
  try {
    const tables = new Set(
      db
        .prepare("SELECT name FROM sqlite_master WHERE type = 'table'")
        .all()
        .map((r) => String(r.name))
    );

    if (!tables.has('products')) {
      throw new Error('SQLite database does not contain required table: products');
    }

    const productRows = db
      .prepare(
        `SELECT id, name, barcode, category, brand, base_price, cost_price, min_limit, description
         FROM products
         ORDER BY id ASC`
      )
      .all();

    const inventoryByProduct = new Map();
    if (tables.has('inventory')) {
      const invRows = db
        .prepare(
          `SELECT product_id, COALESCE(SUM(quantity), 0) AS qty
           FROM inventory
           GROUP BY product_id`
        )
        .all();
      for (const row of invRows) {
        inventoryByProduct.set(Number(row.product_id), Number(row.qty) || 0);
      }
    }

    const salesByProduct = new Map();
    let dataThrough = null;

    if (tables.has('invoices') && tables.has('invoice_items')) {
      const dtRow = db
        .prepare(
          `SELECT MAX(date(date)) AS max_date
           FROM invoices
           WHERE status = 'مكتملة'`
        )
        .get();
      if (dtRow?.max_date) {
        dataThrough = String(dtRow.max_date);
      }

      const salesRows = db
        .prepare(
          `SELECT ii.product_id AS product_id,
                  COALESCE(SUM(ii.quantity), 0) AS units_sold,
                  COALESCE(SUM(ii.total_price), 0) AS sales_revenue,
                  MAX(date(inv.date)) AS last_sold_date
           FROM invoice_items ii
           INNER JOIN invoices inv ON inv.id = ii.invoice_id
           WHERE inv.status = 'مكتملة'
           GROUP BY ii.product_id`
        )
        .all();

      for (const row of salesRows) {
        salesByProduct.set(Number(row.product_id), {
          unitsSold: Number(row.units_sold) || 0,
          salesRevenue: Number(row.sales_revenue) || 0,
          lastSoldDate: row.last_sold_date ? String(row.last_sold_date) : null,
        });
      }
    }

    const stockInMonthly = [];
    if (tables.has('inventory_transactions')) {
      const txCatRows = db
        .prepare(
          `SELECT strftime('%Y-%m', t.date) AS ym,
                  COALESCE(NULLIF(TRIM(p.category), ''), NULLIF(TRIM(p.brand), ''), 'غير مصنف') AS cat,
                  COALESCE(SUM(t.quantity), 0) AS units,
                  COALESCE(SUM(t.quantity * CASE WHEN COALESCE(t.unit_cost, 0) > 0 THEN t.unit_cost ELSE COALESCE(p.cost_price, 0) END), 0) AS cost_val,
                  COALESCE(SUM(t.quantity * COALESCE(p.base_price, 0)), 0) AS retail_val
           FROM inventory_transactions t
           LEFT JOIN products p ON p.id = t.product_id
           WHERE t.quantity > 0
             AND COALESCE(t.type, '') NOT LIKE '%صرف%'
             AND COALESCE(t.type, '') NOT LIKE '%تالف%'
             AND t.date IS NOT NULL
           GROUP BY ym, cat
           HAVING ym IS NOT NULL
           ORDER BY ym DESC, cost_val DESC`
        )
        .all();

      const txMonRows = db
        .prepare(
          `SELECT strftime('%Y-%m', t.date) AS ym,
                  COUNT(*) AS receipt_count,
                  COUNT(DISTINCT t.product_id) AS distinct_products,
                  COALESCE(SUM(t.quantity), 0) AS units,
                  COALESCE(SUM(t.quantity * CASE WHEN COALESCE(t.unit_cost, 0) > 0 THEN t.unit_cost ELSE COALESCE(p.cost_price, 0) END), 0) AS cost_val,
                  COALESCE(SUM(t.quantity * COALESCE(p.base_price, 0)), 0) AS retail_val
           FROM inventory_transactions t
           LEFT JOIN products p ON p.id = t.product_id
           WHERE t.quantity > 0
             AND COALESCE(t.type, '') NOT LIKE '%صرف%'
             AND COALESCE(t.type, '') NOT LIKE '%تالف%'
             AND t.date IS NOT NULL
           GROUP BY ym
           HAVING ym IS NOT NULL
           ORDER BY ym DESC`
        )
        .all();

      const catsByYm = new Map();
      for (const cr of txCatRows) {
        const ym = String(cr.ym);
        if (!catsByYm.has(ym)) catsByYm.set(ym, []);
        catsByYm.get(ym).push({
          category: String(cr.cat),
          units: Number((Number(cr.units) || 0).toFixed(2)),
          costValue: Number((Number(cr.cost_val) || 0).toFixed(2)),
          retailValue: Number((Number(cr.retail_val) || 0).toFixed(2)),
        });
      }
      for (const mr of txMonRows) {
        const ym = String(mr.ym);
        stockInMonthly.push({
          month: ym,
          receiptCount: Number(mr.receipt_count) || 0,
          distinctProducts: Number(mr.distinct_products) || 0,
          units: Number((Number(mr.units) || 0).toFixed(2)),
          costValue: Number((Number(mr.cost_val) || 0).toFixed(2)),
          retailValue: Number((Number(mr.retail_val) || 0).toFixed(2)),
          byCategory: (catsByYm.get(ym) || []).slice(0, 15),
        });
      }
    }

    const categoriesSet = new Set();
    const brandsSet = new Set();
    let sameBrandCatCount = 0;
    let totalStockUnits = 0;
    let totalStockCostValue = 0;
    let totalStockRetailValue = 0;

    const products = productRows.map((row) => {
      const id = Number(row.id);
      const name = cleanSpaces(row.name) || `Product #${id}`;
      const barcode = cleanBarcode(row.barcode);
      const category = cleanSpaces(row.category) || 'غير مصنف';
      const brand = cleanSpaces(row.brand) || 'بدون ماركة';
      const categoryBrandSame =
        category.toLowerCase() === brand.toLowerCase() && category !== 'غير مصنف';
      if (categoryBrandSame) {
        sameBrandCatCount++;
      }

      categoriesSet.add(category);
      brandsSet.add(brand);

      const basePrice = Number(row.base_price) || 0;
      const costPrice = Number(row.cost_price) || 0;
      const profit = Number((basePrice - costPrice).toFixed(2));
      const marginPct =
        basePrice > 0
          ? Number((((basePrice - costPrice) / basePrice) * 100).toFixed(1))
          : null;
      const minLimit = Math.max(0, Number(row.min_limit) || 0);
      const stockQty = Number(inventoryByProduct.get(id) ?? 0);
      const stockStatus = computeStockStatus(stockQty, minLimit);

      if (stockQty > 0) {
        totalStockUnits += stockQty;
        if (costPrice > 0) totalStockCostValue += stockQty * costPrice;
        if (basePrice > 0) totalStockRetailValue += stockQty * basePrice;
      }

      const sales = salesByProduct.get(id) ?? {
        unitsSold: 0,
        salesRevenue: 0,
        lastSoldDate: null,
      };

      const reviewReasons = [];
      if (basePrice <= 0) reviewReasons.push('سعر البيع غير مضبوط');
      if (costPrice <= 0) reviewReasons.push('التكلفة صفر أو غير مسجلة');
      if (basePrice > 0 && costPrice > 0 && basePrice < costPrice) {
        reviewReasons.push('سعر البيع أقل من التكلفة');
      }
      if (TEST_PRODUCT_NAMES.has(name.toLowerCase())) {
        reviewReasons.push('اسم صنف تجريبي / غير مكتمل');
      }

      return {
        id,
        name,
        barcode,
        category,
        brand,
        categoryBrandSame,
        sizeMl: extractSizeMl(name),
        basePrice: Number(basePrice.toFixed(2)),
        costPrice: Number(costPrice.toFixed(2)),
        profit,
        marginPct,
        minLimit,
        stockQty,
        stockStatus,
        description: cleanSpaces(row.description),
        unitsSold: Number(sales.unitsSold.toFixed(2)),
        salesRevenue: Number(sales.salesRevenue.toFixed(2)),
        lastSoldDate: sales.lastSoldDate,
        needsReview: reviewReasons.length > 0,
        reviewReasons,
      };
    });

    const collator = new Intl.Collator('ar', { sensitivity: 'base' });
    const categories = Array.from(categoriesSet).sort(collator.compare);
    const brands = Array.from(brandsSet).sort(collator.compare);
    const overlapRatio =
      products.length > 0
        ? Number((sameBrandCatCount / products.length).toFixed(3))
        : 0;

    return {
      meta: {
        version: 1,
        generatedAt: options.generatedAt || new Date().toISOString(),
        dataThrough,
        currency: 'EGP',
        totalProducts: products.length,
        totalStockUnits,
        totalStockCostValue: Number(totalStockCostValue.toFixed(2)),
        totalStockRetailValue: Number(totalStockRetailValue.toFixed(2)),
        categories,
        brands,
        categoryBrandOverlapRatio: overlapRatio,
        hasBiReport: Boolean(options.hasBiReport),
        stockInMonthly,
      },
      products,
    };
  } finally {
    db.close();
  }
}

/**
 * Encrypt catalog JSON into binary EBC1 container:
 * [4B magic "EBC1"][4B uint32BE iterations][16B salt][12B IV][AES-256-GCM(gzip(json)) + 16B tag]
 */
export function encryptCatalogPayload(payload, options) {
  const { username = 'admin', password, iterations = DEFAULT_PBKDF2_ITERATIONS } = options;
  if (!password || password.length < MIN_PASSWORD_LENGTH) {
    throw new Error(`Password must be at least ${MIN_PASSWORD_LENGTH} characters long.`);
  }
  if (!Number.isInteger(iterations) || iterations < 100_000) {
    throw new Error('PBKDF2 iterations must be >= 100,000.');
  }

  const jsonBytes = Buffer.from(JSON.stringify(payload), 'utf8');
  const compressed = zlib.gzipSync(jsonBytes, { level: 9 });

  const salt = crypto.randomBytes(16);
  const iv = crypto.randomBytes(12);

  const header = Buffer.alloc(36);
  MAGIC_HEADER.copy(header, 0);
  header.writeUInt32BE(iterations, 4);
  salt.copy(header, 8);
  iv.copy(header, 24);

  const key = crypto.pbkdf2Sync(
    deriveKeyMaterial(username, password),
    salt,
    iterations,
    32,
    'sha256'
  );

  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  cipher.setAAD(header);
  const encrypted = Buffer.concat([cipher.update(compressed), cipher.final()]);
  const tag = cipher.getAuthTag();

  return Buffer.concat([header, encrypted, tag]);
}

/**
 * Node-side symmetric decrypt helper (used in round-trip unit tests).
 */
export function decryptCatalogBufferNode(buffer, options) {
  const { username = 'admin', password } = options;
  if (buffer.length < 52) {
    throw new Error('Corrupted or truncated encrypted file.');
  }
  const magic = buffer.subarray(0, 4).toString('ascii');
  if (magic !== 'EBC1') {
    throw new Error(`Unsupported file format: ${magic}`);
  }
  const iterations = buffer.readUInt32BE(4);
  const salt = buffer.subarray(8, 24);
  const iv = buffer.subarray(24, 36);
  const header = buffer.subarray(0, 36);
  const tag = buffer.subarray(buffer.length - 16);
  const ciphertext = buffer.subarray(36, buffer.length - 16);

  const key = crypto.pbkdf2Sync(
    deriveKeyMaterial(username, password),
    salt,
    iterations,
    32,
    'sha256'
  );

  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAAD(header);
  decipher.setAuthTag(tag);
  const compressed = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
  const jsonBytes = zlib.gunzipSync(compressed);
  return JSON.parse(jsonBytes.toString('utf8'));
}

function promptLine(question) {
  return new Promise((resolve) => {
    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout,
    });
    rl.question(question, (answer) => {
      rl.close();
      resolve(answer);
    });
  });
}

function promptHidden(question) {
  return new Promise((resolve, reject) => {
    if (!process.stdin.isTTY) {
      reject(new Error('Interactive TTY required for password input.'));
      return;
    }

    process.stdout.write(question);
    const stdin = process.stdin;
    const wasRaw = Boolean(stdin.isRaw);
    stdin.setRawMode(true);
    stdin.resume();

    let value = '';
    const cleanup = () => {
      stdin.setRawMode(wasRaw);
      stdin.pause();
      stdin.removeListener('data', onData);
    };

    const onData = (chunk) => {
      const str = chunk.toString('utf8');
      for (const ch of str) {
        if (ch === '\r' || ch === '\n') {
          process.stdout.write('\n');
          cleanup();
          resolve(value);
          return;
        }
        if (ch === '\u0003') {
          process.stdout.write('\n');
          cleanup();
          reject(new Error('Operation cancelled by user.'));
          return;
        }
        if (ch === '\u007f' || ch === '\b') {
          if (value.length > 0) {
            value = value.slice(0, -1);
            process.stdout.write('\b \b');
          }
          continue;
        }
        value += ch;
        process.stdout.write('*');
      }
    };

    stdin.on('data', onData);
  });
}

function parseCliArgs(argv) {
  const positional = [];
  const flags = {};
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--out' && argv[i + 1]) {
      flags.out = argv[++i];
    } else if (arg === '--user' && argv[i + 1]) {
      flags.user = argv[++i];
    } else {
      positional.push(arg);
    }
  }
  return { dbPath: positional[0], flags };
}

async function runCli() {
  const { dbPath, flags } = parseCliArgs(process.argv.slice(2));
  if (!dbPath) {
    console.error('Usage: npm run data -- <path-to-perfume_erp.db> [--user admin] [--out public/data.enc]');
    process.exit(1);
  }

  const resolvedDbPath = path.resolve(process.cwd(), dbPath);
  const outPath = path.resolve(process.cwd(), flags.out || 'public/data.enc');
  const biReportExists = fs.existsSync(path.resolve(process.cwd(), 'public/bi-report.html'));

  console.log(`Reading SQLite snapshot (read-only): ${path.basename(resolvedDbPath)}`);
  const catalog = extractCatalogFromSqlite(resolvedDbPath, { hasBiReport: biReportExists });
  console.log(
    `Extracted ${catalog.meta.totalProducts} products (${catalog.meta.categories.length} categories, ${catalog.meta.brands.length} brands).`
  );

  const usernameInput =
    flags.user || (await promptLine('Enter access username [default: admin]: ')) || 'admin';
  const username = normalizeUsername(usernameInput);

  const password = await promptHidden(`Enter encryption password (${MIN_PASSWORD_LENGTH}+ chars): `);
  if (password.length < MIN_PASSWORD_LENGTH) {
    console.error(`Error: password must be at least ${MIN_PASSWORD_LENGTH} characters.`);
    process.exit(1);
  }
  const confirm = await promptHidden('Confirm encryption password: ');
  if (password !== confirm) {
    console.error('Error: passwords do not match.');
    process.exit(1);
  }

  console.log('Compressing and encrypting with PBKDF2-SHA256 (600,000 iterations) + AES-256-GCM...');
  const encrypted = encryptCatalogPayload(catalog, {
    username,
    password,
    iterations: DEFAULT_PBKDF2_ITERATIONS,
  });

  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  const tmpOut = `${outPath}.tmp`;
  fs.writeFileSync(tmpOut, encrypted);
  fs.renameSync(tmpOut, outPath);

  console.log(
    `Done! Encrypted bundle written to ${path.relative(process.cwd(), outPath)} (${(encrypted.length / 1024).toFixed(1)} KB).`
  );
  console.log(`Configured username: ${username}`);
}

const currentFile = fileURLToPath(import.meta.url);
if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(currentFile)) {
  runCli().catch((err) => {
    console.error(err instanceof Error ? err.message : String(err));
    process.exit(1);
  });
}
