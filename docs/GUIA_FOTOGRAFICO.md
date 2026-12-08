# RAMAZZONI — THE GALLERY
## Guia de direção fotográfica, produção e entrega de imagens

**Versão:** 1.0 — 07/12/2026  
**Documento complementar:** `RAMAZZONI_THE_GALLERY_ESPECIFICACAO.md`  
**Conceito:** Muito mais que roupas.

> Uma peça de roupa apresentada como uma obra de arte, sem perder a fidelidade necessária para vender moda online.

Este guia traduz a arquitetura e a experiência mobile já definidas no documento mestre em uma proposta de padrão fotográfico. A referência Maison Arc Gallery apresenta peças isoladas em quadros verticais, com iluminação quente no ambiente. Os enquadramentos, códigos de cor, dimensões e orçamentos abaixo são recomendações iniciais para aprovação em protótipo; não representam imagens produzidas ou desempenho já homologado.

## 1. Direção criativa

A fotografia deve parecer uma campanha de moda editorial contemporânea: sofisticada, minimalista, natural e atemporal. O corredor 3D é a cenografia; a roupa é a protagonista.

- Identidade: preto, dourado, bege, off-white e madeira escura, conforme o documento mestre.
- Priorizar fotografias dos produtos reais da Ramazzoni.
- Manter cor, proporções, tecido, textura, costuras, estampas, bolsos, zíperes, cordões, comprimento e modelagem fiéis à peça física.
- Usar a mesma linguagem de luz, fundo, escala e tratamento em toda a coleção.
- Evitar estética de anúncio promocional, textos, selos, preços, bordas, marcas d'água, colagens, acessórios desnecessários e cenários poluídos nas imagens de exposição.
- Não inserir moldura, vidro, banco, parede ou spotlight no arquivo da fotografia principal. Esses elementos pertencem à cena Three.js.
- A luz quente da galeria deve criar atmosfera ao redor do quadro, sem tingir excessivamente as cores da roupa.

## 2. Famílias de imagens e onde aparecem

| Família | Uso no site | Estética | Proporção sugerida |
|---|---|---|---|
| Exposição principal | Quadro na parede 3D | Peça isolada, vista frontal, composição simétrica | 3:4 |
| Comercial | Painel, catálogo alternativo e sacola | Peça isolada e ângulos completos | 3:4 |
| Humanizada | Painel de detalhes | Modelo vestindo a peça, mostrando caimento real | 3:4 |
| Detalhes / still | Galeria ampliada do produto | Close de tecido e acabamento | 3:4 |
| Institucional | Entrada, sobre a marca e encerramento | Campanha editorial, produção e bastidores | 16:9 desktop; 9:16 mobile |
| Fallback | Entrada estática e alternativa sem WebGL | Render da própria galeria 3D | 16:9 desktop; 9:16 mobile |

As fotos comerciais e humanizadas são conteúdos distintos. Não substituir a exposição principal por uma foto de modelo aleatória. No MVP, as roupas são fotografias aplicadas a quadros 3D, não modelos tridimensionais de tecido.

## 3. Foto principal — padrão obrigatório das cinco exposições

### 3.1 Composição

- Formato vertical **3:4**, sem distorção.
- Mestre recomendado: 2400 × 3200 px ou maior, mantendo proporção.
- Peça frontal, inteira, centralizada horizontal e verticalmente, com postura natural.
- Preferir manequim invisível ou suporte oculto, preservando volume e estrutura; para um conjunto, organizar as duas peças de modo equilibrado, sem sobreposição que esconda características.
- Não cortar capuz, gola, mangas, punhos, cintura, barra ou pernas.
- Área útil: iniciar com a peça ocupando aproximadamente 75–82% da altura do quadro, com margem lateral mínima de 8% de cada lado. Ajustar pela silhueta; nunca deformar a peça para atingir essas metas.
- Usar o mesmo centro óptico e escala aparente entre as variantes do mesmo produto. Peças de comprimentos diferentes não precisam ter o mesmo tamanho físico no quadro.
- Reservar a faixa externa de aproximadamente 8–12% como margem de segurança. A moldura 3D não deve cobrir nenhuma parte da roupa.
- Fundo de referência: off-white quente suave (`#F1EDE5`), fosco e uniforme; código proposto, sujeito à calibração no protótipo. A cor precisa contrastar também com peças claras.
- Sombra de contato muito leve, se necessária. Não adicionar sombras duras artificiais, vinhetas fortes ou reflexos de vidro à fotografia.

