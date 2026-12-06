# MISMO Work Products

Public files and the list the MISMO website reads, kept by the MMS (MISMO Manufacturing System).

- List: https://resources.mismo.org/work-products/catalog.json
- Files: GitHub Releases, one release per product (tag = the product id): https://github.com/GitMISMO/work-products/releases/download/<product-id>/<file-name> (since Dec 6, 2026, CN-297). The website copy, https://resources.mismo.org/work-products/files/<product-id>/<file-name>, is where the MMS Robot first saves each file; old addresses there go to the release (404.html).

`data/products.json` is the source; `catalog.json` is rebuilt from it on every change. Members-only products are listed with their Resource Library link and no public files. Nothing here holds personal information.

`checks.json` (rebuilt with the catalog) lists files with no license, damaged files (`badFiles`), and, since Dec 1, 2026 (CN-143), files saved under `files/` that no product lists (`unlistedFiles`). The MMS System Health page shows them. When a final replaces a listing's files, the MMS Robot moves the files it no longer lists to the MMS archive (private mms-data, branch `archive`).

Two Work Products runs close together can no longer leave the list stale (Dec 5, 2026, CN-206). Before it pushes, the Save step (`.github/wp/save.sh`) rebases onto the newest main. If only `catalog.json` or `checks.json` conflict, it takes main's copies and rebuilds both from the combined `data/products.json`. It stops (and the run fails) only if anything else conflicts.

**Big downloads live on GitHub Releases** (Dec 6, 2026, CN-297, approved by Jonna). The website copy (GitHub Pages) stops at 1 GB, and `files/` had reached 657 MB; Releases has no total size or bandwidth limit (each file under 2 GiB). On every Work Products run, `.github/wp/releases.mjs` (the workflow's own key) uploads each listed file that isn't on its product's release yet, checked first like the catalog build and checked again after upload, and writes `releases.json` (address, size, SHA-256 of each file). `catalog.json` then gives that release address as the file's `url`, so Find a Work Product, the MMS and MISMO Media follow it with no change on their side; the license and Before You Download step are unchanged. A release file no product lists any more is renamed `archived-<date>-<file>` (kept, but its old link stops). Once `.github/wp/take-off` exists, files recorded on a release are taken off the website copy (the repository's history keeps every version; the tag `website-copy-2026-12-06` marks the last commit that still had them all), and an old `/work-products/files/...` address goes to the file's release through `404.html`.
