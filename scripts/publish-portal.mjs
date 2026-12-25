import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import readline from 'node:readline';
import { fileURLToPath } from 'node:url';
import {
  DEFAULT_PBKDF2_ITERATIONS,
  MIN_PASSWORD_LENGTH,
  encryptCatalogPayload,
  extractCatalogFromSqlite,
  normalizeUsername,
} from './build-data.mjs';

export const LOCAL_SYNC_CONFIG_FILENAME = 'portal.sync.local.json';
export const PORTAL_CONFIG_RELATIVE_PATH = path.join('public', 'portal.config.json');

/**
 * Parse a GitHub HTTPS or SSH remote URL into owner, repo, Pages URL, and Settings links.
 */
export function parseGitHubRepoUrl(rawUrl) {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) return null;

  const httpsMatch = trimmed.match(
    /^https?:\/\/github\.com\/([^/\s]+)\/([^/\s#?]+?)(?:\.git)?\/?$/i
  );
  const sshMatch = trimmed.match(
    /^git@github\.com:([^/\s]+)\/([^/\s]+?)(?:\.git)?$/i
  );
  const match = httpsMatch || sshMatch;
  if (!match?.[1] || !match[2]) {
    return null;
  }

  const owner = match[1];
  const repo = match[2];
  const isUserSite = repo.toLowerCase() === `${owner.toLowerCase()}.github.io`;
  const basePath = isUserSite ? '/' : `/${repo}/`;
  const pagesUrl = isUserSite
    ? `https://${owner.toLowerCase()}.github.io/`
    : `https://${owner.toLowerCase()}.github.io/${repo}/`;

  return {
    owner,
    repo,
    basePath,
    pagesUrl,
    settingsUrl: `https://github.com/${owner}/${repo}/settings/pages`,
    actionsUrl: `https://github.com/${owner}/${repo}/actions`,
  };
}

/**
 * Auto-detect standard EasyBiz ERP database locations across any client's Windows PC.
 */
export function detectDefaultEasyBizDbPath(options = {}) {
  const env = options.env || process.env;
  const repoRoot = options.repoRoot || process.cwd();
  const home = os.homedir();
  const localAppData =
    env.LOCALAPPDATA || path.join(home, 'AppData', 'Local');

  const candidates = [
    path.join(localAppData, 'EasyBiz', 'DataStore', 'perfume_erp.db'),
    path.join(repoRoot, '..', 'perfume_erp', 'database', 'perfume_erp.db'),
    path.join(localAppData, 'PerfumeERP', 'perfume_erp.db'),
  ];

  for (const candidate of candidates) {
    if (candidate && fs.existsSync(candidate)) {
      return path.resolve(candidate);
    }
  }
  return '';
}

/**
 * Find the most recently modified BI_Report_*.html across common export folders.
 */
export function findLatestBiReport(searchDirs) {
  const dirs =
    searchDirs ||
    [
      path.join(os.homedir(), 'Downloads'),
      path.join(os.homedir(), 'Desktop'),
      path.join(os.homedir(), 'Documents'),
      process.cwd(),
    ].filter((d) => fs.existsSync(d));

  let latestPath = '';
  let latestMtime = 0;

  for (const dir of dirs) {
    let entries;
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      continue;
    }

    for (const entry of entries) {
      if (!entry.isFile()) continue;
      const lower = entry.name.toLowerCase();
      if (!lower.endsWith('.html')) continue;
      if (!lower.includes('bi_report') && !lower.includes('easybiz_report')) {
        continue;
      }

      const full = path.join(dir, entry.name);
      try {
        const st = fs.statSync(full);
        if (st.size > 1000 && st.mtimeMs > latestMtime) {
          latestMtime = st.mtimeMs;
          latestPath = full;
        }
      } catch {
        // skip inaccessible entry
      }
    }
  }

  return latestPath;
}

/**
 * Safely copy a live SQLite DB plus optional -wal and -shm companions into a temp folder
 * so reading never locks or mutates the running EasyBiz ERP database.
 */
