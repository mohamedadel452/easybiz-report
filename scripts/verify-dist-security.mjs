import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const FORBIDDEN_EXTENSIONS = ['.db', '.db-wal', '.db-shm', '.sqlite', '.sqlite3'];
const FORBIDDEN_FILES = ['data.json', 'catalog.json', '.env'];

function walkFiles(dir) {
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkFiles(fullPath));
    } else {
      results.push(fullPath);
    }
  }
  return results;
}

function main() {
  const distDir = path.resolve(process.cwd(), 'dist');
  if (!fs.existsSync(distDir)) {
    console.error('dist/ directory not found. Run vite build first.');
    process.exit(1);
  }

  const files = walkFiles(distDir);
  let totalJsGzipBytes = 0;

  for (const file of files) {
    const base = path.basename(file).toLowerCase();
    const ext = path.extname(base);

    if (FORBIDDEN_EXTENSIONS.includes(ext) || FORBIDDEN_FILES.includes(base)) {
      console.error(`SECURITY FAIL: Forbidden unencrypted file found in dist/: ${path.relative(distDir, file)}`);
      process.exit(1);
    }

    if (ext === '.js') {
      const content = fs.readFileSync(file);
      const text = content.toString('utf8');
      if (
        text.includes('"totalStockCostValue":') ||
        text.includes('"stockStatus":"in_stock"') ||
        text.includes('FORBIDDEN_SUPER_USER')
      ) {
        console.error(`SECURITY FAIL: Suspicious unencrypted marker in JS bundle: ${path.basename(file)}`);
        process.exit(1);
      }
      if (base.startsWith('index-')) {
        const gz = zlib.gzipSync(content);
        totalJsGzipBytes += gz.length;
        console.log(
          `Main bundle ${base}: raw ${(content.length / 1024).toFixed(1)} KB, gzip ${(gz.length / 1024).toFixed(1)} KB`
        );
      }
    }
  }

  if (totalJsGzipBytes > 250 * 1024) {
    console.error(
      `BUDGET WARN/FAIL: Main initial JS exceeded 250 KB gzip (${(totalJsGzipBytes / 1024).toFixed(1)} KB).`
    );
    process.exit(1);
  }

  console.log('dist/ security and bundle-size verification PASSED.');
}

main();
