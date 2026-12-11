import { useCallback, useEffect, useRef, useState } from 'react';
import DOMPurify from 'dompurify';
import {
  ArrowDown,
  ArrowUp,
  Download,
  Eye,
  EyeOff,
  Image as ImageIcon,
  Layers,
  Loader2,
  RotateCcw,
} from 'lucide-react';
import { Button } from '../ui/button';
import { Input, Textarea } from '../ui/input';
import { useAuth } from '../../context/AuthContext';
import { VEYORA_STARTER_SVG } from '../../utils/svgLayers';

interface LiveLayerItem {
  id: string;
  label: string;
  visible: boolean;
  fill: string;
  stroke: string;
}

interface LiveTextItem {
  id: string;
  label: string;
  content: string;
  fill: string;
}

function normalizeHex(value: string | null | undefined, fallback: string): string {
  if (!value) return fallback;
  const trimmed = value.trim();
  if (/^#[0-9A-Fa-f]{6}$/.test(trimmed)) return trimmed;
  return fallback;
}

export function EditableSvgStudio() {
  const { getFreshIdToken } = useAuth();
  const [activeStudioTab, setActiveStudioTab] = useState<'layers' | 'highres'>('layers');

  // Editable SVG Layer Studio state
  const [layerPrompt, setLayerPrompt] = useState(
    'Minimalist luxury editorial hero banner for VEYORA Indian fashion house with architectural frame, monogram plinth, and clean title typography',
  );
  const [layerAspect, setLayerAspect] = useState<'16:9' | '4:3' | '1:1'>('16:9');
  const [layerLoading, setLayerLoading] = useState(false);
  const [layerError, setLayerError] = useState<string | null>(null);
  const [svgSourceLabel, setSvgSourceLabel] = useState('VEYORA Brand Editorial Template');
  const [sanitizedSvg, setSanitizedSvg] = useState<string>(() =>
    DOMPurify.sanitize(VEYORA_STARTER_SVG, { USE_PROFILES: { svg: true } }),
  );
  const [layers, setLayers] = useState<LiveLayerItem[]>([]);
  const [texts, setTexts] = useState<LiveTextItem[]>([]);

  const svgDocRef = useRef<Document | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);

  // High-Res Image Studio state (gemini-nano-banana-3, 1K/2K/4K)
  const [imagePrompt, setImagePrompt] = useState(
    'Editorial studio still life of folded deep navy raw silk garment and brushed champagne brass tray on warm ivory limestone, diffused morning window light',
  );
  const [imageSize, setImageSize] = useState<'1K' | '2K' | '4K'>('2K');
  const [imageAspect, setImageAspect] = useState<'1:1' | '3:4' | '4:3' | '16:9'>('4:3');
  const [imageLoading, setImageLoading] = useState(false);
  const [imageError, setImageError] = useState<string | null>(null);
  const [generatedImage, setGeneratedImage] = useState<{
    imageDataUrl: string;
    imageSize: string;
    aspectRatio: string;
    caption: string;
  } | null>(null);

  const serializeAndSyncStage = useCallback((doc: Document) => {
    const svgEl = doc.querySelector('svg');
    if (!svgEl) return;
    svgEl.setAttribute('class', 'w-full h-auto block');
    const serialized = new XMLSerializer().serializeToString(svgEl);
    const clean = DOMPurify.sanitize(serialized, { USE_PROFILES: { svg: true } });
    setSanitizedSvg(clean);
  }, []);

  const hydrateFromRawSvg = useCallback((rawMarkup: string, sourceLabel: string) => {
    const clean = DOMPurify.sanitize(rawMarkup, { USE_PROFILES: { svg: true } });
    const parser = new DOMParser();
    const doc = parser.parseFromString(clean, 'image/svg+xml');
    const svgEl = doc.querySelector('svg');
    if (!svgEl) {
      setLayerError('Unable to parse SVG root element.');
      return;
    }

    // Ensure top-level <g> elements have deterministic IDs
    const directGroups = Array.from(svgEl.children).filter(
      (child) => child.tagName.toLowerCase() === 'g',
    );
    const groupNodes =
      directGroups.length > 0 ? directGroups : Array.from(svgEl.querySelectorAll('g'));

    const parsedLayers: LiveLayerItem[] = groupNodes.map((g, idx) => {
      const id = g.getAttribute('id') || `layer-${idx + 1}`;
      g.setAttribute('id', id);
      const label =
        g.getAttribute('data-label') ||
        id.replace(/^layer-/, '').replace(/[-_]+/g, ' ');
      const firstShape = g.querySelector('rect, path, circle, polygon, ellipse, line');
      const fill = normalizeHex(
        g.getAttribute('fill') ?? firstShape?.getAttribute('fill'),
        '#172B3A',
      );
      const stroke = normalizeHex(
        g.getAttribute('stroke') ?? firstShape?.getAttribute('stroke'),
        '#B89563',
      );
      const visible = g.getAttribute('display') !== 'none';
      return { id, label, visible, fill, stroke };
    });

    const textNodes = Array.from(svgEl.querySelectorAll('text'));
    const parsedTexts: LiveTextItem[] = textNodes.map((t, idx) => {
      const id = t.getAttribute('id') || `text-${idx + 1}`;
      t.setAttribute('id', id);
      return {
        id,
        label: id.replace(/^text-/, '').replace(/[-_]+/g, ' '),
        content: t.textContent ?? '',
        fill: normalizeHex(t.getAttribute('fill'), '#172B3A'),
      };
    });

    svgDocRef.current = doc;
    setLayers(parsedLayers);
    setTexts(parsedTexts);
    setSvgSourceLabel(sourceLabel);
    serializeAndSyncStage(doc);
  }, [serializeAndSyncStage]);

  useEffect(() => {
    hydrateFromRawSvg(VEYORA_STARTER_SVG, 'VEYORA Brand Editorial Template');
  }, [hydrateFromRawSvg]);

  useEffect(() => {
    if (stageRef.current) {
      // sanitizedSvg is always sanitized through DOMPurify with SVG profile
      stageRef.current.innerHTML = sanitizedSvg;
    }
  }, [sanitizedSvg]);

  const handleToggleLayer = (layerId: string) => {
    const doc = svgDocRef.current;
    if (!doc) return;
    const node = doc.getElementById(layerId);
    if (!node) return;
    const isHidden = node.getAttribute('display') === 'none';
    if (isHidden) {
      node.removeAttribute('display');
    } else {
      node.setAttribute('display', 'none');
    }
    setLayers((prev) =>
      prev.map((l) => (l.id === layerId ? { ...l, visible: isHidden } : l)),
    );
    serializeAndSyncStage(doc);
  };

  const handleMoveLayer = (layerId: string, direction: 'up' | 'down') => {
    const doc = svgDocRef.current;
    if (!doc) return;
    const node = doc.getElementById(layerId);
    if (!node || !node.parentNode) return;

    const currentIndex = layers.findIndex((l) => l.id === layerId);
    const targetIndex = direction === 'up' ? currentIndex - 1 : currentIndex + 1;
    if (currentIndex === -1 || targetIndex < 0 || targetIndex >= layers.length) return;

    const siblingNode = doc.getElementById(layers[targetIndex].id);
    if (!siblingNode || siblingNode.parentNode !== node.parentNode) return;

    if (direction === 'up') {
      node.parentNode.insertBefore(node, siblingNode);
    } else {
      node.parentNode.insertBefore(siblingNode, node);
    }

    const reordered = [...layers];
    const [moved] = reordered.splice(currentIndex, 1);
    reordered.splice(targetIndex, 0, moved);
    setLayers(reordered);
    serializeAndSyncStage(doc);
  };

  const handleLayerColorChange = (
    layerId: string,
    attribute: 'fill' | 'stroke',
    color: string,
  ) => {
    const doc = svgDocRef.current;
    if (!doc) return;
    const node = doc.getElementById(layerId);
    if (!node) return;

    if (node.getAttribute(attribute) && node.getAttribute(attribute) !== 'none') {
      node.setAttribute(attribute, color);
    }
    const children = Array.from(node.querySelectorAll('rect, path, circle, polygon, line, ellipse'));
    for (const child of children) {
      const existing = child.getAttribute(attribute);
      if (existing && existing !== 'none') {
        child.setAttribute(attribute, color);
      }
    }

    setLayers((prev) =>
      prev.map((l) => (l.id === layerId ? { ...l, [attribute]: color } : l)),
    );
    serializeAndSyncStage(doc);
  };

  const handleTextChange = (textId: string, nextValue: string) => {
    const doc = svgDocRef.current;
    if (!doc) return;
    const node = doc.getElementById(textId);
    if (!node) return;
    node.textContent = nextValue;
    setTexts((prev) =>
      prev.map((t) => (t.id === textId ? { ...t, content: nextValue } : t)),
    );
    serializeAndSyncStage(doc);
  };

  const handleTextColorChange = (textId: string, color: string) => {
    const doc = svgDocRef.current;
    if (!doc) return;
    const node = doc.getElementById(textId);
    if (!node) return;
    node.setAttribute('fill', color);
    setTexts((prev) => prev.map((t) => (t.id === textId ? { ...t, fill: color } : t)));
    serializeAndSyncStage(doc);
  };

  const handleExportSvg = () => {
    const blob = new Blob([sanitizedSvg], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'veyora-editable-layers.svg';
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const handleGenerateLayeredSvg = async (e: React.FormEvent) => {
    e.preventDefault();
    setLayerError(null);
    if (layerPrompt.trim().length < 5) {
      setLayerError('Please enter a descriptive vector brief (at least 5 characters).');
      return;
    }

    setLayerLoading(true);
    try {
      const idToken = await getFreshIdToken();
      if (!idToken) {
        setLayerError('Admin authentication required.');
        return;
      }
      const res = await fetch('/api/ai/generate-layers', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({ prompt: layerPrompt.trim(), aspectRatio: layerAspect }),
      });
      const data = await res.json();
      if (!res.ok) {
        setLayerError(data.error ?? 'Failed to generate layered SVG.');
        return;
      }
      if (typeof data.svgMarkup === 'string') {
        hydrateFromRawSvg(data.svgMarkup, 'Generated via Nano Banana 3 (v1beta SVG Layering)');
      }
    } catch {
      setLayerError('Network error while contacting the SVG generation endpoint.');
    } finally {
      setLayerLoading(false);
    }
  };

  const handleGenerateHighResImage = async (e: React.FormEvent) => {
    e.preventDefault();
    setImageError(null);
    if (imagePrompt.trim().length < 5) {
      setImageError('Please enter a visual brief of at least 5 characters.');
      return;
    }

    setImageLoading(true);
    try {
      const idToken = await getFreshIdToken();
      if (!idToken) {
        setImageError('Admin authentication required.');
        return;
      }
      const res = await fetch('/api/ai/generate-image', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          prompt: imagePrompt.trim(),
          imageSize,
          aspectRatio: imageAspect,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setImageError(data.error ?? 'Failed to generate high-resolution image.');
        return;
      }
      setGeneratedImage({
        imageDataUrl: data.imageDataUrl,
        imageSize: data.imageSize,
        aspectRatio: data.aspectRatio,
        caption: data.caption ?? '',
      });
    } catch {
      setImageError('Network error while contacting the image generation endpoint.');
    } finally {
      setImageLoading(false);
    }
  };

  return (
    <div className="space-y-8">
      <div
        role="tablist"
        aria-label="Brand Media Studio Tools"
        className="inline-flex border border-[#E2DDD3] bg-[#F6F4EF] p-1"
      >
        <button
          role="tab"
          type="button"
          aria-selected={activeStudioTab === 'layers'}
          onClick={() => setActiveStudioTab('layers')}
          className={`inline-flex min-h-[40px] items-center gap-2 px-4 py-2 text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
            activeStudioTab === 'layers'
              ? 'bg-[#172B3A] text-white'
              : 'text-[#5B6066] hover:text-[#172B3A]'
          }`}
        >
          <Layers className="h-4 w-4" aria-hidden="true" />
          Editable Layered SVG
        </button>
        <button
          role="tab"
          type="button"
          aria-selected={activeStudioTab === 'highres'}
          onClick={() => setActiveStudioTab('highres')}
          className={`inline-flex min-h-[40px] items-center gap-2 px-4 py-2 text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
            activeStudioTab === 'highres'
              ? 'bg-[#172B3A] text-white'
              : 'text-[#5B6066] hover:text-[#172B3A]'
          }`}
        >
          <ImageIcon className="h-4 w-4" aria-hidden="true" />
          High-Resolution Image (1K–4K)
        </button>
      </div>

      {activeStudioTab === 'layers' ? (
        <div className="space-y-8">
          {/* Prompt Generator Form */}
          <form
            onSubmit={handleGenerateLayeredSvg}
            className="border border-[#E2DDD3] bg-white p-6 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold text-[#172B3A]">
                  Layered Vector Campaign Generator
                </h2>
                <p className="mt-1 text-xs text-[#5B6066]">
                  Uses Nano Banana 3 (v1beta SVG Layering) server-side with DOMPurify SVG
                  sanitization. Requires a billing-enabled API key in Settings &gt; Secrets.
                </p>
              </div>
              <Button
                variant="subtle"
                size="sm"
                onClick={() => {
                  setLayerError(null);
                  hydrateFromRawSvg(VEYORA_STARTER_SVG, 'VEYORA Brand Editorial Template');
                }}
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                Load VEYORA Template
              </Button>
            </div>

            <div className="grid gap-4 md:grid-cols-12">
              <div className="md:col-span-9">
                <label
                  htmlFor="svg-layer-prompt"
                  className="mb-1.5 block text-xs font-medium text-[#172B3A]"
                >
                  Layered Graphic Brief
                </label>
                <Textarea
                  id="svg-layer-prompt"
                  rows={2}
                  value={layerPrompt}
                  onChange={(e) => setLayerPrompt(e.target.value)}
                  placeholder="Describe the layered storefront banner, monogram, or editorial poster..."
                />
              </div>

              <div className="flex flex-col justify-between gap-3 md:col-span-3">
                <div>
                  <label
                    htmlFor="svg-aspect-select"
                    className="mb-1.5 block text-xs font-medium text-[#172B3A]"
                  >
                    Aspect Ratio
                  </label>
                  <select
                    id="svg-aspect-select"
                    value={layerAspect}
                    onChange={(e) =>
                      setLayerAspect(e.target.value as '16:9' | '4:3' | '1:1')
                    }
                    className="min-h-[44px] w-full rounded-[2px] border border-[#CCC4B6] bg-white px-3 text-sm text-[#202326]"
                  >
                    <option value="16:9">16:9 Editorial Banner</option>
                    <option value="4:3">4:3 Pillar Card</option>
                    <option value="1:1">1:1 Square Monogram</option>
                  </select>
                </div>

                <Button type="submit" variant="primary" disabled={layerLoading} className="w-full">
                  {layerLoading ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      Generating Layers
                    </>
                  ) : (
                    'Generate Layered SVG'
                  )}
                </Button>
              </div>
            </div>

            {layerError && (
              <div
                role="alert"
                className="border border-[#B89563] bg-[#F6F4EF] px-4 py-3 text-xs leading-relaxed text-[#172B3A]"
              >
                <span className="font-semibold">Generation Notice:</span> {layerError}
              </div>
            )}
          </form>

          {/* Interactive SVG Canvas + Layer/Text Inspector */}
          <div className="grid gap-6 lg:grid-cols-12">
            <div className="border border-[#E2DDD3] bg-white p-6 lg:col-span-7">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2DDD3] pb-4">
                <div>
                  <h3 className="text-sm font-semibold text-[#172B3A]">Live Vector Stage</h3>
                  <p className="text-xs text-[#5B6066]">{svgSourceLabel}</p>
                </div>
                <Button variant="outline" size="sm" onClick={handleExportSvg}>
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  Export .svg
                </Button>
              </div>

              <div
                ref={stageRef}
                data-testid="editable-svg-stage"
                className="mt-6 overflow-hidden border border-[#E2DDD3] bg-[#F6F4EF] p-4"
              />
            </div>

            <div className="space-y-6 lg:col-span-5">
              {/* Layer Controls */}
              <div className="border border-[#E2DDD3] bg-white p-5">
                <h3 className="text-sm font-semibold text-[#172B3A]">
                  Graphic Layers ({layers.length})
                </h3>
                <p className="mt-1 text-xs text-[#5B6066]">
                  Toggle visibility, reorder stacking, or adjust fill and stroke colors.
                </p>

                <ul className="mt-4 space-y-2.5">
                  {layers.map((layer, idx) => (
                    <li
                      key={layer.id}
                      className="border border-[#E2DDD3] bg-[#F6F4EF] p-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-xs font-medium capitalize text-[#172B3A]">
                          {layer.label}
                        </span>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleToggleLayer(layer.id)}
                            aria-label={`${layer.visible ? 'Hide' : 'Show'} ${layer.label}`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-[2px] border border-[#CCC4B6] bg-white text-[#172B3A] hover:bg-[#EDE9E0] cursor-pointer"
                          >
                            {layer.visible ? (
                              <Eye className="h-3.5 w-3.5" />
                            ) : (
                              <EyeOff className="h-3.5 w-3.5 text-[#777777]" />
                            )}
                          </button>
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => handleMoveLayer(layer.id, 'up')}
                            aria-label={`Move ${layer.label} up`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-[2px] border border-[#CCC4B6] bg-white text-[#172B3A] hover:bg-[#EDE9E0] disabled:opacity-40 cursor-pointer"
                          >
                            <ArrowUp className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === layers.length - 1}
                            onClick={() => handleMoveLayer(layer.id, 'down')}
                            aria-label={`Move ${layer.label} down`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-[2px] border border-[#CCC4B6] bg-white text-[#172B3A] hover:bg-[#EDE9E0] disabled:opacity-40 cursor-pointer"
                          >
                            <ArrowDown className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      <div className="mt-2.5 flex items-center gap-4 text-[11px] text-[#5B6066]">
                        <label className="flex items-center gap-1.5">
                          <span>Fill</span>
                          <input
                            type="color"
                            aria-label={`Fill color for ${layer.label}`}
                            value={layer.fill}
                            onChange={(e) =>
                              handleLayerColorChange(layer.id, 'fill', e.target.value)
                            }
                            className="h-6 w-8 cursor-pointer border border-[#CCC4B6] bg-white p-0.5"
                          />
                        </label>
                        <label className="flex items-center gap-1.5">
                          <span>Stroke</span>
                          <input
                            type="color"
                            aria-label={`Stroke color for ${layer.label}`}
                            value={layer.stroke}
                            onChange={(e) =>
                              handleLayerColorChange(layer.id, 'stroke', e.target.value)
                            }
                            className="h-6 w-8 cursor-pointer border border-[#CCC4B6] bg-white p-0.5"
                          />
                        </label>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Editable Text Nodes */}
              <div className="border border-[#E2DDD3] bg-white p-5">
                <h3 className="text-sm font-semibold text-[#172B3A]">
                  Live Copy Layers ({texts.length})
                </h3>
                <p className="mt-1 text-xs text-[#5B6066]">
                  Edit SVG &lt;text&gt; nodes directly without regenerating artwork.
                </p>

                {texts.length === 0 ? (
                  <p className="mt-4 text-xs text-[#5B6066]">
                    No editable &lt;text&gt; nodes detected in the active SVG.
                  </p>
                ) : (
                  <div className="mt-4 space-y-3">
                    {texts.map((textItem) => (
                      <div key={textItem.id} className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <label
                            htmlFor={`edit-${textItem.id}`}
                            className="text-xs font-medium capitalize text-[#172B3A]"
                          >
                            {textItem.label}
                          </label>
                          <input
                            type="color"
                            aria-label={`Color picker for ${textItem.label}`}
                            value={textItem.fill}
                            onChange={(e) =>
                              handleTextColorChange(textItem.id, e.target.value)
                            }
                            className="h-6 w-8 cursor-pointer border border-[#CCC4B6] bg-white p-0.5"
                          />
                        </div>
                        <Input
                          id={`edit-${textItem.id}`}
                          value={textItem.content}
                          onChange={(e) => handleTextChange(textItem.id, e.target.value)}
                        />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="border border-[#E2DDD3] bg-white p-6 space-y-6">
          <div>
            <h2 className="text-base font-semibold text-[#172B3A]">
              High-Resolution Brand Visual Studio
            </h2>
            <p className="mt-1 text-xs text-[#5B6066]">
              Generate campaign stills at 1K, 2K, or 4K resolution using Nano Banana 3 server-side.
              Requires a billing-enabled API key in Settings &gt; Secrets.
            </p>
          </div>

          <form onSubmit={handleGenerateHighResImage} className="space-y-5">
            <div>
              <label
                htmlFor="highres-image-prompt"
                className="mb-1.5 block text-xs font-medium text-[#172B3A]"
              >
                Editorial Art Direction Prompt
              </label>
              <Textarea
                id="highres-image-prompt"
                rows={3}
                value={imagePrompt}
                onChange={(e) => setImagePrompt(e.target.value)}
                placeholder="Describe lighting, materials, camera angle, and neutral stone backdrop..."
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <span className="mb-1.5 block text-xs font-medium text-[#172B3A]">
                  Output Resolution
                </span>
                <div className="grid grid-cols-3 border border-[#CCC4B6] bg-[#F6F4EF] p-1">
                  {(['1K', '2K', '4K'] as const).map((size) => (
                    <button
                      key={size}
                      type="button"
                      onClick={() => setImageSize(size)}
                      aria-pressed={imageSize === size}
                      className={`min-h-[38px] text-xs font-medium transition-colors cursor-pointer ${
                        imageSize === size
                          ? 'bg-[#172B3A] text-white'
                          : 'text-[#5B6066] hover:text-[#172B3A]'
                      }`}
                    >
                      {size}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label
                  htmlFor="highres-aspect"
                  className="mb-1.5 block text-xs font-medium text-[#172B3A]"
                >
                  Aspect Ratio
                </label>
                <select
                  id="highres-aspect"
                  value={imageAspect}
                  onChange={(e) =>
                    setImageAspect(e.target.value as '1:1' | '3:4' | '4:3' | '16:9')
                  }
                  className="min-h-[46px] w-full rounded-[2px] border border-[#CCC4B6] bg-white px-3 text-sm text-[#202326]"
                >
                  <option value="4:3">4:3 Product / Pillar</option>
                  <option value="16:9">16:9 Storefront Hero</option>
                  <option value="3:4">3:4 Lookbook Portrait</option>
                  <option value="1:1">1:1 Square Frame</option>
                </select>
              </div>

              <div className="flex items-end">
                <Button
                  type="submit"
                  variant="primary"
                  disabled={imageLoading}
                  className="w-full"
                >
                  {imageLoading ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      Rendering {imageSize}
                    </>
                  ) : (
                    `Generate ${imageSize} Image`
                  )}
                </Button>
              </div>
            </div>

            {imageError && (
              <div
                role="alert"
                className="border border-[#B89563] bg-[#F6F4EF] px-4 py-3 text-xs leading-relaxed text-[#172B3A]"
              >
                <span className="font-semibold">Generation Notice:</span> {imageError}
              </div>
            )}
          </form>

          {generatedImage ? (
            <div className="border-t border-[#E2DDD3] pt-6">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#5B6066]">
                <span>
                  Output: {generatedImage.imageSize} · Aspect {generatedImage.aspectRatio}
                </span>
                <a
                  href={generatedImage.imageDataUrl}
                  download={`veyora-visual-${generatedImage.imageSize.toLowerCase()}.png`}
                  className="font-medium text-[#172B3A] underline underline-offset-4"
                >
                  Download PNG
                </a>
              </div>
              <div className="mt-4 overflow-hidden border border-[#E2DDD3] bg-[#F6F4EF]">
                <img
                  src={generatedImage.imageDataUrl}
                  alt={imagePrompt}
                  referrerPolicy="no-referrer"
                  className="max-h-[520px] w-full object-contain"
                />
              </div>
              {generatedImage.caption && (
                <p className="mt-3 text-xs leading-relaxed text-[#5B6066]">
                  {generatedImage.caption}
                </p>
              )}
            </div>
          ) : (
            <div className="border border-dashed border-[#CCC4B6] bg-[#F6F4EF] px-6 py-10 text-center">
              <p className="text-sm font-medium text-[#172B3A]">No rendered campaign asset yet</p>
              <p className="mt-1 text-xs text-[#5B6066]">
                Select 1K, 2K, or 4K above and submit an editorial prompt to generate a visual.
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