export function snapshotDatabaseCopy(sourceDbPath) {
  if (!fs.existsSync(sourceDbPath)) {
    throw new Error(`ملف قاعدة البيانات غير موجود: ${sourceDbPath}`);
  }
  const snapDir = fs.mkdtempSync(path.join(os.tmpdir(), 'easybiz-sync-'));
  const baseName = path.basename(sourceDbPath);
  const destDbPath = path.join(snapDir, baseName);

  fs.copyFileSync(sourceDbPath, destDbPath);
  for (const suffix of ['-wal', '-shm']) {
    const companion = `${sourceDbPath}${suffix}`;
    if (fs.existsSync(companion)) {
      fs.copyFileSync(companion, `${destDbPath}${suffix}`);
    }
  }

  return {
    snapDir,
    dbPath: destDbPath,
    cleanup() {
      fs.rmSync(snapDir, { recursive: true, force: true });
    },
  };
}

export function loadLocalSyncConfig(repoRoot = process.cwd()) {
  const filePath = path.join(repoRoot, LOCAL_SYNC_CONFIG_FILENAME);
  if (!fs.existsSync(filePath)) return {};
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch {
    return {};
  }
}

export function saveLocalSyncConfig(repoRoot, config) {
  const filePath = path.join(repoRoot, LOCAL_SYNC_CONFIG_FILENAME);
  const sanitized = {
    repoUrl: String(config.repoUrl || '').trim(),
    remoteName: String(config.remoteName || 'origin').trim() || 'origin',
    branch: String(config.branch || 'main').trim() || 'main',
    dbPath: String(config.dbPath || '').trim(),
    biReportDir: String(config.biReportDir || '').trim(),
    username: String(config.username || 'admin').trim() || 'admin',
  };
  fs.writeFileSync(filePath, `${JSON.stringify(sanitized, null, 2)}\n`, 'utf8');
  return sanitized;
}

export function loadPortalConfig(repoRoot = process.cwd()) {
  const filePath = path.join(repoRoot, PORTAL_CONFIG_RELATIVE_PATH);
  const defaults = {
    portalTitle: 'بوابة EasyBiz',
    portalSubtitle: 'الكتالوج المشفر والتقرير التحليلي التنفيذي',
    badgeText: 'EB',
    enableBiReport: true,
  };
  if (!fs.existsSync(filePath)) return defaults;
  try {
    return { ...defaults, ...JSON.parse(fs.readFileSync(filePath, 'utf8')) };
  } catch {
    return defaults;
  }
}

export function savePortalConfig(repoRoot, portalConfig) {
  const filePath = path.join(repoRoot, PORTAL_CONFIG_RELATIVE_PATH);
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, `${JSON.stringify(portalConfig, null, 2)}\n`, 'utf8');
}

function runGit(gitExe, repoRoot, args, options = {}) {
  return execFileSync(gitExe, args, {
    cwd: repoRoot,
    encoding: 'utf8',
    stdio: options.inherit ? 'inherit' : 'pipe',
  });
}

export function detectGitRemoteUrl(gitExe, repoRoot, remoteName = 'origin') {
  try {
    return runGit(gitExe, repoRoot, ['remote', 'get-url', remoteName]).trim();
  } catch {
    return '';
  }
}

export function applyRepoRemote(repoRoot, gitExe, remoteName, repoUrl) {
  const trimmed = String(repoUrl || '').trim();
  if (!trimmed) return;
  const current = detectGitRemoteUrl(gitExe, repoRoot, remoteName);
  if (!current) {
    runGit(gitExe, repoRoot, ['remote', 'add', remoteName, trimmed]);
  } else if (current !== trimmed) {
    runGit(gitExe, repoRoot, ['remote', 'set-url', remoteName, trimmed]);
  }
}

function createPromptHelper() {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  const ask = (question, defaultValue = '') =>
    new Promise((resolve) => {
      const suffix = defaultValue ? ` [${defaultValue}]` : '';
      rl.question(`${question}${suffix}: `, (answer) => {
        const trimmed = answer.trim();
        resolve(trimmed || defaultValue);
      });
    });

  const close = () => rl.close();
  return { ask, close };
}

