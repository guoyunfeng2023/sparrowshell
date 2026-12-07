export const MIN_AI_PANEL_HEIGHT = 180;
export const MIN_WORKBENCH_HEIGHT = 260;
export const MIN_CENTER_PANEL_WIDTH = 480;
export const WORKBENCH_RESIZER_WIDTH = 1;
export const DEFAULT_CATALOG_PANEL_WIDTH = 230;
export const DEFAULT_INFO_PANEL_WIDTH = 320;
export const MIN_CATALOG_PANEL_WIDTH = 200;
export const MAX_CATALOG_PANEL_WIDTH = 380;
export const MIN_INFO_PANEL_WIDTH = 280;
export const MAX_INFO_PANEL_WIDTH = 500;

export type WorkbenchSidePanel = 'catalog' | 'info';

export function clampAiPanelHeight(height: number, containerHeight: number): number {
  const maximum = Math.max(MIN_AI_PANEL_HEIGHT, containerHeight - MIN_WORKBENCH_HEIGHT);
  return Math.min(maximum, Math.max(MIN_AI_PANEL_HEIGHT, height));
}

export function draggedAiPanelHeight(
  startHeight: number,
  startY: number,
  pointerY: number,
  containerHeight: number,
): number {
  return clampAiPanelHeight(startHeight + startY - pointerY, containerHeight);
}

export function workbenchPanelLimits(panel: WorkbenchSidePanel, containerWidth: number, otherPanelWidth = 0) {
  const catalog = panel === 'catalog';
  const minimum = catalog ? MIN_CATALOG_PANEL_WIDTH : MIN_INFO_PANEL_WIDTH;
  const configuredMaximum = catalog ? MAX_CATALOG_PANEL_WIDTH : MAX_INFO_PANEL_WIDTH;
  const resizersWidth = WORKBENCH_RESIZER_WIDTH * (otherPanelWidth > 0 ? 2 : 1);
  const availableMaximum = containerWidth - otherPanelWidth - MIN_CENTER_PANEL_WIDTH - resizersWidth;
  return { minimum, maximum: Math.max(minimum, Math.min(configuredMaximum, availableMaximum)) };
}

export function clampWorkbenchPanelWidth(
  panel: WorkbenchSidePanel,
  width: number,
  containerWidth: number,
  otherPanelWidth = 0,
): number {
  const fallback = panel === 'catalog' ? DEFAULT_CATALOG_PANEL_WIDTH : DEFAULT_INFO_PANEL_WIDTH;
  const { minimum, maximum } = workbenchPanelLimits(panel, containerWidth, otherPanelWidth);
  return Math.min(maximum, Math.max(minimum, Number.isFinite(width) ? width : fallback));
}

export function draggedWorkbenchPanelWidth(
  panel: WorkbenchSidePanel,
  startWidth: number,
  startX: number,
  pointerX: number,
  containerWidth: number,
  otherPanelWidth = 0,
): number {
  const width = panel === 'catalog' ? startWidth + pointerX - startX : startWidth + startX - pointerX;
  return clampWorkbenchPanelWidth(panel, width, containerWidth, otherPanelWidth);
}
