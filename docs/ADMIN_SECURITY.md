# RAMAZZONI — THE GALLERY
## ADMIN & SECURITY — Painel administrativo, backend e roteiro de implementação

**Versão:** 1.0 | **Data:** 08/12/2026  
**Ambiente de desenvolvimento:** Google Antigravity  
**Status:** especificação para implementação e homologação; nenhuma infraestrutura, conta, senha ou integração real foi criada por este documento.

> O visitante explora a galeria. A equipe Ramazzoni administra os produtos em um ambiente independente, autenticado e protegido.

## 1. Documentos oficiais e alcance desta evolução

Ler integralmente, nesta ordem, antes de modificar o projeto:

1. `RAMAZZONI_THE_GALLERY_ESPECIFICACAO.md` — arquitetura original, tecnologias, galeria 3D, mobile e segurança pública.
2. `RAMAZZONI_THE_GALLERY_GUIA_FOTOGRAFICO.md` — produção, fidelidade e otimização das fotografias.
3. `RAMAZZONI_THE_GALLERY_PRODUCT_EXPERIENCE.md` — experiência comercial premium, variantes e sacola.
4. `RAMAZZONI_THE_GALLERY_ADMIN_SECURITY.md` — este documento, evolução para administração real do catálogo.

Os três primeiros documentos permanecem intactos. Eles previam um MVP sem banco de dados e sem autenticação de clientes. Este quarto documento acrescenta a fase de backend e administração do catálogo; prevalece apenas nos pontos relacionados a essa evolução. Não autoriza checkout real, login de consumidores, pedidos, cobrança, integração com marketplaces ou publicação em produção.

### 1.1 Decisões consolidadas e propostas técnicas

| Área | Diretriz | Situação |
|---|---|---|
| Loja | Galeria 3D real, navegação cinematográfica, cinco estações iniciais e catálogo alternativo | Direção já definida |
| Visual | Ramazzoni, preto, dourado, bege, off-white, fotografia editorial | Direção já definida |
| Experiência do produto | Fotos protagonistas, 65/35 no desktop, largura total no mobile, zoom e retorno à estação | Direção já definida |
| Frontend | HTML5, CSS3, JS ES Modules, Three.js, GSAP/ScrollTrigger, Vite | Direção já definida |
| Administração | Cadastro sem alterar código, painel restrito e separado da loja, sem credenciais embutidas | Requisito solicitado |
| Backend | Supabase + PostgreSQL + Auth + Storage + funções protegidas | Proposta técnica adotada neste plano, confirmar antes de contratar/publicar |
| Sessão administrativa | Backend intermediário (BFF) com cookies HttpOnly, MFA TOTP e revogação | Detalhamento técnico recomendado |
| Permissões | Editor e Administrador, com menor privilégio | Matriz proposta; homologar com a empresa |
| Infraestrutura | Git privado; ambientes independentes; proteção externa opcional | Requisitos e proposta |
| Domínio, hospedagem, plano do Supabase, cobrança, frete e checkout | A definir | Não presumir contratação nem valores |

## 2. Objetivo e escopo

Permitir que pessoas autorizadas cadastrem, editem, revisem, publiquem e arquivem produtos, gerenciem cores, tamanhos, SKUs, fotos, preços, estoque e posições na galeria sem editar arquivos JavaScript ou reconstruir o site a cada mudança.

A loja deve ler o catálogo publicado dinamicamente. O painel não deve aparecer no menu, rodapé, sitemap ou build do site público. A ausência de links é uma medida de organização, não uma barreira de segurança. Considere qualquer URL e qualquer código enviado ao navegador como potencialmente conhecidos por terceiros.

O MVP da administração termina com catálogo e mídia integrados, permissões testadas, estações configuráveis e operação homologada em ambiente de teste. A sacola permanece demonstrativa até a autorização da fase transacional.

## 3. Arquitetura proposta

```text
Visitantes -> www.<dominio> -> Storefront (Vite/Three.js)
                                | leitura somente de projeção pública
                                v
                         Supabase / PostgreSQL
                                ^
                                | JWT de usuário + RLS / RPC controladas
Equipe -> admin.<dominio> -> Admin (Vite) -> API/BFF no mesmo host
                                |           |-- Supabase Auth (MFA)
                                |           |-- Sessões privadas
                                |           |-- Validação/autorização/auditoria
                                |           |-- Storage privado/publicado
                                |           `-- Funções de publicação
                                `-- Cookie de sessão, sem token no JS
```

