# supabase/ — banco, RLS e Storage (Fase 2)

> **STATUS: VALIDADO LOCALMENTE em 08/12/2026** (Supabase CLI 3.5.0, Docker Desktop 4.102): `supabase start`
> aplicou as 7 migrações e o seed, e `supabase test db` passou **129/129** (2 arquivos). A validação cobre apenas o ambiente
> LOCAL com dados fictícios; não houve teste em homologação, nem com a API/BFF reais, nem revisão de segurança.
> Pendências da Fase 2 estão no fim deste arquivo.

## Conteúdo

| Arquivo | Função |
|---|---|
| `config.toml` | Configuração local: cadastro público desligado, MFA TOTP, só o schema `public` exposto |
| `migrations/…0001_core_schema.sql` | Tipos, tabelas, constraints, triggers, projeções públicas |
| `migrations/…0002_access_helpers.sql` | `private.is_staff/is_admin` (perfil ativo + `aal2`), auditoria |
| `migrations/…0003_rls_and_grants.sql` | RLS, grants por tabela e por **coluna** (negar por padrão) |
| `migrations/…0004_admin_rpcs.sql` | Publicar, arquivar, preço, estoque, aprovar mídia, estações, usuários |
| `migrations/…0005_storage.sql` | Buckets `media-private` e `media-public` e suas políticas |
| `migrations/…0006_fix_path_regex.sql` | Correção: regex `{3,300}` inválida (limite do Postgres é 255) |
| `migrations/…0007_fix_publish_problems.sql` | Correção: `text[] \|\| 'literal'` falhava; usa `array_append` |
| `seed.sql` | Dados fictícios de desenvolvimento (sem usuários, sem preços) |
| `tests/access_control.test.sql` | pgTAP (49): anônimo, sem perfil, bloqueado, aal1, editor e admin |
| `tests/workflow_and_settings.test.sql` | pgTAP (80): revisão, publicação/republicação, galeria, usuários, configurações, Storage, auditoria, estoque |

## Decisões de modelagem (para revisão)

- **Projeção pública por snapshot:** `public_catalog` e `public_gallery` são tabelas escritas só pelas RPCs.
  Edições de rascunho não chegam à loja até um administrador publicar. Mudanças de preço/mídia/estoque
  também exigem **republicar** a revisão vigente (a operação é idempotente).
- **Campos sensíveis por RPC:** preço, disponibilidade, aprovação de mídia, status/publicação, estoque,
  estações e perfis não têm `GRANT` de escrita ao editor; só RPCs `SECURITY DEFINER` com `require_admin()`.
- **Publicar exige preço** em toda variante ativa e ao menos uma foto aprovada (com `public_path`) por cor.
  Isso é uma interpretação de "validação obrigatória para publicar"; o contrato do Product Experience
  admite `priceCents: null`. **Confirmar com a Ramazzoni.**
- Imagens têm `object_key` (privado) e `public_path` (derivado público, preenchido pelo pipeline da Fase 5).
  Só o segundo entra na projeção pública.
- `admin_sessions` não foi criada: fica para a Fase 3, se o BFF precisar persistir sessões.
- Concorrência otimista por versão (`products.version`) existe, mas as RPCs ainda não recebem
  `expected_version`; pendente.
- Auditoria registra negações apenas na camada BFF (o banco não grava tentativas barradas por RLS).

## Como validar (PowerShell, a partir da raiz do repositório)

```powershell
npx supabase --version
npx supabase start
npx supabase migration up --local
npx supabase test db
```

Não copie a saída de `npx supabase status` (contém chaves locais) para prompts, commits ou relatórios.
**Não** rode `supabase db reset` sem autorização, e nunca contra projeto remoto.

## Primeiro administrador (procedimento, nada disso vai para o Git)

1. Em **Authentication → Users** (Studio local ou painel do projeto), o responsável cria/convida o usuário
   com e-mail corporativo e define a senha pessoalmente.
2. No SQL Editor, como proprietário do projeto, uma única vez:
   `insert into public.user_roles (user_id, role) values ('<UUID do usuário>', 'admin');`
3. O administrador ativa o MFA TOTP no primeiro acesso. Sem `aal2`, nenhuma política o reconhece.
4. Não registrar e-mail, senha ou código MFA em arquivos, commits, logs ou prompts.

## Bugs achados ao executar (e corrigidos por migração incremental)

1. `config.toml`: `[inbucket]` não é mais aceito pelo CLI 3.x; passou a `[local_smtp]`.
2. Regex de `object_key`/`public_path` com `{3,300}` (limite 255) quebrava todo INSERT de mídia.
3. `publish_problems` falhava com `22P02` ao acumular erros em `text[]`.

## Verificação de que os testes pegam falhas (mutação manual, 08/12/2026)

Concedi temporariamente `UPDATE (price_cents)` ao `authenticated` e `SELECT` ao `anon` em `products`: os testes
reprovaram exatamente os casos esperados ("editor não altera preço", "anon não lê products"). Depois revertido; suíte volta a passar.

## Pendências da Fase 2

- Concorrência otimista (`expected_version`) nas RPCs.
- Decisão comercial: exigir preço para publicar (ver acima).
- Testes via API REST/BFF reais (só SQL até aqui) e revisão de segurança independente.
- Storage: o gatilho do próprio Storage bloqueia DELETE direto por SQL; o teste apenas confirma que não criamos política de UPDATE/DELETE.
- Aviso do CLI: o novo "stack experimental" (`config.jsonc`) existe; **não** foi adotado (exige sua aprovação).
