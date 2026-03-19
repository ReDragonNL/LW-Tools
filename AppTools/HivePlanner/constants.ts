export const COLORS = [
  '#ef4444', '#b91c1c', // Red
  '#f97316', '#c2410c', // Orange
  '#eab308', '#a16207', // Yellow
  '#84cc16', '#4d7c0f', // Lime
  '#22c55e', '#15803d', // Green
  '#14b8a6', '#0f766e', // Teal
  '#06b6d4', '#0e7490', // Cyan
  '#3b82f6', '#1d4ed8', // Blue
  '#6366f1', '#4338ca', // Indigo
  '#a855f7', '#7e22ce', // Purple
  '#ec4899', '#be185d', // Pink
  '#64748b', '#334155', // Slate
];

export const INITIAL_GRID_CONFIG = {
  cols: 100,
  rows: 100,
  cellSize: 32,
};

// Defines the internal zoom value that corresponds to "100%" in the UI.
// 0.35 matches the previous mobile view which the user preferred as the baseline.
export const BASE_ZOOM_LEVEL = 0.35;

export const CUSTOM_TEMPLATES = [
  { name: 'City', w: 7, h: 7, aw: 15, ah: 15 },
  { name: 'Stronghold', w: 5, h: 5, aw: 13, ah: 13 },
  { name: 'Bank Stronghold', w: 7, h: 7, aw: 15, ah: 15 },
  { name: 'Trade Post', w: 5, h: 5, aw: 17, ah: 17 },
  { name: 'Capitol', w: 21, h: 21, aw: 100, ah: 100 },
  { name: 'Outpost', w: 7, h: 7, aw: 50, ah: 50 },
];
