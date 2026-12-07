import { describe, expect, it } from 'vitest';
import {
  clampAiPanelHeight,
  clampWorkbenchPanelWidth,
  DEFAULT_CATALOG_PANEL_WIDTH,
  DEFAULT_INFO_PANEL_WIDTH,
  draggedAiPanelHeight,
  draggedWorkbenchPanelWidth,
  MAX_CATALOG_PANEL_WIDTH,
  MIN_AI_PANEL_HEIGHT,
  MIN_CATALOG_PANEL_WIDTH,
  MIN_INFO_PANEL_WIDTH,
  workbenchPanelLimits,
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

describe('workbench side panel sizing', () => {
  it('moves both side dividers in the pointer direction', () => {
    expect(draggedWorkbenchPanelWidth('catalog', 230, 500, 540, 1400, 320)).toBe(270);
    expect(draggedWorkbenchPanelWidth('catalog', 230, 500, 460, 1400, 320)).toBe(200);
    expect(draggedWorkbenchPanelWidth('info', 320, 900, 860, 1400, 230)).toBe(360);
    expect(draggedWorkbenchPanelWidth('info', 320, 900, 940, 1400, 230)).toBe(280);
  });

  it('enforces each panel minimum and configured maximum', () => {
    expect(clampWorkbenchPanelWidth('catalog', 20, 1400, 320)).toBe(MIN_CATALOG_PANEL_WIDTH);
    expect(clampWorkbenchPanelWidth('catalog', 900, 1400, 320)).toBe(MAX_CATALOG_PANEL_WIDTH);
    expect(clampWorkbenchPanelWidth('info', 20, 1400, 230)).toBe(MIN_INFO_PANEL_WIDTH);
  });

  it('reserves space for the center and the other visible panel', () => {
    expect(workbenchPanelLimits('catalog', 1100, 320).maximum).toBe(298);
    expect(workbenchPanelLimits('info', 1100, 230).maximum).toBe(388);
    expect(draggedWorkbenchPanelWidth('catalog', 230, 500, 900, 1100, 320)).toBe(298);
  });

  it('uses only one divider when the other panel is hidden', () => {
    expect(workbenchPanelLimits('catalog', 900).maximum).toBe(380);
    expect(workbenchPanelLimits('info', 900).maximum).toBe(419);
  });

  it('falls back safely for invalid values and unusually narrow windows', () => {
    expect(clampWorkbenchPanelWidth('catalog', Number.NaN, 1400, 320)).toBe(DEFAULT_CATALOG_PANEL_WIDTH);
    expect(clampWorkbenchPanelWidth('info', Number.NaN, 1400, 230)).toBe(DEFAULT_INFO_PANEL_WIDTH);
    expect(clampWorkbenchPanelWidth('catalog', 300, 600, 320)).toBe(MIN_CATALOG_PANEL_WIDTH);
  });
});