```text
         QUADRO 3:4 — FOTO SEM MOLDURA
        ┌────────────────────────┐
        │      margem superior   │
        │                        │
        │        PRODUTO         │
        │        INTEIRO         │
        │      CENTRALIZADO      │
        │                        │
        │      margem inferior   │
        └────────────────────────┘
```

### 3.2 Arquivos do mesmo produto

Entregar um original de alta resolução, um recorte limpo com transparência quando a produção permitir e uma versão final com fundo off-white. A versão com fundo é a principal textura do quadro; a transparência serve para composição e futuros ajustes. Não usar transparência artificial nas áreas opacas do tecido. Verificar especialmente bordas escuras, capuz, cordões e tecidos claros.

### 3.3 Variantes de cor

Fotografar fisicamente cada cor que será anunciada. Repetir posição da câmera, iluminação, fundo e enquadramento. Não publicar uma cor criada somente por recoloração digital sem confrontá-la com a peça real e aprová-la. O quadro deve trocar para a foto correspondente à cor selecionada, sem distorcer o produto.

## 4. Fotos comerciais, humanizadas e de detalhes

| Foto | Enquadramento e finalidade |
|---|---|
| Frente | Peça completa; confirmar desenho e proporções |
| Costas | Peça completa; mostrar acabamento e construção traseira |
| 45 graus / lateral | Mostrar volume, espessura e perfil da modelagem |
| Modelo — frente | Mostrar comprimento e caimento no corpo |
| Modelo — costas ou lateral | Mostrar ajuste e proporções reais |
| Detalhe 1 | Textura do tecido, sem suavização excessiva |
| Detalhe 2 | Elemento funcional específico do produto |
| Detalhe 3 | Costura, acabamento, barra ou elemento adicional |

A frente da exposição pode servir também como primeira foto comercial; não é necessário duplicar a captura. Para um primeiro MVP, selecionar pelo menos oito imagens por modelo de produto na cor de destaque. Nas demais cores, priorizar frente, costas e foto humanizada frontal da própria variante; complementar com detalhes quando a cor, material ou acabamento forem diferentes. Fotos de outra cor devem ser identificadas como ilustrativas de construção, nunca exibidas como se fossem a variante selecionada.

### Modelos e styling

- Expressões naturais e poses discretas; privilegiar postura relaxada, braços naturais e movimentos que mostrem o caimento.
- Fotografar em estúdio neutro ou arquitetura minimalista; não usar cenário que dispute atenção com a peça.
- Utilizar acessórios e complementos neutros. Não ocultar bolso, cintura, gola ou barra com mãos e acessórios.
- Uma sequência do mesmo produto deve manter modelo, styling, luz e tratamento coerentes. Quando a finalidade for demonstrar a diversidade de caimento, usar modelos diferentes de forma deliberada e identificar as medidas autorizadas e o tamanho vestido.
- Não remodelar corpos nem alterar artificialmente o ajuste da roupa.

## 5. Roteiro fotográfico por estação

A lista de cinco produtos segue o documento mestre; confirmar a variante de destaque e todos os atributos na amostra física antes de produzir.

| Estação | Produto | Foto de exposição | Fotos de detalhe prioritárias |
|---|---|---|---|
| 01 | Moletom Gola | Frente, gola e mangas visíveis | Gola, fechamento se houver, tecido, punhos e barra |
| 02 | Vestido feminino | Silhueta completa e comprimento visível | Decote, textura, costuras, cintura e barra conforme a peça |
| 03 | Conjunto estilo linho | Parte superior e short juntos, composição equilibrada | Textura, cós, cordão, bolsos e acabamento |
| 04 | Calça Legging | Frente inteira, cós e pernas visíveis | Cós, costuras, tecido e barra; fotos vestidas para caimento |
| 05 | Moletom Canguru | Frente, capuz e bolso visíveis | Capuz, bolso canguru, tecido, punhos e barra |

Não inserir detalhes não existentes. Por exemplo, um fechamento, um bolso ou uma costura só deve ser mostrado se realmente fizer parte do SKU fotografado. Alegações de composição, desempenho ou transparência exigem validação comercial independente da fotografia.

## 6. Montagem do estúdio

### Preparação da peça

1. Identificar SKU, cor, tamanho e lote da amostra.
2. Conferir peça física, retirar fiapos, poeira e vincos acidentais com técnica apropriada ao tecido.
3. Organizar costuras, mangas e barras de modo natural; não esticar a peça além do seu caimento.
4. Registrar uma foto de referência da cor com cartão cinza ou alvo de cor sob a mesma luz.

