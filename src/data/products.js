/**
 * Catálogo centralizado — RAMAZZONI — THE GALLERY
 *
 * IMPORTANTE (Regra de Integridade Comercial - Seção 5 e 14):
 * Enquanto a tabela comercial definitiva da Ramazzoni (preços finais, SKUs de ERP,
 * composição têxtil homologada e links externos de checkout) estiver pendente,
 * todos os valores numéricos abaixo estão sinalizados explicitamente como
 * DEMONSTRATIVOS / PROVISÓRIOS (`isProvisionalData: true`) para viabilizar
 * testes funcionais da sacola sem induzir o visitante a erro comercial.
 */

export const BRAND_INFO = Object.freeze({
  name: 'RAMAZZONI — THE GALLERY',
  shortName: 'RAMAZZONI',
  slogan: 'Muito mais que roupas.',
  crestImage: '/brand/ramazzoni-crest.svg',
  whatsappCheckoutUrl: 'https://wa.me/5516994299448',
  demonstrativeNotice:
    'Selecione suas peças e finalize para enviar os itens ao WhatsApp oficial da Ramazzoni para confirmação do pedido.',
});

export const STATIONS = Object.freeze([
  {
    index: 0,
    code: '00',
    slug: 'entrada',
    kind: 'intro',
    title: 'RAMAZZONI — THE GALLERY',
    subtitle: 'Muito mais que roupas.',
    description:
      'Percorra uma arquitetura de arcos iluminados onde cada peça é apresentada como obra autoral de alfaiataria casual e conforto contemporâneo.',
    ctaLabel: 'Explorar Galeria',
    productId: null,
  },
  {
    index: 1,
    code: '01',
    slug: 'moletom-gola',
    kind: 'exhibition',
    title: 'Moletom Gola',
    subtitle: 'Exposição 01 · Estrutura & Presença',
    description: 'Gola alta estruturada, fechamento frontal em zíper metálico e etiqueta tecida com brasão dourado Ramazzoni.',
    productId: 'rmz-01-moletom-gola',
  },
  {
    index: 2,
    code: '02',
    slug: 'vestido-feminino',
    kind: 'exhibition',
    title: 'Vestido feminino',
    subtitle: 'Exposição 02 · Fluidez & Silhueta',
    description: 'Corte contemporâneo com caimento fluido pensado para transitar com elegância entre o dia e a noite.',
    productId: 'rmz-02-vestido-feminino',
  },
  {
    index: 3,
    code: '03',
    slug: 'conjunto-estilo-linho',
    kind: 'exhibition',
    title: 'Conjunto estilo linho',
    subtitle: 'Exposição 03 · Textura Natural',
    description: 'Conjunto coordenado de inspiração natural, toque leve e acabamento minimalista.',
    productId: 'rmz-03-conjunto-linho',
  },
  {
    index: 4,
    code: '04',
    slug: 'calca-legging',
    kind: 'exhibition',
    title: 'Calça Legging',
    subtitle: 'Exposição 04 · Movimento & Precisão',
    description: 'Modelagem anatômica de cintura alta com sustentação firme e liberdade de movimento.',
    productId: 'rmz-04-calca-legging',
  },
  {
    index: 5,
    code: '05',
    slug: 'moletom-canguru',
    kind: 'exhibition',
    title: 'Moletom Canguru',
    subtitle: 'Exposição 05 · Design Utilitário Urbano',
    description: 'Capuz estruturado, bolsos funcionais e contraste arquitetônico entre grafite mescla e preto intenso.',
    productId: 'rmz-05-moletom-canguru',
  },
  {
    index: 6,
    code: '06',
    slug: 'encerramento',
    kind: 'outro',
    title: 'A Essência Ramazzoni',
    subtitle: 'História, Curadoria & Contato',
    description:
      'Nascida para unir acabamento criterioso, presença visual e conforto duradouro, a Ramazzoni transforma peças essenciais em identidade.',
    contactNote: 'Canais oficiais de atendimento e vendas externas aguardando homologação para publicação.',
    productId: null,
  },
]);

