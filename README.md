# 🌍 World Draw

App de desenho no navegador (PWA instalável no celular). Cada pessoa cria uma conta, desenha e salva **quantos desenhos quiser** na nuvem; ao entrar, vê a lista dos seus desenhos e pode abrir um para continuar editando ou começar um novo.

**Produção:** https://world-draw.vercel.app

**Stack:** HTML/CSS/JS puro + `<canvas>` (cliente) · Funções serverless Node no **Vercel** (`api/`) · **Neon Postgres** · login com **JWT** em cookie httpOnly · `manifest.json` + service worker (PWA).

---

## Funcionalidades

- 🔐 **Conta:** criar conta, entrar e sair (JWT válido por 7 dias, senha com bcrypt)
- 🗂️ **Meus desenhos:** lista com miniatura e data; abrir, criar novo, excluir
- ☁️ **Salvamento automático** 1,5s após cada alteração (ou ☁️ / `Ctrl+S` para salvar na hora); avisa ao sair com algo não salvo
- ✏️ **Lápis** livre e 🧽 **borracha**
- ▭ ▢ ◯ **Formas:** retângulo, quadrado e círculo (com preview ao arrastar)
- 🎨 **Cor** e **espessura** do traço
- ✥ **Mover / Expandir:** arrasta o canvas e, ao chegar na borda, o quadro **cresce**
- 🔍 **Pinça (mobile):** dois dedos dão zoom in/out
- ⬆️⬅️➡️⬇️ **D-pad** de navegação fixo na tela
- ↶ ↷ **Desfazer / refazer** (`Ctrl+Z` / `Ctrl+Y`)
- 💾 **Baixar PNG** do desenho
- 📱 **PWA instalável** · 🍔 menu hamburguer no mobile

---

## Rodar localmente

Pré-requisitos: **Node.js 20+** e acesso ao projeto no Vercel (ou um banco Neon próprio).

```bash
npm install
npx vercel link          # liga a pasta ao projeto world-draw no Vercel
npx vercel env pull .env.local   # baixa DATABASE_URL e JWT_SECRET
npm run migrate          # cria as tabelas (idempotente)
npm run dev              # http://localhost:4200
```

Sem Vercel: copie `.env.example` para `.env.local` e preencha `DATABASE_URL` (connection string do Neon) e `JWT_SECRET` (mín. 32 caracteres aleatórios).

> O `dev-server.js` (Express) só existe para desenvolvimento: ele imita o roteamento do Vercel servindo `public/` e as funções de `api/`. Em produção o Vercel faz isso sozinho.

## Deploy

```bash
npx vercel deploy --prod
```

Variáveis no projeto do Vercel: `DATABASE_URL` (criada pela integração Neon) e `JWT_SECRET` (secret em Production/Preview). Se mudar o `db/schema.sql`, rode `npm run migrate` antes do deploy.

---

## Estrutura

```
world-draw/
├── api/                     # funções serverless (Vercel)
│   ├── auth/register.js     # POST cria conta + login
│   ├── auth/login.js        # POST login
│   ├── auth/logout.js       # POST apaga o cookie
│   ├── auth/me.js           # GET usuário logado
│   ├── drawings/index.js    # GET lista · POST cria
│   └── drawings/[id].js     # GET abre · PUT salva · DELETE exclui
├── lib/                     # db (Neon), auth (JWT/cookie), validação
├── db/schema.sql            # tabelas users e drawings
├── scripts/migrate.js       # aplica o schema
├── dev-server.js            # servidor local (Express)
├── vercel.json
├── gen-icons.js             # gera icon-192/512.png a partir de icon.svg
└── public/
    ├── login.html / login.js    # entrar / criar conta
    ├── index.html / lista.js    # meus desenhos
    ├── editor.html / editor.js  # canvas, ferramentas, autosave
    ├── api.js                   # fetch da API + logout + registro do SW
    ├── style.css
    ├── manifest.json · sw.js    # PWA
    └── icon.svg · icon-192.png · icon-512.png
```

## API

Todas as rotas de desenho exigem login (cookie `wd_token`) e só enxergam desenhos do próprio usuário — desenho de outra pessoa responde **404**.

| Método | Rota | Corpo | Resposta |
|--------|------|-------|----------|
| POST | `/api/auth/register` | `{username, password}` | `201 {usuario}` + cookie |
| POST | `/api/auth/login` | `{username, password}` | `200 {usuario}` + cookie |
| POST | `/api/auth/logout` | — | `200` + cookie apagado |
| GET | `/api/auth/me` | — | `200 {usuario}` ou `401` |
| GET | `/api/drawings` | — | `{desenhos: [{id,title,thumbnail,updated_at,…}]}` |
| POST | `/api/drawings` | `{title, width, height, items, thumbnail}` | `201 {desenho}` |
| GET | `/api/drawings/:id` | — | `{desenho: {…, items}}` |
| PUT | `/api/drawings/:id` | qualquer subconjunto dos campos | `200 {desenho}` |
| DELETE | `/api/drawings/:id` | — | `200` |

Formato de `items`:

```js
{ kind: "linha", cor, espessura, pts: [x0, y0, x1, y1, ...] }   // lápis / borracha
{ kind: "forma", figura: "retangulo"|"quadrado"|"circulo", x, y, w, h, cor, espessura }
```

---

## Regenerar os ícones do PWA

```bash
npm run icons
```

Depois **suba a versão do cache** no `public/sw.js` (`world-draw-vN`).

## Observações

- O service worker busca sempre da rede primeiro e só usa o cache offline; a API nunca é cacheada.
- Logout apaga o cookie no navegador. Como o JWT é stateless, um token copiado antes do logout continua válido até expirar (7 dias).
- Limite de ~4,5 MB por salvamento (limite de body do Vercel) — suficiente para desenhos bem grandes.

---

Projeto acadêmico — app de desenho simples, mobile-first.
