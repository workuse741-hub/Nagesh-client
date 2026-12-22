import { useState } from 'react';
import {
  ExternalLink,
  FileDown,
  MapPin,
  Plus,
  Search,
  ShieldAlert,
  FileUp,
  X,
  CheckCircle2,
  RefreshCw,
  Eye,
  Save,
  Map as MapIcon,
  Loader2,
} from 'lucide-react';
import { CATEGORIES, type Lead, type ServiceType } from '../lib/types';
import { mapsCategorySearchUrl } from '../lib/messages';
import { Notice, Button, Input, Select, Card, CardHeader, Modal, Badge, EmptyState } from '../components/ui';
import { parseCsv } from '../lib/csv';
import {
  buildOverpassQuery,
  CATEGORY_OSM_FILTERS,
  categoryFromOsmTags,
  GeoError,
  geocodeArea,
  osmLink,
  osmMapEmbedLink,
  runOverpassQuery,
  type OsmPlace,
} from '../lib/osm';

interface Props {
  city: string;
  country: string;
  onAddLead: (lead: Partial<Lead> & { business_name: string }) => { ok: boolean; error?: string };
  onBulkAdd: (rows: (Partial<Lead> & { business_name: string })[]) => { added: number; duplicates: string[]; errors: string[] };
  onNavigate: (p: 'database') => void;
}

const CATEGORY_HINTS: Record<string, string> = {
  Restaurants: 'many have no website or an old menu-only site',
  'Dental Clinics': 'clinics often rely only on walk-ins with no online booking',
  Hospitals: 'large sites but often poor mobile experience',
  Gyms: 'many run on Instagram only with no website',
  'Real Estate': 'agents often lack their own listing site',
  Hotels: 'small hotels often have no direct booking site',
  Salons: 'often no website and no online appointment page',
  'Coaching Institutes': 'often no website; batches promoted only on WhatsApp',
  'Retail Stores': 'local shops often have zero web presence',
  Startups: 'early startups may lack both site and app',
  'Other businesses': 'verify manually what the business is missing',
};

