# RAMAZZONI — THE GALLERY
## PRODUCT EXPERIENCE — Especificação da apresentação comercial dos produtos

**Versão:** 1.0  
**Data:** 08/12/2026  
**Ambiente de desenvolvimento:** Google Antigravity  
**Status:** requisitos consolidados para implementação; validação visual e técnica pendente.

> A galeria vende o desejo. A fotografia vende o produto. A interface facilita a compra.

### Documentos de referência

- `RAMAZZONI_THE_GALLERY_ESPECIFICACAO.md` — arquitetura, tecnologias, segurança, responsividade e homologação.
- `RAMAZZONI_THE_GALLERY_GUIA_FOTOGRAFICO.md` — direção fotográfica, fidelidade ao produto, arquivos e otimização.

Este terceiro documento detalha o módulo comercial apresentado ao visitante quando seleciona uma exposição. Complementa os dois documentos anteriores, sem substituir suas regras gerais de arquitetura, segurança ou produção fotográfica. As decisões abaixo consolidam a direção discutida; valores comerciais, exemplos de interface e parâmetros de implementação ainda não homologados não devem ser tratados como dados oficiais ou funcionalidades já entregues.

## 1. Objetivo e escopo

Criar uma experiência editorial de compra, denominada **RAMAZZONI — PRODUCT EXPERIENCE**, integrada à galeria tridimensional. A fotografia é a protagonista. O módulo deve transmitir qualidade, sofisticação, exclusividade e confiança, sem a aparência de um anúncio convencional de marketplace.

O visitante deve conseguir descobrir, observar, comparar variantes e consultar todas as informações necessárias para decidir pela compra, sem perder sua posição na galeria.

**MVP:** abertura e fechamento do painel, galeria fotográfica responsiva, ampliação, informações comerciais cadastradas, seleção de cor e tamanho, guia de medidas, sacola demonstrativa compartilhada e acesso pelo catálogo alternativo. Vídeo opcional quando houver arquivo aprovado.

**Fase comercial posterior:** preço e estoque oficiais sincronizados, cálculo real de frete, condições de pagamento, checkout, pedidos e integrações aprovadas. Não implementar transações reais, login ou backend prematuramente. Não simular confirmação de pedido, pagamento ou entrega.

## 2. Jornada e integração com a galeria

1. O visitante navega pela galeria 3D por scroll, teclado, trilho de estações ou toque.
2. Ao parar em uma estação, aparece o card HTML com nome, preço cadastrado, variantes, botão Ver detalhes e Adicionar à sacola.
3. Em dispositivos com hover, passar o mouse sobre a exposição aproxima suavemente a câmera; afastar o mouse restaura o enquadramento. Hover não abre automaticamente o painel.
4. Clique no quadro ou no botão Ver detalhes inicia a transição cinematográfica. No celular, toque explícito oferece a interação equivalente; o botão Ver detalhes permanece disponível e deve abrir o painel diretamente.
5. Salvar estação, posição e orientação da câmera, progresso de navegação, elemento com foco e variante selecionada antes da abertura.
6. Aproximar a câmera do quadro de modo suave, abrir a interface HTML e transferir o foco ao painel. Não recarregar a página.
7. Suspender o controlador de caminhada e a renderização 3D desnecessária enquanto o painel estiver aberto. O scroll do anúncio não deve mover a câmera.
8. Permitir navegar pelas fotos, ampliar, escolher variantes e consultar informações.
9. Ao fechar, restaurar posição, progresso, variante e foco da galeria. O contador da sacola permanece atualizado.

A transição deve respeitar `prefers-reduced-motion`: oferecer abertura imediata ou movimento mínimo. A interface comercial deve continuar operando quando WebGL estiver indisponível ou seu contexto for perdido.

## 3. Identidade visual e hierarquia editorial

| Elemento | Direção definida |
|---|---|
| Fundo principal | Off-white `#F1EDE5` |
| Texto e botões principais | Preto `#191817` |
| Destaques discretos | Dourado `#B58A3A` |
| Títulos | Tipografia serifada elegante, licenciada |
| Informações e controles | Sans-serif legível |
| Fotografias | Grandes, nítidas, sem molduras decorativas digitais |
| Composição | Espaço em branco, alinhamento, ritmo editorial |
| Idioma | Português brasileiro; nome da experiência pode permanecer em inglês |
| Moeda | BRL, formatação `pt-BR` |

