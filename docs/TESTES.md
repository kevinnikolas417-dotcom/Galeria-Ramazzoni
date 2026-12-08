# Relatório de Testes e Verificação — RAMAZZONI — THE GALLERY & PRODUCT EXPERIENCE (v0.2.0)

**Data da atualização:** 08/12/2026  
**Ambiente:** Windows · Node.js `v26.13.1` · npm `11.20.0` · Vite `8.4.1` (`vite preview` sobre `dist/` em `http://127.0.0.1:4173`)

---

## 1. Testes Unitários Automatizados (`npm.cmd run test:unit`)

Executados via `node --test tests/unit/*.test.js` (`commercial-and-quality.test.js` + `product-experience.test.js`):

| Suíte / Caso de Teste | Resultado | Evidência |
|---|---|---|
| Catálogo (`7` estações `00`–`06` e `5` exposições) | Aprovado | Integridade de centavos, cores, tamanhos e `variants` |
| `Validation.validateExternalUrl` (HTTPS + allowlist) | Aprovado | Bloqueio de `javascript:`, `data:`, `http:`, credenciais e domínios externos não aprovados |
| `Validation.validateProductSelection` | Aprovado | Rejeição de tamanho nulo, cor inválida ou combinação `unavailable` |
| `Formatters` (`BRL` e segurança contra `null`) | Aprovado | `formatCentsToBRL(null)` retorna `'Sob consulta'` (nunca converte `null` em `R$ 0,00`) |
| `BagStore` (persistência e recuperação de `localStorage`) | Aprovado | Recuperação limpa contra JSON corrompido e payloads adulterados |
| `QualityManager` (histerese de perfis gráficos) | Aprovado | Inicia em `balanced`, exige estabilidade temporal antes de subir e cooldown antes de descer |
| `Formatters.buildWhatsAppCheckoutUrl` | Aprovado | Mensagem padronizada (`Produto / Tamanho / Cor`) validada para `https://wa.me/5516994299448` |
| Piloto `Moletom Gola` (`8` fotografias reais ordenadas) | Aprovado | `8` papéis editoriais com `srcsetWebp`, `fallbackSrc` JPEG, `thumbSrc` e `zoomSrc` |
| `ProductSelection` (variantes indisponíveis e mídia) | Aprovado | Ao alternar para cor onde o tamanho está `unavailable`, preserva a cor escolhida, limpa o tamanho inválido e exibe aviso claro |

**Resumo unitário:** `10/10` testes aprovados (`0` falhas).

---

## 2. Orçamento e Pesos Transferidos — Piloto Estação 01 (`Moletom Gola`)

Derivados gerados localmente em sRGB com remoção completa de metadados EXIF/GPS (`public/products/moletom-gola/preto/`):

| Ordem | Papel Editorial | Miniatura (`239×320` WebP) | 3D Compacta (`382×512` WebP) | Padrão Painel/3D (`765×1024` WebP) | Alta / Zoom (`896×1200` WebP) | Fallback (`765×1024` JPEG) |
|---|---|---|---|---|---|---|
| `01` | `exposicao` (Frente manequim) | `4,2 KB` | `8,7 KB` | `39,8 KB` | `75,6 KB` | `71,8 KB` |
| `02` | `modelo-frente` (Caimento frontal) | `7,9 KB` | `15,7 KB` | `47,4 KB` | `69,5 KB` | `91,7 KB` |
| `03` | `lifestyle` (Editorial banco) | `9,2 KB` | `18,8 KB` | `57,5 KB` | `91,2 KB` | `106,9 KB` |
| `04` | `costas` (Construção traseira) | `3,5 KB` | `7,9 KB` | `36,7 KB` | `61,1 KB` | `70,2 KB` |
| `05` | `angulo-45` (Perspectiva 45°) | `4,3 KB` | `9,0 KB` | `40,1 KB` | `67,0 KB` | `72,3 KB` |
| `06` | `macro-tecido` (Trama e bolso) | `4,5 KB` | `11,4 KB` | `40,1 KB` | `60,3 KB` | `71,9 KB` |
| `07` | `detalhe-gola` (Gola alta e zíper) | `3,8 KB` | `12,2 KB` | `58,0 KB` | `91,7 KB` | `85,1 KB` |
| `08` | `detalhe-aberto` (Vista aberta `1:1`) | `5,5 KB` (`320²`) | `11,7 KB` (`512²`) | `48,7 KB` (`1024²`) | `73,5 KB` (`1200²`) | `93,3 KB` (`1024²`) |

- **Conformidade de orçamento inicial (`GUIA_FOTOGRAFICO.md` Seção 8):** A entrada + primeira exposição 3D (`39,8 KB` em perfil padrão ou `8,7 KB` em perfil econômico) consome menos de **10%** do orçamento sugerido de `500 KB` para imagens iniciais.
- **Isolamento de originais:** Os mestres brutos em `Fotos/` foram removidos de `public/` e mantidos fora do bundle `dist/` (`0` arquivos privados ou `.map` em `dist/`).

