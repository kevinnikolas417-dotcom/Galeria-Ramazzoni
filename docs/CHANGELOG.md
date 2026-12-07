# Changelog — RAMAZZONI — THE GALLERY

Todas as mudanças relevantes deste projeto são documentadas neste arquivo.

## [0.1.1] - 2026-12-07

### Adicionado
- Botão **"Finalizar compra"** na Sacola (`src/ui/ShoppingBag.js`) com redirecionamento seguro (`https://wa.me/5516994299448`, validado por `validateExternalUrl` e `rel="noopener noreferrer"`) preenchendo automaticamente a mensagem padronizada com `[Produto]`, `[Tamanho]` e `[Cor]`.
- Teste unitário dedicado em `tests/unit/commercial-and-quality.test.js` validando o texto exato da mensagem e a codificação da URL do WhatsApp (`7/7` testes aprovados).

## [0.1.0] - 2026-12-07 (MVP Local — Não Publicado)

### Adicionado
- Governança e especificação oficial em `AGENTS.md` e `docs/ESPECIFICACAO.md`.
- Fundação Vite (`8.4.1`), Three.js (`0.187.0`) e GSAP (`3.15.1`) com versões exatas fixadas e `0` vulnerabilidades no `npm audit`.
- Ambiente arquitetônico 3D em tempo real (`src/core/`, `src/gallery/`): corredor contemporâneo de 8 arcos sequenciais com iluminação indireta quente, paredes texturizadas, piso escuro com reflexos discretos, bancos em madeira escura e couro, spotlights e 7 estações (`00` a `06`).
- Fidelidade cromática comercial para fotografias de produto no espaço 3D (`SRGBColorSpace` + `toneMapped: false` + ajuste automático de proporção natural sem distorção), integrando as fotos reais disponibilizadas (*Moletom Gola* e *Moletom 3 Zíper*) e sinalizando explicitamente os assets/valores provisórios pendentes.
- Experiência Mobile First dedicada (`MobileCamera` vertical centralizada, `BottomSheet` recolhível, controles rápidos táteis `>= 44x44 px`, `StationRail`, `svh`/`dvh`, `safe-area-inset`) e perfil Desktop (`DesktopCamera` panorâmica + `ProductCard` lateral oposto à peça).
- Motor de qualidade adaptativa (`FPSMonitor`, `QualityManager` com histerese nos 4 perfis `Econômica`, `Equilibrada`, `Alta` e `Ultra`, `AdaptiveResolution`, `AssetLoader` progressivo e suspensão automática de renderização em cena estática ou aba oculta).
- Camada comercial segura e desacoplada (`BagStore` em centavos BRL com recuperação de `localStorage` corrompido, `ProductDetails`, `ShoppingBag`, `FallbackCatalog` acessível sem WebGL, suporte a teclado/`Escape`/`aria-live` e renderização DOM sem `innerHTML`).
- Suíte de testes unitários (`tests/unit/commercial-and-quality.test.js`) e documentação técnica (`README.md`, `docs/SECURITY.md`, `docs/DEPLOY.md`, `docs/TESTES.md`).
