// The cabinet's look. Bone enamel is the machine as built; the other two only change its own colours, in
// `src/styles/skins.css`. Where a visitor's choice lives is `dc:skin`, a key of its own, so the saved state keeps its shape.

export const SKINS = [
  { id: 'bone', label: 'Bone' },
  { id: 'night', label: 'Night' },
  { id: 'arcade', label: 'Arcade' },
] as const;

export type SkinId = (typeof SKINS)[number]['id'];
export const DEFAULT_SKIN: SkinId = 'bone';
export const SKIN_KEY = 'dc:skin';

/** What to wear for whatever the device saved. Anything that is not a known skin is the default. */
export function skinFrom(raw: unknown): SkinId {
  return SKINS.find((s) => s.id === raw)?.id ?? DEFAULT_SKIN;
}
