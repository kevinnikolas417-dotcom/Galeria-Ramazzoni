# Segurança e Privacidade — RAMAZZONI — THE GALLERY (MVP)

Este documento detalha os controles técnicos implementados no código-fonte e os requisitos obrigatórios de infraestrutura para quando a publicação for expressamente autorizada.

---

## 1. Modelo de Ameaças e Fronteira de Confiança

- **Cliente não confiável:** Todo código JavaScript, estado em memória e conteúdo de `localStorage` pode ser inspecionado ou alterado pelo visitante. Nenhum valor calculado no navegador (como o subtotal demonstrativo da sacola) deve ser aceito como fonte de verdade em futuras integrações de checkout.
- **Zero segredos no Front-end:** Não há chaves de API privadas, credenciais de ERP, tokens ou variáveis secretas em `.env` ou `VITE_*`.
- **Isolamento de diretórios privados:** `references/` e `Fotos/` estão fora de `public/`, bloqueados em `vite.config.js` (`server.fs.deny`) e ignorados no `.gitignore`, garantindo que nunca ingressem em `dist/`. Sourcemaps de produção estão desativados (`build.sourcemap: false`).

---

## 2. Prevenção de XSS e Manipulação Segura de DOM

- **Zero `innerHTML` dinâmico:** Todos os módulos em `src/ui/` e `src/navigation/` constroem elementos exclusivamente via `document.createElement()`, `textContent` e atributos validados.
- **Zero `eval` / `new Function`:** Nenhum código dinâmico é interpretado em tempo de execução.
- **Zero estilos inline arbitrários em HTML:** `index.html` e os componentes de UI utilizam classes CSS externas (`src/styles/*.css`), favorecendo compatibilidade com `Content-Security-Policy` restritiva.

---

## 3. Validação de Armazenamento Local e URLs (`src/utils/Validation.js`)

- **`localStorage` restrito e versionado:**
  - `ramazzoni_gallery_bag_v1`: armazena apenas `version`, `productId`, `sku`, `colorId`, `size` e `quantity` (inteiro positivo `1..20`, máximo de `30` itens e teto rígido de `16 KB`). Qualquer payload corrompido ou adulterado é descartado e reinicializado com segurança sem interromper a UI.
  - `ramazzoni_gallery_prefs_v1`: armazena apenas `viewMode` (`3d` | `catalog`) e `qualityPreference`.
  - **Dados pessoais proibidos:** Nenhum nome, CPF, e-mail, telefone, endereço ou dado financeiro é coletado ou salvo.
- **Allowlist de URLs externas:**
  - `validateExternalUrl()` exige protocolo `https:`, rejeita credenciais embutidas na URL, bloqueia `javascript:` / `data:` / `http:` e valida o hostname contra lista explícita de domínios homologados, aplicando `target="_blank"` com `rel="noopener noreferrer"`.

---

## 4. Headers HTTP Obrigatórios na Hospedagem

Configurar diretamente no provedor estático/CDN antes da abertura pública:

```http
Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self'; worker-src 'self' blob:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'
X-Content-Type-Options: nosniff
X-Frame-Options: DENY
Referrer-Policy: strict-origin-when-cross-origin
Permissions-Policy: camera=(), microphone=(), geolocation=()
Strict-Transport-Security: max-age=31536000
```

> **Nota de Homologação CSP:** Em `vite preview`, a política acima já é enviada em `Content-Security-Policy-Report-Only` para inspeção de console no navegador real. Caso futuramente seja ativado transcodificador `KTX2Loader` via WebAssembly, avaliar exclusivamente `'wasm-unsafe-eval'` em `script-src` (nunca `'unsafe-eval'` genérico). Em produção final, promover de `Report-Only` para `Content-Security-Policy` bloqueante.

---

## 5. Cadeia de Suprimentos e Privacidade (LGPD)

- **Dependências mínimas e fixadas:** Apenas `three@0.187.0`, `gsap@3.15.1` e `vite@8.4.1`, com versões exatas sem `^` ou `~` e `0` vulnerabilidades reportadas pelo `npm audit`.
- **Privacidade por padrão (LGPD):** Zero scripts de analytics, pixels publicitários, fontes de CDNs externos (como Google Fonts) ou fingerprinting ativos no MVP.