Aplicar os códigos de cor como referência inicial do módulo, sujeitos à aprovação no protótipo e à identidade oficial. Usar o dourado apenas onde houver contraste adequado. Priorizar a roupa e não os elementos da interface. Evitar selos excessivos, banners invasivos, contadores regressivos, descontos piscando, sombras pesadas, bordas ornamentais e textos promocionais sobre a fotografia.

Referências de direção artística discutidas: Loro Piana (tecido e sofisticação), COS (minimalismo), Zara (fotografias em grande escala) e Massimo Dutti (editorial). São referências de conceito, não autorização para copiar layouts, imagens ou marcas.

## 4. Layout desktop

Dividir a área útil em aproximadamente **65% para fotografias e 35% para informações comerciais**. Essa proporção é uma meta de composição, não uma regra rígida para telas estreitas.

```text
┌─────────────────────────────────────────────────────────────────┐
│ ← Voltar à galeria           RAMAZZONI           Sacola (0)       │
├────────┬─────────────────────────────┬──────────────────────────┤
│ Fotos  │                             │ Coleção                  │
│ [01]   │                             │ Nome do produto          │
│ [02]   │      FOTOGRAFIA PREMIUM      │ Preço e pagamento        │
│ [03]   │         PRINCIPAL           │                          │
│ [04]   │                             │ Cor / tamanho            │
│ [...]  │                             │ Guia de medidas          │
│        │                             │ [ Adicionar à sacola ]   │
│        │       02 / 08 · Ampliar      │ [ Comprar agora ]        │
│        │                             │ Descrição / composição   │
│        │                             │ Entrega / devoluções     │
└────────┴─────────────────────────────┴──────────────────────────┘
```

- Cabeçalho minimalista: voltar à galeria, identidade da marca e contador da sacola.
- Miniaturas verticais ou lista de mídia organizada, com indicação clara da foto ativa e rolagem quando necessário.
- Foto principal grande, preservando proporção e enquadramento; controles anterior/próximo, posição atual e ação de ampliar.
- Painel comercial alinhado ao topo e fixo durante a exploração da mídia quando a altura disponível permitir; não ocultar conteúdo nem criar áreas inacessíveis.
- Informações complementares em seções expansíveis, com preço, pagamento, seleção de variantes e ação de compra sempre fáceis de localizar.
- Em telas intermediárias, migrar para layout empilhado quando a composição deixar de ser confortável. Não comprimir a fotografia ou os textos indefinidamente.

## 5. Layout mobile e tablet — Mobile First

```text
┌──────────────────────────┐
│ ‹ Galeria  RAMAZZONI  Bag │
├──────────────────────────┤
│                          │
│      FOTO PRINCIPAL      │
│           3:4            │
│                          │
│         01 / 08    Zoom  │
├──────────────────────────┤
│ Coleção                  │
│ Nome do produto          │
│ Preço e pagamento        │
│ Cor / tamanho / medidas  │
│ Descrição                │
│ Composição e cuidados    │
│ Entrega e devoluções     │
│                          │
├──────────────────────────┤
│ [ Adicionar à sacola ]    │
└──────────────────────────┘
```

- Painel de produto em tela inteira ou quase inteira; não confundir com o card resumido (bottom sheet) da galeria 3D.
- Fotografia ocupando toda a largura disponível e dominando a primeira tela, sem esconder os controles essenciais. Não cortar a peça para preencher a altura do aparelho.
- Carrossel horizontal por toque, indicadores de posição, controles explícitos anterior/próximo e acesso à visualização ampliada.
- Rolagem vertical natural das informações; gestos horizontais da mídia não devem capturar indiscriminadamente a rolagem da página.
- Zoom por pinça na visualização ampliada, com alternativa por botões, sem desabilitar o zoom nativo do navegador.
- Botão de adicionar à sacola acessível em barra inferior fixa quando adequado; reservar espaço no conteúdo e respeitar as áreas seguras de iOS e Android. Não encobrir fotos, campos ou informações.
- Áreas de toque de pelo menos 44 × 44 CSS px como meta; controles com rótulos, feedback visível e contraste adequado.
- Preservar imagem ativa, variante, posição de leitura e sacola ao girar o dispositivo.
- Usar CSS Grid/Flexbox, unidades `svh`/`dvh` e `env(safe-area-inset-*)` quando aplicável. Evitar rolagem horizontal indesejada.
- Um único catálogo e estado comercial para desktop, tablet, mobile e fallback; não duplicar a aplicação.