---

## 3. Testes Reais no Navegador (`http://127.0.0.1:4173/`)

### 3.1 Layout Editorial Desktop `~65% / 35%` (`1366 × 768`)
- **Proporção medida por `boundingBox()`:**
  - `.pe-media-column`: `797,05 px` (**`64,54%`** da área útil de colunas)
  - `.pe-info-column`: `437,94 px` (**`35,46%`** da área útil de colunas)
- **Contenção `100%` sem corte vertical/horizontal:**
  - `.pe-main-figure`: `y = 86 px`, `altura = 583,67 px` (`base = 669,67 px`)
  - `.pe-main-img`: `y = 87 px`, `altura = 581,66 px` (`base = 668,66 px`) — peça e modelo inteiros visíveis sem corte.
- **Cabeçalho e controles Desktop:** `"← Voltar à galeria"`, `"RAMAZZONI"`, `"Sacola (2)"`, trilho vertical de `8` miniaturas à esquerda e CTA `"Adicionar à sacola"` inline na coluna comercial sticky.

### 3.2 Layout Mobile First (`390 × 844` e `320 × 568`)
- **`390 × 844`:** `.pe-overlay` (`390 × 844`), `.pe-main-figure` (`343 × 477,31 px`) contendo integralmente `.pe-main-img` (`341 × 456,56 px`, zero corte), controles `‹ Anterior`, `03 / 08 · Editorial · Lifestyle`, `Próxima ›`, `Ampliar`, faixa horizontal de miniaturas e barra inferior dedicada (`.pe-mobile-sticky-bar`) com preço, indicação de tamanho e botão `"Adicionar à sacola"`.
- **`320 × 568`:** `.pe-overlay` (`width = 320 px`, zero overflow horizontal) e `.pe-main-img` (`270 × 361,5 px`) contida sem corte em `.pe-main-figure`. Barra inferior convertida em filho flex dedicado (`flex-shrink: 0`) + regra `@media (max-height: 660px)` para nunca encobrir controles da galeria em telas baixas.

### 3.3 Interatividade, Lightbox, Acessibilidade e Variantes
- **Navegação das 8 fotos piloto:** Transição validada por miniaturas e botões Anterior/Próxima (`01 / 08` → `02 / 08` → `03 / 08` → `06 / 08` → `07 / 08`).
- **Lightbox e hierarquia de `Escape`:** Botão `"Ampliar"` abriu `.pe-lightbox` sob demanda; `"Zoom 2×"` ativou `.is-zoomed`; **primeiro `Escape`** fechou exclusivamente o Lightbox preservando a foto `07 / 08` ativa no painel; **segundo `Escape`** fechou a `Product Experience` e restaurou a galeria 3D.
- **Guia de Medidas e Accordions:** `"Guia de medidas (cm)"` expandiu `.pe-size-table` (`P`, `M`, `G`, `GG`) e accordion `"Composição e origem"` alternou `aria-expanded="true"`.
- **Combinação indisponível (Estação 02):** Ao selecionar cor `"Areia Champagne"` e clicar em `"G · Indisp."` (`aria-disabled="true"`), o sistema bloqueou a seleção inválida exibindo `"Tamanho G indisponível nesta cor."` sem perder a cor `"Areia Champagne"`.
- **Sacola compartilhada e WhatsApp:** Adição pela `Product Experience` incrementou o contador em tempo real tanto no cabeçalho do painel quanto no cabeçalho da galeria e no modo `/?nowebgl=1`, preservando a finalização via `https://wa.me/5516994299448`.

---

## 4. Observações de QA Editorial e Pendências para Homologação Final

1. **Observação visual na foto piloto `03.jpg` (`exposicao`):** Na inspeção em zoom da foto original `Fotos/Moletom Gola/03.jpg`, a micrografia da etiqueta na barra exibe `"RAMAEPONI"` (enquanto `01.jpeg` e `04.jpg` exibem `"RAMAZZONI"`). Em respeito à regra de não alterar pixels das fotos originais automaticamente, o arquivo foi mantido fiel ao enviado e recomenda-se validar/corrigir a etiqueta na arte mestre antes da publicação comercial.
2. **Estações `02`, `03` e `04` e Ficha Comercial:** Permanecem sinalizadas com indicação explícita de fotografia oficial pendente e valores/medidas demonstrativos até o envio das fotos `3:4` e tabela oficial da empresa.
3. **Validação em Aparelhos Físicos:** Executar rodada final em smartphones físicos iOS (Safari) e Android (Chrome) antes da abertura pública.

