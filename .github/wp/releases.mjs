/* Releases (CN-297, Dec 6, 2026, Jonna: "yes to 4 & 5"): big downloads off the website copy.
   GitHub's website copy (Pages) stops at 1 GB, and this repository's files/ had reached 657 MB. GitHub Releases has no
   total size or bandwidth limit (each file under 2 GiB), so every public work product file is also kept as a release
   asset, one release per product (tag = the product id, never "latest"), with the same file name:
     https://github.com/GitMISMO/work-products/releases/download/<product id>/<file>
   This step runs before the catalog build on every Work Products run:
   1. Every file a product lists that isn't on its release yet (or whose size or contents changed) is uploaded from
      files/<id>/<file>, after the same checks as the catalog build (size, and for a zip "PK" and its whole directory),
      and the uploaded size is checked against the file.
   2. A release file no product lists any more (the comment-period file once the final is out, or a replaced file) is
      renamed archived-<yyyymmdd>-<file> on the same release: kept (archive, never delete), but its old link stops.
   3. releases.json (written only by this step) records each listed file's release address, size and SHA-256. The
      catalog build gives the website the release address for every file recorded here.
   4. Once .github/wp/take-off exists (Dec 6, 2026, after every link was moved and checked), a file recorded here with
      the same contents is taken off the website copy (removed from files/ on main; every earlier version stays in this
      repository's history and on its release). A file that reached its release in the last 15 minutes stays until a later run,
      because the MMS Robot reads a new file back right after saving it. Old addresses under /work-products/files/ go to the release through 404.html.
   5. CN-363 (Dec 7, 2026, Jonna): a release file is archived only once the website's catalog no longer lists it. eHELOC
      Adoption Support (WR2024_19) went to Not Found: the comment-period zip was archived in the same run that saved the
      final listing, but the live catalog (GitHub Pages, whose deploy sat in Queued) still offered the old zip. So a file
      still listed by the live catalog (resources.mismo.org/work-products/catalog.json) or by the catalog.json in this
      checkout is kept as it is; the workflow runs again after each website deploy (and hourly as a backup), and the run
      that finds the final listing live archives it. If the live catalog can't be read, nothing is archived that run.
   Uses the workflow's own key (GITHUB_TOKEN, contents: write). Nothing is sent anywhere else. */