## 6. Galeria de mídia — a fotografia é protagonista

A imagem da exposição 3D continua sendo a foto frontal isolada em manequim invisível ou suporte oculto, com fundo off-white e proporção 3:4. Moldura e luz do museu pertencem à cena, não ao arquivo fotográfico.

Ordem editorial proposta para a cor de destaque no painel:

| Ordem | Mídia | Finalidade |
|---|---|---|
| 01 | Frente em manequim invisível | Apresentação fiel da peça |
| 02 | Modelo de frente | Demonstrar caimento |
| 03 | Lifestyle | Valorizar o produto em contexto editorial |
| 04 | Costas da peça | Mostrar construção traseira |
| 05 | Perspectiva 45° | Evidenciar volume e modelagem |
| 06 | Macro do tecido | Mostrar textura real |
| 07 | Detalhe funcional | Gola, zíper, bolso ou outro elemento existente |
| 08 | Acabamento | Punhos, barras, costuras ou detalhe equivalente |
| 09+ | Modelo de costas/lateral e vídeo opcional | Complementar a experiência |

A fotografia lifestyle é uma ampliação da sequência inicialmente definida no guia fotográfico. Não eliminar a foto de caimento traseiro/lateral da produção: preservar as oito famílias originais de cobertura e acrescentar lifestyle quando aprovado. A ordenação e a quantidade adicional serão validadas no piloto.

### 6.1 Fidelidade e variantes

- Exibir somente fotografias autorizadas e vinculadas ao produto e à cor selecionada; atualizar miniaturas, imagem principal e zoom em conjunto.
- Não recolorir imagens via filtros CSS nem mostrar outra cor como se fosse a escolhida. Fotos ilustrativas de construção, quando necessárias, devem ser identificadas claramente.
- Ao trocar cor, abrir a primeira imagem correspondente à nova variante, ou preservar o mesmo papel fotográfico quando houver equivalente. Nunca deixar a mídia anterior associada ao novo rótulo.
- Manter o mesmo modelo, styling e luz dentro de uma sequência humanizada quando possível. Não inventar detalhes, composição, medidas ou desempenho do tecido.
- Não usar placeholders de terceiros como fotos comerciais definitivas. Se não houver foto aprovada da variante, indicar indisponibilidade de imagem; não simular a peça.

### 6.2 Ampliação e vídeo

- Abrir lightbox com fundo neutro, imagem de alta resolução, contador, fechar, anterior/próximo e zoom; permitir teclado e toque.
- Não misturar a resolução econômica do quadro WebGL com a qualidade do painel HTML. Usar os arquivos comerciais diretos.
- Ao fechar o lightbox, retornar ao mesmo ponto do painel, preservando a foto ativa.
- Vídeo curto opcional com poster aprovado, reprodução iniciada pelo visitante e controles de pausa; não reproduzir áudio automaticamente. Sem depender de vídeo para informações essenciais.

## 7. Imagens: formatos, resoluções e integração

Manter o padrão do guia fotográfico, sem carregar originais pesados na página pública.

| Uso | Dimensões de referência | Formato |
|---|---|---|
| Original de produção (privado) | 2400 × 3200 ou superior | RAW/TIFF/PNG/JPEG original |
| Miniatura | 240 × 320 | WebP |
| Painel responsivo | 480 × 640, 768 × 1024, 1200 × 1600 | AVIF/WebP |
| Foto de exposição alta | 1536 × 2048 | WebP / KTX2 validado |
| Zoom sob demanda | 1800 × 2400 | AVIF/WebP |

Usar sRGB, `picture`, `srcset`, `sizes`, largura/altura ou `aspect-ratio`, e `object-fit: contain` para vistas completas. Manter nitidez, textura e cores; qualidade e pesos devem ser avaliados em conjunto. Carregar inicialmente a foto ativa, adiando as demais; pré-carregar apenas mídia próxima quando viável. Solicitar a imagem de zoom somente quando usada. O vídeo não deve bloquear a abertura do anúncio.

