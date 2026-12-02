# MISMO Work Products

Public files and the list the MISMO website reads, kept by the MMS (MISMO Manufacturing System).

- List: https://resources.mismo.org/work-products/catalog.json
- Files: https://resources.mismo.org/work-products/files/<product-id>/<file-name>

`data/products.json` is the source; `catalog.json` is rebuilt from it on every change. Members-only products are listed with their Resource Library link and no public files. Nothing here holds personal information.

`checks.json` (rebuilt with the catalog) lists files with no license, damaged files (`badFiles`), and, since Dec 1, 2026 (CN-143), files saved under `files/` that no product lists (`unlistedFiles`). The MMS System Health page shows them. When a final replaces a listing's files, the MMS Robot moves the files it no longer lists to the MMS archive (private mms-data, branch `archive`).