- Storefront: build independente; apenas dados comerciais publicados e imagens comerciais autorizadas; não importa módulos administrativos.
- Admin: build independente; interface funcional e responsiva, não carrega Three.js continuamente. Prévia 3D opcional e carregada sob demanda.
- BFF (Backend for Frontend): proposta para tornar a exigência de cookies HttpOnly executável. Serviço JavaScript servidor em Node.js LTS (ou equivalente homologado), separado dos builds Vite, servido em `/api` no host administrativo por proxy reverso. Não implementar login administrativo apenas no navegador. O host e runtime final serão escolhidos antes do deploy.
- Supabase: banco, autenticação, armazenamento, RLS e funções. Operações administrativas usuais devem executar com o contexto do usuário autenticado para que RLS continue efetiva. Chaves elevadas ficam reservadas a tarefas privilegiadas específicas e isoladas.
- O banco não deve receber conexões diretas do navegador por credencial de PostgreSQL. A Data API pública, se utilizada, opera com chave publicável e permissões restritas a uma projeção segura.
- Cloudflare Zero Trust Access é opcional: se adotado, proteger host e origem contra bypass e validar a identidade do provedor conforme a configuração. Não substitui MFA e autorização da aplicação.

### 3.1 Tecnologias

Manter HTML5 semântico, CSS3, JavaScript ES Modules, Vite, Three.js, GSAP/ScrollTrigger e Node.js LTS. Acrescentar PostgreSQL, Supabase JS SDK, Supabase CLI, BFF JavaScript e SQL versionado. Usar npm workspaces como organização proposta. Fixar versões compatíveis e lockfile; não introduzir frameworks sem justificar. Para testes: runner unitário compatível com Vite, Playwright (ou equivalente) e testes SQL/pgTAP pelo Supabase CLI. Validar versões e requisitos de ambiente na documentação oficial antes da instalação.

## 4. Estrutura do repositório

```text
ramazzoni-the-gallery/
├── apps/
│   ├── storefront/                 # aplicação pública existente
│   │   ├── public/                 # somente recursos públicos
│   │   ├── src/{core,gallery,responsive,performance,products,cart,ui,services}/
│   │   ├── index.html
│   │   └── vite.config.js
│   └── admin/                      # aplicação administrativa
│       ├── src/{auth,dashboard,products,collections,media,inventory,gallery,users,security,services}/
│       ├── index.html
│       └── vite.config.js
├── services/
│   └── admin-api/                  # BFF: nunca incluído nos builds Vite
│       ├── src/{auth,sessions,authorization,routes,validation,media,audit}/
│       └── package.json
├── packages/{shared,validation,design-system}/  # sem segredos; shared público auditado
├── supabase/
│   ├── config.toml
│   ├── migrations/                 # tabelas, grants, RLS, RPCs e buckets
│   ├── functions/                  # operações servidor, quando necessárias
│   ├── tests/                      # políticas e integridade
│   └── seed.sql                    # somente dados fictícios
├── tests/{unit,e2e,security}/
├── docs/                           # os quatro documentos oficiais
├── references/                     # vídeo, referências e material não publicado
├── .env.example                    # placeholders; sem credenciais reais
├── .gitignore
├── AGENTS.md
├── package.json
├── package-lock.json
└── README.md
```

A árvore é um destino de migração, não uma alegação de que os arquivos já existem. Preservar a aplicação atual, fazer uma branch de trabalho e verificar caminhos antes de mover arquivos. Publicar apenas o artefato de cada frontend e o serviço correspondente no ambiente servidor; nunca publicar a raiz do repositório.

## 5. Funcionalidades do painel

| Módulo | Requisitos |
|---|---|
| Dashboard | Contagem de produtos por estado, alertas de cadastro, estoque baixo quando houver fonte real e alterações recentes |
| Produtos | Buscar, filtrar, criar, duplicar como rascunho, editar, pré-visualizar, publicar e arquivar |
| Categorias e coleções | Classificar itens, vincular e ordenar produtos |
| Variantes | Cor, tamanho, SKU único, disponibilidade, preço próprio quando aplicável |
| Fotografias e vídeos | Upload, ordenação, seleção da capa da galeria, associação por cor, substituição e texto alternativo |
| Estoque | Quantidade por SKU, histórico de ajustes e validação contra valores inválidos |
| Preços | Preço de venda e promoção, vigência, condições de pagamento somente quando verificadas |
| Guia de medidas | Cadastro estruturado por tamanho e medidas reais |
| Galeria 3D | Selecionar produto e cor por estação, ordenar, ativar/desativar e pré-visualizar |
| Usuários | Convite, atribuição de perfil, bloqueio, revogação e recuperação controlada |
| Auditoria | Histórico consultável de ações administrativas, sem segredos |
| Configurações | Identidade e textos públicos autorizados; segredos exclusivamente fora do painel e do frontend |

Interface: menu lateral, busca, filtros, tabelas responsivas, formulários por abas, mensagens de validação, feedback de salvamento, alerta de alterações não salvas e confirmação antes de ações sensíveis. Não usar dados fictícios em produção. Não liberar exclusão definitiva como rotina; arquivar por padrão.

### 5.1 Cadastro de produto

Abas sugeridas: Geral, Fotografias, Variantes, Preços/Estoque, Galeria 3D e Publicação.

