# MISMO Work Products

Public files and the list the MISMO website reads, kept by the MMS (MISMO Manufacturing System).

- List: https://resources.mismo.org/work-products/catalog.json
- Files: https://resources.mismo.org/work-products/files/<product-id>/<file-name>

`data/products.json` is the source; `catalog.json` is rebuilt from it on every change. Members-only products are listed with their Resource Library link and no public files. Nothing here holds personal information.

`checks.json` (rebuilt with the catalog) lists files with no license, damaged files (`badFiles`), and, since Dec 1, 2026 (CN-143), files saved under `files/` that no product lists (`unlistedFiles`). The MMS System Health page shows them. When a final replaces a listing's files, the MMS Robot moves the files it no longer lists to the MMS archive (private mms-data, branch `archive`).

Two Work Products runs close together can no longer leave the list stale (Dec 5, 2026, CN-206). Before it pushes, the Save step (`.github/wp/save.sh`) rebases onto the newest main. If only `catalog.json` or `checks.json` conflict, it takes main's copies and rebuilds both from the combined `data/products.json`. It stops (and the run fails) only if anything else conflicts.
