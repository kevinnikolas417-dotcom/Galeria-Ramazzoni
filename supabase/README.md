# supabase/ — banco, RLS e Storage (Fase 2)

> **STATUS: ESCRITO, NÃO VALIDADO.** Este conteúdo foi redigido sem Docker/Supabase CLI disponíveis.
> Só a **sintaxe SQL** foi verificada (parser do PostgreSQL). Nenhuma migração foi aplicada e nenhum teste foi
> executado. A Fase 2 **não** pode ser considerada concluída até que `supabase test db` passe
> (critério de avanço da seção 13 de `docs/ADMIN_SECURITY.md`).

## Conteúdo

| Arquivo | Função |
|---|---|
| `config.toml` | Configuração local: cadastro público desligado, MFA TOTP, só o schema `public` exposto |
| `migrations/…0001_core_schema.sql` | Tipos, tabelas, constraints, triggers, projeções públicas |
| `migrations/…0002_access_helpers.sql` | `private.is_staff/is_admin` (perfil ativo + `aal2`), auditoria |
| `migrations/…0003_rls_and_grants.sql` | RLS, grants por tabela e por **coluna** (negar por padrão) |
| `migrations/…0004_admin_rpcs.sql` | Publicar, arquivar, preço, estoque, aprovar mídia, estações, usuários |
| `migrations/…0005_storage.sql` | Buckets `media-private` e `media-public` e suas políticas |
| `seed.sql` | Dados fictícios de desenvolvimento (sem usuários, sem preços) |
| `tests/access_control.test.sql` | Testes pgTAP (49 asserções) de anônimo, editor, bloqueado, aal1 e admin |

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

## Como validar quando houver Docker (PowerShell, a partir da raiz do repositório)

```powershell
npx supabase --version
npx supabase start
npx supabase migration up --local
npx supabase test db
```

Não copie a saída de `npx supabase status` (contém chaves locais) para prompts, commits ou relatórios.
**Não** rode `supabase db reset` sem autorização, e nunca contra projeto remoto.
Falhas esperadas na primeira execução: nomes de chaves do `config.toml`, colunas mínimas de `auth.users`
nos testes e detalhes de pgTAP — corrigir com base na saída real, sem relaxar políticas para "passar".

## Primeiro administrador (procedimento, nada disso vai para o Git)

1. Em **Authentication → Users** (Studio local ou painel do projeto), o responsável cria/convida o usuário
   com e-mail corporativo e define a senha pessoalmente.
2. No SQL Editor, como proprietário do projeto, uma única vez:
   `insert into public.user_roles (user_id, role) values ('<UUID do usuário>', 'admin');`
3. O administrador ativa o MFA TOTP no primeiro acesso. Sem `aal2`, nenhuma política o reconhece.
4. Não registrar e-mail, senha ou código MFA em arquivos, commits, logs ou prompts.
