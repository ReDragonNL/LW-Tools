
import React from 'react';

// Updated AppMode to include 'ds-manager', 'cs-manager', and 'control-panel'
export type AppMode = 'landing' | 'hive-planner' | 'data-hub' | 'data-extractor' | 'ds-manager' | 'cs-manager' | 'control-panel';

export type Tool = 'brush' | 'custom' | 'select' | 'eraser' | 'measure' | 'hand';

export type UserRole = 'Admin' | 'Supervisor' | 'Leader' | 'Normal User';

export interface User {
  name: string;
  role: UserRole;
  created?: string;
  loginCount?: number;
  lastLogin?: string;
  allowedServer?: string;
  allowedAlliance?: string;
}

export interface LogEntry {
  id: string;
  message: string;
  timestamp: string;
  source?: 'cloud' | 'local';
}

export interface AdminMessage {
  id: string;
  from: string;
  alliance?: string;
  server?: string;
  subject?: string;
  message: string;
  timestamp: string;
  read: boolean;
  source?: 'cloud' | 'local';
}

export interface MapElement {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  color: string;
  image?: string; // Base64 or URL
  label?: string; // Per-element label (used primarily for images)
  locked?: boolean; // Prevents selection/dragging
  contaminatedArea?: {
    width: number;
    height: number;
  };
  showContaminatedArea?: boolean;
  contaminatedAreaOpacity?: number; // Opacity level 0.1 to 1.0
}

export interface Asset {
  id: string;
  data: string;
  name: string;
}

export interface ColorGroup {
  color: string;
  label: string;
  count?: number; // Optional count for palette display
}

export interface GridDimensions {
  cols: number;
  rows: number;
  cellSize: number;
}

export interface PlayerData {
  id: string; // Unique identifier for stable React keys
  rank: string;
  name: string;
  alliance: string;
  power: number;
  originalPower?: number; // Base power for non-destructive growth calc
  server: string;
  lastUpdated?: string; // ISO date string
}

export type DataRow = Record<string, string | number>;

export interface HivePlannerActions {
    onUndo: () => void;
    onRedo: () => void;
    canUndo: boolean;
    canRedo: boolean;
    onExport?: () => void;
}

// Added interface for common tool props
export interface ToolProps {
  navigateTo: (mode: AppMode) => void;
  setHivePlannerActions?: React.Dispatch<React.SetStateAction<HivePlannerActions>>;
  isSidebarOpen?: boolean;
  setIsSidebarOpen?: React.Dispatch<React.SetStateAction<boolean>>;
}

// Added missing types for Desert Storm Manager to resolve import errors in DSManagerTool
export type DSTag = 'Team A' | 'Sub A' | 'Team B' | 'Sub B' | null;

export interface DSMember {
  id: string;
  rank?: number;
  name: string;
  thp: number;
  sq1: number;
  sq2: number;
  sq3: number;
  tag: DSTag;
  assignments: {
    r1: string | null;
    r2: string | null;
  };
  server: string;
  alliance: string;
  participationCount: number; // New field
}

export interface DSBuilding {
  id: string;
  name: string;
  type: string;
  label: string;
  round: number;
}
