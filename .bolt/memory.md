# Project memory

## Product intent & audience

- **AI Lead Hunter** — SaaS lead-gen tool for a non-technical freelancer hunting local business leads (web/app design, Meta Ads, social media services).
- **Budget is strictly ₹0**: no paid APIs, subscriptions, or credit-card services. Features without a real backend/key stay clearly marked disabled/"not connected".
- Target user is a beginner; UI must be self-explanatory, every button functional, honest empty states (dashboard shows real zeros).
- MVP priorities: Dashboard → Lead Finder (in-app search) → Lead Database → CSV import/export → rule-based scoring → WhatsApp message generator → Pipeline.

## Brand personality & voice

- Professional, trustworthy, honest — scoring is labeled "automated lead scoring" (never "AI") until real AI is connected.
- Never invent business details; missing phone/website shown as "not published". Scores show evidence and source.
- Honest error messages: server outages are reported as "servers busy, please retry", never mislabeled as user error (e.g. "not found"). Compliance-minded: no scraping, no bulk/auto messaging, opt-in/opt-out respected, respects OSM/Overpass/Nominatim usage policies and rate limits.

## Visual design & UX direction

- Dark navy sidebar, white main content, green accent; clean cards and tables; modern professional SaaS dashboard; responsive desktop + mobile.
- Loading, empty, and error states throughout; destructive actions confirmed.
- Lead Finder: in-app search results as business cards (name, category, address/locality, phone, website, OSM link) with **View Details** modal, **Save Lead** (marks card "Saved" to prevent duplicates), **View on Map** (embedded OSM iframe). "Load more" past 12 results; error state has **Retry**; empty state offers suggestions.
- Google Maps demoted to optional external "Cross-check on Google Maps" link.
- Dev-mode diagnostics panel under search: which geocoder succeeded, bounding area used, per-Overpass-mirror responses.
- Stack: Vite + React, JSX, Tailwind, lucide-react icons, `@/` path alias, no extra UI/icon packages.

## Decisions, constraints & rationale

- **In-app business search via OpenStreetMap data**: geocoding (city/area) → Overpass API (category/name/business data). Keyless, free. Search by city (default Pune), area, category, optional name.
- **Geocoding dual-provider with fallback**: Nominatim first (with its policy-required identifying header, 15 s timeout) → automatic fallback to **Photon** (free, keyless, OSM-based). Nominatim 403-blocks datacenter IPs; Photon reliably geocodes. Geocoding uses only city + area (never category/business name); on failure retries with city alone (e.g. "Pune" instead of "Baner, Pune").
- **Error classification** in geocoder: blocked / rate-limited / timed-out / network / genuinely-not-found — no longer lumps everything into "not found".
- **Overpass hardening**: three public mirrors with automatic failover, 45 s timeout, text-body sniffing (including plain-text 502 responses, not just HTML), one polite retry round after a 3 s pause, bounded queries, single request per search. Confirms gateway 502s during testing were genuine server outages, not app bugs.
- Persistence: browser localStorage (free, no backend). User informed data doesn't sync across devices; CSV export is the backup path; Settings surfaces this warning.
- Lead scoring: rule-based (website availability/accessibility, category, online presence, contact details, service relevance), 0–100, with opportunity category, reason, recommended service, evidence. Save Lead from search reuses this engine.
- Message generation: editable rule-based templates personalized with business name/city/evidence; generate, edit, copy, save, WhatsApp-style preview.
- WhatsApp: wa.me click-to-chat only; manual reply/follow-up/opt-in tracking; no auto or bulk sending.
- Pipeline statuses: New, Qualified, Message Drafted, Contacted, Interested, Not Interested, Follow-up, Converted.
- Duplicate prevention, validation with error/skipped reports on CSV import; manual entry and CSV import/export unaffected by the search module.
- Live tests verified: Pune found 37 restaurants/cafes end-to-end; area-level geocoding (Baner) works; Mumbai search blocked only by a real Overpass outage. First search can take 10–30 s (shared public servers); loading indicator communicates this.
- Pages: Dashboard, Lead Finder, Database, Message Generator, WhatsApp Outreach, Pipeline, Settings. Typecheck + production build passing.

## Open questions & assumptions

- Overpass free mirrors have capacity outages; failover + Retry UX mitigates but heavy use may still fail during busy periods.
- Assume localStorage is sufficient for MVP; may need IndexedDB or export prompts if lead volume grows.
- Real AI message generation remains unconfigured; requires a free-tier-compatible or server-side solution consistent with ₹0 budget.
- Email field exists in lead schema but no email outreach module yet; Instagram tracked manually.
- Whether more personalization fields are needed in Settings (currently user name for signatures) is unconfirmed.