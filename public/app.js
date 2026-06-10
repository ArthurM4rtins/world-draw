// ---------- World Draw - cliente ----------
const socket = io();

const canvas = document.getElementById("tela");
const ctx = canvas.getContext("2d");
const palco = document.getElementById("palco");
const statusEl = document.getElementById("status");

const inputCor = document.getElementById("cor");
const inputEsp = document.getElementById("espessura");

let ferramenta = "lapis";
let cor = inputCor.value;
let espessura = parseInt(inputEsp.value, 10);

let tamanho = { largura: 1000, altura: 1400 };
let itens = [];          // tudo que ja foi desenhado (p/ redesenhar ao redimensionar)

// estado do desenho em andamento
let desenhando = false;
let inicio = null;       // ponto inicial (formas)
let ultimo = null;       // ultimo ponto (lapis)
let snapshot = null;     // imagem do canvas antes de arrastar forma (p/ preview)

// estado do "mover" (pan + expandir)
let panning = false;
let cresceu = false;
let panStartX = 0, panStartY = 0, panScrollL = 0, panScrollT = 0;

// pinca (2 dedos = zoom)
const pointers = new Map();   // pointerId -> {x,y}
let pinching = false;
let pinchDist0 = 0;
let zoom0 = 1;

function iniciarPinca()
{
    const pts = Array.from(pointers.values());
    pinching = true;
    desenhando = false;
    panning = false;
    pinchDist0 = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y) || 1;
    zoom0 = zoom;
    canvas.style.cursor = "default";
}

// undo: cada acao (traco continuo ou forma) vira um "grupo" com id unico.
// guardo so os grupos QUE EU criei p/ desfazer apenas o meu.
let contador = 0;
let meusGrupos = [];
let grupoAtual = null;
let grupoUsado = false;

function novoGrupo()
{
    return (socket.id || "eu") + ":" + (++contador);
}

const FUNDO = "#ffffff";

// zoom = px de tela por px interno (fixo apos o 1o historico p/ permitir scroll)
let zoom = 1;
let zoomInit = false;

// ---------- helpers ----------
// define o tamanho VISUAL do canvas (CSS) = tamanho interno * zoom
function aplicarDisplay()
{
    canvas.style.width = Math.round(tamanho.largura * zoom) + "px";
    canvas.style.height = Math.round(tamanho.altura * zoom) + "px";
}

function aplicarTamanho(t)
{
    tamanho = { largura: t.largura, altura: t.altura };
    canvas.width = tamanho.largura;
    canvas.height = tamanho.altura;
    aplicarDisplay();
    redesenhar();
}

// aumenta o canvas preservando o desenho (so cresce, nunca encolhe)
function crescerPara(novaL, novaA)
{
    novaL = Math.max(tamanho.largura, Math.round(novaL));
    novaA = Math.max(tamanho.altura, Math.round(novaA));
    if (novaL === tamanho.largura && novaA === tamanho.altura) return;
    const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
    canvas.width = novaL;
    canvas.height = novaA;
    ctx.fillStyle = FUNDO;
    ctx.fillRect(0, 0, novaL, novaA);
    ctx.putImageData(img, 0, 0);
    tamanho = { largura: novaL, altura: novaA };
    aplicarDisplay();
}

function redesenhar()
{
    ctx.fillStyle = FUNDO;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    for (let i = 0; i < itens.length; i++)
    {
        desenharItem(itens[i]);
    }
}

function desenharItem(it)
{
    ctx.strokeStyle = it.cor;
    ctx.lineWidth = it.espessura;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    if (it.kind === "traco")
    {
        ctx.beginPath();
        ctx.moveTo(it.x1, it.y1);
        ctx.lineTo(it.x2, it.y2);
        ctx.stroke();
    }
    else if (it.kind === "forma")
    {
        desenharForma(it.figura, it.x, it.y, it.w, it.h);
    }
}

function desenharForma(figura, x, y, w, h)
{
    ctx.beginPath();
    if (figura === "circulo")
    {
        ctx.ellipse(x + w / 2, y + h / 2, Math.abs(w / 2), Math.abs(h / 2), 0, 0, Math.PI * 2);
    }
    else
    {
        ctx.rect(x, y, w, h);
    }
    ctx.stroke();
}

// converte posicao do ponteiro p/ coordenada interna do canvas
function pos(e)
{
    const r = canvas.getBoundingClientRect();
    return {
        x: (e.clientX - r.left) * (canvas.width / r.width),
        y: (e.clientY - r.top) * (canvas.height / r.height)
    };
}

// ---------- ferramentas (header) ----------
document.querySelectorAll(".tool").forEach(function (btn)
{
    btn.addEventListener("click", function ()
    {
        document.querySelectorAll(".tool").forEach(function (b) { b.classList.remove("ativo"); });
        btn.classList.add("ativo");
        ferramenta = btn.dataset.tool;
        canvas.style.cursor = (ferramenta === "mover") ? "grab" : "crosshair";
    });
});

inputCor.addEventListener("input", function () { cor = inputCor.value; });
inputEsp.addEventListener("input", function () { espessura = parseInt(inputEsp.value, 10); });

