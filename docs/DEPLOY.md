# Guia de Build, Publicação Estática e Rollback — RAMAZZONI — THE GALLERY

> **REGRA OBRIGATÓRIA:** Nenhuma publicação externa pode ser executada sem autorização expressa do responsável pelo projeto e sem a substituição prévia de todos os dados e imagens marcados como provisórios.

---

## 1. Pré-requisitos de Homologação Antes do Deploy

1. Substituir em `apps/storefront/public/products/` e `apps/storefront/src/data/products.js` todas as fotografias, preços, SKUs, composições e tabelas de medidas sinalizados como demonstrativos/provisórios pelos dados oficiais aprovados pela Ramazzoni.
2. Executar verificação limpa a partir do lockfile:
   ```powershell
   npm.cmd ci
   npm.cmd audit
   npm.cmd test
   npm.cmd run build:storefront
   ```
3. Confirmar que o diretório `apps/storefront/dist/` contém apenas assets públicos aprovados (ausência total de `.env`, `.map`, `references/` ou `Fotos/`).
4. Testar localmente `npm.cmd run preview` validando ausência de erros de console e violações de CSP.

---

## 2. Configuração do Provedor Estático / CDN

- **Diretório publicado:** Exclusivamente `apps/storefront/dist/` (nunca a raiz do repositório nem `apps/admin/dist`).
- **Transporte:** HTTPS obrigatório com redirecionamento `HTTP -> HTTPS` (301/308) e TLS 1.2/1.3.
- **Headers HTTP:** Configurar na borda da hospedagem todos os cabeçalhos listados em [`docs/SECURITY.md`](./SECURITY.md) (`Content-Security-Policy` bloqueante, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy` e `Strict-Transport-Security`).
- **Cache:**
  - `dist/assets/*` (arquivos com hash de conteúdo): `Cache-Control: public, max-age=31536000, immutable`.
  - `dist/index.html`: `Cache-Control: no-cache` para garantir atualização imediata em novos deploys.

---

## 3. Procedimento de Rollback

1. Todo deploy autorizado deve ser associado a uma tag Git imutável (ex.: `v1.0.0`) e manter o artefato `dist/` anterior arquivado no provedor de hospedagem.
2. Em caso de regressão visual, falha de CSP ou erro em dispositivos específicos:
   - Acionar o rollback atômico instantâneo no painel da hospedagem/CDN para o deploy estável imediatamente anterior; ou
   - Fazer checkout da última tag Git homologada, executar `npm.cmd ci && npm.cmd run build:storefront` e republicar `dist/`.
3. Verificar pós-rollback o carregamento do `index.html`, integridade da sacola e headers HTTP.