Padrão de caminhos: `public/products/<produto>/<cor>/<sku>-<cor>-<tipo>-<largura>x<altura>.<ext>`. Cadastrar arquivos, dimensões, formatos, papel fotográfico, texto alternativo e ordenação em `src/data/products.js`. Nunca publicar originais privados, referências internas ou autorizações de modelos em `public/`.

## 8. Informações comerciais e ordem de apresentação

| Campo | Apresentação / requisito |
|---|---|
| Coleção | Identificação editorial, se cadastrada |
| Nome do produto | Título principal |
| Descrição curta | Uma frase objetiva, aprovada |
| Preço | Reais, em destaque; sem inventar valor |
| Preço promocional | Apenas se válido, com condições reais |
| PIX | Valor e eventual desconto verificados |
| Cartão | Parcelas, juros e valor total quando aplicáveis |
| Cores | Seletores circulares com nome legível e estado selecionado |
| Tamanhos | Botões claros, disponibilidade por combinação de cor e tamanho |
| Guia de medidas | Painel acessível, tabela em centímetros e orientações de medição |
| Estoque | Disponibilidade da variante, sem urgência ou escassez fictícias |
| Adicionar à sacola | Ação principal, após selecionar variante válida |
| Comprar agora | Ação comercial futura; habilitar apenas com destino aprovado |
| Descrição completa | Texto editorial e características verificadas |
| Composição e origem | Ficha técnica oficial; manter origem prevista no documento mestre |
| Cuidados | Instruções oficiais de conservação e lavagem |
| Frete e prazo | Consulta por CEP somente com integração real |
| Trocas e devoluções | Política oficial, acessível antes da compra |

Preço e pagamento devem estar próximos, sem obrigar o usuário a abrir uma seção para descobrir condições essenciais. Organizar detalhes complementares em accordions acessíveis. Nome, preço e disponibilidade não podem depender somente de imagens. Não inventar alegações como qualidade certificada, descontos, frete grátis ou características técnicas.

No MVP, campos sem dados confirmados devem ser omitidos ou indicar claramente que a informação está indisponível. Se forem necessários exemplos para homologação, identificar o ambiente e os dados como demonstrativos. Não apresentar preços fictícios como oferta pública. As formas de pagamento PIX e cartão são possibilidades previstas, não condições comerciais aprovadas.

## 9. Variantes e sacola compartilhada

- Exigir cor e tamanho válidos antes da inclusão; não selecionar automaticamente uma opção indisponível.
- Identificar combinações indisponíveis e apresentar mensagem clara sem perder a escolha de cor. Não permitir comprar uma variante não cadastrada.
- A foto, nome de cor, preço aplicável e disponibilidade devem refletir o mesmo estado de produto/variante.
- Não confundir SKU do produto com SKU da variante quando houver códigos distintos. Usar identificadores estáveis.
- Adicionar à sacola deve atualizar contador e subtotal, exibir confirmação discreta e acessível e permitir continuar explorando.
- Itens iguais podem ser agrupados pela variante; cores e tamanhos diferentes permanecem separados. Permitir ajustar quantidades, remover itens e recuperar a sacola ao recarregar a página.
- Persistir somente IDs, variantes, quantidades e versão do formato local. Resolver preços e mídia a partir do catálogo vigente; tratar dados antigos ou adulterados.
- Sacola é uma intenção de compra, não reserva de estoque nem confirmação de pedido. Compartilhar o mesmo `BagStore` entre galeria, anúncio e catálogo alternativo.
- No MVP, ação Comprar agora e consulta de frete não executam transações; manter indisponíveis ou em demonstração explícita. Na fase futura, utilizar integração comercial aprovada.

## 10. Linguagens e arquitetura do módulo

Manter a stack já definida: HTML5 semântico, CSS3, JavaScript ES Modules, Three.js/WebGL para a galeria, GSAP/ScrollTrigger para a câmera, Vite/npm/Node.js LTS para desenvolvimento e build, Git para versionamento. A interface comercial deve ser HTML/CSS, não texto ou botão desenhado dentro do canvas. Não introduzir novo framework nem biblioteca sem justificar e aprovar.