Campos mínimos: nome, slug único, categoria, coleção opcional, descrição editorial, composição e cuidados quando confirmados, fotos por cor, foto principal, texto alternativo, guia de medidas, estado, variantes, SKU, preço, moeda BRL e disponibilidade. Dados incompletos podem ser salvos como rascunho; validação obrigatória para publicar. Valores monetários em centavos inteiros ou tipo decimal exato, nunca float para cálculo financeiro. Quantidades inteiras não negativas. Slug, SKU e relações validados no servidor e no banco.

### 5.2 Publicação e prévia

- Rascunho: visível somente a usuários administrativos autorizados, incluindo todas as mídias não lançadas.
- Publicado: versão aprovada visível no catálogo público; aparece na galeria somente se estiver vinculado a uma estação ativa.
- Arquivado: não deve aparecer na loja ou em estação; preservar registros e histórico.
- Para produtos já publicados, alterações de editor devem permanecer em revisão privada. Usar revisão/rascunho separado da versão pública; somente administrador aplica uma publicação atômica. Não permitir que uma edição de rascunho altere a versão ao vivo.
- Prévia protegida por sessão e MFA, sem URL pública compartilhável por padrão; respostas `Cache-Control: no-store`.
- Publicação valida fotos aprovadas, dados obrigatórios, SKU, variantes, preço e integridade; não publicar referência a mídia ausente. Coordenar mídia e banco com operação idempotente, compensação em falhas e estado intermediário não público.
- A loja deve refletir mudanças após invalidação de cache ou atualização programada; definir SLA na homologação. Arquivamento remove exposição e dados da projeção pública. Fotografias anteriormente públicas podem persistir em caches externos; não prometer remoção absoluta. Para conteúdo que precisa ser revogável, usar entrega controlada por autorização e URLs de curta duração.

## 6. Modelo de dados inicial

| Estrutura | Responsabilidade |
|---|---|
| `products` | Identidade, slug e status do produto |
| `product_revisions` | Dados editoriais em edição, revisão e versão aprovada |
| `product_variants` | Variantes, SKUs e atributos; associar às revisões quando necessário |
| `product_images`, `product_videos` | Metadados de mídia, cor, ordem, chave de objeto, finalidade e estado |
| `categories`, `collections`, `collection_products` | Organização do catálogo |
| `inventory`, `inventory_movements` | Estoque por SKU e histórico privado |
| `size_guides` | Medidas estruturadas |
| `gallery_exhibitions` | Estação, posição, ativo, produto e variante/cor |
| `payment_settings` | Condições comerciais autorizadas (sem chaves de pagamento) |
| `user_roles` | Perfil e status ativo, vinculados ao UUID do Supabase Auth |
| `audit_logs` | Ator, ação, alvo, resultado, data e mudanças permitidas |
| `site_settings` | Separar configurações públicas e internas |
| `admin_sessions` | Se necessário ao BFF: sessões privadas, expiração/revogação; tokens protegidos |
| `public_catalog` / `public_gallery` | Projeções com campos estritamente permitidos e somente versões publicadas |

Definir chaves primárias UUID, FKs, UNIQUE, CHECK, índices, timestamps UTC, controle de concorrência por versão e transações. Migrações SQL reproduzíveis. Não criar tabela de senhas: Supabase Auth gerencia credenciais. Não expor custos, estoque interno detalhado, perfis, logs, tokens ou metadados privados. Projeções públicas preferencialmente em tabelas dedicadas sincronizadas em transação; se forem views, revisar segurança de invocação e privilégios subjacentes. Nunca expor uma view com privilégios que contornem as políticas sem revisão explícita.

## 7. Autenticação administrativa e sessões

1. Desabilitar cadastro público no Supabase Auth. Permitir somente convite por administrador autorizado; negar acesso mesmo se existir conta Auth sem perfil ativo.
2. Proprietário cria o primeiro administrador por procedimento seguro no painel do provedor ou rotina de bootstrap única, controlada e documentada. Não colocar conta/senha em seed, migration, Git ou prompt. Desativar a rotina de bootstrap depois do uso.
3. Autenticação com e-mail corporativo individual e senha forte. Não compartilhar contas. Exigir TOTP por aplicativo autenticador antes de liberar dados ou operações administrativas.
4. BFF realiza login e desafio MFA usando Supabase Auth. Antes de concluir MFA, permitir apenas rotas necessárias para inscrição/verificação do fator e encerramento da sessão; validar o nível de garantia `aal2` e perfil ativo em toda operação protegida.
5. O navegador recebe identificador opaco de sessão em cookie host-only com `HttpOnly`, `Secure` em HTTPS e `SameSite=Strict` ou `Lax` se fluxo de autenticação exigir; `Path=/` e preferir prefixo `__Host-` em produção. Não definir `Domain=.dominio`. Não armazenar access/refresh tokens administrativos em LocalStorage ou SessionStorage. Sessões e tokens ficam no servidor, protegidos e com acesso restrito.
6. Proteger operações que alteram estado com token CSRF vinculado à sessão e validação de Origin/Referer conforme aplicável. Sem alterações por GET. BFF e Admin no mesmo host; CORS não é autenticação.
7. Rotacionar identificador de sessão após login e MFA, proteger renovação de tokens, tratar expiração e revogação. Como parâmetros iniciais a homologar: 30 min de inatividade, 8 h de duração máxima; reautenticação para gestão de usuários, alterações críticas e operações de risco.
8. Bloqueio de conta deve invalidar sessões do BFF e impedir acesso imediatamente pelo controle de perfil ativo no banco. Revogar refresh tokens quando aplicável. JWTs já emitidos podem continuar criptograficamente válidos até expirar; não depender apenas de logout. Aplicar verificação de estado ativo/revogação nas rotas e políticas protegidas, com teste explícito.
9. Limitar tentativas por conta e IP, mensagens de falha genéricas, evitar enumeração, registrar eventos e alertar abuso. Definir processo seguro de recuperação de MFA e senha, com verificação de identidade, invalidação de sessões e auditoria; jamais criar atalho sem segundo fator para administração.
10. Proteger também as contas de proprietários do Supabase, Git, DNS e hospedagem com MFA e menor privilégio.

