// FE-70: Nightlife Concierge rules shared by the wizard and its steps: club defaults,
// validation, the request body and a client-side price estimate (the server's numbers win).

import { formatDate, todayInLagos } from './format';
import { CATEGORY_IMAGES } from './images';

export const NIGHT_STEPS = ['Venues', 'Details', 'Options', 'Review'];

export const EMPTY_NIGHTLIFE = { count: 1, clubs: [], addon_ids: [] };

export const OTHER_OCCASION = 'Other';
export const MAX_GUESTS = 30;

// ---------- Helpers ----------

/** "Sat, 13 Dec 2026" */
export const formatNightDate = (value) => {
  if (!value) return '';
  const [y, m, d] = String(value).slice(0, 10).split('-').map(Number);
  if (!y || !m || !d) return '';
  const weekday = new Date(y, m - 1, d).toLocaleDateString('en-GB', { weekday: 'short' });
  return `${weekday}, ${formatDate(value)}`;
};

/** "22:00" → "10:00 PM" */
export const formatTime = (value) => {
  const match = String(value || '').match(/^(\d{1,2}):(\d{2})/);
  if (!match) return value || '';
  const hours = Number(match[1]);
  return `${hours % 12 || 12}:${match[2]} ${hours < 12 ? 'AM' : 'PM'}`;
};

export const venuePhoto = (venue) => venue?.photo_url || CATEGORY_IMAGES.NIGHTLIFE;

/** Tiers for the chosen access type; every tier when none match */
export const tiersFor = (venue, accessType) => {
  const tiers = venue?.table_tiers || [];
  const matching = tiers.filter((t) => t.access_type === accessType);
  return matching.length ? matching : tiers;
};

export const tierOf = (venue, club) => (venue?.table_tiers || []).find((t) => t.id === club.tier_id);

export const minimumFor = (venue, club) =>
  Number(tierOf(venue, club)?.minimum_spend ?? venue?.admin_minimum_spend_override ?? venue?.default_minimum_spend ?? 0);

export const occasionOf = (club) => (club.occasion === OTHER_OCCASION ? club.occasion_other?.trim() || OTHER_OCCASION : club.occasion);

export const guestsOf = (night) => Math.max(0, ...night.clubs.map((c) => Number(c.guests) || 0));

/** Client-side estimate with the same rules as the server; the proposal has the real numbers */
export const estimateNightlife = (config, night, venuesById, addons) => {
  const venues = night.clubs.reduce((sum, club) => sum + minimumFor(venuesById[club.business_id], club), 0);
  const value = Number(config?.concierge_fee_value) || 0;
  const fee =
    config?.concierge_fee_type === 'PERCENTAGE'
      ? Math.round((venues * value) / 100)
      : config?.concierge_fee_type === 'PER_CLUB'
        ? value * night.clubs.length
        : value;
  const guests = guestsOf(night);
  const chosen = config?.enable_addons ? addons.filter((a) => night.addon_ids.includes(a.id)) : [];
  const addonTotal = chosen.reduce(
    (sum, a) => sum + Number(a.price || 0) * (a.pricing_type === 'PER_PERSON' ? Math.max(1, guests) : 1),
    0
  );
  return { venues, fee, addons: addonTotal, chosen, total: venues + fee + addonTotal };
};

/** A club with sensible starting answers taken from the trip */
export const newClub = (venue, form) => {
  const today = todayInLagos();
  const access = venue.access_options?.[0] || venue.table_tiers?.[0]?.access_type || '';
  return {
    business_id: venue.business_id,
    date: form.arrival_date && form.arrival_date >= today ? form.arrival_date : '',
    guests: Math.min(MAX_GUESTS, Math.max(1, Number(form.adults || 0) + Number(form.children || 0))),
    access_type: access,
    tier_id: tiersFor(venue, access)[0]?.id || '',
    table_preference: (venue.table_preferences || []).find((p) => p.enabled)?.name || '',
    occasion: '',
    occasion_other: '',
  };
};

/** { message, index } for the first problem, or null. index is the club tab to open. */
export function validateNightlife(nightStep, night, venuesById, form) {
  if (nightStep === 0) {
    if (!night.clubs.length) return { message: 'Choose at least one club.' };
    if (night.clubs.length !== night.count) {
      return { message: `Choose ${night.count} club${night.count === 1 ? '' : 's'}, or change how many clubs you want.` };
    }
  }
  if (nightStep === 1) {
    const today = todayInLagos();
    for (let index = 0; index < night.clubs.length; index += 1) {
      const club = night.clubs[index];
      const venue = venuesById[club.business_id];
      const name = venue?.service_name || 'this club';
      if (!club.date) return { message: `Choose the date of your night out at ${name}.`, index };
      if (club.date < today) return { message: `The date for ${name} can’t be in the past.`, index };
      if (form.arrival_date && form.departure_date && (club.date < form.arrival_date || club.date > form.departure_date)) {
        return {
          message: `Choose a date for ${name} during your trip (${formatDate(form.arrival_date)} – ${formatDate(form.departure_date)}).`,
          index,
        };
      }
      if (!(Number(club.guests) >= 1)) return { message: `Choose how many people are going to ${name}.`, index };
      if (venue?.access_options?.length && !club.access_type) return { message: `Choose the type of access at ${name}.`, index };
      if (venue?.table_tiers?.length && !club.tier_id) return { message: `Choose the minimum spend at ${name}.`, index };
      if (club.occasion === OTHER_OCCASION && !club.occasion_other?.trim()) {
        return { message: `Tell us the occasion at ${name}.`, index };
      }
    }
  }
  return null;
}

export function buildNightlifePayload(night, config, contact) {
  const optional = (value) => (value && String(value).trim() ? String(value).trim() : undefined);
  const occasions = night.clubs.map(occasionOf).filter(Boolean);
  return {
    source: 'WEB',
    customer_name: contact.name,
    customer_email: contact.email,
    customer_phone: contact.phone,
    stops: night.clubs.map((club) => ({
      business_id: club.business_id,
      date_of_night_out: club.date,
      guest_count: Number(club.guests),
      access_type: optional(club.access_type),
      table_preference: optional(club.table_preference),
      tier_id: optional(club.tier_id),
      occasion: optional(occasionOf(club)),
    })),
    addon_ids: config?.enable_addons && night.addon_ids.length ? night.addon_ids : undefined,
    occasion: occasions[0],
    additional_requirements: optional(contact.notes),
  };
}