Estrutura proposta de extensão do repositório existente (adaptar aos nomes já implementados, sem duplicar módulos):

```text
ramazzoni-the-gallery/
├── docs/
│   ├── ESPECIFICACAO.md
│   ├── GUIA_FOTOGRAFICO.md
│   └── PRODUCT_EXPERIENCE.md
├── public/products/
│   └── <produto>/<cor>/...
├── src/
│   ├── main.js
│   ├── data/products.js
│   ├── state/
│   │   ├── BagStore.js
│   │   └── ProductSelection.js       # extensão proposta
│   ├── ui/
│   │   ├── ProductCard.js
│   │   ├── BottomSheet.js
│   │   ├── ProductDetails.js        # orquestra o painel editorial
│   │   ├── product/                 # subcomponentes propostos
│   │   │   ├── ProductMedia.js
│   │   │   ├── ProductLightbox.js
│   │   │   ├── VariantSelector.js
│   │   │   ├── ProductInformation.js
│   │   │   └── SizeGuide.js
│   │   ├── ShoppingBag.js
│   │   └── FallbackCatalog.js
│   ├── navigation/                  # controlador de câmera existente
│   ├── performance/AssetLoader.js
│   ├── utils/{Validation,Formatters}.js
│   └── styles/
│       ├── tokens.css
│       ├── product-experience.css
│       └── responsive.css
└── tests/{unit,e2e}/
```

Responsabilidades: `ProductDetails` coordena abertura, foco e fechamento; `ProductMedia` seleciona arquivos e navegação; `ProductLightbox` controla ampliação; `VariantSelector` valida variantes; `ProductInformation` renderiza informações; `SizeGuide` apresenta medidas; `BagStore` centraliza a sacola. O controlador de navegação conserva/restaura o estado da cena. Não permitir que a camada 3D calcule pagamentos, estoque ou pedidos.

### 10.1 Contrato de dados sugerido

Exemplo estrutural, não dados reais. Adaptar ao esquema existente e validar campos antes de renderizar.

```js
{
  id: 'produto-exemplo',
  slug: 'produto-exemplo',
  name: 'Produto de demonstração',
  collection: null,
  shortDescription: null,
  description: null,
  composition: null,
  origin: null,
  care: [],
  sizeGuide: null,
  currency: 'BRL',
  variants: [
    {
      sku: 'SKU-EXEMPLO',
      colorId: 'preto',
      colorName: 'Preto',
      swatch: '#191817',
      size: 'M',
      priceCents: null,
      compareAtPriceCents: null,
      availability: 'unknown',
      mediaSetId: 'produto-exemplo-preto'
    }
  ],
  mediaSets: {
    'produto-exemplo-preto': [
      // { id, role, alt, sources, width, height, order }
    ]
  },
  payment: null,
  shipping: null,
  returnsPolicy: null,
  purchaseUrl: null
}
```

Usar valores monetários em centavos inteiros, não cálculos financeiros com ponto flutuante. Não converter `null` em R$ 0,00. Mídia compartilhada entre tamanhos da mesma cor pode ser referenciada pelo `mediaSetId`, evitando duplicação. Esquema proposto, sujeito à revisão do código existente; não define API de produção.

## 11. Segurança, privacidade e integridade comercial

Aplicar integralmente as seções de segurança do documento mestre. O painel roda em ambiente não confiável: qualquer dado no navegador pode ser alterado. A sacola e a interface não são fontes de verdade para transações.

### 11.1 MVP público

- HTTPS e cabeçalhos de segurança na hospedagem, incluindo CSP restritiva compatível com os recursos aprovados, proteção contra clickjacking e `X-Content-Type-Options: nosniff`.
- Renderizar dados de produto com `textContent` e APIs DOM seguras; evitar `innerHTML` com conteúdo externo, execução dinâmica de código e scripts não autorizados. Sanitizar HTML rico apenas quando indispensável.
- Validar tipos, comprimentos, IDs, SKUs, combinações de cor/tamanho, quantidades e URLs. Limitar quantidades e tamanho do armazenamento local; recuperar falhas de parsing sem travar o site.
- Validar links de compra por HTTPS e domínios aprovados; impedir redirecionamentos arbitrários e protocolos perigosos. Usar `rel="noopener noreferrer"` quando aplicável.
- Não colocar dados de cartão, CPF, endereço, senha, tokens privados ou credenciais no LocalStorage, no bundle, em variáveis `VITE_*`, no repositório ou em logs.
- Não coletar CEP, dados pessoais ou pagamento sem finalidade e integração aprovadas. Não ativar analytics/pixels por padrão; seguir as diretrizes LGPD do documento mestre.
- Publicar apenas mídias autorizadas; remover metadados desnecessários e manter originais/autorizações privados.
- Fixar versões e lockfile, revisar dependências, executar verificações de vulnerabilidades e segredos; não autorizar instalação desconhecida ou deploy automático.