## 8. Autorização — matriz proposta

| Operação | Visitante | Editor com MFA | Administrador com MFA |
|---|---|---|---|
| Ler catálogo publicado | Sim | Sim | Sim |
| Ler rascunhos e prévia | Não | Sim | Sim |
| Criar rascunho e editar dados editoriais | Não | Sim | Sim |
| Upload/ordenação de mídias privadas | Não | Sim | Sim |
| Alterar preço/promoção/condições | Não | Não | Sim |
| Ajustar estoque | Não | Não | Sim |
| Publicar/arquivar | Não | Não | Sim |
| Alterar estações ao vivo | Não | Não | Sim |
| Gerenciar usuários e permissões | Não | Não | Sim |
| Consultar auditoria administrativa | Não | Não | Sim |

Qualquer usuário não autenticado, bloqueado, sem perfil ou em `aal1` deve ser tratado como não autorizado para operações administrativas. Negar por padrão. A matriz é uma proposta operacional, sujeita à aprovação da empresa.

### 8.1 RLS, grants e operações de escrita

- Habilitar RLS em toda tabela exposta e proteger Storage. Rever grants dos papéis `anon` e `authenticated`. Não depender de esconder menus ou botões.
- `anon` e demais visitantes só leem a projeção pública e os objetos autorizados; nenhum INSERT/UPDATE/DELETE administrativo.
- Validar `auth.uid()`, perfil mantido no servidor, status ativo e `auth.jwt()->>'aal' = 'aal2'` nas operações administrativas. Não usar metadados editáveis pelo usuário como fonte de privilégios.
- RLS controla linhas; não é suficiente para separar campos como preço e publicação. Restringir privilégios de coluna ou revogar escrita direta e expor RPCs/serviços específicos com validação de campos e permissões. Editor não pode alterar a própria função, status, preço ou publicação por payload forjado.
- Evitar políticas recursivas; funções auxiliares privilegiadas devem ter escopo mínimo, `search_path` fixo, referências qualificadas e grants de execução explícitos. Preferir funções invocadoras quando viável.
- BFF valida identidade, sessão, MFA, objeto e ação antes de cada operação. Propagar JWT do usuário para operações comuns. Se alguma função usar chave secreta ou `service_role` (que pode contornar RLS), validar a autorização explicitamente antes do uso; isolar as funções, limitar seus parâmetros e auditar. Não criar proxy genérico de SQL/API administrativa.
- Publicação, preço, ajuste de estoque, alteração de perfil e estações ao vivo devem ter endpoints/funções específicos. Validar novamente regras no banco. Auditoria gerada no servidor/banco, nunca confiar em ator enviado pelo cliente.

## 9. Segredos e configurações de ambiente

**Nunca incluir senha, e-mail de login real fixado em código, código MFA, token, chave secreta ou URL privada com credencial no frontend, Git, documentação, logs, screenshots ou prompts do Antigravity.** O e-mail pode existir no serviço de autenticação e ser digitado na interface; não deve estar pré-gravado no site.

Exemplo de `.env.example` público do storefront (placeholders):

```dotenv
VITE_SUPABASE_URL=https://PROJECT_REF.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=PUBLIC_KEY_PLACEHOLDER
```

Exemplo de `.env.example` exclusivamente do servidor:

```dotenv
SUPABASE_URL=https://PROJECT_REF.supabase.co
SUPABASE_PUBLISHABLE_KEY=PUBLIC_KEY_PLACEHOLDER
# Somente se rotina privilegiada realmente precisar; manter isolado.
SUPABASE_SECRET_KEY=SERVER_ONLY_PLACEHOLDER
ADMIN_ORIGIN=https://admin.example.invalid
SESSION_ENCRYPTION_KEY=SERVER_ONLY_PLACEHOLDER
# DATABASE_URL e PAYMENT_SECRET_KEY somente quando estritamente necessários.
```