### Luz e câmera

- Fundo fosco uniforme, neutro, sem reflexos ou textura evidente.
- Luz principal difusa de grande área a aproximadamente 45°; preenchimento suave no lado oposto e luz de separação discreta apenas quando necessária.
- Usar luzes com temperatura consistente, de preferência na faixa de 5000–5600 K; não misturar luz amarela e branca sem intenção editorial.
- Fotografar em RAW quando disponível, com balanço de branco consistente e exposição manual. Se usar celular, travar exposição/foco e evitar filtros automáticos de beleza e HDR exagerado.
- Tripé, câmera alinhada ao centro da peça e distância repetível. Evitar grande angular próxima, que deforma as proporções.
- Em câmera com controle manual, ponto de partida de ISO 100–200 e f/5.6–f/8 quando aplicável; ajustar velocidade conforme iluminação e movimento. São referências, não valores fixos.
- Separar iluminação da fotografia e da galeria: a foto do produto deve preservar cor; a iluminação quente é aplicada à arquitetura.

## 7. Tratamento e uso de inteligência artificial

### Permitido

Remoção de poeira, fiapos e amassados ocasionais, ajustes moderados de exposição e balanço de branco, recorte, alinhamento, remoção de fundo e correção de distorção de lente. IA pode auxiliar nesses processos ou na criação de cenários institucionais, com revisão humana.

### Não permitido sem correção e validação da amostra

Alterar cor, estampa, comprimento, caimento, largura, gramatura aparente, textura, posição de bolso, zíper, cordão, costura, ponteira, ribana ou outros elementos do produto. Não criar bolsos, forros ou acabamentos inexistentes. Não aplicar suavização que apague a trama do tecido nem nitidez que simule detalhes falsos.

Fotos geradas com IA não substituem automaticamente fotos comerciais reais. Usar imagens sintéticas de produto apenas quando aprovadas por comparação com a amostra física e devidamente identificadas quando seu caráter ilustrativo for relevante. Preservar originais para auditoria interna.

## 8. Resoluções, formatos e orçamento inicial

Os tamanhos abaixo são metas de exportação; qualidade e peso devem ser avaliados em conjunto. Não comprimir até perder textura visível ou introduzir halos e artefatos.

| Arquivo | Dimensões sugeridas | Formato | Peso-alvo inicial |
|---|---|---|---|
| Original de edição | 2400×3200 ou maior | RAW/TIFF/PNG/JPEG original | Sem limite rígido; fora do build |
| Recorte de produção | 2400×3200 | PNG com alpha | Fora do build |
| Exposição compacta | 384×512 | WebP / KTX2 quando validado | 30–90 KB em WebP |
| Exposição padrão | 768×1024 | WebP / KTX2 quando validado | 70–180 KB em WebP |
| Exposição de alta qualidade | 1536×2048 | WebP / KTX2 quando validado | 150–400 KB em WebP |
| Detalhes responsivos | 480×640, 768×1024, 1200×1600 | AVIF/WebP | 40–300 KB conforme resolução |
| Zoom sob demanda | 1800×2400 | AVIF/WebP | 200–600 KB |
| Miniatura | 240×320 | WebP | 15–45 KB |
| Entrada desktop | 1920×1080 | AVIF/WebP | 150–350 KB |
| Entrada mobile | 1080×1920 | AVIF/WebP | 100–250 KB |

- Trabalhar com perfil de cor sRGB nas exportações web; manter perfil coerente e testar em diferentes telas.
- KTX2/Basis é uma opção para texturas da GPU, não substitui os arquivos HTML AVIF/WebP. Testar modo de compressão, mipmaps, detalhes do tecido, proporção e compatibilidade antes de adotar. O peso de KTX2 será medido separadamente.
- O perfil gráfico mais econômico pode reduzir a resolução do quadro 3D, mas não deve reduzir permanentemente a qualidade das fotos abertas no painel de detalhes.
- Usar imagens em tamanho adequado à área efetivamente exibida; não carregar os mestres na página pública.
- Orçamento sugerido para primeira imagem de entrada mais primeira exposição: até cerca de 500 KB de imagens transferidas, sujeito a avaliação de qualidade e rede. Não é o orçamento total da aplicação 3D.

## 9. Responsividade e integração com Three.js

### Quadro tridimensional

