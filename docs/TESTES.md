# Relatório de Testes e Verificação — RAMAZZONI — THE GALLERY (MVP v0.1.0)

**Data da execução:** 07/12/2026  
**Ambiente:** Windows · Node.js `v26.13.1` · npm `11.20.0` · Vite `8.4.1` (`vite preview` sobre build estático `dist/` em `http://127.0.0.1:4173`)

---

## 1. Testes Unitários Automatizados (`npm.cmd run test:unit`)

Executados via `node --test tests/unit/commercial-and-quality.test.js`:

| Caso de Teste | Resultado | Evidência |
|---|---|---|
| Estrutura do catálogo (`7` estações `00`–`06` e `5` exposições) | Aprovado | Integridade de preços inteiros em centavos, cores e tamanhos |
| `Validation.validateExternalUrl` (HTTPS + allowlist de domínios) | Aprovado | Bloqueio efetivo de `javascript:`, `data:`, `http:`, credenciais em URL e domínios externos não homologados |
| `Validation.validateProductSelection` | Aprovado | Rejeição de tamanho nulo, cor inexistente ou tamanho inválido; geração determinística de SKU |
| `Formatters` (`BRL` e códigos de estação) | Aprovado | Formatação `pt-BR` (`R$ 249,90`) e rótulos acessíveis da sacola |
| `BagStore` (persistência, soma em centavos e recuperação de corrupção) | Aprovado | Recuperação limpa e sem erro diante de JSON truncado (`{corrupted-json`) e itens adulterados (`HACK`) no `localStorage` |
| `QualityManager` (perfil inicial conservador e histerese temporal) | Aprovado | Inicia em `balanced`, aguarda janela de estabilidade (`>= 3600 ms`) antes de promover para `high` e aplica cooldown antes de rebaixar |
| `Formatters.buildWhatsAppCheckoutUrl` (finalização via WhatsApp) | Aprovado | Gera mensagem exata com `[Produto]`, `[Tamanho]` e `[Cor]`, codificada e validada por HTTPS allowlist (`wa.me`) |

**Resumo unitário:** `7/7` testes aprovados (`0` falhas).

---

## 2. Auditoria de Build e Cadeia de Suprimentos

- **`npm.cmd audit`:** `0` vulnerabilidades encontradas (`19` pacotes auditados no total).
- **`npm.cmd run build` (`dist/`):**
  - `dist/index.html`: `5,47 kB` (`1,92 kB` gzip)
  - `dist/assets/index-*.css`: `17,37 kB` (`4,26 kB` gzip)
  - `dist/assets/index-*.js`: `83,38 kB` (`22,61 kB` gzip — lógica da aplicação + camada comercial)
  - `dist/assets/gsap-*.js`: `113,31 kB` (`44,51 kB` gzip)
  - `dist/assets/three-*.js`: `589,77 kB` (`147,68 kB` gzip)
- **Isolamento de segurança verificado:** Nenhum arquivo de `references/`, `Fotos/`, `.env` ou sourcemap (`.map`) foi incluído em `dist/`.

---

## 3. Testes Reais no Navegador (`http://127.0.0.1:4173/`)

