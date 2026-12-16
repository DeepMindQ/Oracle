# EmphoraSoft Growth Intelligence

Private independent engineering snapshot. Oracle discovery and canonical research are maintained separately. GitHub Pages opens the full functional workspace with browser-local CRM, not shared cloud synchronization. The authenticated Worker remains separate and is not provisioned. All imported evidence remains unchanged. This is a local engineering candidate, not an accepted production deployment. Existing market and service rules intentionally remain unchanged until the next phase.

## Verify

Requires Node.js 22 and Python 3.11 or later.

- `python3 tools/build_data.py`
- `python3 tests/data-integrity.py`
- `python3 tests/fc-research-integrity.py`
- `python3 tests/cloudflare-assets.py`
- `node tests/empty-render.test.cjs`
- `python3 tools/prepare_test_workspace.py /tmp/oracle-fixtures` creates a separate disposable checkout with synthetic accounts. Run the legacy regression suite there, not against production datasets. Do not commit that checkout or its generated data.

GitHub Actions retains the integrated regression and browser acceptance workflows. Scheduled research/publication workflows are intentionally disabled pending independent setup.

## Independent infrastructure setup (not yet performed)

Provision a new Cloudflare D1 database and separate Worker, replace the placeholder database ID, and verify the planned hostname. Configure an independent `APP_PASSWORD` and `SESSION_SECRET` (at least 43 characters) as Worker secrets. Securely supply the same `APP_PASSWORD` to `node tools/initialize_empty_vault.mjs --initialize-new-workspace`; this replaces only the initial empty vault placeholder and refuses to overwrite an initialized vault. Never store a password or signing secret in Git. The placeholder deliberately cannot be unlocked. Keep deployment disabled until independent browser, security, and functional acceptance are complete.

See `docs/EGI01-acceptance.md` for the verified local scope and outstanding acceptance gates.
