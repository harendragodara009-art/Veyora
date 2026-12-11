/**
 * Pure SVG layer manipulation utilities for the VEYORA Editable Layer Studio.
 * Works cleanly in both Node unit tests and browser environments.
 */

export interface SvgLayerDescriptor {
  id: string;
  label: string;
  visible: boolean;
  fill: string;
  stroke: string;
}

export interface SvgTextDescriptor {
  id: string;
  label: string;
  content: string;
  fill: string;
}

export interface EditableSvgTemplate {
  viewBox: string;
  layers: Array<
    SvgLayerDescriptor & {
      markup: string;
    }
  >;
  texts: SvgTextDescriptor[];
}

export const VEYORA_STARTER_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450" width="800" height="450">
  <g id="layer-canvas-backdrop" data-label="Ivory Backdrop" fill="#F6F4EF" stroke="none">
    <rect x="0" y="0" width="800" height="450" fill="#F6F4EF" />
  </g>
  <g id="layer-architectural-frame" data-label="Champagne Frame" fill="none" stroke="#B89563">
    <rect x="36" y="36" width="728" height="378" fill="none" stroke="#B89563" stroke-width="1.5" />
    <line x1="36" y1="332" x2="764" y2="332" stroke="#B89563" stroke-width="1" />
  </g>
  <g id="layer-monogram-plinth" data-label="Deep Navy Plinth" fill="#172B3A" stroke="none">
    <rect x="72" y="72" width="236" height="224" fill="#172B3A" />
    <path d="M148 132 L190 236 L232 132" fill="none" stroke="#F6F4EF" stroke-width="3.5" stroke-linecap="square" />
    <line x1="168" y1="132" x2="212" y2="132" stroke="#B89563" stroke-width="1.5" />
  </g>
  <g id="layer-botanical-accent" data-label="Forest Geometric Rule" fill="#263D32" stroke="none">
    <rect x="348" y="104" width="64" height="3" fill="#263D32" />
    <rect x="348" y="264" width="128" height="1" fill="#263D32" />
  </g>
  <g id="layer-brand-typography" data-label="Editorial Typography" fill="#172B3A" stroke="none">
    <text id="text-brand-title" x="344" y="176" font-family="Georgia, serif" font-size="40" letter-spacing="5" fill="#172B3A">VEYORA</text>
    <text id="text-brand-tagline" x="344" y="218" font-family="sans-serif" font-size="17" letter-spacing="1" fill="#202326">Curated for Everyday Living.</text>
    <text id="text-brand-edition" x="72" y="376" font-family="monospace" font-size="13" letter-spacing="2" fill="#5B6066">INDIA · MULTI-CATEGORY RETAIL HOUSE · PHASE 01</text>
  </g>
</svg>`;

export function moveLayerOrder<T extends { id: string }>(
  layers: readonly T[],
  layerId: string,
  direction: 'up' | 'down',
): T[] {
  const index = layers.findIndex((item) => item.id === layerId);
  if (index === -1) return [...layers];

  const targetIndex = direction === 'up' ? index - 1 : index + 1;
  if (targetIndex < 0 || targetIndex >= layers.length) {
    return [...layers];
  }

  const next = [...layers];
  const [moved] = next.splice(index, 1);
  next.splice(targetIndex, 0, moved);
  return next;
}

export function toggleLayerVisibilityById<T extends { id: string; visible: boolean }>(
  layers: readonly T[],
  layerId: string,
): T[] {
  return layers.map((layer) =>
    layer.id === layerId ? { ...layer, visible: !layer.visible } : layer,
  );
}

export function updateLayerStyleById<T extends { id: string; fill: string; stroke: string }>(
  layers: readonly T[],
  layerId: string,
  patch: Partial<Pick<T, 'fill' | 'stroke'>>,
): T[] {
  return layers.map((layer) =>
    layer.id === layerId
      ? {
          ...layer,
          fill: patch.fill ?? layer.fill,
          stroke: patch.stroke ?? layer.stroke,
        }
      : layer,
  );
}

export function updateTextNodeContent<T extends { id: string; content: string }>(
  texts: readonly T[],
  textId: string,
  nextContent: string,
): T[] {
  return texts.map((node) =>
    node.id === textId ? { ...node, content: nextContent } : node,
  );
}

export function extractTopLevelGroupIds(svgMarkup: string): string[] {
  const matches = svgMarkup.matchAll(/<g\b[^>]*\bid=["']([^"']+)["'][^>]*>/gi);
  return Array.from(matches, (m) => m[1]);
}
