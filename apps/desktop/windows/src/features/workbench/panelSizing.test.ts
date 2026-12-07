import { describe, expect, it } from 'vitest';
import {
  clampAiPanelHeight,
  clampWorkbenchPanelWidth,
  constrainWorkbenchWidths,
  DEFAULT_WORKBENCH_WIDTHS,
  draggedAiPanelHeight,
  draggedWorkbenchPanelWidth,
  MIN_AI_PANEL_HEIGHT,
  parseWorkbenchWidths,
  WORKBENCH_PANEL_LIMITS,
  workbenchPanelMaximum,
} from './panelSizing';

describe('workbench and AI panel sizing', () => {
  it('moves the divider in the same direction as the pointer', () => {
    expect(draggedAiPanelHeight(320, 500, 460, 900)).toBe(360);
    expect(draggedAiPanelHeight(320, 500, 540, 900)).toBe(280);
  });

  it('keeps both regions usable at the drag boundaries', () => {
    expect(clampAiPanelHeight(20, 900)).toBe(MIN_AI_PANEL_HEIGHT);
    expect(clampAiPanelHeight(900, 900)).toBe(640);
  });

  it('falls back to the AI minimum in an unusually short window', () => {
    expect(clampAiPanelHeight(500, 320)).toBe(MIN_AI_PANEL_HEIGHT);
  });
});

describe('workbench sidebar sizing', () => {
  it('loads persisted finite widths and falls back for invalid values', () => {
    expect(parseWorkbenchWidths(null)).toEqual(DEFAULT_WORKBENCH_WIDTHS);
    expect(parseWorkbenchWidths('{"catalog":245,"info":355}')).toEqual({ catalog: 245, info: 355 });
    expect(parseWorkbenchWidths('{"catalog":"wide","info":355}')).toEqual({ catalog: 230, info: 355 });
    expect(parseWorkbenchWidths('not-json')).toEqual(DEFAULT_WORKBENCH_WIDTHS);
  });

  it('moves both sidebars in the correct pointer direction', () => {
    expect(draggedWorkbenchPanelWidth('catalog', 230, 500, 540, 1200, 320)).toBe(270);
    expect(draggedWorkbenchPanelWidth('catalog', 230, 500, 460, 1200, 320)).toBe(WORKBENCH_PANEL_LIMITS.catalog.minimum);
    expect(draggedWorkbenchPanelWidth('info', 320, 500, 460, 1200, 230)).toBe(360);
    expect(draggedWorkbenchPanelWidth('info', 320, 500, 540, 1200, 230)).toBe(280);
  });

  it('enforces configured and dynamic width limits', () => {
    expect(clampWorkbenchPanelWidth('catalog', 100, 1200, 320)).toBe(200);
    expect(clampWorkbenchPanelWidth('catalog', 900, 1400, 320)).toBe(380);
    expect(clampWorkbenchPanelWidth('catalog', 900, 1000, 200)).toBe(318);
    expect(clampWorkbenchPanelWidth('info', 900, 1400, 230)).toBe(500);
    expect(workbenchPanelMaximum('catalog', 700, 0)).toBe(219);
  });

  it('keeps minimum widths when the window is unusually narrow', () => {
    expect(clampWorkbenchPanelWidth('catalog', 350, 600, 280)).toBe(200);
    expect(clampWorkbenchPanelWidth('info', 400, 600, 200)).toBe(280);
  });

  it('constrains visible panels and preserves a hidden panel width', () => {
    expect(constrainWorkbenchWidths({ catalog: 380, info: 500 }, 1000, true, true)).toEqual({ catalog: 200, info: 318 });
    expect(constrainWorkbenchWidths({ catalog: 345, info: 360 }, 800, true, false)).toEqual({ catalog: 319, info: 360 });
  });
});