- Manter geometria da abertura e imagem na proporção 3:4, com a mesma proporção em todas as estações do MVP.
- Posicionar a foto como textura de cor, configurar o espaço de cor adequado (sRGB para imagens de cor) e evitar dupla correção gama.
- Validar material do quadro: preferir um plano fotográfico que preserve a cor, com iluminação de galeria aplicada à moldura e à parede, ou solução equivalente calibrada. Se usar material iluminado, verificar que o spotlight e o tone mapping não lavem brancos nem escureçam excessivamente pretos.
- Não desenhar texto comercial sobre a textura. Nome, preços e botões devem continuar em HTML acessível.
- Usar resolução adaptativa e mipmaps quando suportados. Ao trocar a variante, não esticar a textura; descartar recursos antigos quando não forem mais necessários.
- Ajustar a câmera vertical no celular para enquadrar a peça completa acima do bottom sheet. A foto não precisa ser refeita para cada dispositivo.

### Painel e catálogo

- Utilizar `<picture>`, `srcset` e `sizes` para arquivos comerciais responsivos, com alternativa WebP/JPEG quando necessário.
- Informar largura/altura ou proporção no HTML/CSS para evitar saltos de layout. Utilizar `object-fit: contain` para preservar a peça inteira nas imagens comerciais.
- Carregar a imagem inicial com prioridade adequada, adiar imagens secundárias e carregar zoom somente quando solicitado.
- Fotos adicionais em carrossel por toque, sem depender de hover; permitir navegação por teclado e zoom nativo.
- Não usar a imagem renderizada do quadro como única imagem comercial. O painel deve usar o arquivo fotográfico direto, com mais nitidez e cor preservada.
- Textos alternativos descrevem produto, cor, ângulo ou detalhe: exemplo “Moletom preto, vista frontal, com capuz e bolso canguru”, somente se a foto realmente mostrar essas características.

## 10. Imagens de entrada, campanhas e fallback

- Criar versões horizontais 16:9 e verticais 9:16 com composição própria; não recortar automaticamente uma versão horizontal para mobile.
- Reservar áreas livres para título, botão e marca, de acordo com a interface real. Texto deve ser HTML, não integrado à imagem.
- O fallback de entrada deve ser um render da galeria Ramazzoni efetivamente construída, com os materiais e a iluminação aprovados, evitando uma promessa visual diferente da cena real.
- As fotos institucionais podem mostrar colaboradores, fabricação, campanhas e bastidores autorizados. Elas ficam separadas das imagens técnicas de venda.
- Caso a galeria 3D não carregue, o catálogo mantém todas as fotos comerciais, seleção de variantes e sacola previstas no MVP.

## 11. Nomenclatura, organização e integração dos arquivos

Padrão: `sku-cor-tipo-larguraxaltura.ext`, tudo em minúsculas, sem espaços ou acentos. Os SKUs abaixo são exemplos fictícios; utilizar os códigos oficiais da empresa.

```text
ramazzoni-the-gallery/
├── docs/
│   └── GUIA_FOTOGRAFICO.md
├── references/                    # não publicado
│   └── fotografia/
│       ├── originais/
│       ├── recortes/
│       ├── referencias-de-cor/
│       └── aprovacoes/
├── public/
│   ├── products/
│   │   └── moletom-gola/
│   │       └── preto/
│   │           ├── sku-exemplo-preto-exposicao-768x1024.webp
│   │           ├── sku-exemplo-preto-exposicao-1536x2048.webp
│   │           ├── sku-exemplo-preto-costas-768x1024.webp
│   │           ├── sku-exemplo-preto-modelo-frente-768x1024.webp
│   │           └── sku-exemplo-preto-detalhe-gola-1200x1600.webp
│   ├── brand/
│   │   └── editorial/
│   └── fallback/
│       ├── entrada-desktop-1920x1080.webp
│       └── entrada-mobile-1080x1920.webp
└── src/
    └── data/
        └── products.js
```

Cada foto publicada deve ser vinculada em `src/data/products.js` ao SKU, cor, papel da imagem, dimensões, arquivos disponíveis, texto alternativo e ordem. O painel deve buscar somente as fotos aprovadas da variante selecionada. Não hardcodar caminhos de fotos em diferentes componentes. O registro interno de aprovação deve conter SKU, data, responsável, arquivo original, direitos e status de revisão.

Arquivos originais, fotos não aprovadas, autorizações, dados de modelos e registros internos ficam em armazenamento privado ou diretório local ignorado pelo Git quando necessário; nunca em `public/`. O diretório `references/` não deve ser publicado.

