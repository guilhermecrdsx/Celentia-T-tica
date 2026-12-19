// Automatically discovers any custom champion portraits saved in src/assets/champions/
// without triggering 404 requests for champions that still use the default emblem.
const rawArtModules = import.meta.glob<string>(
  '/src/assets/champions/*.{png,jpg,jpeg,webp}',
  { eager: true, import: 'default' }
);

const CHAMPION_ART_MAP: Record<string, string> = {};

for (const [path, url] of Object.entries(rawArtModules)) {
  const filename = path.split('/').pop();
  if (!filename) continue;
  const id = filename.replace(/\.(png|jpg|jpeg|webp)$/i, '').toLowerCase();
  if (id) {
    CHAMPION_ART_MAP[id] = url;
  }
}

export function getChampionArtUrl(champId: string): string | null {
  return CHAMPION_ART_MAP[champId.toLowerCase()] ?? null;
}
