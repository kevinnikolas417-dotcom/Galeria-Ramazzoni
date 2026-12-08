// Utilitários de interface compartilhados. DOM somente com createElement/textContent (nunca innerHTML).
export const MESSAGES = {
  invalid_credentials: 'E-mail ou senha inválidos, ou acesso não autorizado.',
  invalid_code: 'Código inválido. Confira o aplicativo autenticador.',
  invalid_request: 'Confira os campos informados.',
  rate_limited: 'Muitas tentativas. Aguarde alguns minutos e tente de novo.',
  upstream_unavailable: 'Serviço indisponível no momento. Tente novamente.',
  csrf_failed: 'Sessão inválida. Recarregue a página.',
  origin_not_allowed: 'Origem não permitida.',
  forbidden: 'Acesso negado.',
  image_too_small: 'Imagem pequena demais (mínimo 480 px no menor lado).',
  image_too_large: 'Imagem grande demais (máximo 12000 px).',
  invalid_image: 'Arquivo de imagem inválido ou corrompido.',
  unsupported_image_type: 'Formato não aceito. Use JPEG, PNG ou WebP.',
  payload_too_large: 'Arquivo acima do limite de 15 MB.',
  too_many_images: 'Limite de 60 fotos por produto atingido.',
  not_published: 'Esta foto ainda não está publicada.',
  conflict: 'Registro duplicado (slug ou SKU já existe).',
  not_editable: 'Este item não pode mais ser editado (já publicado).',
  no_draft_revision: 'Não há revisão em rascunho. Crie uma nova revisão.',
  draft_exists: 'Já existe uma revisão em rascunho.',
  validation_failed: 'Dados inválidos. Confira os campos.',
  insufficient_stock: 'Estoque insuficiente para essa baixa.',
  invalid_reference: 'Referência inválida.',
  unauthenticated: 'Sessão expirada. Entre novamente.',
};
export const messageFor = (res) => MESSAGES[res.data?.error] ?? 'Não foi possível concluir. Tente novamente.';

// Construção de DOM somente com createElement/textContent (nunca innerHTML).
export function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === 'class') node.className = v;
    else if (k === 'text') node.textContent = v;
    else node.setAttribute(k, v);
  }
  node.append(...children);
  return node;
}


