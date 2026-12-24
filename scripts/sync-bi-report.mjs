import fs from 'node:fs';
import path from 'node:path';

function main() {
  const sourceArg = process.argv[2];
  if (!sourceArg) {
    console.error('Usage: npm run sync-report -- <path-to-BI_Report.html>');
    process.exit(1);
  }

  const srcPath = path.resolve(process.cwd(), sourceArg);
  if (!fs.existsSync(srcPath)) {
    console.error(`Report HTML file not found: ${srcPath}`);
    process.exit(1);
  }

  const raw = fs.readFileSync(srcPath, 'utf8');
  if (!raw.toLowerCase().includes('<html') || raw.length < 500) {
    console.error('The selected file does not look like a valid EasyBiz BI HTML report.');
    process.exit(1);
  }

  const destPath = path.resolve(process.cwd(), 'public/bi-report.html');
  fs.mkdirSync(path.dirname(destPath), { recursive: true });
  const tmpPath = `${destPath}.tmp`;
  fs.writeFileSync(tmpPath, raw, 'utf8');
  fs.renameSync(tmpPath, destPath);

  console.log(
    `Updated public/bi-report.html from ${path.basename(srcPath)} (${(Buffer.byteLength(raw, 'utf8') / 1024).toFixed(1)} KB).`
  );
}

main();
