# 🌍 World Draw

Quadro de desenho colaborativo em tempo real. Várias pessoas desenham no **mesmo canvas** ao mesmo tempo, pelo navegador ou instalado como app (PWA) no celular.

**Stack:** Node + Express + Socket.IO (servidor) · HTML/CSS/JS puro + `<canvas>` (cliente) · `manifest.json` + service worker (PWA).

---

## Funcionalidades

- ✏️ **Lápis** livre em tempo real (sincroniza com todos os conectados)
- 🧽 **Borracha**
- ▭ ▢ ◯ **Formas:** retângulo, quadrado e círculo (com preview ao arrastar)
- 🎨 **Cor** e **espessura** do traço
- ✥ **Mover / Expandir:** arrasta o canvas e, ao chegar na borda, o quadro **cresce** (canvas "infinito")
- 🔍 **Pinça (mobile):** dois dedos dão zoom in/out
- ⬆️⬅️➡️⬇️ **D-pad** de navegação fixo na tela
- ↶ **Undo:** desfaz **apenas o que você** desenhou (não mexe no traço dos outros)
- 💾 **Salvar PNG** do canvas
- 📱 **PWA instalável** (ícones + manifest + service worker)
- 🍔 **Menu hamburguer** no mobile (sem scroll horizontal)
- 🔄 **Histórico:** quem entra depois já vê o desenho existente

---

## Como rodar

Pré-requisito: **Node.js** instalado.

```bash
npm install
node server.js
```

Servidor sobe em **http://localhost:4200**.

### Abrir no celular (mesma rede Wi-Fi)

1. Descubra o IPv4 do PC:
   ```powershell
   ipconfig
   ```
   Use o endereço da sua placa Wi-Fi (algo como `192.168.x.x`).
2. No celular, acesse: `http://SEU-IP:4200`

> A porta padrão é **4200**. Evite portas que o navegador bloqueia (erro `ERR_UNSAFE_PORT`) — `3000`, `4200`, `5173` e `8080` são seguras. Para trocar: `PORT=8080 node server.js`.

---

## Deu timeout no celular?

Quase sempre é o **Firewall do Windows** bloqueando o `node.exe` (não é a porta). Libere a porta rodando o **PowerShell como Administrador**:

```powershell
New-NetFirewallRule -DisplayName "World Draw 4200" -Direction Inbound -LocalPort 4200 -Protocol TCP -Action Allow
```

Confirme também que o perfil da rede Wi-Fi está como **Private** (redes "Public" bloqueiam conexões de entrada):

```powershell
Get-NetConnectionProfile
Set-NetConnectionProfile -InterfaceAlias "Wi-Fi" -NetworkCategory Private
```

---

## Estrutura

```
world-draw/
├── server.js            # Express + Socket.IO: serve estáticos, guarda histórico, faz broadcast
├── package.json
├── gen-icons.js         # gera icon-192/512.png a partir de icon.svg (usa sharp)
└── public/
    ├── index.html       # header (hamburguer + ferramentas), canvas, d-pad
    ├── style.css        # layout mobile-first, dropdown, d-pad fixo
    ├── app.js           # cliente: desenho, mover, pinça, undo, sockets, PWA
    ├── manifest.json    # PWA
    ├── sw.js            # service worker (precache)
    ├── icon.svg
    └── icon-192.png / icon-512.png
```

---

## Eventos WebSocket

| Evento | Direção | Payload |
|--------|---------|---------|
| `historico` | servidor → novo cliente | `{ tamanho, itens }` |
| `traco` | cliente → servidor → demais | `{x1,y1,x2,y2,cor,espessura,grupo}` |
| `forma` | cliente → servidor → demais | `{figura,x,y,w,h,cor,espessura,grupo}` |
| `redimensionar` | cliente → servidor → demais | `{largura,altura}` |
| `desfazer` | cliente → servidor → demais | `{grupo}` |

O campo `grupo` identifica uma ação inteira (um arrasto de lápis ou uma forma) e é o que permite o **undo por usuário**.

---

## Regenerar os ícones do PWA

Se editar o `public/icon.svg`, regenere os PNGs:

```bash
node gen-icons.js
```

Depois **suba a versão do cache** no `public/sw.js` (`world-draw-vN`) para o celular baixar os arquivos novos.

---

## Observações

- O estado fica **em memória** no servidor — reiniciar o `node` zera o quadro.
- Sem login e sem salas: todos desenham no mesmo canvas (por escopo do projeto).
- O undo é **por sessão**: recarregar a aba perde a pilha de undo, mas o desenho continua.

---

Projeto acadêmico — quadro colaborativo simples, mobile-first.