document.getElementById("salvar").addEventListener("click", function ()
{
    const link = document.createElement("a");
    link.download = "world-draw.png";
    link.href = canvas.toDataURL("image/png");
    link.click();
});

// ---------- undo (desfaz so o que ESTE usuario fez) ----------
document.getElementById("undo").addEventListener("click", function ()
{
    if (meusGrupos.length === 0) return;
    const g = meusGrupos.pop();
    itens = itens.filter(function (it) { return it.grupo !== g; });
    redesenhar();
    socket.emit("desfazer", { grupo: g });
});

// ---------- setas de navegacao (d-pad) ----------
function navegar(dir)
{
    const passo = 150;
    if (dir === "left")  palco.scrollLeft = Math.max(0, palco.scrollLeft - passo);
    if (dir === "up")    palco.scrollTop  = Math.max(0, palco.scrollTop - passo);
    if (dir === "right")
    {
        const max = Math.max(0, canvas.offsetWidth - palco.clientWidth);
        const alvo = palco.scrollLeft + passo;
        if (alvo > max)
        {
            crescerPara(tamanho.largura + (alvo - max) / zoom, tamanho.altura);
            socket.emit("redimensionar", { largura: tamanho.largura, altura: tamanho.altura });
        }
        palco.scrollLeft = alvo;
    }
    if (dir === "down")
    {
        const max = Math.max(0, canvas.offsetHeight - palco.clientHeight);
        const alvo = palco.scrollTop + passo;
        if (alvo > max)
        {
            crescerPara(tamanho.largura, tamanho.altura + (alvo - max) / zoom);
            socket.emit("redimensionar", { largura: tamanho.largura, altura: tamanho.altura });
        }
        palco.scrollTop = alvo;
    }
}

document.querySelectorAll("#dpad .nav").forEach(function (btn)
{
    btn.addEventListener("click", function () { navegar(btn.dataset.dir); });
});

// ---------- menu hamburguer (mobile) ----------
const painel = document.getElementById("ferramentas");
document.getElementById("menu-toggle").addEventListener("click", function ()
{
    painel.classList.toggle("aberto");
});
// fecha o menu ao escolher uma ferramenta (so faz efeito no mobile)
document.querySelectorAll(".tool").forEach(function (btn)
{
    btn.addEventListener("click", function () { painel.classList.remove("aberto"); });
});

// ---------- desenhar (Pointer Events = mouse + touch + caneta) ----------
canvas.addEventListener("pointerdown", function (e)
{
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size >= 2)
    {
        iniciarPinca();
        return;
    }
    if (ferramenta === "mover")
    {
        panning = true;
        cresceu = false;
        panStartX = e.clientX;
        panStartY = e.clientY;
        panScrollL = palco.scrollLeft;
        panScrollT = palco.scrollTop;
        canvas.setPointerCapture(e.pointerId);
        canvas.style.cursor = "grabbing";
        return;
    }
    desenhando = true;
    inicio = pos(e);
    ultimo = inicio;
    grupoAtual = novoGrupo();
    grupoUsado = false;
    if (ferramenta !== "lapis" && ferramenta !== "borracha")
    {
        snapshot = ctx.getImageData(0, 0, canvas.width, canvas.height);
    }
});

canvas.addEventListener("pointermove", function (e)
{
    if (pointers.has(e.pointerId)) pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

    // pinca: 2 dedos -> zoom (mantendo o ponto entre os dedos fixo)
    if (pinching && pointers.size >= 2)
    {
        const pts = Array.from(pointers.values());
        const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y) || 1;
        const midX = (pts[0].x + pts[1].x) / 2;
        const midY = (pts[0].y + pts[1].y) / 2;
        const r = palco.getBoundingClientRect();
        const ix = (palco.scrollLeft + (midX - r.left)) / zoom;
        const iy = (palco.scrollTop + (midY - r.top)) / zoom;
        let nz = zoom0 * (dist / pinchDist0);
        if (nz < 0.1) nz = 0.1;
        if (nz > 3) nz = 3;
        zoom = nz;
        aplicarDisplay();
        palco.scrollLeft = ix * zoom - (midX - r.left);
        palco.scrollTop = iy * zoom - (midY - r.top);
        return;
    }

    if (ferramenta === "mover")
    {
        if (!panning) return;
        const dx = e.clientX - panStartX;
        const dy = e.clientY - panStartY;
        let desejL = panScrollL - dx;
        let desejT = panScrollT - dy;

        let maxL = Math.max(0, canvas.offsetWidth - palco.clientWidth);
        let maxT = Math.max(0, canvas.offsetHeight - palco.clientHeight);

        // arrastou alem da borda direita -> cresce na largura
        if (desejL > maxL)
        {
            crescerPara(tamanho.largura + (desejL - maxL) / zoom, tamanho.altura);
            cresceu = true;
            maxL = Math.max(0, canvas.offsetWidth - palco.clientWidth);
            desejL = maxL;
        }
        // arrastou alem da borda de baixo -> cresce na altura
        if (desejT > maxT)
        {
            crescerPara(tamanho.largura, tamanho.altura + (desejT - maxT) / zoom);
            cresceu = true;
            maxT = Math.max(0, canvas.offsetHeight - palco.clientHeight);
            desejT = maxT;
        }
        palco.scrollLeft = Math.max(0, desejL);
        palco.scrollTop = Math.max(0, desejT);
        return;
    }
    if (!desenhando) return;
    const p = pos(e);

    if (ferramenta === "lapis" || ferramenta === "borracha")
    {
        const c = (ferramenta === "borracha") ? FUNDO : cor;
        const traco = { x1: ultimo.x, y1: ultimo.y, x2: p.x, y2: p.y, cor: c, espessura: espessura, grupo: grupoAtual };
        const item = Object.assign({ kind: "traco" }, traco);
        desenharItem(item);
        itens.push(item);
        socket.emit("traco", traco);
        if (!grupoUsado) { meusGrupos.push(grupoAtual); grupoUsado = true; }
        ultimo = p;
    }
    else
    {
        // preview da forma: restaura snapshot e desenha por cima
        ctx.putImageData(snapshot, 0, 0);
        const dim = dimsForma(inicio, p, ferramenta);
        ctx.strokeStyle = cor;
        ctx.lineWidth = espessura;
        desenharForma(figuraDe(ferramenta), dim.x, dim.y, dim.w, dim.h);
    }
});

