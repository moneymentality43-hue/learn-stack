import { db, type ReaderSettings } from "@/lib/db";
import type { PublicUser } from "@/lib/auth-service";

export const CACHED_USER_STORAGE_KEY = "scrollnovel_cached_user_v1";

export const DEFAULT_READER_SETTINGS: ReaderSettings = {
  id: "default",
  theme: "parchment",
  fontFamily: "literata",
  enableClosingQA: false,
  lastTab: "home",
  lastSyncAt: null,
};

export const FONT_FAMILY_CSS_MAP: Record<
  ReaderSettings["fontFamily"],
  string
> = {
  literata: "var(--font-literata), Georgia, serif",
  merriweather: "var(--font-merriweather), Georgia, serif",
  inter: "var(--font-inter), system-ui, sans-serif",
  atkinson: "var(--font-atkinson), system-ui, sans-serif",
};

export function applyReaderSettingsToDOM(settings: ReaderSettings): void {
  if (typeof document === "undefined") return;

  const root = document.documentElement;
  if (settings.theme === "system") {
    root.removeAttribute("data-theme");
  } else {
    root.setAttribute("data-theme", settings.theme);
  }

  document.body.style.fontFamily = FONT_FAMILY_CSS_MAP[settings.fontFamily];
}

export async function loadOrCreateReaderSettings(): Promise<ReaderSettings> {
  const existing = await db.settings.get("default");
  if (existing) {
    return existing;
  }
  await db.settings.put(DEFAULT_READER_SETTINGS);
  return DEFAULT_READER_SETTINGS;
}

export async function saveReaderSettings(
  partial: Partial<Omit<ReaderSettings, "id">>
): Promise<ReaderSettings> {
  const current = await loadOrCreateReaderSettings();
  const updated: ReaderSettings = {
    ...current,
    ...partial,
    id: "default",
  };
  await db.settings.put(updated);
  applyReaderSettingsToDOM(updated);
  return updated;
}

export function readCachedUser(): PublicUser | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(CACHED_USER_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PublicUser>;
    if (
      typeof parsed.id === "string" &&
      typeof parsed.username === "string"
    ) {
      return {
        id: parsed.id,
        username: parsed.username,
        email: typeof parsed.email === "string" ? parsed.email : null,
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function writeCachedUser(user: PublicUser | null): void {
  if (typeof window === "undefined") return;
  try {
    if (!user) {
      window.localStorage.removeItem(CACHED_USER_STORAGE_KEY);
    } else {
      window.localStorage.setItem(CACHED_USER_STORAGE_KEY, JSON.stringify(user));
    }
  } catch {
    // Ignore storage quota errors
  }
}

export async function clearLocalUserWorkspace(): Promise<void> {
  writeCachedUser(null);
  await Promise.all([
    db.paths.clear(),
    db.conceptNodes.clear(),
    db.episodes.clear(),
    db.outbox.clear(),
  ]);
  await saveReaderSettings({ lastSyncAt: null });
}

/**
 * Pure helper for scroll-direction nav/header auto-hiding with deliberate
 * upward threshold (default 36px) so touch lift-off or minor momentum settle
 * never pops bars open accidentally.
 */
export function computeNextNavVisibility(params: {
  previousScrollY: number;
  currentScrollY: number;
  currentlyVisible: boolean;
  maxScrollY?: number;
  hideThresholdPx?: number;
  showThresholdPx?: number;
}): boolean {
  const {
    previousScrollY,
    currentScrollY,
    currentlyVisible,
    maxScrollY,
    hideThresholdPx = 14,
    showThresholdPx = 36,
  } = params;

  if (currentScrollY <= 24) {
    return true;
  }

  // Ignore elastic rubber-band settle at the bottom edge of the document
  if (
    typeof maxScrollY === "number" &&
    maxScrollY > 40 &&
    currentScrollY >= maxScrollY - 12
  ) {
    return currentlyVisible;
  }

  const delta = currentScrollY - previousScrollY;
  if (delta >= hideThresholdPx) {
    return false;
  }
  if (delta <= -showThresholdPx) {
    return true;
  }
  return currentlyVisible;
}