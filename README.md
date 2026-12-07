# RAMAZZONI — THE GALLERY
> *Muito mais que roupas.*

Landing page comercial imersiva 3D em tempo real (`pt-BR`) desenvolvida para a marca **Ramazzoni**, combinando arquitetura contemporânea de arcos iluminados em WebGL (`Three.js`), navegação cinematográfica Mobile First (`GSAP` + `ScrollTrigger`), camada comercial desacoplada com sacola demonstrativa resiliente e catálogo editorial acessível (`WCAG 2.2 AA`).

---

## Escopo do MVP

- **Galeria 3D em tempo real:** Corredor arquitetônico procedural com 8 arcos sequenciais iluminados, paredes minerais texturizadas, piso escuro reflexivo, bancos em madeira nogueira e couro, spotlights e 5 nichos museológicos de exposição.
- **7 Estações (`00` a `06`):**
  - `00`: Entrada institucional e convite à exploração.
  - `01`: Moletom Gola *(fotografia real de estúdio)*.
  - `02`: Vestido feminino *(asset provisório sinalizado)*.
  - `03`: Conjunto estilo linho *(asset provisório sinalizado)*.
  - `04`: Calça Legging *(asset provisório sinalizado)*.
  - `05`: Moletom Canguru *(fotografia de acervo sinalizada para validação comercial)*.
  - `06`: Encerramento institucional, essência da marca e contato.
- **Mobile First Real:** Perfis independentes de câmera e UI (`MobileCamera` vertical centralizando a peça + `BottomSheet` recolhível + controles rápidos táteis `>= 44x44 px` vs. `DesktopCamera` panorâmica + `ProductCard` lateral).
- **Resiliência e Acessibilidade:** `FallbackCatalog` editorial completo ativável a qualquer momento ou automaticamente na ausência de WebGL, suporte a teclado (`Tab`, setas, `Home`, `End`, `Escape`), anúncios `aria-live`, respeito a `prefers-reduced-motion` e recuperação de `webglcontextlost`.
- **Limites do MVP:** Não executa cobrança financeira real, login de clientes, banco de dados ou backend.

---

## Stack e Versões Fixadas

| Tecnologia | Versão Fixada | Finalidade |
|---|---|---|
| Three.js | `0.187.0` | Cena 3D, materiais PBR, iluminação e renderização WebGL |
| GSAP + ScrollTrigger | `3.15.1` | Interpolação cinematográfica e sincronização de rolagem |
| Vite | `8.4.1` | Servidor de desenvolvimento e empacotamento estático |
| HTML5 / CSS3 / ES Modules | Nativo | Interface semântica modular sem frameworks externos |

---

## Execução Local

No Windows PowerShell com política de scripts restrita, utilize `npm.cmd`:

```powershell
# Instalar dependências exatamente conforme package-lock.json
npm.cmd ci

# Servidor local de desenvolvimento
npm.cmd run dev

# Executar suíte de testes unitários
npm.cmd run test:unit

# Gerar build estático de produção em dist/
npm.cmd run build

# Validar localmente o build gerado com headers de segurança
npm.cmd run preview
```

---

## Documentação Oficial do Repositório

- [AGENTS.md](./AGENTS.md) — Regras permanentes de governança para agentes e desenvolvedores.
- [docs/ESPECIFICACAO.md](./docs/ESPECIFICACAO.md) — Especificação oficial completa (v1.0).
- [docs/SECURITY.md](./docs/SECURITY.md) — Modelo de ameaças, CSP, headers HTTP, validação e LGPD.
- [docs/TESTES.md](./docs/TESTES.md) — Matriz de testes executados, métricas e limitações conhecidas.
- [docs/DEPLOY.md](./docs/DEPLOY.md) — Procedimento seguro de publicação estática e rollback.
- [docs/CHANGELOG.md](./docs/CHANGELOG.md) — Histórico versionado de entregas.
