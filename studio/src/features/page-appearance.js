export const PAGE_EMOJIS = [
  ['📄', 'Document'],
  ['📓', 'Notebook'],
  ['📚', 'Books'],
  ['💡', 'Idea'],
  ['✨', 'Sparkles'],
  ['🚀', 'Rocket'],
  ['🧠', 'Brain'],
  ['🗂️', 'Files'],
  ['💻', 'Code'],
  ['🛠️', 'Tools'],
  ['🎯', 'Target'],
  ['✅', 'Check'],
  ['📈', 'Growth'],
  ['💰', 'Money'],
  ['💎', 'Crypto'],
  ['🌐', 'Web'],
  ['☕', 'Coffee'],
  ['🎮', 'Games'],
  ['🎨', 'Design'],
  ['🎵', 'Music'],
  ['📷', 'Photo'],
  ['🎥', 'Video'],
  ['🏠', 'Home'],
  ['🌿', 'Nature'],
  ['🏔️', 'Mountain'],
  ['🌊', 'Ocean'],
  ['🌙', 'Moon'],
  ['☀️', 'Sun'],
  ['✈️', 'Travel'],
  ['🚆', 'Train'],
  ['🗺️', 'Map'],
  ['🍴', 'Food'],
  ['💪', 'Fitness'],
  ['❤️', 'Heart'],
  ['⭐', 'Star'],
  ['🔥', 'Fire'],
];
export const PAGE_ICONS = [
  'file-text',
  'folder',
  'book-open',
  'lightbulb',
  'sparkles',
  'rocket',
  'code',
  'terminal',
  'chart-line',
  'wallet',
  'globe',
  'coffee',
  'gamepad-2',
  'palette',
  'plane',
  'heart',
  'star',
  'target',
  'camera',
  'calendar',
];
export const PAGE_COVERS = {
  circuit: ['Circuit', '#142338', '#145d72', '#7dd3fc', 'code|software|build|tech|coding|web|ai'],
  market: ['Market', '#132f2c', '#286753', '#a7f3d0', 'finance|stock|invest|market|trading|money|crypto'],
  orbit: ['Orbit', '#211d39', '#604979', '#edccfb', 'crypto|space|game|design|idea'],
  dawn: ['Dawn', '#403c65', '#cf7b73', '#ffd5aa', 'travel|life|health|journal|personal'],
  hills: ['Hills', '#24465a', '#7e9479', '#e1efb6', 'travel|nature|health|life'],
  roast: ['Roast', '#422831', '#985e49', '#ffd3a7', 'food|coffee|espresso|recipe'],
};
const id = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export function validPageAppearance(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const { icon, cover, createdAt } = value;
  if (Object.keys(value).some(key => !['icon', 'cover', 'createdAt'].includes(key))) return false;
  if (createdAt !== undefined && (!Number.isSafeInteger(createdAt) || createdAt < 0 || createdAt > 4102444800000)) return false;
  if (
    icon != null &&
    !(
      (icon.type === 'emoji' &&
        typeof icon.value === 'string' &&
        /^[\p{Extended_Pictographic}\p{Regional_Indicator}\p{Emoji_Modifier}\u200d\ufe0f\u20e30-9#*]{1,12}$/u.test(icon.value) &&
        /[^\d#*]/u.test(icon.value)) ||
      (icon.type === 'symbol' && PAGE_ICONS.includes(icon.value)) ||
      (icon.type === 'upload' && typeof icon.value === 'string' && id.test(icon.value))
    )
  )
    return false;
  if (
    cover != null &&
    !(
      (cover.type === 'gallery' && typeof cover.value === 'string' && Object.hasOwn(PAGE_COVERS, cover.value)) ||
      (cover.type === 'upload' && typeof cover.value === 'string' && id.test(cover.value))
    )
  )
    return false;
  return true;
}

export const appearanceOf = row => {
  const appearance = row?.doc?.studio ?? row?.appearance;
  return validPageAppearance(appearance) ? appearance : {};
};

export function pageSidebarOrder(a, b) {
  return (appearanceOf(b).createdAt || 0) - (appearanceOf(a).createdAt || 0) || Number(b.pinned) - Number(a.pinned) || a.title.localeCompare(b.title);
}

export function suggestedCover(title, current, random = Math.random) {
  const words = title.toLowerCase().split(/[^a-z0-9]+/);
  const matches = Object.keys(PAGE_COVERS).filter(key => PAGE_COVERS[key][4].split('|').some(word => words.some(token => token.startsWith(word))));
  const choices = matches.length ? matches : Object.keys(PAGE_COVERS);
  const alternatives = choices.filter(key => key !== current);
  const pool = alternatives.length ? alternatives : choices;
  return pool[Math.floor(random() * pool.length)];
}