## Fase 2 — Banco, RLS e Storage (Supabase) — EXECUTADO LOCALMENTE

- **Ambiente:** Windows 11 Home, Docker Desktop 4.102.0 (WSL 2), Supabase CLI 3.5.0, Postgres 17 local, 08/12/2026.
- **Resultado:** 7 migrações + seed aplicados; `supabase test db`: **129/129 asserções passaram**
  (`access_control.test.sql`: 49; `workflow_and_settings.test.sql`: 80).
- **Bugs reais encontrados ao executar:** `[inbucket]` obsoleto no config; regex `{3,300}` inválida; `array || literal` em
  `publish_problems`. Corrigidos por migrações 0006/0007 (a 0001 e a 0004 já estavam aplicadas).
- **Cobertura adicionada:** fluxo de revisão, publicação/republicação (snapshot), galeria, revogação imediata de usuário, configurações, pagamento, Storage, auditoria, estoque e arquivamento.
- **Sanidade dos testes:** duas mutações manuais de permissão foram reprovadas pela suíte e revertidas.
- **Limitações:** apenas ambiente local com dados fictícios; sem concorrência (`expected_version`); sem teste via API REST/BFF; sem homologação remota nem revisão de segurança independente.
- **Critério de avanço (ADMIN_SECURITY §13, Fase 2):** testes SQL de acesso passando — atendido para a cobertura atual.

## Fase 3 — BFF de autenticação — EXECUTADO LOCALMENTE

- **Unitários (`services/admin-api/tests/auth.test.js`):** 26/26 com Supabase simulado: cabeçalhos, anti-enumeração, Origin/CSRF/tipo/tamanho, cookie, aal1 bloqueado, MFA + rotação de sessão, perfil bloqueado cai na hora, limites 429, expiração ociosa/absoluta, refresh, logout, upstream fora (502), modo produção, log sem segredos, validação de config.
- **Ponta a ponta (`tests/e2e-local.mjs`, manual):** 21/21 contra Supabase local com TOTP RFC 6238 real; usuários descartáveis removidos ao final. O primeiro run revelou o login por e-mail desabilitado no config (ver CHANGELOG) — o simulado não pegava isso.
- **Navegador:** login → enrolamento → código → sessão ativa → recarregar → sair, validado visualmente.
- **Limitações:** sessões e limitador em memória (instância única); sem recuperação de senha/MFA; sem revisão de segurança independente; só ambiente local.

## Fase 4 — Catálogo (rascunhos, variantes, preço, estoque, medidas) — EXECUTADO LOCALMENTE

- **Unitários (`services/admin-api/tests/catalog.test.js`):** 16 testes, total do serviço 42/42: anônimo/aal1, CSRF nas escritas, mass assignment, validação de formato, papel (editor 403 em preço/estoque sem tocar o banco), RPC com argumentos mapeados, erros do banco sem vazamento, atualização sem linha afetada, estoque visível só ao administrador.
- **Ponta a ponta (`tests/e2e-catalog.mjs`, manual):** 37/37 contra o Supabase local. Inclui ataques DIRETOS ao banco com o token de um editor aal2 (sem BFF): gravar `price_cents`, `availability`, `status`, `state`, estoque, chamar `set_variant_price`/`adjust_stock`/`publish_revision` — todos negados e nada mudou; aal1 e anônimo não leem nem escrevem; anônimo só lê a projeção pública (vazia).
- **Navegador:** administrador cria produto, edita, cria variante, define preço (R$ 199,90), tenta baixa maior que o saldo (mensagem correta) e entra +10; editor vê o produto sem controles de preço/estoque; mobile 375 px sem rolagem horizontal.
- **Limitações:** tabela de medidas só pela API (sem tela); sem exclusão de produto/variante; sem controle otimista de concorrência (`expected_version`); publicação/arquivamento ficam para a Fase 6; `priceCents: null` não pode ser gravado pela RPC atual (decisão de negócio pendente).

## Fase 5 — Mídias (upload, processamento, ordenação, publicação) — EXECUTADO LOCALMENTE

