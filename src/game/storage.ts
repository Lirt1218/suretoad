import { SaveSlotData } from './types';

const STORAGE_KEY = 'emberblade_saves_v1';
const SETTINGS_KEY = 'emberblade_settings_v1';
const ACTIVE_SLOT_KEY = 'emberblade_active_slot_v1';

export interface GameSettings {
  muted: boolean;
  volume: number;
}

export function createEmptySave(slotId: number): SaveSlotData {
  return {
    slotId,
    updatedAt: Date.now(),
    unlockedStage: 0,
    clearedStages: [],
    coins: 40,
    ownedItems: ['w_iron_blade', 'a_travel_cloak', 'r_brass_compass'],
    equipped: {
      weapon: 'w_iron_blade',
      armor: 'a_travel_cloak',
      relic: 'r_brass_compass',
    },
    bestTimes: {},
    bestScores: {},
    totalDefeated: 0,
    potions: 3,
    maxFlasks: 3,
    heartContainers: 0,
    hasBoomerang: false,
    hasBombs: false,
    bombs: 0,
    maxBombs: 10,
    marioPower: 'normal',
  };
}

export function loadAllSaves(): (SaveSlotData | null)[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [null, null, null];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [null, null, null];
    return [0, 1, 2].map((i) => (parsed[i] ? (parsed[i] as SaveSlotData) : null));
  } catch {
    return [null, null, null];
  }
}

export function saveSlot(data: SaveSlotData): void {
  const saves = loadAllSaves();
  saves[data.slotId] = { ...data, updatedAt: Date.now() };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(saves));
    localStorage.setItem(ACTIVE_SLOT_KEY, String(data.slotId));
  } catch {
    // Ignore storage quota errors
  }
}

export function deleteSlot(slotId: number): void {
  const saves = loadAllSaves();
  saves[slotId] = null;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(saves));
  } catch {
    // Ignore
  }
}

export function getActiveSlotId(): number {
  try {
    const raw = localStorage.getItem(ACTIVE_SLOT_KEY);
    const id = raw ? parseInt(raw, 10) : 0;
    return id >= 0 && id <= 2 ? id : 0;
  } catch {
    return 0;
  }
}

export function loadOrCreateActiveSave(): SaveSlotData {
  const slotId = getActiveSlotId();
  const saves = loadAllSaves();
  if (saves[slotId]) return saves[slotId]!;
  const fresh = createEmptySave(slotId);
  saveSlot(fresh);
  return fresh;
}

export function loadSettings(): GameSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { muted: false, volume: 0.7 };
    const parsed = JSON.parse(raw);
    return {
      muted: Boolean(parsed.muted),
      volume: typeof parsed.volume === 'number' ? parsed.volume : 0.7,
    };
  } catch {
    return { muted: false, volume: 0.7 };
  }
}

export function saveSettings(settings: GameSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore
  }
}

export function formatTime(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}
