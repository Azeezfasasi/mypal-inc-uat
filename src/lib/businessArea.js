// Public business responses only carry the area since BE-82: location { city, state, country }.
// The street address and coordinates are no longer sent. Older responses had top-level
// address / city / state / country, so those are still read as a fallback.

/** { city, state, country } for a business, whichever shape the API sent */
export const businessArea = (biz) => {
  const loc = biz?.location && typeof biz.location === 'object' ? biz.location : {};
  return {
    city: loc.city || biz?.city || '',
    state: loc.state || biz?.state || '',
    country: loc.country || biz?.country || '',
  };
};

/** "Lekki, Lagos" (or the country alone, or the fallback when nothing is known) */
export const businessAreaLabel = (biz, fallback = 'Not specified') => {
  const { city, state, country } = businessArea(biz);
  const parts = [city, state].filter(Boolean);
  if (parts.length) return [...new Set(parts)].join(', ');
  return country || biz?.address || fallback;
};

/** For the location search box: matches city, state, country (and an address if one is still sent) */
export const businessAreaMatches = (biz, text) => {
  const q = (text || '').trim().toLowerCase();
  if (!q) return true;
  const { city, state, country } = businessArea(biz);
  return [city, state, country, biz?.address].some((field) => (field || '').toLowerCase().includes(q));
};
