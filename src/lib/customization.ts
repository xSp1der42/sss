export type CustomizationSettings = {
  accentColor: string;
  accentColor2: string;
  accentGradient: boolean;
  buttonColor: string;
  buttonColor2: string;
  buttonGradient: boolean;
  buttonText: string;
  buttonTextAuto: boolean;
  neon: boolean;
  backgroundFrom: string;
  backgroundTo: string;
  backgroundBase: string;
  backgroundIntensity: number; // 0..100
  cardOpacity: number; // 30..100
  borderIntensity: number; // 0..30
  blur: number; // 0..24
  borderRadius: number; // 8..32
  animations: boolean;
  compact: boolean;
};

export const DEFAULT_CUSTOMIZATION: CustomizationSettings = {
  accentColor: "#f4f3ef",
  accentColor2: "#a1a1aa",
  accentGradient: false,
  buttonColor: "#f4f3ef",
  buttonColor2: "#a1a1aa",
  buttonGradient: false,
  buttonText: "#070709",
  buttonTextAuto: true,
  neon: false,
  backgroundFrom: "#c9c9cf",
  backgroundTo: "#4b4b55",
  backgroundBase: "#060607",
  backgroundIntensity: 100,
  cardOpacity: 85,
  borderIntensity: 8,
  blur: 12,
  borderRadius: 20,
  animations: true,
  compact: false,
};

export type AccentPreset = {
  name: string;
  from: string;
  to: string;
  gradient: boolean;
};

export const ACCENT_PRESETS: AccentPreset[] = [
  { name: "Графит", from: "#f4f3ef", to: "#a1a1aa", gradient: false },
  { name: "Изумруд", from: "#56d364", to: "#22c55e", gradient: true },
  { name: "Океан", from: "#60a5fa", to: "#818cf8", gradient: true },
  { name: "Аметист", from: "#c084fc", to: "#f472b6", gradient: true },
  { name: "Закат", from: "#fbbf24", to: "#fb7185", gradient: true },
  { name: "Иней", from: "#e5e7eb", to: "#94a3b8", gradient: true },
];

export type BackgroundPreset = {
  name: string;
  from: string;
  to: string;
  base: string;
};

export const BACKGROUND_PRESETS: BackgroundPreset[] = [
  { name: "Нейтраль", from: "#c9c9cf", to: "#4b4b55", base: "#060607" },
  { name: "Аврора", from: "#1df76e", to: "#ff2d55", base: "#050607" },
  { name: "Океан", from: "#38bdf8", to: "#6366f1", base: "#05070c" },
  { name: "Закат", from: "#fb923c", to: "#e11d48", base: "#0b0507" },
  { name: "Лаванда", from: "#a78bfa", to: "#ec4899", base: "#08060c" },
  { name: "Графит", from: "#94a3b8", to: "#1e293b", base: "#050607" },
];

const STORAGE_KEY = "hol:customization:v1";

export function readCustomization(): CustomizationSettings {
  if (typeof window === "undefined") return DEFAULT_CUSTOMIZATION;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_CUSTOMIZATION;
    const parsed = JSON.parse(raw) as Partial<CustomizationSettings>;
    return { ...DEFAULT_CUSTOMIZATION, ...parsed };
  } catch {
    return DEFAULT_CUSTOMIZATION;
  }
}

export function writeCustomization(settings: CustomizationSettings) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    /* ignore */
  }
}

export function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const raw = String(hex).replace("#", "").trim();
  const full =
    raw.length === 3
      ? raw
          .split("")
          .map((c) => c + c)
          .join("")
      : raw.padEnd(6, "0").slice(0, 6);
  const value = Number.parseInt(full, 16);
  if (Number.isNaN(value)) return { r: 0, g: 0, b: 0 };
  return {
    r: (value >> 16) & 255,
    g: (value >> 8) & 255,
    b: value & 255,
  };
}