### 11.2 Comércio real — somente após aprovação

- Backend ou plataforma comercial confiável valida preços, descontos, estoque, frete e total do pedido; nunca confiar nos valores enviados pelo navegador.
- Preferir checkout hospedado por provedor confiável. Não coletar ou armazenar número de cartão, CVV ou credenciais de pagamento no front-end.
- Validar pagamento no servidor antes de confirmar pedido; verificar assinatura de webhooks, idempotência e proteção contra repetição.
- Se houver contas de clientes ou administração, aplicar autenticação segura, autorização por recurso, MFA administrativo, proteção de sessão e CSRF quando aplicável.
- Utilizar segredos no servidor, controle de acesso mínimo, logs protegidos, limites de requisição e revisão de privacidade. Realizar avaliação de segurança antes de ativar compra real.

## 12. Desempenho e acessibilidade

- Preservar o carregamento progressivo e os quatro níveis de qualidade adaptativa da galeria. A qualidade reduzida do WebGL não deve limitar permanentemente a nitidez das fotos comerciais.
- Pausar renderização 3D e animações de câmera quando o painel estiver aberto, exceto durante transições necessárias; retomar corretamente ao fechar.
- Carregar mídias por demanda, limitar pré-carregamento, descartar recursos sem uso e tratar falhas de rede sem perder variante ou sacola.
- Metas do site: LCP ≤ 2,5 s, INP ≤ 2,5 s/200 ms e CLS ≤ 0,1, conforme documento mestre; metas, não resultados garantidos. Medir também tempo de abertura do painel, carregamento da primeira foto e zoom em rede limitada.
- Objetivo WCAG 2.2 AA: elementos semânticos, contraste, foco visível, textos alternativos, labels de cor e tamanho, seleção perceptível sem depender apenas de cor.
- Para painel modal, usar semântica de diálogo, foco inicial apropriado, contenção de foco, fundo inerte e retorno de foco ao fechar. Escape fecha primeiro a ampliação, depois o painel.
- Accordions com `aria-expanded`, controles de mídia acessíveis por teclado e anúncio discreto de alterações na sacola, sem anunciar cada frame ou movimento de câmera.
- Preservar acesso pelo catálogo alternativo e respeitar redução de movimento. Não impedir zoom nativo nem exigir gestos complexos para completar ações essenciais.

## 13. Desenvolvimento e homologação

### 13.1 Ordem de implementação

1. Inspecionar o código existente e ler os três documentos; apresentar plano e arquivos afetados.
2. Construir o painel editorial com HTML/CSS responsivo e dados de demonstração identificados.
3. Integrar abertura/fechamento, câmera, foco e suspensão da renderização.
4. Implementar mídia responsiva, troca de fotos e lightbox.
5. Implementar seleção de variantes, informações comerciais, guia de medidas e sacola compartilhada.
6. Validar o piloto do Moletom Gola preto com fotografias aprovadas. Ajustar fundo, escala, proporções, ordem de mídia e tipografia antes de replicar para os demais produtos.
7. Testar fallback, acessibilidade, desempenho e segurança; registrar evidências e pendências.
8. Somente depois da homologação do MVP, planejar as integrações comerciais reais.

### 13.2 Matriz de testes

Testar as resoluções do documento mestre: 320×568, 360×800, 390×844, 393×852, 430×932, 768×1024, 1366×768 e 1920×1080; Safari iOS, Chrome Android, Chrome Desktop, Edge e Firefox. Testar teclado, toque, orientação, rede limitada, redução de movimento e ausência/perda de WebGL. Usar aparelhos físicos quando disponíveis; emulação não valida a GPU real.

