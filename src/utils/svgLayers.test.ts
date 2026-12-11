import test from 'node:test';
import assert from 'node:assert/strict';
import {
  extractTopLevelGroupIds,
  moveLayerOrder,
  toggleLayerVisibilityById,
  updateLayerStyleById,
  updateTextNodeContent,
  VEYORA_STARTER_SVG,
} from './svgLayers';

test('VEYORA_STARTER_SVG contains named editable <g> layers', () => {
  const ids = extractTopLevelGroupIds(VEYORA_STARTER_SVG);
  assert.deepEqual(ids, [
    'layer-canvas-backdrop',
    'layer-architectural-frame',
    'layer-monogram-plinth',
    'layer-botanical-accent',
    'layer-brand-typography',
  ]);
});

test('moveLayerOrder moves layers up and down without mutating bounds', () => {
  const layers = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
  assert.deepEqual(
    moveLayerOrder(layers, 'b', 'up').map((l) => l.id),
    ['b', 'a', 'c'],
  );
  assert.deepEqual(
    moveLayerOrder(layers, 'b', 'down').map((l) => l.id),
    ['a', 'c', 'b'],
  );
  assert.deepEqual(
    moveLayerOrder(layers, 'a', 'up').map((l) => l.id),
    ['a', 'b', 'c'],
  );
});

test('toggleLayerVisibilityById, updateLayerStyleById, and updateTextNodeContent update cleanly', () => {
  const toggled = toggleLayerVisibilityById(
    [
      { id: 'l1', visible: true },
      { id: 'l2', visible: false },
    ],
    'l1',
  );
  assert.equal(toggled[0].visible, false);
  assert.equal(toggled[1].visible, false);

  const styled = updateLayerStyleById(
    [{ id: 'l1', fill: '#172B3A', stroke: '#B89563' }],
    'l1',
    { fill: '#263D32' },
  );
  assert.equal(styled[0].fill, '#263D32');
  assert.equal(styled[0].stroke, '#B89563');

  const texts = updateTextNodeContent(
    [{ id: 't1', content: 'VEYORA' }],
    't1',
    'VEYORA INDIA',
  );
  assert.equal(texts[0].content, 'VEYORA INDIA');
});
