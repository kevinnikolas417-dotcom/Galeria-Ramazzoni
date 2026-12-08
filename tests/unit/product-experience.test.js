import test from 'node:test';
import assert from 'node:assert/strict';

import {
  getExhibitionMediaForColor,
  getMediaListForColor,
  getProductById,
  getVariantForSelection,
} from '../../src/data/products.js';
import { ProductSelection } from '../../src/state/ProductSelection.js';
import { formatCentsToBRL } from '../../src/utils/Formatters.js';
import { validateProductSelection } from '../../src/utils/Validation.js';

test('Piloto Moletom Gola possui 8 mídias reais ordenadas e sem placeholders', () => {
  const pilot = getProductById('rmz-01-moletom-gola');
  assert.ok(pilot);
  const mediaList = getMediaListForColor(pilot, 'preto-onix');
  assert.equal(mediaList.length, 8);

  const expectedRoles = [
    'exposicao',
    'modelo-frente',
    'lifestyle',
    'costas',
    'angulo-45',
    'macro-tecido',
    'detalhe-gola',
    'detalhe-aberto',
  ];

  assert.deepEqual(
    mediaList.map((m) => m.role),
    expectedRoles
  );

  for (const media of mediaList) {
    assert.equal(media.isPlaceholder, false);
    assert.ok(media.srcsetWebp && media.srcsetWebp.includes('.webp'));
    assert.ok(media.fallbackSrc.endsWith('.jpg'));
    assert.ok(media.thumbSrc.endsWith('.webp'));
    assert.ok(media.zoomSrc.endsWith('.webp'));
  }

  const exhibition = getExhibitionMediaForColor(pilot, 'preto-onix');
  assert.equal(exhibition.role, 'exposicao');
});

test('ProductSelection trata combinações indisponíveis sem perder a cor e preserva papel de mídia', () => {
  const selectionStore = new ProductSelection();
  const vestidoId = 'rmz-02-vestido-feminino';

  // Na cor Preto Clássico, tamanho G está disponível
  selectionStore.selectColor(vestidoId, 'preto-classico');
  selectionStore.selectSize(vestidoId, 'G');
  assert.equal(selectionStore.get(vestidoId).size, 'G');

  // Ao trocar para Areia Champagne (onde G é 'unavailable'), mantém a nova cor mas limpa tamanho indisponível com aviso claro
  selectionStore.selectColor(vestidoId, 'areia-champagne');
  const afterColorSwitch = selectionStore.get(vestidoId);
  assert.equal(afterColorSwitch.colorId, 'areia-champagne');
  assert.equal(afterColorSwitch.size, null);
  assert.equal(afterColorSwitch.feedbackType, 'error');
  assert.match(afterColorSwitch.feedbackMessage, /indisponível/i);

  // Validação direta também impede compra de combinação indisponível
  const vestido = getProductById(vestidoId);
  const unavailableVariant = getVariantForSelection(vestido, 'areia-champagne', 'G');
  assert.equal(unavailableVariant.availability, 'unavailable');
  assert.equal(
    validateProductSelection(vestido, { colorId: 'areia-champagne', size: 'G' }).valid,
    false
  );
});

test('Formatters nunca converte null ou valores inválidos em R$ 0,00', () => {
  assert.equal(formatCentsToBRL(null), 'Sob consulta');
  assert.equal(formatCentsToBRL(undefined), 'Sob consulta');
  assert.equal(formatCentsToBRL(-100), 'Sob consulta');
});
