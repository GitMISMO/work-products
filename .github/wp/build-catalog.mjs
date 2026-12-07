/* Builds catalog.json (what the website reads) from data/products.json. Run on every change. */
import fs from 'node:fs'; import path from 'node:path'; import { checkBuf } from './filecheck.mjs';
const d = JSON.parse(fs.readFileSync('data/products.json', 'utf8'));
const products = (d.products || []).slice().sort((a, b) => String(a.title).localeCompare(String(b.title)));
for (const p of products) if (p.membersOnly) p.files = [];   /* members-only products are listed, never with public files */
/* CN-297 (Dec 6, 2026): files kept on GitHub Releases (releases.json, written by .github/wp/releases.mjs) are offered from
   there; the size must match what the product lists. Anything not on a release yet keeps its website-copy address. */
const REL = fs.existsSync('releases.json') ? (JSON.parse(fs.readFileSync('releases.json', 'utf8')).files || {}) : {};
const onRelease = (p, f) => { const r = REL[p.id + '/' + f.file]; return r && r.url && r.bytes === f.bytes ? r : null; };
for (const p of products) p.files = (p.files || []).map(f => { const r = onRelease(p, f); return r ? Object.assign({}, f, { url: r.url }) : f; });
/* checks on every rebuild (Nov 18): a product with public files must have a license; the MMS System Health reads checks.json */
const noLicense = products.filter(p => (p.files || []).length && !p.license).map(p => p.id);
/* every saved file must be the size listed, and every zip whole (Nov 20: 18 zips were found missing their first 5 MB) */
const badFiles = [];
for (const p of products) for (const f of p.files || []) { const fp = path.join('files', p.id, f.file);
  const pr = fs.existsSync(fp) ? checkBuf(fs.readFileSync(fp), f.file, f.bytes) : onRelease(p, f) ? '' : 'is not saved';   /* taken off the website copy, kept on its release (CN-297) */ if (pr) badFiles.push({ id: p.id, file: f.file, problem: pr }); }
/* CN-143 (Dec 1, 2026): a file saved under files/ that no product lists (a half-finished publish, like WR2025_03's I-Guide
   under a second id, or a comment-period file a final didn't take off) is listed as unlistedFiles for System Health */
const listed = new Set(products.flatMap(p => (p.files || []).map(f => p.id + '/' + f.file))), unlistedFiles = [];
if (fs.existsSync('files')) for (const dir of fs.readdirSync('files').sort()) { const dp = path.join('files', dir); if (!fs.statSync(dp).isDirectory()) continue;
  for (const f of fs.readdirSync(dp).sort()) if (!listed.has(dir + '/' + f)) unlistedFiles.push(dir + '/' + f); }
/* CN-363 (Dec 7, 2026): every file link in the catalog must be its GitHub Releases address (releases.json, written from the
   release itself in this run). Any that isn't (not uploaded yet, an upload that failed, a file saved nowhere) is listed as
   notOnReleases for System Health, which shows it as a Warning naming each one. */
const REL_URL = /^https:\/\/github\.com\/GitMISMO\/work-products\/releases\/download\/[^/]+\/[^/]+$/;
const notOnReleases = [];
for (const p of products) for (const f of p.files || []) if (!(REL_URL.test(f.url || '') && onRelease(p, f) && onRelease(p, f).url === f.url)) notOnReleases.push({ id: p.id, file: f.file, url: f.url || '' });
const checks = { at: new Date().toISOString().replace(/\.\d+Z$/, 'Z'), products: products.length, filesWithoutLicense: noLicense, badFiles, unlistedFiles, notOnReleases };
const pc = fs.existsSync('checks.json') ? JSON.parse(fs.readFileSync('checks.json', 'utf8')) : null;
if (!pc || JSON.stringify(pc.filesWithoutLicense) !== JSON.stringify(noLicense) || pc.products !== products.length || JSON.stringify(pc.badFiles || []) !== JSON.stringify(badFiles) || JSON.stringify(pc.unlistedFiles || []) !== JSON.stringify(unlistedFiles) || JSON.stringify(pc.notOnReleases || null) !== JSON.stringify(notOnReleases)) fs.writeFileSync('checks.json', JSON.stringify(checks, null, 2));
if (badFiles.length) console.log('Damaged files:', badFiles.map(b => b.id + '/' + b.file + ' ' + b.problem).join('; '));
if (unlistedFiles.length) console.log('Files no product lists:', unlistedFiles.join(', '));
if (notOnReleases.length) console.log('File links not on GitHub Releases:', notOnReleases.map(x => x.id + '/' + x.file).join(', '));
if (noLicense.length) console.log('Products with files but no license:', noLicense.join(', '));
const prev = fs.existsSync('catalog.json') ? JSON.parse(fs.readFileSync('catalog.json', 'utf8')) : null;
if (prev && JSON.stringify(prev.products) === JSON.stringify(products)) { console.log('No change'); process.exit(0); }
fs.writeFileSync('catalog.json', JSON.stringify({ updated: new Date().toISOString().replace(/\.\d+Z$/, 'Z'), source: 'MISMO Manufacturing System', count: products.length, products }, null, 2));
console.log('catalog.json:', products.length, 'products');
