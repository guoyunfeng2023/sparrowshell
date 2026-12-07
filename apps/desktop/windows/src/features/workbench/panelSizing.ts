export const MIN_AI_PANEL_HEIGHT = 180;
export const MIN_WORKBENCH_HEIGHT = 260;

export type WorkbenchPanel = 'catalog' | 'info';
export interface WorkbenchWidths {
  catalog: number;
  info: number;
}

export const DEFAULT_WORKBENCH_WIDTHS: WorkbenchWidths = { catalog: 230, info: 320 };
export const WORKBENCH_PANEL_LIMITS = {
  catalog: { minimum: 200, maximum: 380 },
  info: { minimum: 280, maximum: 500 },
} as const;
export const WORKBENCH_RESIZER_WIDTH = 1;
export const MIN_CENTER_PANEL_WIDTH = 480;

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

export function parseWorkbenchWidths(serialized: string | null): WorkbenchWidths {
  if (!serialized) return { ...DEFAULT_WORKBENCH_WIDTHS };
  try {
    const parsed: unknown = JSON.parse(serialized);
    if (!parsed || typeof parsed !== 'object') return { ...DEFAULT_WORKBENCH_WIDTHS };
    const widths = parsed as Record<string, unknown>;
    return {
      catalog: typeof widths.catalog === 'number' && Number.isFinite(widths.catalog) ? widths.catalog : DEFAULT_WORKBENCH_WIDTHS.catalog,
      info: typeof widths.info === 'number' && Number.isFinite(widths.info) ? widths.info : DEFAULT_WORKBENCH_WIDTHS.info,
    };
  } catch {
    return { ...DEFAULT_WORKBENCH_WIDTHS };
  }
}

export function workbenchPanelMaximum(panel: WorkbenchPanel, containerWidth: number, otherPanelWidth: number): number {
  const limits = WORKBENCH_PANEL_LIMITS[panel];
  const resizersWidth = WORKBENCH_RESIZER_WIDTH * (otherPanelWidth > 0 ? 2 : 1);
  const availableMaximum = containerWidth - otherPanelWidth - MIN_CENTER_PANEL_WIDTH - resizersWidth;
  return Math.max(limits.minimum, Math.min(limits.maximum, availableMaximum));
}

export function clampWorkbenchPanelWidth(
  panel: WorkbenchPanel,
  width: number,
  containerWidth: number,
  otherPanelWidth: number,
): number {
  const limits = WORKBENCH_PANEL_LIMITS[panel];
  const finiteWidth = Number.isFinite(width) ? width : DEFAULT_WORKBENCH_WIDTHS[panel];
  const maximum = workbenchPanelMaximum(panel, containerWidth, otherPanelWidth);
  return Math.min(maximum, Math.max(limits.minimum, finiteWidth));
}

export function draggedWorkbenchPanelWidth(
  panel: WorkbenchPanel,
  startWidth: number,
  startX: number,
  pointerX: number,
  containerWidth: number,
  otherPanelWidth: number,
): number {
  const width = panel === 'catalog'
    ? startWidth + pointerX - startX
    : startWidth + startX - pointerX;
  return clampWorkbenchPanelWidth(panel, width, containerWidth, otherPanelWidth);
}

export function constrainWorkbenchWidths(
  widths: WorkbenchWidths,
  containerWidth: number,
  leftVisible: boolean,
  rightVisible: boolean,
): WorkbenchWidths {
  const catalog = leftVisible
    ? clampWorkbenchPanelWidth('catalog', widths.catalog, containerWidth, rightVisible ? widths.info : 0)
    : widths.catalog;
  const info = rightVisible
    ? clampWorkbenchPanelWidth('info', widths.info, containerWidth, leftVisible ? catalog : 0)
    : widths.info;
  return { catalog, info };
}
