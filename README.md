# Dink Lottery — Bilingual Digital Lottery Marketplace UI

Frontend visual layer for a licensed, bilingual (English & Amharic) digital lottery marketplace and multi-tenant organizer store platform for Ethiopia.

## 1. Design Tokens

All design tokens are defined as CSS custom properties in `src/globals.css` and mapped in `tailwind.config.ts`:

- **Brand Navy**: `--navy-950` (`#071426`), `--navy-900` (`#0B1F3A`), `--navy-700` (`#1B3558`), `--navy-500` (`#3B5578`)
- **Gold Highlights**: `--gold-500` (`#C9A24B`), `--gold-600` (`#A8832F`), `--gold-700` (`#7A5C18`), `--gold-100` (`#F7EFD9`)
- **Verified Emerald**: `--emerald-600` (`#0F8A5F`), `--emerald-700` (`#0A6847`), `--emerald-100` (`#DDF3EA`)
- **Neutrals**: `--bg` (`#FFFFFF`), `--bg-subtle` (`#F4F6FA`), `--border` (`#DCE1EA`), `--text` (`#1F2937`), `--text-muted` (`#5B6472`)
- **Status Tokens**:
  - Danger: `--danger-600` (`#C0392B`), `--danger-700` (`#992B20`), `--danger-100` (`#FBE4E1`)
  - Warning: `--warning-600` (`#B7791F`), `--warning-700` (`#855410`), `--warning-100` (`#FDF0D5`)
  - Info: `--info-600` (`#1D5FA8`), `--info-700` (`#154A84`), `--info-100` (`#E1EEFA`)

## 2. WCAG AA Contrast Checks Performed

All foreground/background pairs were verified against WCAG 2.1 AA thresholds (`>= 4.5:1` for normal body text, `>= 3:1` for large text and UI icons):

| Foreground | Background | Ratio | Usage |
| --- | --- | --- | --- |
| `#0B1F3A` (`--navy-900`) | `#FFFFFF` (`--bg`) | **16.1 : 1** | Headings, primary text, secondary button labels |
| `#1F2937` (`--text`) | `#FFFFFF` (`--bg`) | **14.7 : 1** | Body prose |
| `#5B6472` (`--text-muted`) | `#FFFFFF` (`--bg`) | **5.99 : 1** | Secondary metadata, helper text |
| `#0B1F3A` (`--navy-900`) | `#C9A24B` (`--gold-500`) | **6.89 : 1** | Gold accent CTA buttons on dark hero & header |
| `#A8832F` (`--gold-600`) | `#FFFFFF` (`--bg`) | **3.53 : 1** | Icons, borders, and large bold display accents only (never <18px body text on white) |
| `#7A5C18` (`--gold-700`) | `#F7EFD9` (`--gold-100`) | **5.30 : 1** | Platform campaign badge text |
| `#0A6847` (`--emerald-700`) | `#DDF3EA` (`--emerald-100`) | **5.41 : 1** | Verified / Active / Paid pill badge text |
| `#855410` (`--warning-700`) | `#FDF0D5` (`--warning-100`) | **5.64 : 1** | Pending / Under review / Expiring soon pill badge text |
| `#154A84` (`--info-700`) | `#E1EEFA` (`--info-100`) | **7.12 : 1** | Reserved / Additional docs pill badge text |
| `#992B20` (`--danger-700`) | `#FBE4E1` (`--danger-100`) | **6.12 : 1** | Rejected / Expired / Revoked / Failed pill badge text |

Every status indicator renders **both an icon and a translated text label** (`StatusBadge`) so state is never conveyed by color alone.

## 3. Bilingual & Amharic Typography Rules

- Font stack: `"Inter", "Noto Sans Ethiopic", system-ui, sans-serif` with `display=swap`.
- Selecting `EN` or `አማ` updates `i18next` and toggles `<html lang="en">` / `<html lang="am">`.
- `:lang(am)` CSS rules apply `line-height: 1.7` and disable `text-transform: uppercase` and letter-spacing so Ethiopic glyphs never clip or crowd.
- Currency is formatted consistently as `ETB X` (`tabular-nums`) across both languages.

## 4. How to Add a New Status Color

1. Define three CSS variables in `src/globals.css`: `--<name>-100` (soft pill fill), `--<name>-600` (icon/solid accent, `>= 3:1` on `--<name>-100`), and `--<name>-700` (pill label text, `>= 4.5:1` on `--<name>-100`).
2. Map the variables in `tailwind.config.ts` under `theme.extend.colors`.
3. Add the new key to `StatusKind` in `src/types/lottery.ts`.
4. Register its `{ bg, text, iconColor, Icon }` entry in `STATUS_MAP` inside `src/components/StatusBadge.tsx` (always pairing an icon and text label).
5. Add localized status strings under `status.<key>` in both `src/i18n/en.ts` and `src/i18n/am.ts`.

## 5. Django backend

The repository is split into two independently deployable applications:

```text
frontend/    React + Vite web application
backend/     Django + DRF API
```

The backend lives in [`backend/`](C:/Users/berna/dink-lottery/backend) and exposes the documented REST API under `/api/v1/`.

```powershell
cd backend
py -m venv .venv
.venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env
python manage.py migrate
python manage.py runserver
```

SQLite is used by default for local development. Set `DATABASE_URL` to use PostgreSQL. Use Python 3.12 (`PYTHON_VERSION=3.12.8` on Render). Startup runs `python manage.py seed_lottery`, which adds categories, platform draws, and one completed result when they are missing. Configure `CHAPA_SECRET_KEY` and `CHAPA_WEBHOOK_SECRET` before enabling payments. Set `CHAPA_PAYMENT_METHODS` to a comma-separated allow-list of method IDs enabled for your Chapa merchant account (for example, `telebirr,cbebirr`), and set `FRONTEND_BASE_URL` to the deployed frontend origin. The payment-method list is configured from the merchant dashboard; Chapa's published v1 API does not expose an account-specific method-discovery endpoint or a hosted-checkout provider-forcing parameter. The selected provider is recorded as order metadata, while Chapa's hosted checkout remains authoritative for the payment method.

## 6. Frontend

```powershell
cd frontend
bun install
bun run dev
```

For production, build the frontend with `bun run build` and serve `frontend/dist/` with a static web server. Deploy `backend/` separately as a Django application.