import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto'; import { checkBuf } from './filecheck.mjs';
const TOKEN = process.env.GITHUB_TOKEN, REPO = process.env.GITHUB_REPOSITORY || 'GitMISMO/work-products';
const API = `${process.env.WP_API_BASE || 'https://api.github.com'}/repos/${REPO}`, UP = `${process.env.WP_UPLOAD_BASE || 'https://uploads.github.com'}/repos/${REPO}`, DL = `https://github.com/${REPO}/releases/download/`;
const LIVE = process.env.WP_LIVE_CATALOG || 'https://resources.mismo.org/work-products/catalog.json';
const REC = 'releases.json', TAKE_OFF = fs.existsSync('.github/wp/take-off'), FRESH_MIN = 15, SAFE = /^[A-Za-z0-9_.-]+$/;
if (!TOKEN) { console.log('Releases: no GITHUB_TOKEN; nothing done.'); process.exit(0); }
const H = { Authorization: `Bearer ${TOKEN}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', 'User-Agent': 'mismo-work-products' };
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function gh(method, url, body, headers) {
  for (let a = 0; ; a++) {
    const r = await fetch(url, { method, headers: Object.assign({}, H, headers || {}), body });
    if ((r.status >= 500 || r.status === 429) && a < 4) { await sleep(3000 * (a + 1)); continue; }
    return r;
  }
}
const sha256 = b => crypto.createHash('sha256').update(b).digest('hex');
const d = JSON.parse(fs.readFileSync('data/products.json', 'utf8'));
const prev = fs.existsSync(REC) ? JSON.parse(fs.readFileSync(REC, 'utf8')) : { files: {} };
const rec = { updated: prev.updated || '', note: 'Where each public work product file is served from (GitHub Releases). Written only by the Work Products workflow (.github/wp/releases.mjs).', files: {} };

/* every release, with its files */
const rel = new Map();
for (let page = 1; ; page++) {
  const r = await gh('GET', `${API}/releases?per_page=100&page=${page}`); if (!r.ok) throw new Error('Releases: GitHub ' + r.status + ' listing releases');
  const L = await r.json(); for (const x of L) rel.set(x.tag_name, x); if (L.length < 100) break;
}
async function releaseFor(p) {
  if (rel.has(p.id)) return rel.get(p.id);
  const r = await gh('POST', `${API}/releases`, JSON.stringify({ tag_name: p.id, name: String(p.title || p.id).slice(0, 200), make_latest: 'false',
    body: `Public files for ${p.title || p.id}, kept by the MISMO Manufacturing System. Download them from www.mismo.org (Standards & Resources), where the license comes first.` }), { 'Content-Type': 'application/json' });
  if (!r.ok) throw new Error('GitHub ' + r.status + ' making the release');
  const x = await r.json(); x.assets = x.assets || []; rel.set(p.id, x); return x;
}
const stamp = new Date().toISOString().slice(0, 10).replace(/-/g, '');
async function archiveAsset(x, a) {
  let name = `archived-${stamp}-${a.name}`; if ((x.assets || []).some(o => o.name === name)) name = `archived-${stamp}-${a.id}-${a.name}`;
  const r = await gh('PATCH', `${API}/releases/assets/${a.id}`, JSON.stringify({ name }), { 'Content-Type': 'application/json' });
  if (!r.ok) throw new Error('GitHub ' + r.status + ' archiving ' + a.name);
  a.name = name; return name;
}

/* CN-363: what the website's catalog offers right now (live), and what this checkout's catalog.json offers (before this
   run rebuilds it). A release file either one lists is never archived. null = the live catalog couldn't be read. */
const offered = new Set(); let liveRead = false;
const addCat = c => { for (const p of (c && c.products) || []) for (const f of p.files || []) if (p.id && f && f.file) offered.add(p.id + '/' + f.file); };
try { const r = await fetch(LIVE + (LIVE.includes('?') ? '&' : '?') + 'at=' + Date.now(), { cache: 'no-store', headers: { 'User-Agent': 'mismo-work-products' } });
  if (r.ok) { const c = await r.json(); if (Array.isArray(c.products) && c.products.length) { addCat(c); liveRead = true; } } } catch (e) { /* liveRead stays false */ }
try { if (fs.existsSync('catalog.json')) addCat(JSON.parse(fs.readFileSync('catalog.json', 'utf8'))); } catch (e) {}
const uploaded = [], archived = [], missing = [], failed = [], takenOff = [], held = [];
const listed = new Map();   /* product id -> Set of file names it lists */
for (const p of d.products || []) {
  if (p.membersOnly || !p.id || !SAFE.test(p.id)) continue;
  const names = new Set(); listed.set(p.id, names);
  for (const f of p.files || []) {
    const key = `${p.id}/${f.file}`; names.add(f.file);
    if (rec.files[key]) continue;   /* the same file listed twice on one product (20 were, Dec 6, 2026) */
    try {
      if (!SAFE.test(f.file || '')) throw new Error('is not a file name a release takes');
      const lp = path.join('files', p.id, f.file), buf = fs.existsSync(lp) ? fs.readFileSync(lp) : null;
      const x = rel.get(p.id), a = x && (x.assets || []).find(o => o.name === f.file && o.state === 'uploaded');
      const was = prev.files && prev.files[key];
      const same = a && a.size === f.bytes && (!buf || (was && was.sha256 === sha256(buf) && was.assetId === a.id));
      if (same) { rec.files[key] = { url: DL + encodeURIComponent(p.id) + '/' + encodeURIComponent(f.file), bytes: a.size, sha256: (was && was.sha256) || (buf ? sha256(buf) : ''), assetId: a.id, at: (was && was.at) || a.updated_at }; continue; }
      if (!buf) { missing.push(key); continue; }
      const bad = checkBuf(buf, f.file, f.bytes); if (bad) throw new Error(bad + ' (not uploaded)');
      const R = await releaseFor(p);
      const old = (R.assets || []).find(o => o.name === f.file); if (old) archived.push(`${key} → ${await archiveAsset(R, old)}`);
      const r = await gh('POST', `${UP}/releases/${R.id}/assets?name=${encodeURIComponent(f.file)}`, buf, { 'Content-Type': 'application/octet-stream', 'Content-Length': String(buf.length) });
      if (!r.ok) throw new Error('GitHub ' + r.status + ' uploading');
      const na = await r.json();
      if (na.size !== buf.length || na.name !== f.file || na.state !== 'uploaded') throw new Error(`the release copy is ${na.size} bytes named ${na.name}, not ${buf.length} bytes named ${f.file}`);
      R.assets = (R.assets || []).concat([na]);
      rec.files[key] = { url: DL + encodeURIComponent(p.id) + '/' + encodeURIComponent(f.file), bytes: na.size, sha256: sha256(buf), assetId: na.id, at: new Date().toISOString().replace(/\.\d+Z$/, 'Z') };
      uploaded.push(`${key} (${buf.length.toLocaleString('en-US')} bytes)`);
    } catch (e) { failed.push(`${key}: ${e.message || e}`); }
  }
}
/* release files nothing lists any more: archived, so their old links stop (CN-143's rule, carried over to Releases) */
for (const [tag, x] of rel) for (const a of x.assets || []) {
  if (/^archived-/.test(a.name)) continue;
  const L = listed.get(tag); if (L && L.has(a.name)) continue;
  if (!liveRead) { held.push(`${tag}/${a.name} (the website's catalog couldn't be read)`); continue; }
  if (offered.has(tag + '/' + a.name)) { held.push(`${tag}/${a.name} (the website's catalog still offers it)`); continue; }   /* CN-363 */
  try { archived.push(`${tag}/${a.name} → ${await archiveAsset(x, a)}`); } catch (e) { failed.push(`${tag}/${a.name}: ${e.message || e}`); }
}
/* take the moved files off the website copy (only once take-off is switched on) */
if (TAKE_OFF) for (const [key, r] of Object.entries(rec.files)) {
  const lp = path.join('files', key); if (!fs.existsSync(lp)) continue;
  const buf = fs.readFileSync(lp); if (buf.length !== r.bytes || sha256(buf) !== r.sha256) continue;
  if (Date.now() - Date.parse(r.at || 0) < FRESH_MIN * 60000) continue;   /* on its release under 15 minutes: the next run takes it off (the checkout is shallow, so git can't say when the file was saved) */
  fs.rmSync(lp); takenOff.push(key);
  const dir = path.dirname(lp); if (!fs.readdirSync(dir).length) fs.rmdirSync(dir);
}
const sig = o => JSON.stringify(Object.entries(o.files || {}).sort());
if (sig(rec) !== sig(prev)) { rec.updated = new Date().toISOString().replace(/\.\d+Z$/, 'Z'); fs.writeFileSync(REC, JSON.stringify(rec, null, 2) + '\n'); }
console.log(`Releases: ${Object.keys(rec.files).length} files on releases; ${uploaded.length} uploaded, ${archived.length} archived, ${held.length} kept until the website's catalog stops offering them, ${takenOff.length} taken off the website copy${TAKE_OFF ? '' : ' (take-off is off)'}, ${missing.length} not saved anywhere, ${failed.length} failed.`);
for (const x of uploaded) console.log('Uploaded', x);
for (const x of archived) console.log('Archived', x);
for (const x of held) console.log('Kept for now (CN-363):', x);
for (const x of missing) console.log('Not saved anywhere:', x);
for (const x of failed) console.log('NOT done:', x);
if (failed.length) process.exit(1);
