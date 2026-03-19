
import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import { MapElement, Tool, GridDimensions, ColorGroup } from '../../types/types';
import { isOccupied, getElementAt, generateId } from '../../contexts/utils/gridUtils';
import { BASE_ZOOM_LEVEL } from './constants';
import { sounds } from '../../utils/sounds';

interface GridEditorProps {
  currentTool: Tool;
  currentColor: string;
  elements: MapElement[];
  setElements: (newElements: MapElement[] | ((prev: MapElement[]) => MapElement[]), skipHistory?: boolean) => void;
  commitToHistory: (currentElements: MapElement[]) => void;
  customWidth: number;
  customHeight: number;
  customAreaWidth?: number;
  customAreaHeight?: number;
  customLabel?: string;
  showContaminatedAreas?: boolean; // Kept in prop definition for compatibility but ignored in favor of element property
  colorGroups: ColorGroup[];
  gridConfig: GridDimensions;
  zoom: number;
  setZoom: React.Dispatch<React.SetStateAction<number>>;
  selectedElementIds: string[];
  setSelectedElementIds: React.Dispatch<React.SetStateAction<string[]>>;
  onDoubleClickElement: (id: string) => void;
  onDeleteSelected: () => void;
  placingElements: MapElement[] | null;
  onCommitPlacing: (elements: MapElement[]) => void;
  onCancelPlacing: () => void;
  onExport: () => void;
  focusTrigger?: number;
}