### 13.3 Checklist de aceite (pendente)

- [ ] Card e clique/toque abrem o anúncio correto, sem recarregar a página.
- [ ] Hover não abre o anúncio involuntariamente; mobile não depende de hover.
- [ ] Abrir/fechar repetidamente não causa saltos, vazamentos ou perda do estado da galeria.
- [ ] Scroll do painel não desloca a câmera; retornar restaura posição e foco.
- [ ] Desktop mantém a fotografia como elemento dominante (aprox. 65/35).
- [ ] Mobile apresenta fotografia em grande escala, sem cortes da peça, com carrossel funcional e barra inferior sem sobreposição indevida.
- [ ] Miniaturas, contador, zoom, lightbox, gestos e teclado funcionam corretamente.
- [ ] A troca de cor atualiza todas as mídias e dados relacionados; não há imagem errada após trocas rápidas ou falha de rede.
- [ ] Tamanhos indisponíveis são tratados; inclusão na sacola exige variante válida.
- [ ] Contador, quantidade, subtotal demonstrativo e persistência funcionam em toda a aplicação.
- [ ] Preço, condições de pagamento, estoque e frete são reais e verificados ou claramente demonstrativos/indisponíveis.
- [ ] Fotos e informações técnicas estão aprovadas; não há dados ou alegações inventadas.
- [ ] Não há solicitação de pagamento real, coleta de cartão ou confirmação fictícia de pedido no MVP.
- [ ] Painel e sacola funcionam sem WebGL e com movimento reduzido.
- [ ] Testes de foco, Escape, contraste, leitura, zoom e toque concluídos.
- [ ] Verificações de XSS, validação de dados/URLs, armazenamento, dependências e segredos executadas.
- [ ] Métricas de desempenho documentadas com dispositivo, navegador e condição de rede.
- [ ] Capturas desktop/mobile e relatório de homologação entregues; erros e limitações registrados.

## 14. Decisões abertas e controle de alterações

| Item | Situação |
|---|---|
| Layout editorial, destaque de fotos, seleção e retorno à galeria | Direção consolidada neste documento |
| Proporção 65/35, paleta exata e ordem das mídias | Referências para validar visualmente no piloto |
| Lifestyle adicional e vídeo | Complementos propostos; dependem de mídia aprovada |
| Nomes dos novos módulos e esquema de dados | Propostas técnicas; adaptar sem duplicação ao código existente |
| Preços, descontos, composição, tamanhos, estoque, guias e políticas | Dependem de cadastro oficial da Ramazzoni |
| PIX, cartão, parcelamento e frete | Condições e fornecedores não definidos |
| Backend, banco de dados, checkout, hospedagem e domínio | Decisões futuras, não autorizadas por este documento |
| Implementação e testes reais | Pendentes; este documento não certifica que o site está pronto |

Registrar mudanças de escopo, stack, segurança e arquitetura no changelog e solicitar aprovação antes de executá-las. Não alterar os dois documentos anteriores silenciosamente. Ao aprovar a sequência fotográfica ampliada, atualizar também o guia fotográfico e sua versão.

## 15. Instrução permanente ao Google Antigravity

Leia integralmente este arquivo e os documentos `RAMAZZONI_THE_GALLERY_ESPECIFICACAO.md` e `RAMAZZONI_THE_GALLERY_GUIA_FOTOGRAFICO.md` antes de modificar o projeto. Trate a Product Experience como um módulo integrado da galeria, não como uma segunda aplicação ou uma página genérica de marketplace.

Apresente o plano e os arquivos afetados, preserve a stack aprovada e reaproveite o catálogo, o estado da sacola e o controlador de câmera existentes. Priorize as fotografias, a experiência mobile, a acessibilidade e a segurança. Comece pelo Moletom Gola preto como piloto. Use apenas dados e mídias aprovados ou explicitamente demonstrativos. Não invente informações comerciais.

Execute os testes locais de interface, integração e segurança. Apresente capturas desktop/mobile, métricas medidas, resultados dos testes e limitações reais. Atualize README, AGENTS.md e documentação de testes com as regras pertinentes, sem sobrescrever decisões existentes. Não declare concluído sem evidências de funcionamento. Não publique nem habilite pagamentos reais sem autorização expressa.