O prefixo `VITE_` torna configurações acessíveis no bundle. Chave publicável não é segredo e só deve conceder operações permitidas pelas políticas. `sb_secret_`, `service_role`, credenciais PostgreSQL e chaves de sessão são privadas. Não usar prefixos customizados que exponham segredos. O Admin, usando BFF, pode se comunicar por `/api` sem receber a chave de projeto nem tokens de Auth diretamente.

Exemplo de `.gitignore`:

```gitignore
node_modules/
dist/
.env
.env.*
!.env.example
!.env.*.example
*.pem
*.key
supabase/.temp/
playwright-report/
test-results/
```

Não confiar no `.gitignore` para segredos já rastreados. Escanear working tree, histórico Git, artefatos, source maps, logs e CI; se houve vazamento, revogar/rotacionar imediatamente, revisar acessos e tratar histórico. Guardar credenciais de produção em secret manager do ambiente de hospedagem, inseridas pelo responsável autorizado sem compartilhá-las com o agente. Não usar valores reais em ambiente local compartilhado.

## 10. Upload e publicação segura de mídias

- Buckets privados para originais, mídia em revisão e arquivos não publicados. Bucket/entrega pública exclusivamente para derivados comerciais aprovados; nenhum upload anônimo.
- Validar autorização e MFA antes de aceitar arquivo, tipo real por assinatura/decodificação, extensão permitida, dimensões, tamanho, quantidade, limites de CPU/memória e possíveis arquivos maliciosos. Não aceitar HTML/SVG arbitrário; não confiar em nome ou MIME enviados pelo cliente.
- Gerar nome interno aleatório, impedir traversal e sobrescrita indevida; reencodar imagens, remover metadados desnecessários (GPS/EXIF), verificar direitos e fidelidade. Processamento de vídeo somente com pipeline seguro e homologado.
- Usar URLs assinadas de curta duração para prévia privada, concedidas só após autorização. Não publicar caminhos de objetos privados na projeção pública.
- Gerar miniaturas, versões econômicas, padrão, alta e zoom em WebP/AVIF conforme guia. Manter proporção 3:4, não cortar detalhes. Referenciar dimensões e texto alternativo. Converter sem simular cores reais; mapear mídia à variante correta.
- Produto piloto: Moletom Gola preto, zíper frontal inteiro e bolso no peito. Sequência proposta de 13 fotos inclui frente, costas, 45°, editoriais, lifestyle, textura, gola/zíper, bolsos, punho, etiqueta e flat lay. Validar costas e detalhes com a peça real. Não exigir 13 fotos de todo produto para publicar sem aprovação da regra de negócio.
- Remover mídia publicada de forma coordenada com o catálogo, invalidar cache sob controle da aplicação, preservar backup privado conforme política. URLs públicas já divulgadas podem ter sido copiadas.

## 11. Integração com o site público

- Substituir gradualmente o catálogo estático por `CatalogService` que lê apenas projeções públicas; preservar contrato existente por adaptador e usar IDs estáveis.
- Não empacotar rascunhos, fotos privadas, dados internos ou módulos do admin em `storefront/dist`.
- Cinco estações iniciais configuráveis: Moletom Gola, Vestido, Conjunto Linho, Calça Legging e Moletom Canguru. Produtos extras ficam no catálogo até serem associados a uma estação. Estações vazias devem ser ignoradas ou ter estado neutro, sem quebrar a navegação.
- Manter experiência 3D, câmera, transições, responsividade, quatro níveis gráficos, fallback e opção de movimento reduzido. Product Experience mantém fotos grandes, seleção de cor/tamanho, guia, preço, informações e sacola demonstrativa compartilhada.
- Se API falhar, apresentar erro recuperável ou último snapshot público aprovado com indicação quando necessário; não mostrar rascunhos nem converter falha em catálogo vazio silencioso. Evitar cache indefinido de preço/estoque e produtos arquivados.
- Pagamento, frete, estoque sincronizado e checkout reais dependem de integrações futuras. Exibir somente condições confirmadas; não aceitar pedido real nem coletar cartão nesta fase. A futura venda deve recalcular preço, disponibilidade, descontos, frete e pedido no servidor.

## 12. Infraestrutura, privacidade e auditoria

HTTPS obrigatório em produção; HSTS após validação de todos os hosts afetados. CSP separada por aplicação, allowlists mínimas de script/conexões/imagens/frames; sem `unsafe-eval` e sem `unsafe-inline` para scripts salvo exceção tecnicamente justificada e revisada. Configurar `frame-ancestors 'none'` no admin, `X-Content-Type-Options: nosniff`, Referrer-Policy, Permissions-Policy, controle de cache e CORS restrito. Testar CSP com Three.js, workers, imagens e mídia legítimas. Não considerar headers substitutos de autorização.

Renderizar conteúdo editorial como texto seguro; se permitir rich text, sanitização por allowlist no servidor e renderização segura. Validar links (HTTPS e domínios permitidos quando aplicável), consultas parametrizadas, limites de requisições, tamanhos de corpo, proteção contra CSRF e validação de entrada no servidor.

