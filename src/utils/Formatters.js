import { validateExternalUrl } from './Validation.js';

const brlFormatter = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
});

export function formatCentsToBRL(cents) {
  if (!Number.isInteger(cents) || cents < 0) {
    return 'Sob consulta';
  }
  return brlFormatter.format(cents / 100);
}

export function formatStationCode(index) {
  const safeIndex = Number.isInteger(index) && index >= 0 ? index : 0;
  return String(safeIndex).padStart(2, '0');
}

export function formatBagCountLabel(totalItems) {
  if (!Number.isInteger(totalItems) || totalItems <= 0) {
    return 'Sacola demonstrativa vazia';
  }
  return totalItems === 1
    ? '1 item na sacola demonstrativa'
    : `${totalItems} itens na sacola demonstrativa`;
}

export function buildWhatsAppOrderMessage(items) {
  if (!Array.isArray(items) || items.length === 0) {
    return '';
  }

  const header =
    'Olá vim pelo site e finalizei minha compra, estou enviando as informações do meu pedido para confirmação:';

  const blocks = items.map((item) => {
    const productLine =
      Number.isInteger(item.quantity) && item.quantity > 1
        ? `- ${item.name} (${item.quantity}x)`
        : `- ${item.name}`;
    const sizeLine = `- ${item.size}`;
    const colorLine = `- ${item.colorLabel}`;
    return `${productLine}\n${sizeLine}\n${colorLine}`;
  });

  return `${header}\n\n${blocks.join('\n\n')}`;
}

export function buildWhatsAppCheckoutUrl(items, baseUrl = 'https://wa.me/5516994299448') {
  const message = buildWhatsAppOrderMessage(items);
  if (!message) {
    return { valid: false, url: null, message: '' };
  }

  const candidateUrl = `${baseUrl}?text=${encodeURIComponent(message)}`;
  const check = validateExternalUrl(candidateUrl);
  if (!check.valid) {
    return { valid: false, url: null, message };
  }

  return { valid: true, url: check.url, message };
}