export function hexToRgba(hex: string, alpha: number): string {
  const { r, g, b } = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function luminance(hex: string): number {
  const { r, g, b } = hexToRgb(hex);
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
}

export function btnTextFor(hex: string): string {
  return luminance(hex) > 0.55 ? "#070709" : "#ffffff";
}

function btnTextForGradient(from: string, to: string): string {
  const { r: r1, g: g1, b: b1 } = hexToRgb(from);
  const { r: r2, g: g2, b: b2 } = hexToRgb(to);
  const average = (0.2126 * (r1 + r2) + 0.7152 * (g1 + g2) + 0.0722 * (b1 + b2)) / 2 / 255;
  return average > 0.55 ? "#070709" : "#ffffff";
}

export function accentGradientCss(settings: CustomizationSettings): string {
  if (!settings.accentGradient) return settings.accentColor;
  return `linear-gradient(135deg, ${settings.accentColor} 0%, ${settings.accentColor2} 100%)`;
}

export function buttonGradientCss(settings: CustomizationSettings): string {
  if (!settings.buttonGradient) return settings.buttonColor;
  return `linear-gradient(135deg, ${settings.buttonColor} 0%, ${settings.buttonColor2} 100%)`;
}

export function resolvedButtonText(settings: CustomizationSettings): string {
  if (!settings.buttonTextAuto) return settings.buttonText;
  return settings.buttonGradient
    ? btnTextForGradient(settings.buttonColor, settings.buttonColor2)
    : btnTextFor(settings.buttonColor);
}

export function backgroundPreviewCss(settings: CustomizationSettings): string {
  const strength = Math.max(0, Math.min(100, settings.backgroundIntensity)) / 100;
  const from = hexToRgba(settings.backgroundFrom, 0.34 * strength);
  const to = hexToRgba(settings.backgroundTo, 0.28 * strength);
  return [
    `radial-gradient(90% 100% at 10% 14%, ${from}, transparent 72%)`,
    `radial-gradient(80% 90% at 62% 20%, ${to}, transparent 70%)`,
    `radial-gradient(90% 90% at 88% 12%, ${from}, transparent 70%)`,
    `radial-gradient(100% 90% at 26% 86%, ${to}, transparent 74%)`,
    settings.backgroundBase,
  ].join(", ");
}

export function applyCustomization(settings: CustomizationSettings) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  const accent = settings.accentColor;
  const accent2 = settings.accentColor2;
  const accentRgb = hexToRgb(accent);

  root.style.setProperty("--theme-accent", accent);
  root.style.setProperty("--theme-accent-rgb", `${accentRgb.r} ${accentRgb.g} ${accentRgb.b}`);
  root.style.setProperty("--theme-accent-2", accent2);
  root.style.setProperty("--theme-accent-gradient", accentGradientCss(settings));
  root.style.setProperty(
    "--theme-accent-gradient-image",
    settings.accentGradient
      ? `linear-gradient(135deg, ${accent} 0%, ${accent2} 100%)`
      : "none",
  );
  root.style.setProperty("--theme-accent-soft", hexToRgba(accent, 0.22));
  root.style.setProperty("--theme-accent-border", hexToRgba(accent, 0.42));
  root.style.setProperty(
    "--theme-glow",
    settings.neon ? hexToRgba(accent, 0.55) : "transparent",
  );

  const buttonText = resolvedButtonText(settings);
  root.style.setProperty("--button-color", settings.buttonColor);
  root.style.setProperty("--button-color-2", settings.buttonColor2);
  root.style.setProperty("--button-gradient", buttonGradientCss(settings));
  root.style.setProperty(
    "--button-gradient-image",
    settings.buttonGradient
      ? `linear-gradient(135deg, ${settings.buttonColor} 0%, ${settings.buttonColor2} 100%)`
      : "none",
  );
  root.style.setProperty("--button-text", buttonText);
  root.style.setProperty("--button-border", hexToRgba(settings.buttonColor, 0.45));
  root.style.setProperty(
    "--button-glow",
    settings.neon ? hexToRgba(settings.buttonColor, 0.55) : "transparent",
  );
  // Kept for backwards compatibility with any component still reading it.
  root.style.setProperty("--theme-btn-text", buttonText);

  root.style.setProperty("--bg-from", settings.backgroundFrom);
  root.style.setProperty("--bg-to", settings.backgroundTo);
  root.style.setProperty("--bg-base", settings.backgroundBase);
  root.style.setProperty("--bg-from-soft", hexToRgba(settings.backgroundFrom, 0.34));
  root.style.setProperty("--bg-to-soft", hexToRgba(settings.backgroundTo, 0.28));
  root.style.setProperty("--app-bg-opacity", String(settings.backgroundIntensity / 100));

  root.style.setProperty("--card-opacity", String(settings.cardOpacity / 100));
  root.style.setProperty("--border-intensity", String(settings.borderIntensity / 100));
  root.style.setProperty("--ui-blur", `${settings.blur}px`);
  root.style.setProperty("--ui-radius", `${settings.borderRadius}px`);
  root.dataset.neon = settings.neon ? "on" : "off";
  root.dataset.compact = settings.compact ? "on" : "off";
  root.dataset.motion = settings.animations ? "on" : "off";
}