Logs de auditoria: login sucesso/falha, MFA, bloqueios, criação/edição/publicação/arquivamento, preço, estoque, mídias, estações e usuários/permissões. Ator e horário derivados do servidor, ID de correlação, resultado e alterações sem dados sensíveis. Impedir alteração/exclusão por papéis comuns; definir retenção e acesso. Não registrar senhas, tokens, cookies, chaves, dados pessoais desnecessários ou corpos integrais de login.

Separar projetos Supabase e configurações de dev, homologação e produção. Git privado, revisão de código e migrações, lockfile, scanner de dependências e segredos, permissões mínimas de CI, artefatos separados. Definir backup de banco e objetos (não presumir que backup SQL inclui arquivos), retenção e teste de restauração. Documentar resposta a incidentes, revogação de acessos, rotação de segredos e recuperação. LGPD: minimizar dados administrativos, avisos, retenção, canal de direitos e contratos com fornecedores conforme operação; validar com responsável jurídico antes de publicar.

## 13. Roteiro de implementação no Antigravity

Executar em fases, com commits pequenos e verificações após cada entrega. Não substituir a galeria existente por um template de e-commerce. Se o código existente divergir desta especificação, registrar a incompatibilidade e propor migração sem perda de funcionalidade. Não inventar resultados de testes.

| Fase | Entrega | Critério de avanço |
|---:|---|---|
| 0 | Ler os quatro documentos, inventariar código atual, dependências e dados; criar branch e plano | Plano registrado e backup/versionamento confirmado |
| 1 | Separar storefront, admin e BFF, scripts npm, builds | Loja existente funciona como antes; admin não aparece no bundle público |
| 2 | Supabase local, schema, migrations, seed fictício, grants, RLS e buckets | Testes SQL de acesso passam antes de desenvolver telas |
| 3 | Autenticação, sessões no BFF, MFA, recuperação e proteção CSRF | Anônimo, `aal1` e usuário bloqueado não acessam dados administrativos |
| 4 | CRUD de rascunhos, variantes, preços, estoque, medidas e validações | Editor não altera preço, estoque ou publicação; sem acesso anônimo |
| 5 | Upload, processamento, ordenação, prévia e publicação de mídias | Arquivos privados protegidos; derivados aprovados exibidos corretamente |
| 6 | Publicação e arquivamento, projeções públicas, integração do catálogo | Alterações publicadas aparecem sem rebuild; rascunhos não vazam |
| 7 | Configuração das estações, usuários, auditoria e ajustes de interface | Troca de estação preserva navegação, permissões e histórico |
| 8 | Testes automatizados, segurança, mobile, desempenho, backup e homologação | Relatório com evidências, falhas e correções |
| 9 | Preparação de produção e operação assistida | Publicar somente após autorização expressa e checklist aprovado |

## 14. Como executar o projeto localmente (Windows)

### 14.1 Preparação

- Instalar Git, Node.js LTS e npm, Docker Desktop (com WSL 2 quando necessário) e Google Antigravity; conferir versões compatíveis com Vite, Three.js e Supabase CLI. Utilizar Docker apenas em ambiente local de desenvolvimento; não expor portas à internet.
- Abrir a pasta existente do projeto no Antigravity. Colocar os quatro documentos na pasta `docs/` (ou manter na raiz até a migração), o vídeo original em `references/` e as fotografias originais em pasta privada fora dos diretórios de publicação.
- O agente deve criar `AGENTS.md` com referência aos quatro documentos, regras de segurança e restrição de acesso à produção. Não inserir credenciais.
- Criar repositório privado ou usar o existente. Fazer snapshot/commit de referência sem segredos antes de modificar o projeto. Revisar qualquer comando destrutivo.
- Verificar requisitos no PowerShell dentro da raiz do projeto:

```powershell
node --version
npm --version
git --version
docker version
git status
```

### 14.2 Contrato de scripts a implementar

O Antigravity deverá criar e validar os scripts abaixo no `package.json` raiz. Não são comandos que já funcionam neste momento: dependem da implementação dos arquivos, workspaces e serviços definidos neste documento.

| Script | Comportamento esperado |
|---|---|
| `npm run dev` | Inicia storefront, admin e BFF em paralelo, somente localhost |
| `npm run dev:storefront` | Vite da loja, porta 5173 |
| `npm run dev:admin` | Vite do admin, porta 5174, com proxy local `/api` |
| `npm run dev:api` | BFF, porta 3001, sem exposição pública |
| `npm run build` | Compila e valida ambos os frontends separadamente |
| `npm run build:storefront` | Gera `apps/storefront/dist` |
| `npm run build:admin` | Gera `apps/admin/dist` |
| `npm run lint` | Análise estática do código |
| `npm run test` | Testes unitários e integração compatíveis com ambiente local |
| `npm run test:e2e` | Testes de navegador com dados de homologação |
| `npm run test:security` | Verificação de políticas, autenticação, autorização e exposição de segredos |

Configurar os scripts para Windows e demais plataformas sem dependência de sintaxe shell exclusiva. Usar `npm ci` quando o lockfile existir. Caso o projeto ainda não tenha lockfile, o agente deve definir dependências fixadas, gerar lockfile com `npm install`, revisar e versionar antes de passar a `npm ci`.