function promptHiddenPassword(question) {
  return new Promise((resolve, reject) => {
    if (!process.stdin.isTTY) {
      reject(new Error('يتطلب إدخال كلمة المرور تشغيل النافذة بشكل تفاعلي.'));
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
          reject(new Error('تم إلغاء العملية بواسطة المستخدم.'));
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

function resolveGitExecutable() {
  const explicit = process.env.EASYBIZ_GIT_EXE;
  if (explicit && fs.existsSync(explicit)) return explicit;

  const candidates = [
    'git',
    'C:\\Program Files\\Git\\cmd\\git.exe',
    path.join(os.homedir(), 'AppData', 'Local', 'Programs', 'Git', 'cmd', 'git.exe'),
  ];

  // Scan GitHub Desktop bundled git dynamically for any installed version
  const ghDesktopRoot = path.join(os.homedir(), 'AppData', 'Local', 'GitHubDesktop');
  if (fs.existsSync(ghDesktopRoot)) {
    try {
      for (const d of fs.readdirSync(ghDesktopRoot)) {
        if (d.startsWith('app-')) {
          candidates.push(
            path.join(ghDesktopRoot, d, 'resources', 'app', 'git', 'cmd', 'git.exe')
          );
        }
      }
    } catch {
      // ignore
    }
  }

  for (const c of candidates) {
    try {
      execFileSync(c, ['--version'], { stdio: 'ignore' });
      return c;
    } catch {
      // try next
    }
  }

  throw new Error('لم يتم العثور على برنامج Git على هذا الجهاز. قم بتثبيت Git أو GitHub Desktop أولاً.');
}

function stripQuotes(str) {
  return String(str || '')
    .trim()
    .replace(/^["']|["']$/g, '');
}

async function runSetupWizard(repoRoot, gitExe, ask, currentLocal, currentPortal) {
  console.log('\n======================================================');
  console.log('   إعداد بوابة EasyBiz للعميل / المستودع الخاص به');
  console.log('======================================================\n');

  const detectedRemote = detectGitRemoteUrl(
    gitExe,
    repoRoot,
    currentLocal.remoteName || 'origin'
  );
  const detectedDb =
    currentLocal.dbPath && fs.existsSync(currentLocal.dbPath)
      ? currentLocal.dbPath
      : detectDefaultEasyBizDbPath({ repoRoot });

  const repoUrl = stripQuotes(
    await ask(
      '1) رابط مستودع GitHub الخاص بهذا المتجر (مثال https://github.com/user/repo.git)',
      currentLocal.repoUrl || detectedRemote
    )
  );
  if (!repoUrl) {
    throw new Error('يجب إدخال رابط مستودع GitHub حتى يتم النشر عليه.');
  }

  const branch = await ask(
    '2) اسم الفرع (Branch) للنشر',
    currentLocal.branch || 'main'
  );

  const portalTitle = await ask(
    '3) اسم البوابة الظاهر للعميل/الإدارة',
    currentPortal.portalTitle || 'بوابة EasyBiz'
  );

  const badgeText = (
    await ask(
      '4) اختصار الشعار (حرفان باللغة الإنجليزية مثل EB)',
      currentPortal.badgeText || 'EB'
    )
  )
    .slice(0, 4)
    .toUpperCase();

  const dbPath = stripQuotes(
    await ask(
      '5) مسار قاعدة بيانات البرنامج (perfume_erp.db)',
      detectedDb
    )
  );

  const biReportDir = stripQuotes(
    await ask(
      '6) مجلد تقارير BI (اتركه كما هو للبحث التلقائي في Downloads/Desktop)',
      currentLocal.biReportDir || ''
    )
  );

  const username = normalizeUsername(
    await ask('7) اسم مستخدم الدخول للبوابة', currentLocal.username || 'admin')
  );

  const remoteName = currentLocal.remoteName || 'origin';
  applyRepoRemote(repoRoot, gitExe, remoteName, repoUrl);

  const updatedLocal = saveLocalSyncConfig(repoRoot, {
    repoUrl,
    remoteName,
    branch,
    dbPath,
    biReportDir,
    username,
  });

  const updatedPortal = {
    ...currentPortal,
    portalTitle,
    badgeText: badgeText || 'EB',
  };
  savePortalConfig(repoRoot, updatedPortal);

  console.log('\n✅ تم حفظ إعدادات المتجر والمستودع بنجاح (ملف التفضيلات المحلية معزول عن Git).');
  return { localCfg: updatedLocal, portalCfg: updatedPortal };
}

async function main() {
  const repoRoot = process.cwd();
  const gitExe = resolveGitExecutable();
  const setupOnly = process.argv.includes('--setup');

  let localCfg = loadLocalSyncConfig(repoRoot);
  let portalCfg = loadPortalConfig(repoRoot);
  const { ask, close } = createPromptHelper();

  try {
    const activeRemote = detectGitRemoteUrl(
      gitExe,
      repoRoot,
      localCfg.remoteName || 'origin'
    );

    if (setupOnly || !localCfg.repoUrl) {
      const updated = await runSetupWizard(
        repoRoot,
        gitExe,
        ask,
        { ...localCfg, repoUrl: localCfg.repoUrl || activeRemote },
        portalCfg
      );
      localCfg = updated.localCfg;
      portalCfg = updated.portalCfg;
      if (setupOnly) return;
    }

    const parsedRepo = parseGitHubRepoUrl(localCfg.repoUrl || activeRemote);

    console.log('\n======================================================');
    console.log(`   أداة تحديث ورفع بوابة: ${portalCfg.portalTitle}`);
    console.log('======================================================');
    console.log(`المستودع (Repo) : ${localCfg.repoUrl || activeRemote}`);
    console.log(`الفرع (Branch)  : ${localCfg.branch || 'main'}`);
    console.log(
      `قاعدة البيانات  : ${
        localCfg.dbPath || detectDefaultEasyBizDbPath({ repoRoot }) || 'غير محددة'
      }`
    );
    if (parsedRepo) {
      console.log(`رابط الموقع     : ${parsedRepo.pagesUrl}`);
    }
    console.log('------------------------------------------------------');
    console.log(' [1] تحديث بيانات المنتجات المشفرة + التقرير التحليلي (إن وُجد) والرفع');
    console.log(' [2] تحديث بيانات المنتجات المشفرة فقط والرفع');
    console.log(' [3] تحديث التقرير التحليلي (BI Report) فقط والرفع');
    console.log(' [4] تغيير الريبو / اسم المتجر / مسار قاعدة البيانات');
    console.log(' [0] خروج');
    console.log('------------------------------------------------------');

    let choice = await ask('اختر رقم العملية', '1');
    if (choice === '0') return;

    if (choice === '4') {
      const updated = await runSetupWizard(
        repoRoot,
        gitExe,
        ask,
        localCfg,
        portalCfg
      );
      localCfg = updated.localCfg;
      portalCfg = updated.portalCfg;
      choice = await ask('هل تريد الرفع الآن؟ (1=نعم منتجات+تقرير / 0=خروج)', '1');
      if (choice === '0') return;
    }

    const updateData = choice === '1' || choice === '2';
    const updateReport = choice === '1' || choice === '3';
    const filesToStage = [PORTAL_CONFIG_RELATIVE_PATH];

    if (updateReport) {
      const searchDirs = localCfg.biReportDir
        ? [localCfg.biReportDir]
        : undefined;
      const autoReport = findLatestBiReport(searchDirs);
      const pickedReport = stripQuotes(
        await ask(
          'مسار ملف التقرير التحليلي HTML (اضغط Enter للتخطي إن لم يتغير)',
          autoReport
        )
      );

      if (pickedReport && fs.existsSync(pickedReport)) {
        const htmlRaw = fs.readFileSync(pickedReport, 'utf8');
        if (!htmlRaw.toLowerCase().includes('<html') || htmlRaw.length < 500) {
          throw new Error('الملف المختار لا يبدو كتقرير EasyBiz HTML صالح.');
        }
        const destReport = path.join(repoRoot, 'public', 'bi-report.html');
        fs.mkdirSync(path.dirname(destReport), { recursive: true });
        fs.writeFileSync(destReport, htmlRaw, 'utf8');
        filesToStage.push(path.join('public', 'bi-report.html'));
        console.log(`✅ تم نسخ التقرير التحليلي: ${path.basename(pickedReport)}`);
      } else if (choice === '3') {
        throw new Error('لم يتم اختيار ملف تقرير BI صالح.');
      }
    }

    if (updateData) {
      const dbCandidate = stripQuotes(
        localCfg.dbPath ||
          detectDefaultEasyBizDbPath({ repoRoot }) ||
          (await ask('أدخل مسار قاعدة البيانات (perfume_erp.db)'))
      );
      if (!dbCandidate || !fs.existsSync(dbCandidate)) {
        throw new Error(`لم يتم العثور على قاعدة البيانات: ${dbCandidate}`);
      }

      if (dbCandidate !== localCfg.dbPath) {
        localCfg = saveLocalSyncConfig(repoRoot, { ...localCfg, dbPath: dbCandidate });
      }

      const username = normalizeUsername(
        await ask('اسم مستخدم البوابة', localCfg.username || 'admin')
      );

      close();

      const password = await promptHiddenPassword(
        `أدخل كلمة مرور التشفير (${MIN_PASSWORD_LENGTH}+ حرفًا): `
      );
      if (password.length < MIN_PASSWORD_LENGTH) {
        throw new Error(`كلمة المرور قصيرة جدًا. يجب أن تكون ${MIN_PASSWORD_LENGTH} حرفًا على الأقل.`);
      }
      const confirm = await promptHiddenPassword('تأكيد كلمة مرور التشفير: ');
      if (password !== confirm) {
        throw new Error('كلمتا المرور غير متطابقتين.');
      }

      console.log('⏳ جاري أخذ نسخة قراءة مؤقتة آمنة من قاعدة البيانات...');
      const snapshot = snapshotDatabaseCopy(dbCandidate);
      try {
        const biExists = fs.existsSync(
          path.join(repoRoot, 'public', 'bi-report.html')
        );
        const payload = extractCatalogFromSqlite(snapshot.dbPath, {
          hasBiReport: biExists,
        });
        console.log(
          `📦 تم استخراج ${payload.meta.totalProducts} منتجًا (آخر فاتورة: ${
            payload.meta.dataThrough || 'غير متوفر'
          }).`
        );
        console.log('🔐 جاري الضغط والتشفير (PBKDF2 600k + AES-256-GCM)...');
        const encrypted = encryptCatalogPayload(payload, {
          username,
          password,
          iterations: DEFAULT_PBKDF2_ITERATIONS,
        });

        const outEnc = path.join(repoRoot, 'public', 'data.enc');
        fs.mkdirSync(path.dirname(outEnc), { recursive: true });
        const tmpEnc = `${outEnc}.tmp`;
        fs.writeFileSync(tmpEnc, encrypted);
        fs.renameSync(tmpEnc, outEnc);
        filesToStage.push(path.join('public', 'data.enc'));
        console.log(`✅ تم إنشاء الحزمة المشفرة (${(encrypted.length / 1024).toFixed(1)} KB).`);
      } finally {
        snapshot.cleanup();
      }
    } else {
      close();
    }

    // Ensure remote matches config cleanly & stage ONLY allowlisted deliverables
    const remoteName = localCfg.remoteName || 'origin';
    const branch = localCfg.branch || 'main';
    applyRepoRemote(repoRoot, gitExe, remoteName, localCfg.repoUrl);

    for (const rel of filesToStage) {
      if (fs.existsSync(path.join(repoRoot, rel))) {
        runGit(gitExe, repoRoot, ['add', rel]);
      }
    }

    const staged = runGit(gitExe, repoRoot, ['diff', '--cached', '--name-only'])
      .split(/\r?\n/)
      .filter(Boolean);

    if (staged.length === 0) {
      console.log('ℹ️ لا توجد تغييرات جديدة لرفعها.');
      return;
    }

    // Hard safety guard: verify NO .db or local config or unencrypted json ever staged
    for (const f of staged) {
      const lower = f.toLowerCase();
      if (
        lower.endsWith('.db') ||
        lower.endsWith('.local.json') ||
        lower.endsWith('data.json')
      ) {
        throw new Error(`تحذير أمان: تم منع رفع ملف غير مسموح (${f}).`);
      }
    }

    const stamp = new Date().toISOString().slice(0, 16).replace('T', ' ');
    runGit(
      gitExe,
      repoRoot,
      ['commit', '-m', `chore(sync): update encrypted portal data (${stamp})`],
      { inherit: true }
    );

    console.log(`🚀 جاري الرفع إلى ${remoteName}/${branch}...`);
    runGit(gitExe, repoRoot, ['push', '-u', remoteName, branch], {
      inherit: true,
    });

    console.log('\n🎉 تم التحديث والرفع بنجاح!');
    if (parsedRepo) {
      console.log(`🌐 رابط البوابة: ${parsedRepo.pagesUrl}`);
      console.log(`⚙️  تأكد لمرة واحدة أن GitHub Pages مضبوط على Source = GitHub Actions من:`);
      console.log(`    ${parsedRepo.settingsUrl}`);
    }
  } finally {
    try {
      close();
    } catch {
      // already closed
    }
  }
}

const currentFile = fileURLToPath(import.meta.url);
if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(currentFile)) {
  main().catch((err) => {
    console.error(`\n❌ خطأ: ${err instanceof Error ? err.message : String(err)}`);
    process.exit(1);
  });
}
