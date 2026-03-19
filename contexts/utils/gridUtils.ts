
import { MapElement } from '../../types/types';

/**
 * Checks if a specific region is occupied by any existing element.
 * excludeIds: optional array of IDs to ignore in the check (useful for multi-drag).
 */
export const isOccupied = (
  x: number,
  y: number,
  w: number,
  h: number,
  elements: MapElement[],
  excludeIds?: string | string[]
): boolean => {
  const excludeArray = Array.isArray(excludeIds) ? excludeIds : excludeIds ? [excludeIds] : [];
  
  for (const el of elements) {
    if (excludeArray.includes(el.id)) continue;
    
    // Standard AABB collision check
    if (
      x < el.x + el.width &&
      x + w > el.x &&
      y < el.y + el.height &&
      y + h > el.y
    ) {
      return true;
    }
  }
  return false;
};

/**
 * Finds which element is at a specific grid coordinate.
 */
export const getElementAt = (
  x: number,
  y: number,
  elements: MapElement[]
): MapElement | undefined => {
  return elements.find(
    (el) => x >= el.x && x < el.x + el.width && y >= el.y && y < el.y + el.height
  );
};

/**
 * Generates a unique ID.
 */
export const generateId = () => Math.random().toString(36).substr(2, 9);