export const PRODUCTS = Object.freeze([
  {
    id: 'rmz-01-moletom-gola',
    stationIndex: 1,
    stationCode: '01',
    sku: 'RMZ-PROVISORIO-001',
    slug: 'moletom-gola',
    name: 'Moletom Gola',
    shortDescription:
      'Jaqueta de moletom estruturado com gola alta, bolso peitoral com zíper embutido, bolsos laterais e etiqueta bordada Ramazzoni.',
    description:
      'Peça de destaque da abertura da galeria. Apresenta gola alta estruturada, abertura frontal completa em zíper metálico, bolso superior discreto com zíper e acabamento canelado nos punhos e barra com aplicação do emblema dourado Ramazzoni.',
    priceCents: 24990,
    isProvisionalPrice: true,
    isProvisionalPhoto: false,
    provisionalBadge: 'Preço e ficha técnica demonstrativos (foto real da peça)',
    colors: [
      { id: 'preto-onix', label: 'Preto Ônix', hex: '#141414', skuCode: 'PRT' },
    ],
    sizes: ['P', 'M', 'G', 'GG'],
    composition: 'Pendente de homologação oficial da ficha técnica têxtil Ramazzoni.',
    origin: 'Produção nacional — dados oficiais em validação.',
    sizeGuide: [
      { size: 'P', chestCm: 'A confirmar', lengthCm: 'A confirmar', sleeveCm: 'A confirmar' },
      { size: 'M', chestCm: 'A confirmar', lengthCm: 'A confirmar', sleeveCm: 'A confirmar' },
      { size: 'G', chestCm: 'A confirmar', lengthCm: 'A confirmar', sleeveCm: 'A confirmar' },
      { size: 'GG', chestCm: 'A confirmar', lengthCm: 'A confirmar', sleeveCm: 'A confirmar' },
    ],
    images: [
      {
        src: '/products/moletom-gola.jpg',
        alt: 'Moletom Gola preto Ramazzoni com zíper frontal, bolso no peito e etiqueta dourada na barra',
        width: 1024,
        height: 1024,
        isPlaceholder: false,
      },
    ],
    availabilityLabel: 'Disponibilidade demonstrativa',
    approvedLinks: [],
    gallerySide: 'left',
  },
  {
    id: 'rmz-02-vestido-feminino',
    stationIndex: 2,
    stationCode: '02',
    sku: 'RMZ-PROVISORIO-002',
    slug: 'vestido-feminino',
    name: 'Vestido feminino',
    shortDescription:
      'Silhueta versátil e contemporânea. Fotografia e ficha comercial oficial aguardando envio para substituição.',
    description:
      'Exposição dedicada à linha feminina Ramazzoni. Este item utiliza arte técnica sinalizada como provisória até a inclusão da fotografia de estúdio e tabela oficial de medidas e composição.',
    priceCents: 21990,
    isProvisionalPrice: true,
    isProvisionalPhoto: true,
    provisionalBadge: 'Foto e dados comerciais provisórios',
    colors: [
      { id: 'preto-classico', label: 'Preto Clássico', hex: '#171513', skuCode: 'PRT' },
      { id: 'areia-champagne', label: 'Areia Champagne', hex: '#d8cbb8', skuCode: 'ARE' },
    ],
    sizes: ['P', 'M', 'G'],
    composition: 'Pendente de homologação oficial da ficha técnica têxtil Ramazzoni.',
    origin: 'Produção nacional — dados oficiais em validação.',
    sizeGuide: [
      { size: 'P', chestCm: 'A confirmar', lengthCm: 'A confirmar', sleeveCm: 'A confirmar' },
      { size: 'M', chestCm: 'A confirmar', lengthCm: 'A confirmar', sleeveCm: 'A confirmar' },
      { size: 'G', chestCm: 'A confirmar', lengthCm: 'A confirmar', sleeveCm: 'A confirmar' },
    ],
    images: [
      {
        src: '/products/placeholder-vestido.svg',
        alt: 'Arte provisória para Vestido feminino Ramazzoni — aguardando fotografia oficial',
        width: 900,
        height: 1125,
        isPlaceholder: true,
      },
    ],
    availabilityLabel: 'Disponibilidade demonstrativa (asset provisório)',
    approvedLinks: [],
    gallerySide: 'right',
  },
  {
    id: 'rmz-03-conjunto-linho',
    stationIndex: 3,
    stationCode: '03',
    sku: 'RMZ-PROVISORIO-003',
    slug: 'conjunto-estilo-linho',
    name: 'Conjunto estilo linho',
    shortDescription:
      'Conjunto de visual leve com estética natural. Fotografia e ficha técnica oficial aguardando envio.',
    description:
      'Exposição central da galeria dedicada à alfaiataria descomplicada em textura estilo linho. Asset visual e especificações técnicas marcados como provisórios até aprovação dos materiais oficiais.',
    priceCents: 28990,
    isProvisionalPrice: true,
    isProvisionalPhoto: true,
    provisionalBadge: 'Foto e dados comerciais provisórios',
    colors: [
      { id: 'bege-natural', label: 'Bege Natural', hex: '#cfc2ad', skuCode: 'BEG' },
      { id: 'off-white', label: 'Off-White', hex: '#ede8df', skuCode: 'OFF' },
    ],
    sizes: ['P', 'M', 'G', 'GG'],
    composition: 'Pendente de homologação oficial da ficha técnica têxtil Ramazzoni.',
    origin: 'Produção nacional — dados oficiais em validação.',
    sizeGuide: [
      { size: 'P', chestCm: 'A confirmar', lengthCm: 'A confirmar', sleeveCm: 'A confirmar' },
      { size: 'M', chestCm: 'A confirmar', lengthCm: 'A confirmar', sleeveCm: 'A confirmar' },
      { size: 'G', chestCm: 'A confirmar', lengthCm: 'A confirmar', sleeveCm: 'A confirmar' },
      { size: 'GG', chestCm: 'A confirmar', lengthCm: 'A confirmar', sleeveCm: 'A confirmar' },
    ],
    images: [
      {
        src: '/products/placeholder-conjunto-linho.svg',
        alt: 'Arte provisória para Conjunto estilo linho Ramazzoni — aguardando fotografia oficial',
        width: 900,
        height: 1125,
        isPlaceholder: true,
      },
    ],
    availabilityLabel: 'Disponibilidade demonstrativa (asset provisório)',
    approvedLinks: [],
    gallerySide: 'left',
  },
  {
    id: 'rmz-04-calca-legging',
    stationIndex: 4,
    stationCode: '04',
    sku: 'RMZ-PROVISORIO-004',
    slug: 'calca-legging',
    name: 'Calça Legging',
    shortDescription:
      'Modelagem anatômica versátil de alta sustentação. Fotografia e ficha comercial oficial aguardando envio.',
    description:
      'Quarta exposição da galeria, voltada ao conforto técnico e ajuste preciso ao corpo. Imagem e tabela de especificações sinalizadas como provisórias até recebimento do material definitivo.',
    priceCents: 14990,
    isProvisionalPrice: true,
    isProvisionalPhoto: true,
    provisionalBadge: 'Foto e dados comerciais provisórios',
    colors: [
      { id: 'preto-intenso', label: 'Preto Intenso', hex: '#141312', skuCode: 'PRT' },
      { id: 'cacau-escuro', label: 'Cacau Escuro', hex: '#382a22', skuCode: 'CAC' },
    ],
    sizes: ['P', 'M', 'G', 'GG'],
    composition: 'Pendente de homologação oficial da ficha técnica têxtil Ramazzoni.',
    origin: 'Produção nacional — dados oficiais em validação.',
    sizeGuide: [
      { size: 'P', chestCm: 'A confirmar', lengthCm: 'A confirmar', sleeveCm: 'A confirmar' },
      { size: 'M', chestCm: 'A confirmar', lengthCm: 'A confirmar', sleeveCm: 'A confirmar' },
      { size: 'G', chestCm: 'A confirmar', lengthCm: 'A confirmar', sleeveCm: 'A confirmar' },
      { size: 'GG', chestCm: 'A confirmar', lengthCm: 'A confirmar', sleeveCm: 'A confirmar' },
    ],
    images: [
      {
        src: '/products/placeholder-legging.svg',
        alt: 'Arte provisória para Calça Legging Ramazzoni — aguardando fotografia oficial',
        width: 900,
        height: 1125,
        isPlaceholder: true,
      },
    ],
    availabilityLabel: 'Disponibilidade demonstrativa (asset provisório)',
    approvedLinks: [],
    gallerySide: 'right',
  },
  {
    id: 'rmz-05-moletom-canguru',
    stationIndex: 5,
    stationCode: '05',
    sku: 'RMZ-PROVISORIO-005',
    slug: 'moletom-canguru',
    name: 'Moletom Canguru',
    shortDescription:
      'Moletom com capuz estruturado, bolsos frontais estilo canguru, mangas contrastantes pretas e zíperes metálicos.',
    description:
      'Quinta exposição da galeria. Fotografia real disponibilizada no acervo inicial (modelo com capuz, bolso canguru bipartido e três zíperes frontais em contraste grafite mescla e mangas pretas). Preço e ficha técnica permanecem sinalizados como demonstrativos até validação comercial.',
    priceCents: 26990,
    isProvisionalPrice: true,
    isProvisionalPhoto: false,
    provisionalBadge: 'Preço e ficha técnica demonstrativos (foto real acervo)',
    colors: [
      { id: 'grafite-preto', label: 'Grafite Mescla & Preto', hex: '#383a3d', skuCode: 'GRF' },
    ],
    sizes: ['P', 'M', 'G', 'GG'],
    composition: 'Pendente de homologação oficial da ficha técnica têxtil Ramazzoni.',
    origin: 'Produção nacional — dados oficiais em validação.',
    sizeGuide: [
      { size: 'P', chestCm: 'A confirmar', lengthCm: 'A confirmar', sleeveCm: 'A confirmar' },
      { size: 'M', chestCm: 'A confirmar', lengthCm: 'A confirmar', sleeveCm: 'A confirmar' },
      { size: 'G', chestCm: 'A confirmar', lengthCm: 'A confirmar', sleeveCm: 'A confirmar' },
      { size: 'GG', chestCm: 'A confirmar', lengthCm: 'A confirmar', sleeveCm: 'A confirmar' },
    ],
    images: [
      {
        src: '/products/moletom-3-ziper.png',
        alt: 'Moletom com capuz, bolsos frontais canguru, corpo grafite mescla, mangas pretas e três zíperes metálicos',
        width: 1126,
        height: 1408,
        isPlaceholder: false,
      },
    ],
    availabilityLabel: 'Disponibilidade demonstrativa',
    approvedLinks: [],
    gallerySide: 'left',
  },
]);

export function getProductById(productId) {
  return PRODUCTS.find((item) => item.id === productId) || null;
}

export function getProductByStation(stationIndex) {
  return PRODUCTS.find((item) => item.stationIndex === stationIndex) || null;
}

export function getStationByIndex(stationIndex) {
  return STATIONS.find((station) => station.index === stationIndex) || STATIONS[0];
}
