// FE-70: Nightlife Concierge inside the trip wizard. When a guest ticks Nightlife on the
// Experiences step, these three steps (Venues, Details, Options) run before Preferences,
// and the proposal (Review) shows after the trip request is sent. BE-99 prices everything;
// the totals here are only an estimate until the proposal comes back.

import React, { useMemo, useState } from 'react';
import {
  BadgeCheck,
  CalendarDays,
  Check,
  ChevronDown,
  Crown,
  Download,
  Gift,
  Headphones,
  Info,
  Layers,
  Loader2,
  MapPin,
  Pencil,
  Plus,
  Search,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import { FaWhatsapp } from 'react-icons/fa';
import { downloadNightlifePdf, useApproveNightlifeProposal, useRequestNightlifeChanges } from './conciergeApi';
import { formatNaira, todayInLagos } from './format';
import { CATEGORY_IMAGES } from './images';
import {
  MAX_GUESTS,
  OTHER_OCCASION,
  estimateNightlife,
  formatNightDate,
  formatTime,
  guestsOf,
  minimumFor,
  newClub,
  occasionOf,
  tierOf,
  tiersFor,
  venuePhoto,
} from './nightlife';

const brand = '#F4511E';

const inputClass =
  'h-11 w-full rounded-lg border border-gray-200 bg-white px-3 text-sm text-gray-900 placeholder:text-gray-400 focus:border-[#F4511E] focus:outline-none focus:ring-2 focus:ring-orange-100';

// ---------- Small building blocks ----------

const FieldLabel = ({ children, required }) => (
  <p className="mb-1.5 text-sm font-semibold text-gray-800">
    {children}
    {required && <span className="ml-0.5 text-[#F4511E]">*</span>}
  </p>
);

const ClubThumb = ({ venue, className = 'h-10 w-14' }) => (
  <img src={venuePhoto(venue)} alt="" className={`${className} shrink-0 rounded-md object-cover`} />
);

const NightHeading = ({ title, subtitle, avatar }) => (
  <div className="mb-6 flex items-start gap-4">
    {avatar && <img src={CATEGORY_IMAGES.NIGHTLIFE} alt="" className="h-14 w-14 shrink-0 rounded-full object-cover" />}
    <div>
      <h2 className="text-2xl font-bold text-gray-900">{title}</h2>
      <p className="mt-1 text-sm text-gray-500">{subtitle}</p>
    </div>
  </div>
);

const NOTES = [
  'Venue minimum spend is paid upfront during the booking process and is allocated towards your venue bill (food, drinks, etc.), subject to the venue’s terms.',
  'MyPal concierge fee is a separate service charge for coordination and VIP access.',
  'Final amounts may vary based on availability, menu selection and venue policies.',
];

const INCLUDED = [
  'Table reservation(s) and VIP access',
  'Concierge coordination and on-ground support',
  'Venue liaison and guestlist management',
];

function ImportantNotes() {
  return (
    <div className="rounded-2xl border border-gray-200 p-5">
      <p className="mb-3 flex items-center gap-2 font-semibold text-gray-900">
        <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#F4511E] text-white">
          <Info size={12} />
        </span>
        Important Notes
      </p>
      <ul className="space-y-3">
        {NOTES.map((note) => (
          <li key={note} className="flex gap-2 text-xs leading-relaxed text-gray-600">
            <BadgeCheck size={15} className="mt-0.5 shrink-0 text-emerald-600" />
            {note}
          </li>
        ))}
      </ul>
    </div>
  );
}

// ---------- Step 1: Venues ----------

export function NightlifeVenuesStep({ night, setNight, config, venues, venuesById, form }) {
  const [pickerOpen, setPickerOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [picked, setPicked] = useState([]);
  const maxClubs = Math.max(1, Math.min(3, Number(config?.max_clubs) || 1));
  const room = night.count - night.clubs.length;
  const chosenIds = night.clubs.map((c) => c.business_id);

  const available = venues.filter(
    (v) =>
      !chosenIds.includes(v.business_id) &&
      `${v.service_name} ${v.location || ''}`.toLowerCase().includes(search.trim().toLowerCase())
  );

  const openPicker = () => {
    setPicked([]);
    setSearch('');
    setPickerOpen(true);
  };

  const togglePick = (id) =>
    setPicked((prev) => (prev.includes(id) ? prev.filter((p) => p !== id) : prev.length < room ? [...prev, id] : prev));

  const addPicked = () => {
    setNight((prev) => ({
      ...prev,
      clubs: [...prev.clubs, ...picked.map((id) => newClub(venuesById[id], form))],
    }));
    setPickerOpen(false);
  };

  const remove = (id) => setNight((prev) => ({ ...prev, clubs: prev.clubs.filter((c) => c.business_id !== id) }));

  return (
    <>
      <NightHeading
        avatar
        title="Nightlife Concierge"
        subtitle="Reserve VIP tables, get main area access, bottle service and curated nightlife across top Lagos clubs."
      />

      <FieldLabel>How many clubs?</FieldLabel>
      <div className="mb-6 grid max-w-md grid-cols-3 gap-3">
        {Array.from({ length: maxClubs }, (_, i) => i + 1).map((n) => {
          const selected = night.count === n;
          return (
            <button
              key={n}
              type="button"
              aria-pressed={selected}
              onClick={() => setNight((prev) => ({ ...prev, count: n }))}
              className={`flex h-12 items-center justify-center gap-1.5 rounded-xl border-2 text-sm transition ${
                selected ? 'border-[#F4511E] bg-orange-50 font-semibold text-[#F4511E]' : 'border-gray-200 text-gray-700 hover:border-gray-300'
              }`}
            >
              {n} Club{n === 1 ? '' : 's'}
              {selected && <BadgeCheck size={16} />}
            </button>
          );
        })}
      </div>

      <FieldLabel>Select preferred clubs (in order)</FieldLabel>
      <ol className="space-y-2.5">
        {night.clubs.map((club, i) => {
          const venue = venuesById[club.business_id];
          return (
            <li key={club.business_id} className="flex items-center gap-3">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-orange-100 text-xs font-semibold text-[#F4511E]">
                {i + 1}
              </span>
              <div className="flex min-w-0 flex-1 items-center gap-3 rounded-xl border border-gray-200 p-2.5">
                <ClubThumb venue={venue} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-gray-900">{venue?.service_name || 'Club'}</p>
                  {venue?.location && <p className="truncate text-xs text-gray-500">{venue.location}</p>}
                </div>
                <button
                  type="button"
                  onClick={() => remove(club.business_id)}
                  aria-label={`Remove ${venue?.service_name || 'club'}`}
                  className="rounded p-1.5 text-gray-500 hover:bg-gray-100 hover:text-gray-800"
                >
                  <X size={16} />
                </button>
              </div>
            </li>
          );
        })}
      </ol>

      {room > 0 && !pickerOpen && (
        <button
          type="button"
          onClick={openPicker}
          className="mt-3 flex h-12 w-full items-center gap-2 rounded-xl border border-orange-200 bg-orange-50/60 px-4 text-sm font-semibold text-gray-900 hover:bg-orange-50"
        >
          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-orange-100 text-[#F4511E]">
            <Plus size={13} />
          </span>
          {night.clubs.length ? 'Add another club' : 'Add a club'}
        </button>
      )}
      {room < 0 && (
        <p className="mt-3 text-xs text-amber-700">
          You’ve picked more clubs than {night.count}. Remove {-room} or choose {night.clubs.length} clubs above.
        </p>
      )}

      {pickerOpen && (
        <div className="mt-3 max-w-sm rounded-2xl border border-gray-100 bg-white p-3 shadow-xl" role="group" aria-label="Choose clubs">
          <div className="relative">
            <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search clubs..."
              aria-label="Search clubs"
              className={`${inputClass} pl-9`}
              autoFocus
            />
          </div>
          <ul className="mt-2 max-h-64 overflow-y-auto">
            {available.length === 0 && <li className="px-2 py-4 text-center text-sm text-gray-500">No clubs match your search.</li>}
            {available.map((venue) => {
              const checked = picked.includes(venue.business_id);
              const full = !checked && picked.length >= room;
              return (
                <li key={venue.business_id}>
                  <label className={`flex items-center gap-3 rounded-lg px-2 py-2 ${full ? 'opacity-50' : 'cursor-pointer hover:bg-gray-50'}`}>
                    <ClubThumb venue={venue} className="h-9 w-14" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold text-gray-900">{venue.service_name}</span>
                      {venue.location && <span className="block truncate text-xs text-gray-500">{venue.location}</span>}
                    </span>
                    <input
                      type="checkbox"
                      checked={checked}
                      disabled={full}
                      onChange={() => togglePick(venue.business_id)}
                      className="h-4 w-4 accent-[#F4511E]"
                    />
                  </label>
                </li>
              );
            })}
          </ul>
          <div className="mt-2 flex items-center justify-between border-t border-gray-100 pt-3">
            <button type="button" onClick={() => setPickerOpen(false)} className="rounded-lg bg-gray-100 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-200">
              Cancel
            </button>
            <button
              type="button"
              onClick={addPicked}
              disabled={!picked.length}
              className="flex items-center gap-2 rounded-lg bg-[#F4511E] px-4 py-2 text-sm font-semibold text-white hover:bg-[#e04617] disabled:opacity-50"
            >
              Add Club{picked.length > 1 ? 's' : ''} <BadgeCheck size={16} />
            </button>
          </div>
        </div>
      )}
    </>
  );
}

// ---------- Step 2: Details ----------

export function NightlifeDetailsStep({ night, setNight, config, venuesById, form, active, setActive, onAddClub }) {
  const [summaryOpen, setSummaryOpen] = useState(false);
  const index = Math.min(active, night.clubs.length - 1);
  const club = night.clubs[index];
  const venue = club ? venuesById[club.business_id] : null;
  const maxClubs = Math.max(1, Math.min(3, Number(config?.max_clubs) || 1));
  const left = maxClubs - night.clubs.length;
  const today = todayInLagos();
  const estimate = estimateNightlife(config, night, venuesById, []);

  if (!club || !venue) return null;

  const update = (changes) =>
    setNight((prev) => ({ ...prev, clubs: prev.clubs.map((c, i) => (i === index ? { ...c, ...changes } : c)) }));

  const setAccess = (access) => update({ access_type: access, tier_id: tiersFor(venue, access)[0]?.id || '' });
  const tiers = tiersFor(venue, club.access_type);
  const preferences = (venue.table_preferences || []).filter((p) => p.enabled);
  const occasions = venue.occasions || [];

  return (
    <>
      <NightHeading
        title="Nightlife Concierge"
        subtitle={`You've selected ${night.clubs.length} club${night.clubs.length === 1 ? '' : 's'}. Set the details for each and review your total arrangement.`}
      />

      <div className="mb-6 flex flex-wrap gap-2.5" role="tablist" aria-label="Clubs">
        {night.clubs.map((c, i) => {
          const v = venuesById[c.business_id];
          const selected = i === index;
          return (
            <button
              key={c.business_id}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => setActive(i)}
              className={`flex items-center gap-2.5 rounded-xl border-2 py-1.5 pl-3 pr-4 text-sm transition ${
                selected ? 'border-[#F4511E] text-gray-900' : 'border-gray-200 text-gray-700 hover:border-gray-300'
              }`}
            >
              <span className={`text-xs ${selected ? 'text-[#F4511E]' : 'text-gray-400'}`}>{i + 1}.</span>
              <ClubThumb venue={v} className="h-8 w-12" />
              <span className="font-semibold">{v?.service_name}</span>
            </button>
          );
        })}
        {left > 0 && (
          <button
            type="button"
            onClick={onAddClub}
            className="rounded-xl bg-gray-100 px-4 text-sm text-gray-700 hover:bg-gray-200"
          >
            + Add Club ({left} left)
          </button>
        )}
      </div>

      <h3 className="mb-4 font-semibold text-gray-900">Club Details – {venue.service_name}</h3>

      <div className="grid grid-cols-1 gap-x-8 gap-y-4 sm:grid-cols-2">
        <div className="space-y-4">
          <div>
            <FieldLabel required>Date of Night Out</FieldLabel>
            <input
              type="date"
              value={club.date}
              min={form.arrival_date && form.arrival_date > today ? form.arrival_date : today}
              max={form.departure_date || undefined}
              onChange={(e) => update({ date: e.target.value })}
              aria-label="Date of night out"
              className={inputClass}
            />
            {venue.operating_days?.length > 0 && (
              <p className="mt-1 text-xs text-gray-500">
                Open {venue.operating_days.join(', ')}
                {venue.operating_hours_from && `, ${venue.operating_hours_from} – ${venue.operating_hours_to}`}
              </p>
            )}
          </div>
          <div>
            <FieldLabel required>Number of People</FieldLabel>
            <select value={club.guests} onChange={(e) => update({ guests: Number(e.target.value) })} aria-label="Number of people" className={inputClass}>
              {Array.from({ length: MAX_GUESTS }, (_, i) => i + 1).map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </div>
          {venue.access_options?.length > 0 && (
            <div>
              <FieldLabel required>Type of Access</FieldLabel>
              <select value={club.access_type} onChange={(e) => setAccess(e.target.value)} aria-label="Type of access" className={inputClass}>
                {venue.access_options.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
            </div>
          )}
          <div>
            <FieldLabel>Occasion (optional)</FieldLabel>
            <select value={club.occasion} onChange={(e) => update({ occasion: e.target.value })} aria-label="Occasion" className={inputClass}>
              <option value="">No occasion</option>
              {occasions.map((occasion) => (
                <option key={occasion} value={occasion}>
                  {occasion}
                </option>
              ))}
            </select>
            {club.occasion === OTHER_OCCASION && (
              <input
                value={club.occasion_other}
                onChange={(e) => update({ occasion_other: e.target.value })}
                placeholder="Tell us the occasion"
                aria-label="Your occasion"
                maxLength={120}
                className={`${inputClass} mt-2`}
              />
            )}
          </div>
        </div>

        <div className="space-y-4">
          {preferences.length > 0 && (
            <fieldset>
              <legend className="mb-2 text-sm font-semibold text-gray-800">Table Preference</legend>
              <div className="space-y-2.5">
                {preferences.map(({ name }) => (
                  <label key={name} className="flex cursor-pointer items-center gap-2.5 text-sm text-gray-700">
                    <input
                      type="radio"
                      name={`table-${club.business_id}`}
                      checked={club.table_preference === name}
                      onChange={() => update({ table_preference: name })}
                      className="h-4 w-4 accent-[#F4511E]"
                    />
                    <span className={club.table_preference === name ? 'font-semibold text-gray-900' : ''}>{name}</span>
                  </label>
                ))}
              </div>
            </fieldset>
          )}
          {tiers.length > 0 && (
            <div>
              <FieldLabel>Minimum Spend (venue spend)</FieldLabel>
              <select value={club.tier_id} onChange={(e) => update({ tier_id: e.target.value })} aria-label="Minimum spend" className={inputClass}>
                {tiers.map((tier) => (
                  <option key={tier.id} value={tier.id}>
                    {formatNaira(tier.minimum_spend)} · {tier.name}
                    {tier.capacity_range ? ` (${tier.capacity_range} people)` : ''}
                  </option>
                ))}
              </select>
              {tierOf(venue, club)?.description && <p className="mt-1 text-xs text-gray-500">{tierOf(venue, club).description}</p>}
            </div>
          )}
        </div>
      </div>

      <div className="mt-6 rounded-2xl bg-gray-50 px-4 py-3">
        <div className="flex items-center gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-orange-100 text-[#F4511E]">
            <Layers size={17} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-gray-900">Arrangement Summary</p>
            <p className="text-xs text-gray-500">
              {night.clubs.length} Club{night.clubs.length === 1 ? '' : 's'} | {guestsOf(night)} Guests
              {night.clubs[0]?.date && ` | ${formatNightDate(night.clubs[0].date)}`}
            </p>
          </div>
          <div className="text-right">
            <p className="text-xs text-gray-500">Estimated Venue Spend (Total)</p>
            <p className="font-bold text-gray-900">{formatNaira(estimate.venues)}</p>
          </div>
          <button
            type="button"
            onClick={() => setSummaryOpen((o) => !o)}
            aria-expanded={summaryOpen}
            aria-label="Show each club's minimum spend"
            className="flex h-8 w-8 items-center justify-center rounded-full border border-gray-200 bg-white text-gray-600"
          >
            <ChevronDown size={16} className={summaryOpen ? 'rotate-180' : ''} />
          </button>
        </div>
        {summaryOpen && (
          <ul className="mt-3 space-y-1.5 border-t border-gray-200 pt-3 text-sm">
            {night.clubs.map((c) => {
              const v = venuesById[c.business_id];
              return (
                <li key={c.business_id} className="flex justify-between gap-3 text-gray-700">
                  <span>
                    {v?.service_name}
                    {c.date && <span className="text-gray-400"> · {formatNightDate(c.date)}</span>}
                  </span>
                  <span className="font-medium">{formatNaira(minimumFor(v, c))}</span>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </>
  );
}

// ---------- Step 3: Options (Your Arrangement & Pricing) ----------

export function NightlifeOptionsStep({ night, setNight, config, venuesById, addons, onEdit }) {
  const estimate = estimateNightlife(config, night, venuesById, addons);
  const firstDate = night.clubs[0]?.date;
  const occasion = night.clubs.map(occasionOf).find(Boolean);
  const showAddons = config?.enable_addons && addons.length > 0;
  const toggleAddon = (id) =>
    setNight((prev) => ({
      ...prev,
      addon_ids: prev.addon_ids.includes(id) ? prev.addon_ids.filter((a) => a !== id) : [...prev.addon_ids, id],
    }));

  return (
    <>
      <NightHeading
        title="Your Arrangement & Pricing"
        subtitle="Review the cost breakdown for your selected clubs and add any optional arrangements."
      />

      <div className="mb-6 flex flex-wrap items-center gap-x-6 gap-y-2 rounded-xl border border-gray-200 px-4 py-3 text-sm text-gray-800">
        {firstDate && (
          <span className="flex items-center gap-2">
            <CalendarDays size={16} className="text-gray-500" /> {formatNightDate(firstDate)}
          </span>
        )}
        <span className="flex items-center gap-2">
          <Users size={16} className="text-gray-500" /> {guestsOf(night)} Guests
        </span>
        {occasion && (
          <span className="flex items-center gap-2">
            <Gift size={16} className="text-[#F4511E]" /> {occasion}
          </span>
        )}
        <span className="ml-auto rounded-md bg-orange-50 px-2.5 py-1 text-xs font-medium text-[#F4511E]">
          {night.clubs.length} Club{night.clubs.length === 1 ? '' : 's'}
        </span>
      </div>

      <h3 className="mb-3 flex items-center gap-2 font-semibold text-gray-900">
        <span className="h-4 w-1 rounded bg-[#F4511E]" /> Selected Venues
      </h3>
      <div className="space-y-3">
        {night.clubs.map((club, i) => {
          const venue = venuesById[club.business_id];
          const tier = tierOf(venue, club);
          return (
            <div key={club.business_id} className="flex flex-wrap items-center gap-4 rounded-xl border border-gray-200 p-3">
              <ClubThumb venue={venue} className="h-14 w-24" />
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-gray-900">{venue?.service_name}</p>
                <p className="text-xs text-gray-500">
                  {[tier?.name || club.access_type, club.date && formatNightDate(club.date)].filter(Boolean).join(' · ')}
                </p>
              </div>
              <div className="rounded-lg bg-gray-50 px-4 py-2 text-center">
                <p className="text-[11px] text-gray-500">Minimum Spend</p>
                <p className="font-bold text-gray-900">{formatNaira(minimumFor(venue, club))}</p>
              </div>
              <button type="button" onClick={() => onEdit(i)} className="flex items-center gap-1.5 text-sm font-semibold text-[#F4511E] hover:underline">
                <Pencil size={14} /> Edit
              </button>
            </div>
          );
        })}
      </div>

      {showAddons && (
        <>
          <h3 className="mb-3 mt-6 flex items-center gap-2 font-semibold text-gray-900">
            <span className="h-4 w-1 rounded bg-[#F4511E]" /> Optional Add-ons
          </h3>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {addons.map((addon) => {
              const selected = night.addon_ids.includes(addon.id);
              return (
                <label
                  key={addon.id}
                  className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition ${
                    selected ? 'border-[#F4511E] bg-orange-50/50' : 'border-gray-200 hover:border-gray-300'
                  }`}
                >
                  <input type="checkbox" checked={selected} onChange={() => toggleAddon(addon.id)} className="mt-0.5 h-4 w-4 accent-[#F4511E]" />
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold text-gray-900">{addon.name}</span>
                    {addon.description && <span className="block text-xs text-gray-500">{addon.description}</span>}
                  </span>
                  <span className="whitespace-nowrap text-sm font-semibold text-gray-900">
                    {formatNaira(addon.price)}
                    {addon.pricing_type === 'PER_PERSON' && <span className="block text-right text-[11px] font-normal text-gray-500">per person</span>}
                  </span>
                </label>
              );
            })}
          </div>
        </>
      )}

      <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-[1.15fr_1fr]">
        <div className="rounded-2xl border border-orange-100 bg-orange-50/50 p-5">
          <p className="mb-4 font-semibold text-gray-900">Cost Breakdown</p>
          <ul className="space-y-4">
            <CostRow icon={Layers} label={`Venue Minimum Spend (${night.clubs.length} Club${night.clubs.length === 1 ? '' : 's'})`} amount={estimate.venues} />
            <CostRow icon={Headphones} label="MyPal Concierge Fee" note="Service fee for coordination, reservations and access" amount={estimate.fee} />
            {estimate.chosen.length > 0 && (
              <CostRow icon={Gift} label="Optional Add-ons (Selected)" note={estimate.chosen.map((a) => a.name).join(', ')} amount={estimate.addons} />
            )}
          </ul>
          <div className="mt-5 flex items-center justify-between border-t border-orange-100 pt-4">
            <p className="flex items-center gap-1.5 font-semibold text-gray-900">
              Estimated Total
              <span title="Your proposal confirms the final amounts" className="text-[#F4511E]">
                <Info size={15} />
              </span>
            </p>
            <p className="text-2xl font-bold text-[#F4511E]">{formatNaira(estimate.total)}</p>
          </div>
        </div>
        <ImportantNotes />
      </div>
    </>
  );
}

function CostRow({ icon: Icon, label, note, amount }) {
  return (
    <li className="flex items-start gap-3">
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-orange-200 bg-white text-[#F4511E]">
        <Icon size={15} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-gray-900">{label}</p>
        {note && <p className="text-xs text-gray-500">{note}</p>}
      </div>
      <p className="whitespace-nowrap text-sm font-bold text-gray-900">{formatNaira(amount)}</p>
    </li>
  );
}

// ---------- Step 4: the proposal (Review) ----------

const STATUS_BADGE = {
  PROPOSAL_READY: { label: 'Proposal', className: 'border-amber-200 bg-amber-50 text-amber-700' },
  CHANGES_REQUESTED: { label: 'Changes requested', className: 'border-sky-200 bg-sky-50 text-sky-700' },
  APPROVED: { label: 'Approved', className: 'border-emerald-200 bg-emerald-50 text-emerald-700' },
  CONFIRMED: { label: 'Confirmed', className: 'border-emerald-200 bg-emerald-50 text-emerald-700' },
  PAID: { label: 'Paid', className: 'border-emerald-200 bg-emerald-50 text-emerald-700' },
};

const DONE_STATUSES = ['APPROVED', 'CONFIRMED', 'PAID'];

const paymentLink = (payment) => payment?.authorization_url || payment?.authorizationUrl || payment?.payment_url || payment?.url || null;

/**
 * The MP-NGT proposal returned by POST /concierge/nightlife/requests.
 * `data` is { proposal, whatsapp_share_text }; onChange gets the same shape back.
 */
export function NightlifeProposal({ data, onChange, venuesById }) {
  const { proposal } = data;
  const [changesOpen, setChangesOpen] = useState(false);
  const [notes, setNotes] = useState('');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [pdfBusy, setPdfBusy] = useState(false);
  const requestChanges = useRequestNightlifeChanges(proposal.reference);
  const approve = useApproveNightlifeProposal(proposal.reference);

  const stops = useMemo(() => [...(proposal.stops || [])].sort((a, b) => a.stop_order - b.stop_order), [proposal.stops]);
  const badge = STATUS_BADGE[proposal.status] || {
    label: String(proposal.status || '').replace(/_/g, ' ').toLowerCase(),
    className: 'border-gray-200 bg-gray-50 text-gray-700',
  };
  const done = DONE_STATUSES.includes(proposal.status);
  const busy = requestChanges.isPending || approve.isPending;
  const hero = venuePhoto(venuesById[stops[0]?.business_id]);
  const shareText = data.whatsapp_share_text || `Your Lagos Nightlife Proposal (${proposal.reference})`;

  const download = async () => {
    setError('');
    setPdfBusy(true);
    try {
      await downloadNightlifePdf(proposal.reference);
    } catch (err) {
      setError(err.message);
    } finally {
      setPdfBusy(false);
    }
  };

  const sendChanges = () => {
    if (!notes.trim()) {
      setError('Tell us what you’d like to change.');
      return;
    }
    setError('');
    requestChanges.mutate(notes.trim(), {
      onSuccess: (updated) => {
        onChange({ ...data, proposal: { ...proposal, ...(updated?.proposal || updated) } });
        setChangesOpen(false);
        setNotes('');
        setNotice('Thanks. Our concierge team will update your proposal and get back to you.');
      },
      onError: (err) => setError(err.message),
    });
  };

  const approveProposal = () => {
    setError('');
    setNotice('');
    approve.mutate(undefined, {
      onSuccess: (result) => {
        const link = paymentLink(result?.payment);
        if (link) {
          window.location.assign(link);
          return;
        }
        onChange({ ...data, proposal: { ...proposal, ...(result?.proposal || {}) } });
        setNotice('Approved. Our concierge team will contact you to confirm your tables and payment.');
      },
      onError: (err) =>
        setError(`We couldn’t start your payment (${err.message}). Please try again, or chat with our concierge on WhatsApp.`),
    });
  };

  return (
    <div className="flex min-w-0 flex-1 flex-col">
      <div className="flex-1 overflow-y-auto px-5 py-6 sm:px-7">
        <div className="flex flex-col gap-5 sm:flex-row">
          <img src={hero} alt="" className="h-44 w-full shrink-0 rounded-2xl object-cover sm:w-72" />
          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-3">
              <h2 className="text-2xl font-bold text-gray-900">Your Lagos Nightlife Proposal</h2>
              <span className={`shrink-0 rounded-md border px-2.5 py-1 text-xs font-medium capitalize ${badge.className}`}>{badge.label}</span>
            </div>
            <p className="mt-1 text-sm text-gray-500">Ref: {proposal.reference}</p>
            <p className="mt-3 text-sm text-gray-600">
              A curated nightlife arrangement for your group with VIP access, table reservations and concierge support.
            </p>
            <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-sm font-medium text-gray-800">
              {proposal.date_of_night_out && (
                <span className="flex items-center gap-1.5">
                  <CalendarDays size={16} className="text-[#F4511E]" /> {formatNightDate(proposal.date_of_night_out)}
                </span>
              )}
              <span className="flex items-center gap-1.5">
                <Users size={16} className="text-[#F4511E]" /> {proposal.total_guests} Guests
              </span>
              <span className="flex items-center gap-1.5">
                <MapPin size={16} className="text-[#F4511E]" /> {stops.length} Venue{stops.length === 1 ? '' : 's'}
              </span>
              {proposal.occasion && (
                <span className="flex items-center gap-1.5">
                  <Gift size={16} className="text-[#F4511E]" /> {proposal.occasion}
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="mt-7 grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div>
            <h3 className="mb-4 flex items-center gap-2 font-semibold text-gray-900">
              <span className="h-4 w-1 rounded bg-[#F4511E]" /> Your Itinerary & Venue Arrangements
            </h3>
            <ol className="space-y-5">
              {stops.map((stop, i) => (
                <li key={stop.id || stop.business_id} className="relative flex gap-4">
                  {i < stops.length - 1 && <span className="absolute left-[13px] top-8 h-[calc(100%-4px)] w-px bg-orange-200" aria-hidden />}
                  <span className="z-[1] flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#F4511E] text-xs font-semibold text-white">
                    {stop.stop_order || i + 1}
                  </span>
                  <ClubThumb venue={venuesById[stop.business_id]} className="h-16 w-24" />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <p className="font-semibold text-gray-900">{stop.venue_name}</p>
                      {stop.start_time ? (
                        <span className="rounded-full bg-gray-100 px-2.5 py-0.5 text-xs text-gray-700">
                          {formatTime(stop.start_time)}
                          {stop.end_time && ` – ${formatTime(stop.end_time)}`}
                        </span>
                      ) : (
                        stop.date_of_night_out !== proposal.date_of_night_out && (
                          <span className="rounded-full bg-gray-100 px-2.5 py-0.5 text-xs text-gray-700">{formatNightDate(stop.date_of_night_out)}</span>
                        )
                      )}
                    </div>
                    {(stop.access_type || stop.table_preference) && (
                      <span className="mt-1 inline-flex items-center gap-1 rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 text-xs text-gray-700">
                        <Crown size={11} className="text-amber-500" />
                        {[stop.table_preference, stop.access_type].filter(Boolean).join(' · ')}
                      </span>
                    )}
                    <p className="mt-1 text-sm text-gray-700">
                      <span className="font-bold">{formatNaira(stop.minimum_spend)}</span> <span className="text-gray-500">min spend</span>
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          </div>

          <div className="rounded-2xl border border-gray-200 p-5">
            <p className="mb-4 font-semibold text-gray-900">Cost Breakdown</p>
            <ul className="space-y-2.5 text-sm">
              {stops.map((stop) => (
                <li key={stop.id || stop.business_id} className="flex items-center justify-between gap-3 rounded-lg bg-gray-50 px-3 py-2.5">
                  <span className="text-gray-800">Venue Minimum Spend ({stop.venue_name})</span>
                  <span className="whitespace-nowrap font-bold text-gray-900">{formatNaira(stop.minimum_spend)}</span>
                </li>
              ))}
              <li className="flex items-start justify-between gap-3 rounded-lg bg-gray-50 px-3 py-2.5">
                <span>
                  <span className="block text-gray-800">MyPal Concierge Fee</span>
                  <span className="block text-xs text-gray-500">Coordination, reservations, and VIP access</span>
                </span>
                <span className="whitespace-nowrap font-bold text-gray-900">{formatNaira(proposal.concierge_fee)}</span>
              </li>
              {(proposal.selected_addons || []).map((addon) => (
                <li key={addon.addon_id} className="flex items-center justify-between gap-3 rounded-lg bg-gray-50 px-3 py-2.5">
                  <span className="text-gray-800">Add-on: {addon.name}</span>
                  <span className="whitespace-nowrap font-bold text-gray-900">{formatNaira(addon.computed_total)}</span>
                </li>
              ))}
            </ul>
            <div className="mt-3 flex items-center justify-between rounded-lg bg-orange-50 px-3 py-3">
              <span className="flex items-center gap-1.5 font-semibold text-[#F4511E]">
                Total Estimate <Info size={15} />
              </span>
              <span className="text-xl font-bold text-[#F4511E]">{formatNaira(proposal.estimated_total)}</span>
            </div>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="flex gap-4 rounded-2xl border border-gray-200 p-5">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-amber-50 text-amber-500">
              <ShieldCheck size={20} />
            </span>
            <div>
              <p className="mb-3 font-semibold text-gray-900">Included in Your Arrangement</p>
              <ul className="space-y-2.5">
                {INCLUDED.map((item) => (
                  <li key={item} className="flex items-center gap-2 text-sm text-gray-700">
                    <BadgeCheck size={16} className="shrink-0 text-emerald-600" /> {item}
                  </li>
                ))}
              </ul>
            </div>
          </div>
          <ImportantNotes />
        </div>

        {changesOpen && (
          <div className="mt-6 rounded-2xl border border-gray-200 p-5">
            <label htmlFor="nightlife-changes" className="mb-2 block font-semibold text-gray-900">
              What would you like to change?
            </label>
            <textarea
              id="nightlife-changes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Move the second club to 11:30 PM, or add private transport."
              rows={3}
              maxLength={1000}
              className={`${inputClass} h-auto resize-none py-2.5`}
            />
            <div className="mt-3 flex justify-end gap-2">
              <button type="button" onClick={() => setChangesOpen(false)} className="rounded-lg border border-gray-200 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50">
                Cancel
              </button>
              <button
                type="button"
                onClick={sendChanges}
                disabled={busy}
                className="flex items-center gap-2 rounded-lg bg-[#F4511E] px-4 py-2 text-sm font-semibold text-white hover:bg-[#e04617] disabled:opacity-60"
              >
                {requestChanges.isPending && <Loader2 size={15} className="animate-spin" />} Send Request
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="border-t border-gray-100 px-5 py-4 sm:px-7">
        {error && (
          <p role="alert" className="mb-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
            {error}
          </p>
        )}
        {notice && (
          <p role="status" className="mb-3 flex items-center gap-2 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
            <Check size={15} /> {notice}
          </p>
        )}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <a
            href={`https://wa.me/?text=${encodeURIComponent(shareText)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-2 rounded-lg bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700"
          >
            <FaWhatsapp size={16} /> Share on WhatsApp
          </a>
          <button
            type="button"
            onClick={download}
            disabled={pdfBusy}
            className="flex items-center gap-2 rounded-lg border border-gray-200 px-5 py-2.5 text-sm font-medium text-gray-800 hover:bg-gray-50 disabled:opacity-60"
          >
            {pdfBusy ? <Loader2 size={16} className="animate-spin" /> : <Download size={16} />} Download PDF
          </button>
          {!done && (
            <button
              type="button"
              onClick={() => {
                setError('');
                setNotice('');
                setChangesOpen(true);
              }}
              disabled={busy}
              className="flex items-center gap-2 rounded-lg border border-gray-200 px-5 py-2.5 text-sm font-medium text-gray-800 hover:bg-gray-50 disabled:opacity-60"
            >
              <Pencil size={15} /> Request Changes
            </button>
          )}
          {!done && (
            <button
              type="button"
              onClick={approveProposal}
              disabled={busy}
              style={{ backgroundColor: brand }}
              className="flex items-center gap-2 rounded-lg px-6 py-2.5 text-sm font-semibold text-white shadow-md shadow-orange-200 hover:opacity-95 disabled:opacity-60"
            >
              {approve.isPending && <Loader2 size={16} className="animate-spin" />}
              Approve &amp; Proceed {!approve.isPending && <span aria-hidden>→</span>}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