canvas.addEventListener("pointerup", function (e)
{
    pointers.delete(e.pointerId);
    if (pinching)
    {
        if (pointers.size < 2) pinching = false;
        return;
    }
    if (ferramenta === "mover")
    {
        if (!panning) return;
        panning = false;
        canvas.style.cursor = "grab";
        if (cresceu)
        {
            redesenhar();
            socket.emit("redimensionar", { largura: tamanho.largura, altura: tamanho.altura });
            cresceu = false;
        }
        return;
    }
    if (!desenhando) return;
    desenhando = false;

    if (ferramenta === "lapis" || ferramenta === "borracha") return;

    const p = pos(e);
    const dim = dimsForma(inicio, p, ferramenta);
    const forma = {
        figura: figuraDe(ferramenta),
        x: dim.x, y: dim.y, w: dim.w, h: dim.h,
        cor: cor, espessura: espessura, grupo: grupoAtual
    };
    const item = Object.assign({ kind: "forma" }, forma);
    if (snapshot) ctx.putImageData(snapshot, 0, 0);
    desenharItem(item);
    itens.push(item);
    socket.emit("forma", forma);
    meusGrupos.push(grupoAtual);
    snapshot = null;
});

canvas.addEventListener("pointercancel", function (e)
{
    pointers.delete(e.pointerId);
    if (pointers.size < 2) pinching = false;
});

canvas.addEventListener("pointerleave", function ()
{
    if (ferramenta === "mover") return;
    // se sair desenhando com lapis, so para (forma fica cancelada sem commit)
    if (desenhando && (ferramenta === "lapis" || ferramenta === "borracha"))
    {
        desenhando = false;
    }
});

function figuraDe(f)
{
    return f; // retangulo | quadrado | circulo
}

function dimsForma(a, b, f)
{
    let w = b.x - a.x;
    let h = b.y - a.y;
    if (f === "quadrado")
    {
        // trava lados iguais mantendo o sinal
        const lado = Math.max(Math.abs(w), Math.abs(h));
        w = (w < 0 ? -1 : 1) * lado;
        h = (h < 0 ? -1 : 1) * lado;
    }
    return { x: a.x, y: a.y, w: w, h: h };
}

// ---------- eventos do servidor ----------
socket.on("connect", function () { statusEl.textContent = "online"; });
socket.on("disconnect", function () { statusEl.textContent = "offline"; });

socket.on("historico", function (estado)
{
    itens = estado.itens.slice();
    if (!zoomInit)
    {
        // fixa o zoom p/ caber na largura; depois o canvas pode crescer e rolar
        zoom = palco.clientWidth / estado.tamanho.largura;
        if (zoom > 1) zoom = 1;
        if (zoom < 0.1) zoom = 0.1;
        zoomInit = true;
    }
    aplicarTamanho(estado.tamanho);
});

socket.on("traco", function (dado)
{
    const item = Object.assign({ kind: "traco" }, dado);
    desenharItem(item);
    itens.push(item);
});

socket.on("forma", function (dado)
{
    const item = Object.assign({ kind: "forma" }, dado);
    desenharItem(item);
    itens.push(item);
});

socket.on("redimensionar", function (dado)
{
    const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
    aplicarTamanho(dado);
    // redesenhar() ja foi chamado dentro de aplicarTamanho (usa itens)
});

socket.on("desfazer", function (dado)
{
    itens = itens.filter(function (it) { return it.grupo !== dado.grupo; });
    redesenhar();
});

// ---------- PWA: registra service worker ----------
if ("serviceWorker" in navigator)
{
    window.addEventListener("load", function ()
    {
        navigator.serviceWorker.register("sw.js").catch(function (err)
        {
            console.log("SW falhou:", err);
        });
    });
}
