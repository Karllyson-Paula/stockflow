# StockFlow

> Projeto Neves

Sistema de gestão de estoque para micro e pequenos negócios. Desenvolvido para ser simples, adaptável e acessível para diferentes segmentos — vestuário, alimentício, industrial e tecnologia.

## 🚧 Status

Em desenvolvimento ativo.

## Tecnologias

- Next.js 16
- React
- Prisma ORM
- PostgreSQL
- NextAuth.js
- Tailwind CSS
- Vercel Blob
- @react-pdf/renderer

## Funcionalidades (MVP)

- [x] Autenticação com NextAuth (login/cadastro)
- [x] Cadastro de produtos com variantes (tamanho, cor, gênero, tecido) e seleção de categorias existentes
- [x] Importação e exportação de produtos em lote via planilha CSV (com planilha-modelo)
- [x] Preço por variante — suporte a preços diferenciados para tamanhos plus size
- [x] Upsert de produtos — variantes adicionadas ao produto existente ao recadastrar
- [x] Mescla de variantes duplicadas — soma quantidade ao recadastrar variante idêntica
- [x] Dashboard com listagem colapsável de produtos e resumo de variantes/estoque
- [x] Busca por nome do produto em tempo real
- [x] Filtro dinâmico por categoria
- [x] Ordenação de produtos por nome
- [x] Deletar produto completo (com confirmação)
- [x] Deletar variante individual (com confirmação)
- [x] Editar produto e variantes (com rótulos claros, adição de novas variantes, foto, descrição e visibilidade no catálogo)
- [x] Gerador e exportador de catálogo em PDF (filtro por categoria, ordenação automática de tamanhos, contato da loja e preços agrupados)
- [x] Carrinho de saída — busca rápida, filtro de estoque disponível, forma de pagamento e total em R$ em tempo real
- [x] Baixa de estoque automática ao confirmar venda e ajuste rápido (`-` / `+`) na listagem
- [x] Histórico e sub-aba de Relatórios em Vendas (filtro rápido ou período personalizado `De/Até`, faturamento, custo, lucro bruto, ticket médio, formas de pagamento, top itens, categorias e exportação em PDF + CSV)
- [x] Login para app mobile com token JWT (`/api/mobile/login`)
- [x] Alerta colapsável de estoque baixo configurável, separando esgotados de estoque baixo
- [x] Interface minimalista responsiva com Tailwind CSS
- [x] Rotas da API protegidas por login e isoladas por negócio
- [x] Sem cadastro público: primeiro acesso pelo site (`/primeiro-acesso`), demais via `npm run criar-usuario`
- [x] Gestão financeira (custo unitário registrado na venda, lucro bruto, margem e relatórios por pagamento/categoria)
- [ ] Multi-negócio

## Como rodar localmente

```
Clone o repositório e instale as dependências:
git clone https://github.com/Karllyson-Paula/stockflow.git
cd stockflow
npm install

Configure o `.env` na raiz:
DATABASE_URL="postgresql://postgres:SUA_SENHA@localhost:5432/stockflow?schema=public"
NEXTAUTH_SECRET=sua-chave-secreta
NEXTAUTH_URL=http://localhost:3000
BLOB_READ_WRITE_TOKEN=seu-token-do-vercel-blob

Rode as migrações e inicie o servidor:
npx prisma migrate dev
npm run criar-usuario
npm run dev
```

## Deploy (Vercel)

1. Crie um banco Postgres na nuvem (ex.: Neon, pelo painel da Vercel em Storage).
2. Crie um **Blob store público** na Vercel (Storage → Blob → acesso **Public**) para armazenar as fotos dos produtos. A Vercel cria `BLOB_READ_WRITE_TOKEN` automaticamente no projeto (copie o token para o `.env` local se quiser testar upload de fotos localmente).
3. Importe o repositório na Vercel e configure as variáveis de ambiente:
   `DATABASE_URL`, `NEXTAUTH_SECRET` (gere com `openssl rand -base64 32`), `NEXTAUTH_URL` (a URL do app) e `BLOB_READ_WRITE_TOKEN`.
4. Faça o deploy: as migrações rodam automaticamente no build (`vercel-build`).
5. Abra `/primeiro-acesso` no site e crie a loja e o primeiro usuário. A página só funciona enquanto não há nenhum usuário; os próximos são criados com `npm run criar-usuario` (ou `npm run preparar-producao`, que pede a URL do banco).

## API para o app mobile

O site autentica por sessão (cookie do NextAuth). O app mobile autentica por token JWT, enviado no header `Authorization`.

**Login:** `POST /api/mobile/login` com `{ "email": "...", "senha": "..." }`

```json
{ "token": "eyJ...", "usuario": { "id": 1, "nome": "...", "email": "...", "negocioId": 1 } }
```

Respostas de erro: `400` (faltou e-mail ou senha) e `401` (credenciais inválidas).

**Demais requisições:** envie `Authorization: Bearer <token>`. Todas as rotas protegidas aceitam o token (`/api/produtos`, `/api/produtos/[id]`, `/api/produtos/[id]/foto`, `/api/produtos/[id]/variantes/[varianteId]`, `/api/produtos/exportar`, `/api/produtos/importar`, `/api/produtos/unificar`, `/api/negocio`, `/api/catalogo/pdf`, `/api/vendas`, `/api/vendas/[id]`, `/api/vendas/exportar`) e enxergam só os dados do negócio do usuário.

O token vale 30 dias e é assinado com o `NEXTAUTH_SECRET`. Sem token, com token inválido, expirado ou de um usuário apagado, a resposta é `401`: o app deve voltar para a tela de login.

## Estrutura

```
app/
  api/
    produtos/         ← CRUD de produtos, variantes e upload de foto
    catalogo/pdf/     ← geração do catálogo em PDF
    vendas/           ← registrar saída de estoque
    negocios/         ← CRUD de negócios
    usuarios/         ← cadastro de usuários
    auth/             ← NextAuth
  dashboard/
    catalogo/         ← gerador de catálogo (PDF)
    produtos/novo/    ← cadastro de produto
    produtos/[id]/    ← editar produto
    vendas/           ← histórico de vendas
  login/              ← autenticação
components/
  AlertaEstoqueBaixo.js ← alerta colapsável de itens com estoque baixo
  BotaoPlanilha.js    ← modal de importação e exportação de planilha CSV
  CampoCategoria.js   ← seletor de categoria existente ou criação de nova
  CarrinhoSaida.js    ← carrinho de saída com baixa de estoque
  CatalogoPDF.js      ← layout A4 do catálogo em PDF
  FormEditarProduto.js ← formulário de edição de produto
  GeradorCatalogo.js  ← seleção de produtos e download do PDF
  ListaProdutos.js    ← listagem colapsável com busca, filtro e deleção
  Navbar.js           ← navegação com logout
  Providers.js        ← SessionProvider
  RelatorioVendasPDF.js ← layout A4 do relatório executivo de vendas em PDF
lib/
  prisma.js           ← cliente do banco
  auth.js             ← configuração NextAuth e token mobile
  catalogo.js         ← consulta pública de produtos do catálogo
  planilha.js         ← geração, modelo e leitura/validação de CSV
  relatorioVendas.js  ← cálculo financeiro, filtro de período e CSV de vendas
  tamanhos.js         ← ordenação natural de tamanhos de vestuário
prisma/
  schema.prisma       ← modelos do banco
```

## Autor

Karllyson Eduardo — [@Karllyson-Paula](https://github.com/Karllyson-Paula)