### 14.3 Banco e backend local

Depois de o agente implementar a estrutura e instalar o Supabase CLI como dependência de desenvolvimento compatível, executar a partir da raiz:

```powershell
npm ci
npx supabase --version
# Executar init somente se ainda não houver supabase/config.toml.
# npx supabase init
npx supabase start
npx supabase status
npx supabase migration up --local
npx supabase test db
```

Verificar a documentação/ajuda da versão fixada do CLI se algum argumento mudar. `supabase status` pode imprimir chaves locais: não copiar a saída para prompts, commits ou relatórios. Inserir apenas as configurações locais necessárias em arquivos ignorados pelo Git. Configurar a URL local e chave publicável do storefront; configurar BFF em seu próprio ambiente privado. O agente não deve executar `supabase db reset` sem autorização, mesmo localmente, se houver dados a preservar; o reset recria o banco e apaga os dados locais. Nunca executar reset em projeto remoto.

### 14.4 Iniciar e validar

```powershell
npm run dev
```

Endereços esperados (a confirmar no README):

- Loja: `http://localhost:5173`
- Admin: `http://localhost:5174`
- API local: `http://localhost:3001` (acessada normalmente pelo proxy `/api` do admin)
- Studio local do Supabase: endereço indicado pelo CLI.

HTTP é permitido apenas em localhost para desenvolvimento; a configuração de cookies locais deve ser isolada e jamais reutilizada em produção. Testar HTTPS e cookies seguros em homologação. Se uma porta estiver ocupada, ajustar os serviços, origens e proxies de forma coordenada; não abrir acesso externo como solução.

Criar um administrador de teste por procedimento autorizado (conta fictícia, senha gerada pelo responsável, sem credenciais fixas no código). Ativar MFA, entrar no painel, criar o rascunho do Moletom Gola, adicionar variantes e fotos aprovadas de teste, visualizar prévia e publicar como administrador. Conferir catálogo e estação 3D em uma sessão anônima separada. Arquivar e verificar que a loja deixa de exibir o item.

### 14.5 Build e testes

```powershell
npm run lint
npm run test
npx supabase test db
npm run test:e2e
npm run test:security
npm run build
```

Inspecionar separadamente os diretórios de saída, requisições do navegador e source maps. Nenhuma senha, chave secreta, token administrativo, arquivo privado ou bundle de admin deve existir no build público. Registrar versões, comandos executados, falhas e evidências. O sucesso de um build não prova que o sistema é seguro.

## 15. Homologação e publicação

1. Escolher domínio, hospedagem do frontend, ambiente servidor do BFF e plano Supabase com base nos requisitos e custos reais; obter autorização antes de contratar.
2. Criar projeto Supabase exclusivo de homologação e, posteriormente, outro de produção. Usar migrações revisadas e dados fictícios na homologação. Não copiar segredos ou dados reais para desenvolvimento.
3. Configurar Auth (cadastro desabilitado, URLs de retorno exatas, SMTP autorizado, MFA), Storage, grants/RLS, backups e logs. Criar primeiro administrador com procedimento protegido.
4. Configurar builds separados e publicar primeiro em homologação. No admin, encaminhar `/api` ao BFF no mesmo host. Proteger origem e endpoints, aplicar headers, HTTPS, cache e rate limiting. Se usar Cloudflare Access, validar também acesso direto à origem.
5. Executar todos os testes com contas próprias de visitante, editor, administrador, usuário bloqueado e sessão incompleta. Verificar dispositivos físicos quando disponíveis e métricas do documento mestre.
6. Migrar catálogo estático usando script idempotente com mapeamento de IDs/slug/SKU. Importar inicialmente como rascunho; verificar contagem, variantes, imagens, links, preços e estações. Não presumir aprovação automática de mídia antiga.
7. Preparar backup, plano de rollback, versão anterior dos builds, migrações compatíveis e procedimento de restauração. Não restaurar ou sobrescrever banco de produção automaticamente.
8. Após aprovação explícita, aplicar alterações em produção por procedimento revisado e com menor privilégio. Configurar segredos diretamente no provedor. Testar novamente em produção sem usar transações ou dados fictícios como se fossem reais.
9. Entregar manual operacional para cadastro, edição, publicação, arquivamento, redefinição de acesso, alteração de estações e recuperação de incidente.

**Proibido publicar o painel ou a API em produção com autenticação simulada, políticas permissivas temporárias, MFA opcional, conta de demonstração compartilhada, chaves privadas no bundle ou falhas críticas abertas.**

## 16. Checklist de testes e aceite (todos pendentes)

### Segurança

