# Relatório de homologação — Fase 8 (ambiente LOCAL)

**Data:** 08/12/2026 · **Branch:** `feat/admin-security` · **Escopo:** painel administrativo, BFF, Supabase local, integração do catálogo. **Nada foi publicado nem testado em produção.**

## 1. Resultado dos testes automatizados

| Suíte | Resultado | Como rodar |
|---|---|---|
| Loja (unitários) | 16/16 | `npm test` |
| BFF (unitários, inclui endurecimento) | 77/77 | `npm run test:api` |
| Banco (pgTAP: RLS, grants, RPCs, Storage) | 187/187 | `npm run test:db` (Docker + Supabase local) |
| e2e autenticação/MFA/sessão | 21/21 | `node services/admin-api/tests/e2e-local.mjs` |
| e2e catálogo (inclui ataques diretos ao banco) | 37/37 | `e2e-catalog.mjs` |
| e2e mídia (inclui ataques diretos ao Storage) | 34/34 | `e2e-media.mjs` |
| e2e publicação e catálogo da loja | 49/49 | `e2e-publication.mjs` |
| e2e estações, usuários, auditoria | 27/27 | `e2e-operations.mjs` |
| e2e backup/restauração | 13/13 | `e2e-backup.mjs` |

Os e2e exigem `E2E_SECRET_KEY`, `E2E_PUBLISHABLE_KEY` e `DOCKER_BIN` do stack local e **recusam rodar fora de 127.0.0.1**.

## 2. Segurança
**Verificado (com evidência):**
- `npm audit`: 0 vulnerabilidades. Nenhum segredo rastreado pelo git; `.env*` ignorados; chave secreta/`service_role` não é usada pelo BFF.
- Bundle público da loja não contém código nem rotas do painel (`/api/admin`, `service_role`, `sb_secret_`): busca por texto no `dist`.
- Cabeçalhos do BFF em toda resposta (inclusive erros): `no-store`, `nosniff`, `X-Frame-Options: DENY`, CSP restritiva, sem CORS aberto, sem `X-Powered-By`.
- Sessão por cookie HttpOnly + SameSite=Strict; tokens nunca chegam ao navegador; CSRF; limite de taxa; login sem enumeração de e-mail.
- Entradas hostis: JSON quebrado, corpo de 2 MB, tipos errados, caminhos com `..`/`%00`/5000 caracteres, cookie adulterado, injeção de filtros PostgREST → sempre 4xx limpo, sem pilha nem caminho interno, nada chega ao banco.
- Editor/anônimo/aal1 testados direto no banco e no Storage (sem passar pelo BFF) contra preço, estoque, publicação, estações, perfis, auditoria e buckets.

**Falha encontrada e corrigida nesta fase:** `parseBody` aceitava nomes herdados (`__proto__`, `constructor`) como campos válidos (`k in spec`). Corrigido com `Object.hasOwn`; coberto por `hardening.test.js`.

**Não verificado / fora do alcance local:** revisão de segurança independente; teste de intrusão; configuração real de produção (SMTP, URLs de retorno, MFA obrigatório na plataforma, WAF/HTTPS/HSTS, rotação de chaves); varredura de dependências do próprio Supabase CLI.

## 3. Interface e mobile
- Telas de Estações, Usuários e Auditoria conferidas no navegador (administrador): navegação, atribuir produto à estação, bloqueio de auto-rebaixamento, auditoria. Largura 375 px sem rolagem horizontal e alvos ≥ 40 px nas quatro seções.
- **Falha encontrada e corrigida:** lista de Usuários estourava 391 px em 375 px (CSS `flex-wrap`). A navegação não aparecia na página de detalhe do produto (adicionada).
- **Não verificado:** celular físico, leitores de tela, navegadores além do embutido, perfil "editor" nas novas telas (coberto só por teste de API).

## 4. Desempenho (máquina de desenvolvimento, Supabase local)
- BFF (40 chamadas): lista de produtos p50 14 ms / p95 47 ms; produto p50 23 / p95 74; estações p50 18 / p95 40; auditoria p50 13 / p95 17.
- Imagem 4000×6000 (2,7 MB): upload+validação+miniaturas 1,3 s; aprovação (5 WebP + JPEG, envio ao Storage, RPC) 2,7 s. Concorrência de processamento limitada a 2.
- Bundles (gzip): loja 223 KB JS + 6 KB CSS (three 142 KB, gsap 43 KB, app 30 KB); painel 8 KB JS + 1 KB CSS.
- **Não medido:** carga concorrente, rede real/CDN, FPS da galeria 3D em celular, Lighthouse.

## 5. Backup e restauração
`scripts/backup.mjs` (`npm run backup`): dump de dados do schema `public` + todos os arquivos dos buckets + manifesto com SHA-256; `verify` confere integridade; `restore --confirm` recarrega tudo **numa única transação** (se falhar, nada muda).
- Prova (`e2e-backup.mjs`): dados e arquivos apagados e restaurados idênticos; backup adulterado é detectado e o restore recusa sem tocar nos dados; restore exige `--confirm`.
- **Falha encontrada e corrigida:** primeira versão fazia `truncate` e depois falhava na carga (gatilhos de FK exigem superusuário), deixando o banco vazio. Agora usa transação única e superusuário local.
- **Limites:** só local/homologação; Auth (contas/senhas/MFA) não é copiado; em produção valem backups gerenciados do Supabase (PITR + cópia de Storage), que precisam ser configurados e testados na Fase 9. Restauração de produção **não** foi ensaiada.

## 6. Pendências conhecidas (levadas à Fase 9)
Sessões e limitador de taxa em memória (1 instância); sem recuperação de senha/MFA; sem criação de contas pelo painel; sem exclusão/substituição de foto; `expected_version` nas RPCs; preço/estoque só chegam à loja ao republicar; decisão com a Ramazzoni sobre preço nulo; original da foto guarda EXIF (só no bucket privado); auditoria exibe ids curtos.