Testes executados contra o build de produção servido localmente pelo `vite preview` com cabeçalhos de segurança (`Content-Security-Policy-Report-Only`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`):

### 3.1 Experiência Mobile First e Cena 3D (`390 × 844`)
- **Estação `00` (Entrada):** Carregamento HTTP `200`, perspectiva tridimensional real do corredor de arcos iluminados visível ao fundo, card institucional `"RAMAZZONI — THE GALLERY"` (*Muito mais que roupas.*), botões `"Explorar Galeria"` e `"Ver Catálogo Convencional"`, controles `Anterior` / `Próxima` e `StationRail` (`00`–`06`).
- **Ausência de rolagem horizontal:** Largura útil medida do `<html>`/`<body>` = `375 px` dentro de viewport `390 px` (descontados `15 px` da barra vertical do sistema), sem transbordo lateral. Ajuste adicional aplicado para viewports compactos de `320 px` a `410 px`.
- **Estação `01` (*Moletom Gola* — foto real):** Ao acionar `"Explorar Galeria"`, câmera 3D avançou e enquadrou verticalmente a fotografia real do *Moletom Gola* preto (sem deformação de proporção e sem alteração cromática de filtros/bloom), com moldura dourada iluminada por spotlight, placa `"EXPOSIÇÃO 01 · Moletom Gola"` legível, botão `"Aproximar peça"` visível, estação `01` destacada no trilho e `BottomSheet` recolhido na base (`"01 · Moletom Gola"`, `"R$ 249,90 · demonstrativo"`, botão `"Opções"`), sem cobrir a obra.

### 3.2 Experiência Desktop, Camada Comercial e Persistência (`>= 960 px`)
- **Layout Panorâmico Desktop:** `StationRail` vertical posicionado à esquerda, links institucionais (`Coleções`, `Sobre`, `Contato`) ativos no cabeçalho, obra 3D enquadrada no corredor e `ProductCard` lateral posicionado no lado oposto sem obstruir a peça.
- **Estação `05` (*Moletom Canguru* — foto de acervo) e Validação de Variantes:**
  - Salto direto pelo botão `"05"` do trilho carregou o card `"Moletom Canguru"` (`R$ 269,90 · valor demonstrativo`) com aviso `"Preço e ficha técnica demonstrativos (foto real acervo)"`.
  - Clique em `"Adicionar à sacola"` sem tamanho selecionado bloqueou a adição e exibiu `"Selecione um tamanho disponível."`.
  - Seleção do tamanho `"M"` seguida de `"Adicionar à sacola"` exibiu confirmação e atualizou o contador do cabeçalho para `"Sacola 1"`.
- **Painel de Detalhes (`ProductDetails`):** Clique em `"Ver detalhes e medidas"` abriu diálogo modal (`role="dialog"`) com foto, referência `RMZ-PROVISORIO-005`, composição/origem sinalizadas e tabela `"Guia de medidas (cm)"` (`P`, `M`, `G`, `GG`); botão `"Fechar"` encerrou o modal limpamente.
- **Sacola Demonstrativa (`ShoppingBag`) e Persistência:**
  - Abertura da sacola exibiu `"Sacola Demonstrativa (1)"`, aviso explícito de que não representa pedido confirmado, item `"Moletom Canguru"` (`Tam: M · R$ 269,90`), incremento via botão `"+"` para quantidade `2` recalculando subtotal para `"R$ 539,80"` e remoção funcional via `"Remover"`.
  - O contador `"Sacola 2"` permaneceu íntegro e sincronizado no `localStorage` após navegação completa de página.

### 3.3 Modo Sem WebGL / Catálogo Editorial Acessível (`/?nowebgl=1`)
- Navegação para `http://127.0.0.1:4173/?nowebgl=1` ativou automaticamente o `FallbackCatalog` (`"CATÁLOGO EDITORIAL ACESSÍVEL · RAMAZZONI"`), exibindo mensagem explicativa, vista arquitetônica vetorial dos arcos, todas as `5` exposições (`01` a `05`) com seletores completos de cor/tamanho, seção institucional da Estação `06` e preservação integral da sacola (`"Sacola 2"`).

### 3.4 Finalização de Compra via WhatsApp Oficial (`https://wa.me/5516994299448`)
- Com a sacola vazia (`0` itens), o botão `"Finalizar compra"` renderiza desabilitado (`disabled`).
- Com item adicionado (*Moletom Gola*, `M`, `Preto Ônix`), o botão `"Finalizar compra"` renderiza como link `<a>` validado com `target="_blank"`, `rel="noopener noreferrer"` e `href` apontando para `https://wa.me/5516994299448?text=...` contendo exatamente o texto decodificado:
  ```text
  Olá vim pelo site e finalizei minha compra, estou enviando as informações do meu pedido para confirmação:

  - Moletom Gola
  - M
  - Preto Ônix
  ```

---

## 4. Limitações Atuais e Pendências para Homologação Final

1. **Dados e Fotografias Oficiais Pendentes (Seção 14):**
   - Estações `02` (*Vestido feminino*), `03` (*Conjunto estilo linho*) e `04` (*Calça Legging*) utilizam artes técnicas explicitamente marcadas como `ASSET PROVISÓRIO — FOTO OFICIAL PENDENTE`.
   - Confirmar se a fotografia enviada `Fotos/Moletom 3 Zíper.png` corresponde oficialmente à Estação `05` (*Moletom Canguru*) ou se haverá nova foto/título.
   - Preços definitivos, SKUs finais, composição têxtil, medidas em centímetros e links comerciais externos aguardam tabela oficial da empresa.
2. **Testes em Dispositivos Físicos (Seção 12):**
   - A verificação em navegador local comprova funcionalidade, layout responsivo e renderização WebGL, mas **não substitui** o teste de desempenho de GPU e toque real em aparelhos físicos Android (Chrome) e iOS (Safari) antes da publicação.
3. **Limitação observada no Webview Interno de Testes:**
   - Redimensionamentos repetidos via automação IPC (`setViewportSize`) sobre canvas WebGL ativo no webview embutido podem sofrer timeout de IPC; para baterias automatizadas multi-viewport exaustivas recomenda-se execução complementar via CLI Playwright ou inspeção direta nos aparelhos físicos.