- **Unitários (`tests/media.test.js`):** 18 novos, total do serviço 60/60, com imagens reais geradas pelo `sharp` e Storage simulado: tipo real (HTML/SVG/GIF/PNG-como-JPEG/truncado/lixo), tamanho mínimo e máximo, EXIF/orientação, derivados sem ampliar nem EXIF, só administrador aprova, compensação se a RPC falhar, republicar/despublicar limpam arquivos, prévia pelo BFF sem cache, `object_key` nunca exposto, ordenação, limite de uploads.
- **pgTAP:** 156/156 (`media_pipeline.test.sql` com 26 asserções: editor/aal1/anônimo não publicam nem gravam no bucket público; validação de caminhos e derivados; alt invalida aprovação; despublicar limpa). O teste da Fase 2 "nenhuma política de DELETE" foi ajustado: a única exceção é a do administrador no bucket público.
- **Ponta a ponta (`tests/e2e-media.mjs`, manual):** 34/34 contra o Supabase local: upload real, derivados públicos acessíveis sem login (WebP 1200×1600, sem EXIF), original inacessível a anônimo, e ataques DIRETOS ao Storage com token de editor aal2 (gravar no público, fora de `products/`, sobrescrever, apagar público/privado, SVG, >50 MiB, RPCs de publicação) e aal1/anônimo — todos negados; republicar com pasta nova e remoção da antiga; despublicar limpa banco e arquivos.
- **Navegador:** administrador envia foto pela tela, vê a miniatura (240×320), aprova e publica; editar o texto alternativo derruba a aprovação com aviso; mobile 375 px sem rolagem horizontal.
- **Achados na execução:** (1) a chave secreta local exige o cabeçalho `apikey` igual a ela (teste ajustado); (2) processo antigo da API na porta 3001 causa 404 em rotas novas.
- **Limitações:** o original guarda os metadados enviados (EXIF) — fica só no bucket privado e nunca é servido; derivados não incluem AVIF nem 1080×1920; sem vídeo; sem exclusão/substituição de foto (envia-se nova e despublica a antiga); ordenação grava por imagem (não atômica); backup de objetos do Storage não tratado (Fase 8); `public_catalog` ainda sem `derivatives` (Fase 6).

## Fase 6 — Publicação, arquivamento, projeções públicas e integração do catálogo — EXECUTADO LOCALMENTE

- **pgTAP:** 174/174 (`publication.test.sql`: derivados na projeção, sem `object_key`, foto nova/republicada/despublicada reflete na vitrine, bloqueio da última foto de cor ativa, arquivar remove e impede republicar).
- **Unitários BFF (`tests/publication.test.js`):** 7 novos, total 67/67: papéis (editor só envia para revisão), id inválido, corpo com campos extras, lista de pendências filtrada, 409 de estado, erro interno não vaza, limite de taxa, aal1/anônimo.
- **Unitários da loja (`catalog-service.test.js`):** 6 novos, total 16/16: mapeamento, URLs só do bucket público, descarte de dados inválidos, HTML tratado como texto, união galeria+catálogo, falhas de rede/formato.
- **Ponta a ponta (`tests/e2e-publication.mjs`, manual):** 49/49 contra o Supabase local, lendo "como a loja" com o mesmo `CatalogService` e a chave publicável: rascunho não vaza (nem em tabelas internas), pendências de publicação, publicar → a loja lê sem rebuild, imagem carrega (WebP 3:4 768 px), nova revisão só aparece ao publicar, revisão antiga não republica, foto nova entra sozinha, foto removida some da loja, arquivar remove tudo, RPCs administrativas negadas a anônimo.
- **Navegador:** painel mostra as pendências, publica e republica; bloqueia despublicar a última foto; arquivar exige confirmação. A loja (`vite` com `.env.local`) buscou `public_gallery`/`public_catalog` (200) e a imagem publicada (200) sem erro de console.
- **Achados na execução:** (1) fixture antigo de pgTAP aprova imagem sem `derivatives`, então a projeção não exige o campo (o adaptador da loja descarta a foto); (2) meu cleanup do e2e apagou as 5 linhas de estação do seed — corrigido para restaurar só as estações usadas.
- **Limitações:** ainda não há tela de estações (Fase 7); pagamento/frete/trocas não vêm da projeção (ficam nulos); preço/estoque exigem republicar; se uma cor publicada ficar sem foto utilizável, a loja mantém o produto demonstrativo daquela estação; não medido em navegador móvel real nem sob carga.

## Fase 7 — Estações, usuários e auditoria — EXECUTADO LOCALMENTE (modo enxuto)

- **pgTAP 187/187** (`staff_listing.test.sql`); **unitários 71/71**; **e2e-operations 27/27** no Supabase local; e2e anteriores (21, 37, 34, 49), testes da loja (16) e builds seguem verdes.
- Cobertura: papéis em todas as rotas, validação de estação/cor, produto não publicado não aparece na loja, não rebaixar a si mesmo, bloqueio derruba sessão aberta, auditoria registra e pagina, ataques diretos com token de editor aal2 negados.
- **Não validado no navegador** (decisão de economia): as telas de Estações, Usuários e Auditoria foram só compiladas (build) e revisadas; falta conferência visual/mobile (Fase 8).
- **Limitações:** sem criação/convite de usuários; sem recuperação de senha/MFA; auditoria mostra ids curtos dos atores (não e-mail); estações fixas em 5.

## Fase 8 — Homologação local

Ver `docs/HOMOLOGACAO.md` (resultados, falhas encontradas e corrigidas, limites e o que não foi verificado).