const GridEditor: React.FC<GridEditorProps> = ({
  currentTool,
  currentColor,
  elements,
  setElements,
  commitToHistory,
  customWidth,
  customHeight,
  customAreaWidth,
  customAreaHeight,
  customLabel,
  colorGroups,
  gridConfig,
  zoom,
  setZoom,
  selectedElementIds,
  setSelectedElementIds,
  onDoubleClickElement,
  onDeleteSelected,
  placingElements,
  onCommitPlacing,
  onCancelPlacing,
  focusTrigger,
}) => {
  const [viewOffset, setViewOffset] = useState({ x: 0, y: 0 });
  const [isMouseDown, setIsMouseDown] = useState(false);
  const [draggedElementIds, setDraggedElementIds] = useState<string[]>([]);
  const [dragOffsets, setDragOffsets] = useState<{ [id: string]: { x: number; y: number } }>( {});
  const [mouseGridPos, setMouseGridPos] = useState({ x: -1, y: -1, pixelX: -1, pixelY: -1, rawX: 0, rawY: 0 });
  const [isPanning, setIsPanning] = useState(false);
  const [hasChangedDuringInteraction, setHasChangedDuringInteraction] = useState(false);
  
  const gestureStartDist = useRef<number | null>(null);
  const gestureStartZoom = useRef<number>(1);
  const gestureStartWorldCenter = useRef<{ x: number, y: number } | null>(null);
  const isGestureActive = useRef(false);
  const hasEverBeenMultiTouch = useRef(false);
  const lastMousePosRef = useRef<{ x: number, y: number } | null>(null);
  const lastClientPosRef = useRef<{ x: number, y: number } | null>(null);

  // Refs for stable event handling without re-binding listeners
  const zoomRef = useRef(zoom);
  const viewOffsetRef = useRef(viewOffset);

  // Long press for panning in select mode
  const longPressTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dragStartPixelPosRef = useRef<{ x: number, y: number } | null>(null);

  useEffect(() => { zoomRef.current = zoom; }, [zoom]);
  useEffect(() => { viewOffsetRef.current = viewOffset; }, [viewOffset]);

  const [measureA, setMeasureA] = useState<{ x: number, y: number } | null>(null);
  const [measureB, setMeasureB] = useState<{ x: number, y: number } | null>(null);
  const [isMeasuring, setIsMeasuring] = useState(false);

  const elementsRef = useRef(elements);
  elementsRef.current = elements;

  const [selectionStart, setSelectionStart] = useState<{ x: number; y: number } | null>(null);
  const [selectionEnd, setSelectionEnd] = useState<{ x: number; y: number } | null>(null);

  const containerRef = useRef<HTMLDivElement>(null);
  const effectiveCellSize = useMemo(() => gridConfig.cellSize * zoom, [gridConfig.cellSize, zoom]);

  useEffect(() => {
    if (currentTool !== 'measure') {
      setMeasureA(null);
      setMeasureB(null);
      setIsMeasuring(false);
    }
  }, [currentTool]);

  const clampOffset = useCallback((offset: { x: number; y: number }, newZoom: number) => {
    if (!containerRef.current) return offset;
    const { width, height } = containerRef.current.getBoundingClientRect();
    const mapW = gridConfig.cols * gridConfig.cellSize * newZoom;
    const mapH = gridConfig.rows * gridConfig.cellSize * newZoom;
    
    let nx = offset.x;
    let ny = offset.y;

    if (mapW > width) {
      nx = Math.max(width - mapW, Math.min(0, nx));
    } else {
      nx = (width - mapW) / 2; // Center horizontally
    }

    if (mapH > height) {
      ny = Math.max(height - mapH, Math.min(0, ny));
    } else {
      ny = (height - mapH) / 2; // Center vertically
    }

    return { x: nx, y: ny };
  }, [gridConfig.cols, gridConfig.rows, gridConfig.cellSize]);

  const fitToView = useCallback(() => {
    if (elements.length === 0 || !containerRef.current) return;
    const { width: vW, height: vH } = containerRef.current.getBoundingClientRect();
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    elements.forEach(el => {
      minX = Math.min(minX, el.x); minY = Math.min(minY, el.y);
      maxX = Math.max(maxX, el.x + el.width); maxY = Math.max(maxY, el.y + el.height);
    });
    const bW = (maxX - minX) * gridConfig.cellSize, bH = (maxY - minY) * gridConfig.cellSize;
    const padding = 0.85;
    
    let nextZoom = Math.min((vW * padding) / bW, (vH * padding) / bH);
    nextZoom = Math.max(0.001, Math.min(nextZoom, BASE_ZOOM_LEVEL));
    
    const contentX = minX * gridConfig.cellSize * nextZoom;
    const contentY = minY * gridConfig.cellSize * nextZoom;
    const contentW = bW * nextZoom;
    const contentH = bH * nextZoom;

    let targetX = (vW - contentW) / 2 - contentX;
    let targetY = (vH - contentH) / 2 - contentY;

    const finalOffset = clampOffset({ x: targetX, y: targetY }, nextZoom);

    setZoom(nextZoom);
    setViewOffset(finalOffset);
  }, [elements, gridConfig.cellSize, clampOffset, setZoom]);

  useEffect(() => {
    if (focusTrigger && focusTrigger > 0) {
      fitToView();
    }
  }, [focusTrigger, fitToView]);

  const handleBackgroundDoubleClick = useCallback(() => {
    if (currentTool === 'select' || currentTool === 'hand') fitToView();
  }, [currentTool, fitToView]);

  const getGridCoords = useCallback((e: React.MouseEvent | MouseEvent | Touch | React.Touch) => {
    if (!containerRef.current) return { x: 0, y: 0, rawX: 0, rawY: 0, pixelX: 0, pixelY: 0 };
    const rect = containerRef.current.getBoundingClientRect();
    const clientX = 'clientX' in e ? (e as React.MouseEvent).clientX : (e as Touch).clientX;
    const clientY = 'clientY' in e ? (e as React.MouseEvent).clientY : (e as Touch).clientY;
    
    const pixelX = clientX - rect.left;
    const pixelY = clientY - rect.top;

    const rawX = pixelX - viewOffset.x;
    const rawY = pixelY - viewOffset.y;
    
    return { 
        x: Math.floor(rawX / effectiveCellSize), 
        y: Math.floor(rawY / effectiveCellSize), 
        rawX, 
        rawY,
        pixelX, 
        pixelY
    };
  }, [effectiveCellSize, viewOffset]);

  const addElement = useCallback((gx: number, gy: number, w: number, h: number) => {
    if (isGestureActive.current || hasEverBeenMultiTouch.current) return;
    if (gx < 0 || gy < 0 || gx + w > gridConfig.cols || gy + h > gridConfig.rows) return;
    
    const newElement: MapElement = { 
        id: generateId(), 
        x: gx, 
        y: gy, 
        width: w, 
        height: h, 
        color: currentColor,
        label: currentTool === 'custom' && customLabel ? customLabel : undefined,
    };

    if (currentTool === 'custom' && customAreaWidth && customAreaHeight && customAreaWidth > 0 && customAreaHeight > 0) {
        newElement.contaminatedArea = { width: customAreaWidth, height: customAreaHeight };
        newElement.showContaminatedArea = true;
        newElement.contaminatedAreaOpacity = 0.3;
    }

    setHasChangedDuringInteraction(true);
    setElements((prev) => {
      if (isOccupied(gx, gy, w, h, prev)) return prev;
      return [...prev, newElement];
    });
  }, [currentColor, gridConfig, setElements, currentTool, customAreaWidth, customAreaHeight, customLabel]);

  const handleStart = (e: React.MouseEvent | React.TouchEvent) => {
    const isTouch = 'touches' in e;
    if (isTouch && e.touches.length >= 2) {
      isGestureActive.current = true; hasEverBeenMultiTouch.current = true; setIsMouseDown(false); setIsPanning(true);
      setSelectionStart(null); setSelectionEnd(null);
      const t1 = e.touches[0], t2 = e.touches[1];
      const dist = Math.hypot(t1.clientX - t2.clientX, t1.clientY - t2.clientY);
      const center = { x: (t1.clientX + t2.clientX) / 2, y: (t1.clientY + t2.clientY) / 2 };
      if (containerRef.current) {
        const rect = containerRef.current.getBoundingClientRect();
        gestureStartDist.current = dist; gestureStartZoom.current = zoom;
        gestureStartWorldCenter.current = { x: (center.x - rect.left - viewOffset.x) / zoom, y: (center.y - rect.top - viewOffset.y) / zoom };
      }
      return;
    }

    const touch = isTouch ? e.touches[0] : (e as React.MouseEvent);
    const { x, y, rawX, rawY, pixelX, pixelY } = getGridCoords(touch);
    
    setMouseGridPos({ x, y, pixelX, pixelY, rawX, rawY });

    lastMousePosRef.current = { x: rawX, y: rawY };
    lastClientPosRef.current = { x: touch.clientX, y: touch.clientY };

    if (placingElements) {
      const translated = placingElements.map(el => ({ ...el, x: el.x + x, y: el.y + y }));
      if (!translated.some(el => isOccupied(el.x, el.y, el.width, el.height, elements))) onCommitPlacing(translated);
      return;
    }

    const mouseEvent = e as React.MouseEvent;
    const isShift = !isTouch && mouseEvent.shiftKey;
    const isMiddle = !isTouch && mouseEvent.button === 1;
    const clickedElement = getElementAt(x, y, elements);

    if (isMiddle || isShift || currentTool === 'hand') {
      setIsPanning(true);
      setIsMouseDown(true);
      return;
    }

    isGestureActive.current = false; hasEverBeenMultiTouch.current = false; setIsMouseDown(true); setHasChangedDuringInteraction(false);

    if (currentTool === 'measure') {
      if (!isMeasuring) { setMeasureA({ x, y }); setMeasureB({ x, y }); setIsMeasuring(true); }
      else { setMeasureB({ x, y }); setIsMeasuring(false); }
      return;
    }

    if (currentTool === 'brush') {
        const brushSize = 3;
        const gx = Math.max(0, Math.min(x - 1, gridConfig.cols - brushSize));
        const gy = Math.max(0, Math.min(y - 1, gridConfig.rows - brushSize));
        addElement(gx, gy, brushSize, brushSize);
    }
    else if (currentTool === 'custom') addElement(x, y, customWidth, customHeight);
    else if (currentTool === 'eraser') {
      if (clickedElement && selectedElementIds.includes(clickedElement.id)) onDeleteSelected();
      else if (clickedElement) { setHasChangedDuringInteraction(true); setElements(prev => prev.filter(el => el.id !== clickedElement.id)); }
    } else if (currentTool === 'select') {
      const isControlKey = !isTouch && (mouseEvent.ctrlKey || mouseEvent.metaKey);
      if (clickedElement) {
        if (clickedElement.locked) {
            if (!isControlKey) setSelectedElementIds([]);
            return;
        }

        if (isControlKey) {
          setSelectedElementIds(prev => prev.includes(clickedElement.id) ? prev.filter(id => id !== clickedElement.id) : [...prev, clickedElement.id]);
        } else {
          if (selectedElementIds.includes(clickedElement.id)) {
            const newOffsets: { [id: string]: { x: number; y: number } } = {};
            selectedElementIds.forEach(id => {
              const selEl = elements.find(e => e.id === id);
              if (selEl) newOffsets[id] = { x: x - selEl.x, y: y - selEl.y };
            });
            setDraggedElementIds(selectedElementIds); setDragOffsets(newOffsets);
          } else {
            setSelectedElementIds([clickedElement.id]); setDraggedElementIds([clickedElement.id]);
            setDragOffsets({ [clickedElement.id]: { x: x - clickedElement.x, y: y - clickedElement.y } });
          }
        }
      } else {
        // We delay clearing selection to determine if this is a pan or a click/drag
        // Only initialize start and end to enable marquee if movement occurs
        setSelectionStart({ x: rawX, y: rawY });
        setSelectionEnd({ x: rawX, y: rawY });

        // Logic for Long Press Pan (hold on empty space -> pan)
        dragStartPixelPosRef.current = { x: pixelX, y: pixelY };
        if (longPressTimerRef.current) clearTimeout(longPressTimerRef.current);
        longPressTimerRef.current = setTimeout(() => {
            setIsPanning(true);
            setSelectionStart(null);
            setSelectionEnd(null);
            longPressTimerRef.current = null;
        }, 500);
      }
    }
  };

  const handleMove = (e: React.MouseEvent | React.TouchEvent) => {
    const isTouch = 'touches' in e;
    if (isTouch && e.touches.length >= 2) {
      if (!isGestureActive.current) { isGestureActive.current = true; hasEverBeenMultiTouch.current = true; setIsMouseDown(false); }
      const t1 = e.touches[0], t2 = e.touches[1];
      const dist = Math.hypot(t1.clientX - t2.clientX, t1.clientY - t2.clientY);
      const center = { x: (t1.clientX + t2.clientX) / 2, y: (t1.clientY + t2.clientY) / 2 };
      if (gestureStartDist.current !== null && gestureStartWorldCenter.current !== null && dist > 0 && containerRef.current) {
        const scale = dist / gestureStartDist.current;
        const { width, height } = containerRef.current.getBoundingClientRect();
        const gridW = gridConfig.cols * gridConfig.cellSize;
        const gridH = gridConfig.rows * gridConfig.cellSize;
        const minZoomW = (width - 10) / gridW;
        const minZoomH = (height - 10) / gridH;
        const fitZoom = Math.min(minZoomW, minZoomH);
        const minZoom = Math.max(0.001, fitZoom);
        const newZoom = Math.min(Math.max(minZoom, gestureStartZoom.current * scale), 4);
        const rect = containerRef.current.getBoundingClientRect();
        const mx = center.x - rect.left, my = center.y - rect.top;
        const nextOffset = { x: mx - gestureStartWorldCenter.current.x * newZoom, y: my - gestureStartWorldCenter.current.y * newZoom };
        setViewOffset(clampOffset(nextOffset, newZoom)); setZoom(newZoom);
      }
      return;
    }

    const touch = isTouch ? e.touches[0] : (e as React.MouseEvent);
    const { x, y, rawX, rawY, pixelX, pixelY } = getGridCoords(touch);
    setMouseGridPos({ x, y, pixelX, pixelY, rawX, rawY });
    
    const clientX = touch.clientX;
    const clientY = touch.clientY;
    let deltaX = 0;
    let deltaY = 0;
    if (lastClientPosRef.current) {
        deltaX = clientX - lastClientPosRef.current.x;
        deltaY = clientY - lastClientPosRef.current.y;
    }
    lastClientPosRef.current = { x: clientX, y: clientY };
    lastMousePosRef.current = { x: rawX, y: rawY };

    // Check threshold to cancel long press if moving (treat as drag select)
    if (longPressTimerRef.current && dragStartPixelPosRef.current) {
        const dist = Math.hypot(pixelX - dragStartPixelPosRef.current.x, pixelY - dragStartPixelPosRef.current.y);
        if (dist > 10) {
            clearTimeout(longPressTimerRef.current);
            longPressTimerRef.current = null;
        }
    }

    if (isGestureActive.current || hasEverBeenMultiTouch.current) return;

    if (isPanning) {
      setViewOffset((prev) => clampOffset({ x: prev.x + deltaX, y: prev.y + deltaY }, zoom));
      return;
    }

    if (currentTool === 'measure' && isMeasuring) { setMeasureB({ x, y }); return; }
    if (!isMouseDown) return;

    if (currentTool === 'brush') {
        const brushSize = 3;
        const gx = Math.max(0, Math.min(x - 1, gridConfig.cols - brushSize));
        const gy = Math.max(0, Math.min(y - 1, gridConfig.rows - brushSize));
        addElement(gx, gy, brushSize, brushSize);
    }
    else if (currentTool === 'eraser') {
      const clicked = getElementAt(x, y, elements);
      if (clicked) { setHasChangedDuringInteraction(true); setElements(prev => prev.filter(el => el.id !== clicked.id)); }
    } else if (currentTool === 'select') {
      if (selectionStart) {
        setSelectionEnd({ x: rawX, y: rawY });
      } else if (draggedElementIds.length > 0) {
        const floatingX = rawX / effectiveCellSize, floatingY = rawY / effectiveCellSize;
        
        // Use ref for collision check to avoid side effect in updater
        const currentEls = elementsRef.current;
        let canMoveAll = true;
        const newPositions = draggedElementIds.map(id => {
            const target = currentEls.find(el => el.id === id);
            if (!target) return null;
            if (target.locked) return null; 
            const off = dragOffsets[id];
            const nx = Math.round(floatingX - off.x), ny = Math.round(floatingY - off.y);
            return { id, nx, ny, target };
        });

        for (const pos of newPositions) {
            if (!pos) continue;
            const { nx, ny, target } = pos;
            if (nx < 0 || ny < 0 || nx + target.width > gridConfig.cols || ny + target.height > gridConfig.rows) { canMoveAll = false; break; }
            if (isOccupied(nx, ny, target.width, target.height, currentEls, draggedElementIds)) { canMoveAll = false; break; }
        }

        if (canMoveAll) {
            setHasChangedDuringInteraction(true);
            setElements(prev => prev.map(el => {
              const move = newPositions.find(m => m?.id === el.id);
              return move ? { ...el, x: move.nx, y: move.ny } : el;
            }));
        }
      }
    }
  };

  const handleEnd = useCallback((e: MouseEvent | TouchEvent) => {
    if (longPressTimerRef.current) {
        clearTimeout(longPressTimerRef.current);
        longPressTimerRef.current = null;
    }

    if (isMouseDown && hasChangedDuringInteraction) commitToHistory(elementsRef.current);
    if (isMouseDown && currentTool === 'select' && selectionStart && lastMousePosRef.current) {
        const rawX = lastMousePosRef.current.x;
        const rawY = lastMousePosRef.current.y;
        const xmin = Math.min(selectionStart.x, rawX) / effectiveCellSize;
        const xmax = Math.max(selectionStart.x, rawX) / effectiveCellSize;
        const ymin = Math.min(selectionStart.y, rawY) / effectiveCellSize;
        const ymax = Math.max(selectionStart.y, rawY) / effectiveCellSize;
        
        const idsInRect = elementsRef.current.filter(el => {
          if (el.locked) return false;
          const elCenterX = el.x + el.width / 2, elCenterY = el.y + el.height / 2;
          return elCenterX >= xmin && elCenterX <= xmax && elCenterY >= ymin && elCenterY <= ymax;
        }).map(el => el.id);
        
        const isControlKey = (e as any).ctrlKey || (e as any).metaKey;
        // This is where implicit clearing happens if idsInRect is empty (simple click)
        setSelectedElementIds(prev => isControlKey ? Array.from(new Set([...prev, ...idsInRect])) : idsInRect);
    }
    const remainingTouches = 'touches' in e ? e.touches.length : 0;
    if (remainingTouches === 0) { isGestureActive.current = false; hasEverBeenMultiTouch.current = false; gestureStartDist.current = null; gestureStartWorldCenter.current = null; }
    setIsMouseDown(false); setIsPanning(false); setDraggedElementIds([]); setDragOffsets({}); setSelectionStart(null); setSelectionEnd(null); setHasChangedDuringInteraction(false);
    lastMousePosRef.current = null;
    lastClientPosRef.current = null;
  }, [isMouseDown, hasChangedDuringInteraction, commitToHistory, currentTool, selectionStart, effectiveCellSize, setSelectedElementIds]);

  const handleWheel = useCallback((e: WheelEvent) => {
    e.preventDefault();
    if (!containerRef.current) return;

    const currentZoom = zoomRef.current;
    const currentOffset = viewOffsetRef.current;
    const zoomFactor = 1.08; 
    const zoomDelta = e.deltaY < 0 ? zoomFactor : 1 / zoomFactor;
    
    const { width, height } = containerRef.current.getBoundingClientRect();
    const gridW = gridConfig.cols * gridConfig.cellSize;
    const gridH = gridConfig.rows * gridConfig.cellSize;
    const minZoomW = (width - 10) / gridW;
    const minZoomH = (height - 10) / gridH;
    const fitZoom = Math.min(minZoomW, minZoomH);
    const minZoom = Math.max(0.001, fitZoom);
    
    let newZoom = currentZoom * zoomDelta;
    newZoom = Math.min(Math.max(minZoom, newZoom), 4);

    const rect = containerRef.current.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    const worldX = (mx - currentOffset.x) / currentZoom;
    const worldY = (my - currentOffset.y) / currentZoom;
    const rawNewOffset = { x: mx - worldX * newZoom, y: my - worldY * newZoom };
    const finalOffset = clampOffset(rawNewOffset, newZoom);
    
    setViewOffset(finalOffset);
    setZoom(newZoom);
  }, [clampOffset, gridConfig, setZoom]); 

  useEffect(() => {
    const el = containerRef.current;
    if (el) el.addEventListener('wheel', handleWheel, { passive: false });
    window.addEventListener('mouseup', handleEnd);
    window.addEventListener('touchend', handleEnd as any);
    return () => {
      if (el) el.removeEventListener('wheel', handleWheel);
      window.removeEventListener('mouseup', handleEnd);
      window.removeEventListener('touchend', handleEnd as any);
    };
  }, [handleWheel, handleEnd]);

  const getSelectionBorderColor = (color: string) => {
      const c = color.toLowerCase();
      if (c === '#ffffff' || c === '#fff' || c === 'white' || c === 'rgb(255, 255, 255)') {
          return 'border-gray-500';
      }
      return 'border-white';
  };

  const previewElement = useMemo(() => {
    if ((currentTool !== 'brush' && currentTool !== 'custom') || isPanning || isGestureActive.current || placingElements || mouseGridPos.x < 0 || isMouseDown) return null;

    const { x, y } = mouseGridPos;
    let w = 0, h = 0, tx = x, ty = y;

    if (currentTool === 'brush') {
        w = 3; h = 3;
        tx = x - 1; ty = y - 1;
    } else {
        w = customWidth; h = customHeight;
    }

    const finalX = Math.max(0, Math.min(tx, gridConfig.cols - w));
    const finalY = Math.max(0, Math.min(ty, gridConfig.rows - h));

    return { x: finalX, y: finalY, width: w, height: h, color: currentColor };
  }, [currentTool, mouseGridPos, customWidth, customHeight, currentColor, gridConfig, placingElements, isPanning, isMouseDown]);

  const measurementOverlay = useMemo(() => {
    if (!measureA || !measureB) return null;
    const ax = measureA.x * effectiveCellSize + effectiveCellSize / 2;
    const ay = measureA.y * effectiveCellSize + effectiveCellSize / 2;
    const bx = measureB.x * effectiveCellSize + effectiveCellSize / 2;
    const by = measureB.y * effectiveCellSize + effectiveCellSize / 2;

    const dx = Math.abs(measureA.x - measureB.x) + 1;
    const dy = Math.abs(measureA.y - measureB.y) + 1;
    const distance = Math.sqrt(Math.pow(measureA.x - measureB.x, 2) + Math.pow(measureA.y - measureB.y, 2)).toFixed(1);

    return (
      <div className="absolute pointer-events-none z-[100] left-0 top-0 w-full h-full">
         <svg className="absolute left-0 top-0 w-full h-full overflow-visible">
            <line x1={ax} y1={ay} x2={bx} y2={by} stroke="yellow" strokeWidth="2" strokeDasharray="5,5" />
            <circle cx={ax} cy={ay} r="4" fill="yellow" />
            <circle cx={bx} cy={by} r="4" fill="yellow" />
         </svg>
         <div 
            className="absolute bg-black/80 text-yellow-400 text-xs font-mono p-1 rounded border border-yellow-500 whitespace-nowrap z-[101]"
            style={{ left: (ax + bx) / 2, top: (ay + by) / 2, transform: 'translate(-50%, -100%)' }}
         >
            {dx}x{dy} ({distance})
         </div>
      </div>
    );
  }, [measureA, measureB, effectiveCellSize]);

  const marqueeStyle = useMemo(() => {
    if (!isMouseDown || currentTool !== 'select' || !selectionStart) return null;
    
    const mx = mouseGridPos.rawX;
    const my = mouseGridPos.rawY;
    
    const x = Math.min(selectionStart.x, mx);
    const y = Math.min(selectionStart.y, my);
    const w = Math.abs(selectionStart.x - mx);
    const h = Math.abs(selectionStart.y - my);

    return {
        left: x,
        top: y,
        width: w,
        height: h
    };
  }, [isMouseDown, currentTool, selectionStart, mouseGridPos.rawX, mouseGridPos.rawY]);

  // Zoom Button Helpers
  const handleZoomBtn = (direction: 'in' | 'out') => {
      if (!containerRef.current) return;
      const { width, height } = containerRef.current.getBoundingClientRect();
      const currentZoom = zoomRef.current;
      const currentOffset = viewOffsetRef.current;
      const factor = direction === 'in' ? 1.2 : 1/1.2;
      
      const gridW = gridConfig.cols * gridConfig.cellSize;
      const gridH = gridConfig.rows * gridConfig.cellSize;
      
      const minZoomW = (width - 10) / gridW;
      const minZoomH = (height - 10) / gridH;
      const fitZoom = Math.min(minZoomW, minZoomH);
      const minZoom = Math.max(0.001, fitZoom);

      let newZoom = currentZoom * factor;
      newZoom = Math.min(Math.max(minZoom, newZoom), 4);

      const mx = width / 2;
      const my = height / 2;
      
      const worldX = (mx - currentOffset.x) / currentZoom;
      const worldY = (my - currentOffset.y) / currentZoom;
      
      const rawNewOffset = { x: mx - worldX * newZoom, y: my - worldY * newZoom };
      const finalOffset = clampOffset(rawNewOffset, newZoom);
      
      setViewOffset(finalOffset);
      setZoom(newZoom);
  };

  const zoomIn = (e: React.MouseEvent | React.TouchEvent) => { e.stopPropagation(); handleZoomBtn('in'); };
  const zoomOut = (e: React.MouseEvent | React.TouchEvent) => { e.stopPropagation(); handleZoomBtn('out'); };

  useEffect(() => {
      setViewOffset(prev => clampOffset(prev, zoom));
  }, [zoom, clampOffset]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const resizeObserver = new ResizeObserver(() => {
        window.requestAnimationFrame(() => {
            setViewOffset(prev => clampOffset(prev, zoomRef.current));
        });
    });
    resizeObserver.observe(el);
    return () => resizeObserver.disconnect();
  }, [clampOffset]);

  return (
    <div 
      ref={containerRef} 
      className={`flex-1 relative overflow-hidden bg-[#020617] select-none touch-none h-full w-full ${
        currentTool === 'hand' || isPanning ? 'cursor-grab active:cursor-grabbing' : 
        currentTool === 'select' ? 'cursor-default' : 
        'cursor-none' 
      }`}
      onMouseDown={handleStart} 
      onMouseMove={handleMove}
      onTouchStart={handleStart}
      onTouchMove={handleMove}
      onDoubleClick={handleBackgroundDoubleClick}
    >
      <div className="absolute pointer-events-none transition-opacity" style={{
          left: viewOffset.x, top: viewOffset.y,
          width: gridConfig.cols * effectiveCellSize, height: gridConfig.rows * effectiveCellSize,
          backgroundImage: `linear-gradient(to right, #334155 1px, transparent 1px), linear-gradient(to bottom, #334155 1px, transparent 1px)`,
          backgroundSize: `${effectiveCellSize}px ${effectiveCellSize}px`,
          backgroundColor: '#020617',
          border: '2px solid #64748b',
          opacity: 0.5 
        }}
      />
      <div className="absolute top-0 left-0 w-full h-full pointer-events-none" style={{ transform: `translate(${viewOffset.x}px, ${viewOffset.y}px)` }}>
        {elements.map((el) => {
          const isSelected = selectedElementIds.includes(el.id);
          const isBeingDragged = draggedElementIds.includes(el.id);
          const label = el.label || (el.image ? '' : (colorGroups.find((g) => g.color.toLowerCase() === el.color.toLowerCase())?.label || ''));
          const borderColor = isSelected ? getSelectionBorderColor(el.color) : 'border-white/30';

          // FONT SIZE CALCULATION
          const logScale = 1 + Math.log2(Math.min(el.width, el.height));
          const heightBasedSize = effectiveCellSize * logScale * 0.35;

          // Width constraint: Ensure text fits horizontally
          // Assumes char width ~0.6em. Allow 90% utilization of width.
          const textToMeasure = label || '';
          const widthBasedSize = textToMeasure.length > 0 
            ? (el.width * effectiveCellSize * 1.4) / textToMeasure.length 
            : Infinity;

          // Hard cap based on height to prevent vertical overflow
          const maxHSize = el.height * effectiveCellSize * 0.8;

          // Final calculation
          let fontSize = Math.min(heightBasedSize, widthBasedSize, maxHSize);
          
          // Allow font to scale down with zoom, but clamp to reasonable minimum for browser rendering
          // Removed high constant clamp (8px) to allow scaling down when zooming out.
          fontSize = Math.max(1, fontSize);

          return (
            <React.Fragment key={el.id}>
                {(el.showContaminatedArea !== false) && el.contaminatedArea && (
                    <div 
                        className="absolute border border-red-500/30 z-0 pointer-events-none"
                        style={{
                            left: (el.x + (el.width - el.contaminatedArea.width) / 2) * effectiveCellSize,
                            top: (el.y + (el.height - el.contaminatedArea.height) / 2) * effectiveCellSize,
                            width: el.contaminatedArea.width * effectiveCellSize,
                            height: el.contaminatedArea.height * effectiveCellSize,
                            backgroundColor: `rgba(239, 68, 68, ${el.contaminatedAreaOpacity ?? 0.3})`
                        }}
                    />
                )}
                
                <div 
                    onDoubleClick={(e) => { e.stopPropagation(); onDoubleClickElement(el.id); }} 
                    className={`absolute flex items-center justify-center border pointer-events-auto overflow-hidden transition-colors duration-200
                        ${isBeingDragged ? 'z-50 opacity-80 scale-[1.02] shadow-2xl' : 'z-10 shadow-lg'}
                        ${isSelected ? `${borderColor} border-2 z-50` : 'border-white/30 z-10'}
                        ${el.locked ? 'ring-2 ring-red-500/30' : ''}`}
                    style={{
                        left: el.x * effectiveCellSize, top: el.y * effectiveCellSize,
                        width: el.width * effectiveCellSize, height: el.height * effectiveCellSize,
                        backgroundColor: el.image ? 'transparent' : el.color, borderRadius: '4px',
                        cursor: currentTool === 'hand' || isPanning ? 'grab' : currentTool === 'select' ? (el.locked ? 'not-allowed' : 'pointer') : currentTool === 'eraser' ? 'pointer' : 'none',
                        boxShadow: isSelected ? '0 0 10px rgba(0,0,0,0.5)' : undefined
                    }}
                >
                    {/* Capitol Cannons 21x21 */}
                    {el.width === 21 && el.height === 21 && (
                        <>
                            {/* Up Left: Cannon N */}
                            <div className="absolute top-0 left-0 bg-black/20 border-r border-b border-white/20 flex items-center justify-center z-20 pointer-events-none" 
                                 style={{ width: 3 * effectiveCellSize, height: 3 * effectiveCellSize }}>
                                <span className="text-white font-bold drop-shadow-md text-center leading-none" style={{ fontSize: `${effectiveCellSize * 0.6}px` }}>Cannon<br/>N</span>
                            </div>
                            {/* Up Right: Cannon E */}
                            <div className="absolute top-0 right-0 bg-black/20 border-l border-b border-white/20 flex items-center justify-center z-20 pointer-events-none" 
                                 style={{ width: 3 * effectiveCellSize, height: 3 * effectiveCellSize }}>
                                <span className="text-white font-bold drop-shadow-md text-center leading-none" style={{ fontSize: `${effectiveCellSize * 0.6}px` }}>Cannon<br/>E</span>
                            </div>
                            {/* Down Left: Cannon W */}
                            <div className="absolute bottom-0 left-0 bg-black/20 border-r border-t border-white/20 flex items-center justify-center z-20 pointer-events-none" 
                                 style={{ width: 3 * effectiveCellSize, height: 3 * effectiveCellSize }}>
                                <span className="text-white font-bold drop-shadow-md text-center leading-none" style={{ fontSize: `${effectiveCellSize * 0.6}px` }}>Cannon<br/>W</span>
                            </div>
                            {/* Down Right: Cannon S */}
                            <div className="absolute bottom-0 right-0 bg-black/20 border-l border-t border-white/20 flex items-center justify-center z-20 pointer-events-none" 
                                 style={{ width: 3 * effectiveCellSize, height: 3 * effectiveCellSize }}>
                                <span className="text-white font-bold drop-shadow-md text-center leading-none" style={{ fontSize: `${effectiveCellSize * 0.6}px` }}>Cannon<br/>S</span>
                            </div>
                        </>
                    )}

                    {el.image && <img src={el.image} className="absolute inset-0 w-full h-full object-contain pointer-events-none" alt="" />}
                    
                    {(label || el.width > 1 || el.height > 1 || el.contaminatedArea) && (
                        <div className="absolute inset-0 flex flex-col items-center justify-center p-1 pointer-events-none select-none text-center overflow-hidden">
                            <div className="w-full max-h-full flex flex-col items-center justify-center">
                                {/* Title Group with flex-wrap to handle long names like 'Stronghold' */}
                                <div className="flex flex-wrap items-baseline justify-center gap-x-1 w-full px-0.5 leading-none">
                                     <span 
                                        className="font-black text-white break-words drop-shadow-md leading-tight"
                                        style={{ 
                                            fontSize: `${fontSize}px`,
                                            textShadow: '0 2px 8px rgba(0,0,0,0.8)'
                                        }}
                                     >
                                        {label || ''}
                                     </span>
                                </div>
                                
                                {/* Contaminated Area Info */}
                                {el.contaminatedArea && (
                                    <div 
                                        className="font-bold text-red-200 mt-0.5 leading-tight break-words max-w-full px-0.5 drop-shadow-md"
                                        style={{
                                            fontSize: `${Math.max(4, fontSize * 0.35)}px`,
                                            textShadow: '0 1px 4px rgba(0,0,0,0.8)'
                                        }}
                                    >
                                        Includes {el.contaminatedArea.width}x{el.contaminatedArea.height} Contaminated Area
                                    </div>
                                )}
                            </div>
                            {el.locked && <i className="fa-solid fa-lock text-white/50 absolute top-1 right-1 drop-shadow-md" style={{ fontSize: `${Math.max(6, fontSize * 0.4)}px` }}></i>}
                        </div>
                    )}
                </div>
            </React.Fragment>
          );
        })}
        {measurementOverlay}
        
        {previewElement && (
          (() => {
             const hasCollision = isOccupied(previewElement.x, previewElement.y, previewElement.width, previewElement.height, elements);
             return (
               <div 
                 className="absolute pointer-events-none z-[60] transition-all duration-75"
                 style={{
                   left: previewElement.x * effectiveCellSize,
                   top: previewElement.y * effectiveCellSize,
                   width: previewElement.width * effectiveCellSize,
                   height: previewElement.height * effectiveCellSize,
                   backgroundColor: hasCollision ? 'rgba(239, 68, 68, 0.5)' : previewElement.color,
                   opacity: hasCollision ? 0.8 : 0.6,
                   border: hasCollision ? '2px solid rgba(239, 68, 68, 1)' : '2px dashed rgba(255, 255, 255, 0.8)',
                   borderRadius: '4px'
                 }}
               >
               </div>
             );
          })()
        )}

        {placingElements && mouseGridPos.x >= 0 && (
          <div className="absolute pointer-events-none opacity-60 z-[60]" style={{ left: mouseGridPos.x * effectiveCellSize, top: mouseGridPos.y * effectiveCellSize }}>
            {placingElements.map((el) => {
               const hasCollision = isOccupied(el.x + mouseGridPos.x, el.y + mouseGridPos.y, el.width, el.height, elements);
               return (
                  <div key={el.id} className={`absolute flex items-center justify-center border-2 border-dashed shadow-2xl transition-colors overflow-hidden ${hasCollision ? 'border-red-500 bg-red-500/20' : 'border-white bg-blue-500/20'}`}
                    style={{
                      left: el.x * effectiveCellSize, top: el.y * effectiveCellSize,
                      width: el.width * effectiveCellSize, height: el.height * effectiveCellSize,
                      backgroundColor: el.image ? 'transparent' : (hasCollision ? 'rgba(239, 68, 68, 0.3)' : el.color),
                      borderRadius: '4px',
                    }}>
                    {el.image && <img src={el.image} className="absolute inset-0 w-full h-full object-contain" alt="" />}
                  </div>
               );
            })}
          </div>
        )}
        {marqueeStyle && <div className="absolute border-2 border-blue-400 bg-blue-500/20 z-50 pointer-events-none rounded-sm" style={marqueeStyle} />}
      </div>
      
      {!placingElements && !isPanning && !isGestureActive.current && mouseGridPos.pixelX > 0 && currentTool !== 'hand' && currentTool !== 'select' && (
            <div className="absolute pointer-events-none z-[100] text-white drop-shadow-[0_2px_4px_rgba(0,0,0,0.8)] text-6xl font-thin leading-none flex items-center justify-center"
                style={{
                    left: mouseGridPos.pixelX,
                    top: mouseGridPos.pixelY,
                    transform: 'translate(-50%, -50%)',
                    width: '60px',
                    height: '60px'
                }}
            >
                +
            </div>
      )}

      {/* Navigation & Zoom Overlay */}
      <div 
        className="absolute bottom-2 left-2 md:bottom-6 md:left-6 z-30 flex items-center justify-center pointer-events-none"
      >
        <div className="bg-[#0a1120]/95 backdrop-blur-md border border-slate-700 p-1.5 rounded-sm shadow-2xl flex items-center gap-2 pointer-events-auto">
          {/* Coordinates */}
          <div className="flex items-center space-x-2 bg-slate-800/50 rounded-sm px-2 h-7 border border-slate-700/50">
            <span className="text-[10px] font-mono text-slate-400 font-bold">X:<span className="text-blue-400 ml-0.5">{mouseGridPos.x}</span></span>
            <span className="text-[10px] font-mono text-slate-400 font-bold">Y:<span className="text-blue-400 ml-0.5">{mouseGridPos.y}</span></span>
          </div>
          
          {/* Zoom Controls */}
          <div className="flex items-center bg-slate-800 rounded-sm p-0.5 border border-slate-700 h-7">
             <button onClick={(e) => zoomOut(e)} onTouchEnd={(e) => zoomOut(e)} className="w-6 h-full flex items-center justify-center hover:bg-slate-700 rounded text-white active:scale-90 transition-transform"><i className="fa-solid fa-minus text-[10px]"></i></button>
             <span onDoubleClick={fitToView} className="w-10 text-center text-[10px] font-bold text-indigo-400 cursor-pointer select-none" title="Double click to fit to screen">{Math.round((zoom / BASE_ZOOM_LEVEL) * 100)}%</span>
             <button onClick={(e) => zoomIn(e)} onTouchEnd={(e) => zoomIn(e)} className="w-6 h-full flex items-center justify-center hover:bg-slate-700 rounded text-white active:scale-90 transition-transform"><i className="fa-solid fa-plus text-[10px]"></i></button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default GridEditor;
