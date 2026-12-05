/** An exact opt-in query; do not infer a Space from arbitrary words or URLs. */
export const FOCUS_SPACE_PREFIX = 'Focus on ';
export const namedFocusTitle = name => FOCUS_SPACE_PREFIX + name;
export function namedFocusReferenceEntry() {
    return { query: namedFocusTitle('[Space name]'), title: 'Focus on an exact named Space',
        note: 'Use a unique full name. If more than one Space matches, choose an exact other destination in the filtered picker when available.' };
}
function normalizedName(name) {
    if (typeof name !== 'string' || name.length > 1024 || /[\x00-\x1f\x7f]/.test(name)) return null;
    return name.trim().normalize('NFC').toLocaleLowerCase() || null;
}
export function focusSpaceName(query) {
    if (typeof query !== 'string' || query.length > 1100 || /[\x00-\x1f\x7f]/.test(query)) return null;
    const trimmed = query.trim();
    if (!trimmed.toLowerCase().startsWith(FOCUS_SPACE_PREFIX.toLowerCase())) return null;
    const name = trimmed.slice(FOCUS_SPACE_PREFIX.length).trim();
    return normalizedName(name) === null ? null : name;
}
/** Name uniqueness is proven only over the supplied authoritative snapshot. */
export function namedFocusMatches(spaces, name) {
    const wanted = normalizedName(name);
    if (wanted === null || !Array.isArray(spaces)) return [];
    return spaces.filter(space => normalizedName(space?.name) === wanted);
}