- [ ] URL administrativa sem sessão redireciona ao login ou retorna erro; API retorna 401/403 conforme o caso, sem dados privados.
- [ ] Chamada direta à API Supabase com chave publicável não lê rascunhos, logs, funções, segredos, campos internos ou mídia privada; não altera registros.
- [ ] Conta Auth sem perfil ativo, bloqueada ou com MFA incompleto não executa operação administrativa.
- [ ] Editor consegue criar rascunhos, mas não publica, não altera preço/estoque, não promove a si próprio nem escreve campos proibidos por payload forjado.
- [ ] Alterações de rascunho não afetam produto já publicado antes da aprovação.
- [ ] IDs de outros objetos e rotas alternativas não contornam autorização; testar REST, RPC, Storage e BFF conforme aplicável.
- [ ] Sessão expirada/revogada e usuário bloqueado perdem acesso; cookies e CSRF verificados em HTTPS; tokens não aparecem no armazenamento JS.
- [ ] Limites de login, recuperação, MFA, upload e requisições funcionam; mensagens não revelam contas existentes.
- [ ] Arquivo inválido, excessivo, com extensão falsa ou conteúdo ativo não é publicado; imagens válidas são reencodadas e metadados desnecessários removidos.
- [ ] Logs e histórico de Git sem credenciais; builds separados; scanners executados e resultados revisados.
- [ ] Testes de XSS, CSRF, injeção, acesso indevido, CORS e headers realizados somente em ambiente autorizado.
- [ ] Backups do banco e Storage restaurados em ambiente de teste; plano de incidentes aprovado.

### Funcionalidade e experiência

- [ ] Cadastro, edição, validações, busca, filtros e estados funcionam.
- [ ] Fotos por variante, ordem, capa da exposição, zoom, lazy loading e prévia corretos.
- [ ] Publicação/arquivamento consistentes, inclusive após falha parcial, concorrência e retry; projeção pública atualiza sem reconstruir o site.
- [ ] Produtos não associados a estações aparecem no catálogo publicado, sem quebrar a galeria.
- [ ] Abertura do Product Experience, retorno à câmera, tamanhos, cores e sacola preservados.
- [ ] Galeria mobile e desktop, fallback sem WebGL, movimento reduzido, acessibilidade e metas de desempenho originais testados.
- [ ] Nenhuma condição de pagamento, frete ou disponibilidade fictícia é apresentada como real.

### Entregáveis

- [ ] Código-fonte, lockfile, README com comandos efetivamente testados, `.env.example`, migrations, políticas RLS, funções, testes e AGENTS.md.
- [ ] Manual de uso do painel e procedimento de criação/revogação de usuários, sem credenciais reais.
- [ ] Relatório de testes com capturas, versões, ambiente, falhas, limitações e resultados; não marcar itens como aprovados sem evidência.
- [ ] Aprovação da empresa quanto à infraestrutura, perfis, políticas comerciais, retenção e publicação.

## 17. Instrução permanente para o agente Google Antigravity

> Leia os quatro documentos oficiais integralmente. Faça um inventário do projeto atual, apresente a arquitetura de destino, identifique conflitos e implemente a evolução administrativa em fases conforme este documento. Mantenha a loja pública e o painel em builds independentes, sem alterar a experiência visual aprovada. Use dados fictícios em dev e homologação. Não coloque login, senha, tokens ou chaves secretas no código, prompts ou documentação. Não implemente autenticação exclusivamente no frontend. Valide as permissões e MFA no servidor e no banco, incluindo acesso direto às APIs. Crie os scripts npm e valide os comandos locais. Execute os testes, registre evidências e corrija falhas. Não contrate serviços, acesse recursos de produção, aplique migrações remotas, publique nem execute operações destrutivas sem autorização expressa. Não simule aprovação de segurança. Informe decisões pendentes, limitações e instruções reais de execução no README.

## 18. Referências oficiais e decisões pendentes

Referências verificadas para detalhamento de segurança e implementação (consultar também a documentação da versão efetivamente instalada):

- Supabase — chaves API: https://supabase.com/docs/guides/getting-started/api-keys
- Supabase — RLS: https://supabase.com/docs/guides/database/postgres/row-level-security
- Supabase — MFA: https://supabase.com/docs/guides/auth/auth-mfa
- Supabase — TOTP: https://supabase.com/docs/guides/auth/auth-mfa/totp
- Supabase — checklist de produção: https://supabase.com/docs/guides/security/production-checklist
- Vite — variáveis de ambiente: https://vite.dev/guide/env-and-mode.html
- OWASP — autorização: https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html
- OWASP — sessões: https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html
- OWASP — upload: https://cheatsheetseries.owasp.org/cheatsheets/File_Upload_Cheat_Sheet.html
- OWASP — autenticação: https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html

Permanecem a definir: domínio e hospedagem, plano de serviço e custos, responsáveis pelos perfis, política final de estoque e publicação, prazos de cache e retenção, provedor de e-mail, backup e recuperação, Cloudflare Access, integrações de pagamento/frete, checkout, vendas e política de privacidade. A escolha de BFF com Node.js e npm workspaces é um detalhamento recomendado para cumprir os requisitos anteriores; deve ser confirmada durante o planejamento de implementação. Este documento não é uma auditoria nem uma garantia de segurança.