## 12. Direitos, segurança e privacidade de imagens

- Usar fotos próprias ou com licença comercial comprovada e autorização de uso de imagem de modelos/colaboradores quando aplicável.
- Não copiar imagens de concorrentes ou da referência Maison Arc Gallery para publicação.
- Remover metadados EXIF desnecessários das cópias públicas, especialmente GPS, identificadores e informações pessoais; manter o perfil de cor necessário.
- Não publicar documentos, autorizações ou informações privadas embutidas em nomes de arquivo ou imagens.
- Preferir assets hospedados na própria origem do site, em conformidade com a política de segurança do documento mestre.
- Não enviar os arquivos originais para serviços de IA, processamento remoto ou CDN não aprovados. Se houver serviço futuro de upload, validar formato real, tamanho, dimensões e origem no servidor; não aceitar SVG arbitrário como fotografia.

## 13. Plano de produção inicial

Para validar a direção visual sem produzir todo o catálogo antecipadamente:

1. Produzir três fotos piloto do Moletom Gola: exposição frontal, modelo vestindo e detalhe de tecido.
2. Integrar a frontal em um quadro 3D real e as demais no painel de detalhes.
3. Aprovar cor do fundo, iluminação do quadro, escala, margens, textura e legibilidade no desktop e mobile.
4. Fotografar uma cor de destaque de cada uma das cinco estações seguindo o padrão aprovado.
5. Completar as oito fotos por produto e registrar as demais variantes disponíveis.
6. Exportar e comprimir as imagens; validar a fidelidade após a compressão.
7. Integrar, testar em celulares reais, corrigir e aprovar antes de publicar.

**Quantidade mínima proposta para as cores de destaque:** 5 produtos × 8 fotos = 40 fotos distintas, incluindo a principal de cada quadro. A isso somam-se 3 fotos por variante de cor adicional, quando aplicável, detalhes complementares e as imagens institucionais/fallback. As resoluções exportadas são derivados, não novas capturas. Não foram definidas as cores de destaque nem a quantidade final de variantes; confirmar com a equipe comercial.

## 14. Checklist de aprovação por produto

- [ ] SKU, cor, tamanho e amostra física conferidos.
- [ ] Foto principal vertical 3:4, sem moldura, textos ou elementos decorativos.
- [ ] Peça inteira e centralizada, margens consistentes.
- [ ] Fundo e iluminação coerentes com as demais estações.
- [ ] Cor, tecido, estampa, caimento e acabamentos fiéis ao produto real.
- [ ] Frente, costas, ângulo, modelo e detalhes disponíveis conforme o plano.
- [ ] Seleção de cor exibe a variante correta.
- [ ] Arquivos otimizados, sem artefatos visíveis, com dimensões registradas.
- [ ] Direitos de imagem e aprovação interna documentados.
- [ ] Quadro testado em desktop e em mobile, incluindo tela de 320 px de largura.
- [ ] Peça permanece visível acima do card inferior.
- [ ] Painel de detalhes preserva qualidade e oferece navegação acessível.
- [ ] Fallback funciona sem WebGL e usa fotos oficiais.
- [ ] Nenhum original privado ou dado pessoal presente no build.

## 15. Instrução ao agente Google Antigravity

Leia este guia junto do documento mestre de arquitetura. Implemente o sistema de fotografia conforme as famílias, proporções, organização de assets e regras de integração definidas. Construa a moldura, iluminação e cenografia em Three.js, sem incorporá-las às fotografias de produto. Preserve a proporção original e a fidelidade das cores. Implemente troca de imagens por variante, carregamento adaptativo, imagens responsivas no HTML e zoom sob demanda. Não altere automaticamente as fotografias originais nem publique placeholders como produtos reais. Não descarregue ou reutilize imagens de terceiros sem autorização. Comece pela estação piloto do Moletom Gola e gere capturas desktop/mobile, com relatório de peso transferido, qualidade e eventuais limitações. Não considere o padrão fotográfico homologado antes da aprovação visual da equipe Ramazzoni. Não publique o site sem autorização.

---

**Decisões pendentes de aprovação:** cor exata do fundo, escala final dos quadros, técnica de suspensão/manequim, cores de destaque, quantidade de variantes, modelos, materiais institucionais e orçamento definitivo de imagens. Os parâmetros propostos deverão ser refinados no protótipo real sem modificar o escopo e as regras de segurança do documento mestre.