export function LeadFinder({ city, country, onAddLead, onBulkAdd, onNavigate }: Props) {
  const [searchName, setSearchName] = useState('');
  const [searchCategory, setSearchCategory] = useState<string>(CATEGORIES[0]);
  const [searchArea, setSearchArea] = useState('');
  const [searchCity, setSearchCity] = useState(city);

  // OSM in-app search state
  const [osmSearching, setOsmSearching] = useState(false);
  const [osmError, setOsmError] = useState<string | null>(null);
  const [osmDiagnostics, setOsmDiagnostics] = useState<string[]>([]);
  const [osmGeoVia, setOsmGeoVia] = useState<string | null>(null);
  const [osmResults, setOsmResults] = useState<OsmPlace[] | null>(null);
  const [visibleCount, setVisibleCount] = useState(12);
  const [detailPlace, setDetailPlace] = useState<OsmPlace | null>(null);
  const [mapPlace, setMapPlace] = useState<OsmPlace | null>(null);
  const [savedIds, setSavedIds] = useState<Set<string>>(new Set());
  const [saveNotice, setSaveNotice] = useState<{ ok: boolean; text: string } | null>(null);

  const handleOsmSearch = async () => {
    setOsmSearching(true);
    setOsmError(null);
    setOsmResults(null);
    setOsmDiagnostics([]);
    setOsmGeoVia(null);
    setVisibleCount(12);
    setSaveNotice(null);
    const diag: string[] = [];
    try {
      // Step 1: geocode the city (and area) only — never category or business name.
      const area = await geocodeArea(searchCity, searchArea);
      diag.push(`geocoding: OK via ${area.via} (${area.displayName}, bbox ${area.boundingBox.map((n) => n.toFixed(3)).join(', ')})`);
      setOsmGeoVia(area.via);
      // Step 2: search businesses inside that bounding box.
      const filters = CATEGORY_OSM_FILTERS[searchCategory] ?? CATEGORY_OSM_FILTERS['Other businesses'];
      const query = buildOverpassQuery(filters, area.boundingBox, searchName);
      const result = await runOverpassQuery(query);
      diag.push(...result.diagnostics);
      setOsmResults(result.places);
    } catch (err) {
      const geo = err as GeoError;
      if (geo?.diagnostics) diag.push(...geo.diagnostics);
      setOsmError(geo instanceof Error ? geo.message : 'Search failed. Please try again.');
    } finally {
      setOsmDiagnostics(diag);
      setOsmSearching(false);
    }
  };

  const handleSaveOsmLead = (place: OsmPlace) => {
    const result = onAddLead({
      business_name: place.name,
      category: categoryFromOsmTags(place.category),
      city: searchCity.trim(),
      area: searchArea.trim(),
      address: place.address || searchArea.trim(),
      phone: place.phone,
      website: place.website,
      google_maps_url: `https://www.google.com/maps/search/?api=1&query=${place.latitude},${place.longitude}`,
      opening_hours: place.openingHours,
      source: 'OpenStreetMap',
    });
    if (result.ok) {
      setSavedIds((prev) => new Set(prev).add(place.id));
      setSaveNotice({ ok: true, text: `"${place.name}" saved to your Lead Database with an automatically calculated score.` });
    } else {
      setSaveNotice({ ok: false, text: result.error ?? 'Could not save this lead.' });
    }
  };

  const [showAdd, setShowAdd] = useState(false);
  const [showImport, setShowImport] = useState(false);
  const [addMsg, setAddMsg] = useState<{ ok: boolean; text: string } | null>(null);

  // manual add form
  const [f, setF] = useState({
    business_name: '',
    category: CATEGORIES[0] as string,
    city: city,
    area: '',
    address: '',
    phone: '',
    website: '',
    instagram: '',
    email: '',
    google_maps_url: '',
    rating: '',
    review_count: '',
    opening_hours: '',
    notes: '',
  });

  const mapsLink = mapsCategorySearchUrl(searchCategory, searchCity, searchArea) + (searchName ? ` ${searchName}` : '');

  const handleAdd = () => {
    if (!f.business_name.trim()) {
      setAddMsg({ ok: false, text: 'Business name is required.' });
      return;
    }
    const result = onAddLead({
      business_name: f.business_name.trim(),
      category: f.category,
      city: f.city.trim(),
      address: f.address.trim(),
      phone: f.phone.trim(),
      website: f.website.trim(),
      email: f.email.trim(),
      instagram: f.instagram.trim(),
      google_maps_url: f.google_maps_url.trim(),
      opening_hours: f.opening_hours.trim(),
      rating: f.rating ? Number(f.rating) : null,
      review_count: f.review_count ? Number(f.review_count) : null,
      source: 'Manual Entry',
      notes: f.notes.trim(),
    });
    if (result.ok) {
      setAddMsg({ ok: true, text: `"${f.business_name}" added. Lead score was calculated automatically.` });
      setF({ ...f, business_name: '', phone: '', website: '', email: '', instagram: '', address: '', google_maps_url: '', rating: '', review_count: '', opening_hours: '', notes: '' });
    } else {
      setAddMsg({ ok: false, text: result.error ?? 'Could not add lead.' });
    }
  };

  // CSV import state
  const [importResult, setImportResult] = useState<{ added: number; duplicates: string[]; errors: string[] } | null>(null);

  const handleCsvFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result ?? '');
      const parsed = parseCsv(text);
      const required = ['business name', 'category'];
      const headerLower = parsed.headers.map((h) => h.toLowerCase());
      const missing = required.filter((r) => !headerLower.some((h) => h.includes(r)));
      if (missing.length > 0) {
        setImportResult({
          added: 0,
          duplicates: [],
          errors: [`Missing required column(s): ${missing.join(', ')}. Required headers: Business Name, Category. Optional: Phone, Website, City, Area, Address, Email, Instagram, Google Maps URL, Rating, Review Count, Opening Hours.`],
        });
        return;
      }
      const col = (names: string[]) => {
        for (const n of names) {
          const idx = headerLower.findIndex((h) => h.includes(n));
          if (idx >= 0) return idx;
        }
        return -1;
      };
      const iName = col(['business name']);
      const iCat = col(['category']);
      const iPhone = col(['phone']);
      const iWeb = col(['website']);
      const iCity = col(['city']);
      const iArea = col(['area']);
      const iAddr = col(['address']);
      const iEmail = col(['email']);
      const iInsta = col(['instagram']);
      const iMaps = col(['maps']);
      const iRating = col(['rating']);
      const iReviews = col(['review']);
      const iHours = col(['hours']);

      const rows: (Partial<Lead> & { business_name: string })[] = [];
      const rowErrors: string[] = [...parsed.errors];
      parsed.rows.forEach((cells, i) => {
        const name = cells[iName]?.trim() ?? '';
        const category = cells[iCat]?.trim() || 'Other businesses';
        if (!name) {
          rowErrors.push(`Row ${i + 2}: Business Name is empty — skipped.`);
          return;
        }
        const ratingRaw = iRating >= 0 ? cells[iRating]?.trim() : '';
        const reviewsRaw = iReviews >= 0 ? cells[iReviews]?.trim() : '';
        if (ratingRaw && isNaN(Number(ratingRaw))) rowErrors.push(`Row ${i + 2}: Rating "${ratingRaw}" is not a number — saved as blank.`);
        if (reviewsRaw && isNaN(Number(reviewsRaw))) rowErrors.push(`Row ${i + 2}: Review Count "${reviewsRaw}" is not a number — saved as blank.`);
        rows.push({
          business_name: name,
          category,
          city: iCity >= 0 ? cells[iCity]?.trim() || searchCity : searchCity,
          area: iArea >= 0 ? cells[iArea]?.trim() : '',
          address: iAddr >= 0 ? cells[iAddr]?.trim() : '',
          phone: iPhone >= 0 ? cells[iPhone]?.trim() : '',
          website: iWeb >= 0 ? cells[iWeb]?.trim() : '',
          email: iEmail >= 0 ? cells[iEmail]?.trim() : '',
          instagram: iInsta >= 0 ? cells[iInsta]?.trim() : '',
          google_maps_url: iMaps >= 0 ? cells[iMaps]?.trim() : '',
          rating: ratingRaw && !isNaN(Number(ratingRaw)) ? Number(ratingRaw) : null,
          review_count: reviewsRaw && !isNaN(Number(reviewsRaw)) ? Number(reviewsRaw) : null,
          opening_hours: iHours >= 0 ? cells[iHours]?.trim() : '',
          source: 'CSV Import',
        });
      });
      const res = onBulkAdd(rows);
      setImportResult({ ...res, errors: [...rowErrors, ...res.errors] });
    };
    reader.readAsText(file);
  };

  return (
    <div className="space-y-6">
      <Notice kind="info" title="How to use this page (100% free)">
        Search results come from <strong>OpenStreetMap's free public APIs</strong> (no API key, no credit card) and are
        displayed right here. Found something promising? Save it — the app calculates its opportunity score and stores it
        in your Lead Database. You can also add businesses by hand or import a CSV. Google Maps remains available as an
        optional external cross-check link.
      </Notice>

      <Card>
        <CardHeader
          title="Business search — powered by OpenStreetMap"
          subtitle="Free, keyless public data (OpenStreetMap / Overpass API). Results appear right here — no redirect needed."
        />
        <div className="p-5 space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Input label="City" value={searchCity} onChange={setSearchCity} placeholder="Pune" />
            <Input label="Area / Locality (optional)" value={searchArea} onChange={setSearchArea} placeholder="e.g. Kothrud, FC Road" />
            <Select
              label="Business category"
              value={searchCategory}
              onChange={setSearchCategory}
              options={CATEGORIES.map((c) => ({ value: c, label: c }))}
            />
            <Input label="Business name (optional)" value={searchName} onChange={setSearchName} placeholder="e.g. Sharma Dental" />
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Button onClick={handleOsmSearch} disabled={osmSearching}>
              {osmSearching ? <Loader2 size={16} className="animate-spin" /> : <Search size={16} />}
              {osmSearching ? 'Searching OpenStreetMap…' : 'Search businesses'}
            </Button>
            <a href={mapsLink} target="_blank" rel="noopener noreferrer">
              <Button variant="secondary" onClick={() => {}} title="Optional: cross-check on Google Maps">
                <ExternalLink size={16} /> Cross-check on Google Maps
              </Button>
            </a>
            <Button variant="secondary" onClick={() => setShowAdd(true)}>
              <Plus size={16} /> Add Business Manually
            </Button>
            <Button variant="secondary" onClick={() => setShowImport(true)}>
              <FileUp size={16} /> Import CSV
            </Button>
            <Button variant="secondary" onClick={() => onNavigate('database')}>
              View Database
            </Button>
          </div>
          <p className="text-xs text-slate-500 bg-slate-50 rounded-lg p-3 border border-slate-200">
            <strong>Tip for {searchCategory}:</strong> in {searchCity || country}, {CATEGORY_HINTS[searchCategory]}. The
            search looks for public OpenStreetMap records; phone, website and hours appear only when a business published
            them — missing fields are shown honestly.
          </p>

          {osmSearching && (
            <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600">
              <Loader2 size={16} className="animate-spin" /> Searching OpenStreetMap for {searchCategory} in {searchCity || 'your city'}…
            </div>
          )}

          {osmError && (
            <div className="space-y-2">
              <Notice kind="error" title="Search failed">{osmError}</Notice>
              <Button variant="secondary" onClick={handleOsmSearch}>
                <RefreshCw size={15} /> Retry search
              </Button>
            </div>
          )}

          {import.meta.env.DEV && osmDiagnostics.length > 0 && (
            <pre className="overflow-x-auto rounded-lg bg-slate-900 px-4 py-3 text-[11px] leading-relaxed text-emerald-300">
              {osmDiagnostics.join('\n')}
            </pre>
          )}

          {osmResults && !osmSearching && (
            <div className="space-y-3">
              {saveNotice && <Notice kind={saveNotice.ok ? 'success' : 'error'}>{saveNotice.text}</Notice>}
              {osmResults.length === 0 ? (
                <EmptyState
                  icon={<MapPin size={40} />}
                  title="No OpenStreetMap results found"
                  description={`No ${searchCategory} records matched in ${searchCity}${searchArea ? ` (${searchArea})` : ''}. Try a broader area, a different category, or add the business manually — OpenStreetMap coverage varies by neighborhood.`}
                  action={
                    <Button variant="secondary" onClick={() => { setSearchArea(''); }}>
                      <RefreshCw size={15} /> Clear area & search wider
                    </Button>
                  }
                />
              ) : (
                <>
                  <p className="text-sm text-slate-600">
                    <strong>{osmResults.length}</strong> business{osmResults.length === 1 ? '' : 'es'} found
                    {osmGeoVia && <span className="text-xs text-slate-400"> · located via {osmGeoVia}</span>}
                    {savedIds.size > 0 && <> · {savedIds.size} saved</>}
                  </p>
                  <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
                    {osmResults.slice(0, visibleCount).map((place) => (
                      <div key={place.id} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm flex flex-col">
                        <div className="flex items-start justify-between gap-2">
                          <h4 className="text-sm font-semibold text-slate-900">{place.name}</h4>
                          {savedIds.has(place.id) && <Badge tone="green">Saved</Badge>}
                        </div>
                        <p className="mt-0.5 text-xs text-slate-500">{categoryFromOsmTags(place.category)}</p>
                        <dl className="mt-2 space-y-1 text-xs text-slate-600">
                          <div className="flex gap-1">
                            <dt className="font-medium text-slate-500 shrink-0">Address:</dt>
                            <dd>{place.address || searchArea || searchCity || 'not published'}</dd>
                          </div>
                          <div className="flex gap-1">
                            <dt className="font-medium text-slate-500 shrink-0">Phone:</dt>
                            <dd>{place.phone || 'not published'}</dd>
                          </div>
                          <div className="flex gap-1">
                            <dt className="font-medium text-slate-500 shrink-0">Website:</dt>
                            <dd className="truncate">
                              {place.website ? (
                                <a href={place.website} target="_blank" rel="noopener noreferrer" className="text-emerald-700 hover:underline">
                                  {place.website}
                                </a>
                              ) : (
                                'not published'
                              )}
                            </dd>
                          </div>
                        </dl>
                        <div className="mt-3 flex flex-wrap gap-1.5 border-t border-slate-100 pt-3">
                          <Button variant="secondary" className="!px-2.5 !py-1.5 text-xs" onClick={() => setDetailPlace(place)}>
                            <Eye size={13} /> View Details
                          </Button>
                          {savedIds.has(place.id) ? (
                            <Button variant="ghost" className="!px-2.5 !py-1.5 text-xs" disabled>
                              <CheckCircle2 size={13} /> Saved
                            </Button>
                          ) : (
                            <Button className="!px-2.5 !py-1.5 text-xs" onClick={() => handleSaveOsmLead(place)}>
                              <Save size={13} /> Save Lead
                            </Button>
                          )}
                          <Button variant="secondary" className="!px-2.5 !py-1.5 text-xs" onClick={() => setMapPlace(place)}>
                            <MapIcon size={13} /> View on Map
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                  {visibleCount < osmResults.length && (
                    <div className="flex justify-center">
                      <Button variant="secondary" onClick={() => setVisibleCount((c) => c + 12)}>
                        Load more ({osmResults.length - visibleCount} remaining)
                      </Button>
                    </div>
                  )}
                </>
              )}
            </div>
          )}
        </div>
      </Card>

      <Card>
        <CardHeader title="Google Places API status" subtitle="Optional integration — leave disconnected to stay on the free plan." />
        <div className="p-5">
          <div className="flex flex-wrap items-center gap-3 rounded-lg border border-amber-200 bg-amber-50 p-4">
            <ShieldAlert className="text-amber-600 shrink-0" size={22} />
            <div className="text-sm text-amber-900">
              <p className="font-semibold">Not connected — awaiting valid Google Places API key.</p>
              <p className="mt-0.5">
                The primary search experience uses OpenStreetMap (free, keyless) instead. Until a real Google key is
                configured server-side, no Google Maps data is shown or implied. Manual entry and CSV import remain
                fully working.
              </p>
            </div>
            <Badge tone="amber">Optional — not required</Badge>
          </div>
        </div>
      </Card>

      {/* OSM detail modal */}
      <Modal open={detailPlace !== null} onClose={() => setDetailPlace(null)} title={detailPlace?.name ?? ''}>
        {detailPlace && (
          <div className="space-y-3 text-sm">
            <dl className="space-y-2">
              {[
                ['Business name', detailPlace.name],
                ['Category (OSM tag)', detailPlace.category],
                ['Mapped category', categoryFromOsmTags(detailPlace.category)],
                ['Address', detailPlace.address || 'Not published on OpenStreetMap'],
                ['Phone', detailPlace.phone || 'Not published on OpenStreetMap'],
                ['Website', detailPlace.website || 'Not published on OpenStreetMap'],
                ['Opening hours', detailPlace.openingHours || 'Not published on OpenStreetMap'],
                ['Coordinates', `${detailPlace.latitude.toFixed(5)}, ${detailPlace.longitude.toFixed(5)}`],
              ].map(([k, v]) => (
                <div key={k} className="flex gap-2">
                  <dt className="w-40 shrink-0 font-medium text-slate-500">{k}</dt>
                  <dd className="text-slate-800 break-words">{v}</dd>
                </div>
              ))}
            </dl>
            <div className="flex flex-wrap gap-2 pt-2">
              {savedIds.has(detailPlace.id) ? (
                <Button disabled><CheckCircle2 size={15} /> Already saved</Button>
              ) : (
                <Button onClick={() => handleSaveOsmLead(detailPlace)}>
                  <Save size={15} /> Save Lead
                </Button>
              )}
              <Button variant="secondary" onClick={() => setMapPlace(detailPlace)}>
                <MapIcon size={15} /> View on Map
              </Button>
              <a href={osmLink(detailPlace)} target="_blank" rel="noopener noreferrer">
                <Button variant="secondary" onClick={() => {}}>
                  <ExternalLink size={15} /> OpenStreetMap page
                </Button>
              </a>
            </div>
          </div>
        )}
      </Modal>

      {/* OSM map modal */}
      <Modal open={mapPlace !== null} onClose={() => setMapPlace(null)} title={`Map: ${mapPlace?.name ?? ''}`} wide>
        {mapPlace && (
          <div className="space-y-3">
            <iframe
              title={`OpenStreetMap location of ${mapPlace.name}`}
              src={osmMapEmbedLink(mapPlace)}
              className="w-full h-80 rounded-lg border border-slate-200"
              loading="lazy"
            />
            <p className="text-xs text-slate-500">
              Map data © OpenStreetMap contributors.{' '}
              <a href={osmLink(mapPlace)} target="_blank" rel="noopener noreferrer" className="text-emerald-700 hover:underline">
                Open full map page
              </a>{' '}
              or{' '}
              <a
                href={`https://www.google.com/maps/search/?api=1&query=${mapPlace.latitude},${mapPlace.longitude}`}
                target="_blank"
                rel="noopener noreferrer"
                className="text-emerald-700 hover:underline"
              >
                open in Google Maps (external)
              </a>
              .
            </p>
          </div>
        )}
      </Modal>

      {/* Manual add modal */}
      <Modal open={showAdd} onClose={() => { setShowAdd(false); setAddMsg(null); }} title="Add business manually" wide>
        <div className="space-y-4">
          {addMsg && <Notice kind={addMsg.ok ? 'success' : 'error'}>{addMsg.text}</Notice>}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input label="Business name *" value={f.business_name} onChange={(v) => setF({ ...f, business_name: v })} placeholder="Required" />
            <Select label="Category" value={f.category} onChange={(v) => setF({ ...f, category: v })} options={CATEGORIES.map((c) => ({ value: c, label: c }))} />
            <Input label="City" value={f.city} onChange={(v) => setF({ ...f, city: v })} />
            <Input label="Area" value={f.area} onChange={(v) => setF({ ...f, area: v })} placeholder="e.g. Kothrud" />
            <Input label="Address" value={f.address} onChange={(v) => setF({ ...f, address: v })} />
            <Input label="Public phone number" value={f.phone} onChange={(v) => setF({ ...f, phone: v })} placeholder="e.g. +91 98XXXXXXXX" />
            <Input label="Website" value={f.website} onChange={(v) => setF({ ...f, website: v })} placeholder="Leave blank if none" />
            <Input label="Email" value={f.email} onChange={(v) => setF({ ...f, email: v })} />
            <Input label="Instagram" value={f.instagram} onChange={(v) => setF({ ...f, instagram: v })} placeholder="@handle or URL" />
            <Input label="Google Maps profile link" value={f.google_maps_url} onChange={(v) => setF({ ...f, google_maps_url: v })} placeholder="https://maps.google.com/..." />
            <Input label="Rating (0-5)" value={f.rating} onChange={(v) => setF({ ...f, rating: v })} placeholder="e.g. 4.3" />
            <Input label="Review count" value={f.review_count} onChange={(v) => setF({ ...f, review_count: v })} placeholder="e.g. 120" />
            <Input label="Opening hours" value={f.opening_hours} onChange={(v) => setF({ ...f, opening_hours: v })} placeholder="e.g. 9 AM - 9 PM" className="sm:col-span-2" />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => { setShowAdd(false); setAddMsg(null); }}>Cancel</Button>
            <Button onClick={handleAdd}>
              <Plus size={16} /> Add Lead
            </Button>
          </div>
        </div>
      </Modal>

      {/* CSV import modal */}
      <Modal open={showImport} onClose={() => { setShowImport(false); setImportResult(null); }} title="Import businesses from CSV" wide>
        <div className="space-y-4">
          <Notice kind="info" title="Required columns">
            <code className="text-xs">Business Name, Category</code>. Optional: <code className="text-xs">Phone, Website, City, Area, Address, Email, Instagram, Google Maps URL, Rating, Review Count, Opening Hours</code>. The first row must be the header row.
          </Notice>
          <label className="flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-slate-300 px-6 py-10 text-center cursor-pointer hover:border-emerald-400 hover:bg-emerald-50/40 transition-colors">
            <FileUp size={28} className="text-slate-400" />
            <span className="text-sm font-medium text-slate-700">Click to choose a .csv file</span>
            <span className="text-xs text-slate-500">The file is read locally in your browser — nothing is uploaded anywhere.</span>
            <input
              type="file"
              accept=".csv,text/csv"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleCsvFile(file);
                e.target.value = '';
              }}
            />
          </label>

          {importResult && (
            <div className="space-y-2">
              {importResult.added > 0 && (
                <Notice kind="success" title={`${importResult.added} lead(s) imported and scored.`} />
              )}
              {importResult.duplicates.length > 0 && (
                <Notice kind="warning" title={`${importResult.duplicates.length} duplicate(s) skipped`}>
                  {importResult.duplicates.join(', ')}
                </Notice>
              )}
              {importResult.errors.length > 0 && (
                <Notice kind="error" title={`${importResult.errors.length} row error(s)`}>
                  <ul className="list-disc pl-4 max-h-40 overflow-y-auto">
                    {importResult.errors.map((e, i) => (
                      <li key={i}>{e}</li>
                    ))}
                  </ul>
                </Notice>
              )}
              {importResult.added > 0 && (
                <div className="flex justify-end">
                  <Button onClick={() => { setShowImport(false); setImportResult(null); onNavigate('database'); }}>
                    <CheckCircle2 size={16} /> View in database
                  </Button>
                </div>
              )}
            </div>
          )}
        </div>
      </Modal>
    </div>
  );
}
