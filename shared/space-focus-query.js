/** An exact opt-in query; do not infer a Space from arbitrary words or URLs. */
function normalizedName(name) {
    if (typeof name !== 'string' || name.length > 1024 || /[\x00-\x1f\x7f]/.test(name)) return null;
    return name.trim().normalize('NFC').toLocaleLowerCase() || null;
}
export function focusSpaceName(query) {
    if (typeof query !== 'string' || query.length > 1100 || /[\x00-\x1f\x7f]/.test(query)) return null;
    const name = /^focus on (.+)$/i.exec(query.trim())?.[1].trim();
    return normalizedName(name) === null ? null : name;
}
/** Name uniqueness is proven only over the supplied authoritative snapshot. */
export function namedFocusMatches(spaces, name) {
    const wanted = normalizedName(name);
    if (wanted === null || !Array.isArray(spaces)) return [];
    return spaces.filter(space => normalizedName(space?.name) === wanted);
}
