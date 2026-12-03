// ---------- World Draw - editor (desenho individual, salvo na nuvem) ----------
const canvas = document.getElementById("tela");
const ctx = canvas.getContext("2d");
const palco = document.getElementById("palco");
const statusEl = document.getElementById("status");
const tituloEl = document.getElementById("titulo");

const inputCor = document.getElementById("cor");
const inputEsp = document.getElementById("espessura");

const FUNDO = "#ffffff";
const TAMANHO_PADRAO = { largura: 1000, altura: 1400 };

let ferramenta = "lapis";
let cor = inputCor.value;
let espessura = parseInt(inputEsp.value, 10);

let tamanho = { largura: TAMANHO_PADRAO.largura, altura: TAMANHO_PADRAO.altura };
let itens = [];          // tudo que ja foi desenhado (p/ redesenhar e salvar)
let desfeitos = [];      // pilha do refazer

// estado do desenho em andamento
let desenhando = false;
let inicio = null;       // ponto inicial (formas)
let ultimo = null;       // ultimo ponto (lapis)
let atual = null;        // linha em andamento (lapis/borracha)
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

// zoom = px de tela por px interno
let zoom = 1;

// ---------- persistencia ----------
let desenhoId = idDaUrl();
let carregado = false;
let sujo = false;        // tem alteracao ainda nao enviada
let salvando = null;     // promise do save em andamento
let timerSalvar = null;

function idDaUrl()
{
    const v = new URLSearchParams(location.search).get("id");
    const n = parseInt(v, 10);
    return (n > 0) ? n : null;
}

function mostrarStatus(txt)
{
    statusEl.textContent = txt;
}

// toda alteracao passa por aqui: agenda um autosave
function marcarSujo()
{
    if (!carregado) return;
    sujo = true;
    mostrarStatus("não salvo");
    clearTimeout(timerSalvar);
    timerSalvar = setTimeout(salvar, 1500);
}

// miniatura p/ a lista: cabe numa caixa de 320x320
function miniatura()
{
    const esc = Math.min(1, 320 / canvas.width, 320 / canvas.height);
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(canvas.width * esc));
    c.height = Math.max(1, Math.round(canvas.height * esc));
    c.getContext("2d").drawImage(canvas, 0, 0, c.width, c.height);
    return c.toDataURL("image/jpeg", 0.7);
}

// salva (cria na 1a vez). Se ja tem save em andamento, encadeia outro no fim.
function salvar()
{
    clearTimeout(timerSalvar);
    if (salvando)
    {
        return salvando.then(function () { return sujo ? salvar() : undefined; });
    }
    if (!sujo) return Promise.resolve();

    sujo = false;
    mostrarStatus("salvando…");

    const dados =
    {
        title: tituloEl.value,
        width: tamanho.largura,
        height: tamanho.altura,
        items: itens,
        thumbnail: miniatura()
    };

    let req;
    if (desenhoId)
    {
        req = api("PUT", "/api/drawings/" + desenhoId, dados);
    }
    else
    {
        req = api("POST", "/api/drawings", dados).then(function (r)
        {
            desenhoId = r.desenho.id;
            history.replaceState(null, "", "/editor?id=" + desenhoId);
        });
    }

    salvando = req.then(function ()
    {
        salvando = null;
        if (sujo) return salvar();
        mostrarStatus("salvo");
    }, function (err)
    {
        salvando = null;
        sujo = true;
        mostrarStatus("erro ao salvar");
        console.error(err);
        throw err;
    });
    return salvando;
}

function carregar()
{
    if (!desenhoId)
    {
        // desenho novo: so vai pro banco quando houver a 1a alteracao
        iniciarTela(TAMANHO_PADRAO);
        mostrarStatus("novo");
        carregado = true;
        return;
    }
    api("GET", "/api/drawings/" + desenhoId).then(function (r)
    {
        const d = r.desenho;
        itens = Array.isArray(d.items) ? d.items : [];
        tituloEl.value = d.title;
        document.title = d.title + " · World Draw";
        iniciarTela({ largura: d.width, altura: d.height });
        mostrarStatus("salvo");
        carregado = true;
    }).catch(function (err)
    {
        mostrarStatus(err.status === 404 ? "não encontrado" : "erro ao carregar");
        if (err.status === 404)
        {
            setTimeout(function () { location.href = "/"; }, 1500);
        }
    });
}

// ---------- helpers ----------
function iniciarTela(t)
{
    // fixa o zoom p/ caber na largura; depois o canvas pode crescer e rolar
    zoom = palco.clientWidth / t.largura;
    if (zoom > 1) zoom = 1;
    if (zoom < 0.1) zoom = 0.1;
    aplicarTamanho(t);
}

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
    marcarSujo();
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

function prepararTraco(c, esp)
{
    ctx.strokeStyle = c;
    ctx.lineWidth = esp;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
}

function desenharItem(it)
{
    prepararTraco(it.cor, it.espessura);

    if (it.kind === "linha")
    {
        const p = it.pts;
        if (!p || p.length < 4) return;
        ctx.beginPath();
        ctx.moveTo(p[0], p[1]);
        for (let i = 2; i < p.length; i += 2)
        {
            ctx.lineTo(p[i], p[i + 1]);
        }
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

// 1 casa decimal: suficiente p/ o traco e deixa o JSON bem menor
function arred(v)
{
    return Math.round(v * 10) / 10;
}

// converte posicao do ponteiro p/ coordenada interna do canvas
function pos(e)
{
    const r = canvas.getBoundingClientRect();
    return {
        x: arred((e.clientX - r.left) * (canvas.width / r.width)),
        y: arred((e.clientY - r.top) * (canvas.height / r.height))
    };
}

function adicionarItem(item)
{
    itens.push(item);
    desfeitos = [];
    marcarSujo();
}

function iniciarPinca()
{
    const pts = Array.from(pointers.values());
    pinching = true;
    panning = false;
    // o 1o dedo pode ter comecado um traco: descarta
    if (desenhando)
    {
        desenhando = false;
        atual = null;
        snapshot = null;
        redesenhar();
    }
    pinchDist0 = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y) || 1;
    zoom0 = zoom;
    canvas.style.cursor = "default";
}

// ---------- ferramentas (header) ----------
const painel = document.getElementById("ferramentas");

document.querySelectorAll(".tool").forEach(function (btn)
{
    btn.addEventListener("click", function ()
    {
        document.querySelectorAll(".tool").forEach(function (b) { b.classList.remove("ativo"); });
        btn.classList.add("ativo");
        ferramenta = btn.dataset.tool;
        canvas.style.cursor = (ferramenta === "mover") ? "grab" : "crosshair";
        painel.classList.remove("aberto"); // fecha o menu no mobile
    });
});

inputCor.addEventListener("input", function () { cor = inputCor.value; });
inputEsp.addEventListener("input", function () { espessura = parseInt(inputEsp.value, 10); });

tituloEl.addEventListener("input", function ()
{
    document.title = (tituloEl.value || "Sem título") + " · World Draw";
    marcarSujo();
});
tituloEl.addEventListener("keydown", function (e)
{
    if (e.key === "Enter") tituloEl.blur();
});

document.getElementById("menu-toggle").addEventListener("click", function ()
{
    painel.classList.toggle("aberto");
});

document.getElementById("baixar").addEventListener("click", function ()
{
    const link = document.createElement("a");
    link.download = (tituloEl.value || "world-draw").replace(/[\\/:*?"<>|]+/g, "_") + ".png";
    link.href = canvas.toDataURL("image/png");
    link.click();
});

document.getElementById("salvar").addEventListener("click", function ()
{
    salvar().catch(function () {});
});

function desfazer()
{
    if (itens.length === 0) return;
    desfeitos.push(itens.pop());
    redesenhar();
    marcarSujo();
}

function refazer()
{
    if (desfeitos.length === 0) return;
    itens.push(desfeitos.pop());
    redesenhar();
    marcarSujo();
}

document.getElementById("undo").addEventListener("click", desfazer);
document.getElementById("redo").addEventListener("click", refazer);

document.addEventListener("keydown", function (e)
{
    if (!(e.ctrlKey || e.metaKey)) return;
    const k = e.key.toLowerCase();
    if (k === "s")
    {
        e.preventDefault();
        salvar().catch(function () {});
        return;
    }
    if (document.activeElement === tituloEl) return; // deixa o undo nativo do input
    if (k === "z" && !e.shiftKey) { e.preventDefault(); desfazer(); }
    else if (k === "y" || (k === "z" && e.shiftKey)) { e.preventDefault(); refazer(); }
});

// voltar: garante o save antes de sair
document.getElementById("voltar").addEventListener("click", function ()
{
    salvar().then(function ()
    {
        location.href = "/";
    }, function ()
    {
        if (confirm("Não foi possível salvar. Sair mesmo assim e perder as alterações?"))
        {
            sujo = false;
            location.href = "/";
        }
    });
});

window.addEventListener("beforeunload", function (e)
{
    if (sujo || salvando)
    {
        e.preventDefault();
        e.returnValue = "";
    }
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
        if (alvo > max) crescerPara(tamanho.largura + (alvo - max) / zoom, tamanho.altura);
        palco.scrollLeft = alvo;
    }
    if (dir === "down")
    {
        const max = Math.max(0, canvas.offsetHeight - palco.clientHeight);
        const alvo = palco.scrollTop + passo;
        if (alvo > max) crescerPara(tamanho.largura, tamanho.altura + (alvo - max) / zoom);
        palco.scrollTop = alvo;
    }
}

document.querySelectorAll("#dpad .nav").forEach(function (btn)
{
    btn.addEventListener("click", function () { navegar(btn.dataset.dir); });
});

// ---------- desenhar (Pointer Events = mouse + touch + caneta) ----------
canvas.addEventListener("pointerdown", function (e)
{
    if (!carregado) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size >= 2)
    {
        iniciarPinca();
        return;
    }
    canvas.setPointerCapture(e.pointerId);

    if (ferramenta === "mover")
    {
        panning = true;
        cresceu = false;
        panStartX = e.clientX;
        panStartY = e.clientY;
        panScrollL = palco.scrollLeft;
        panScrollT = palco.scrollTop;
        canvas.style.cursor = "grabbing";
        return;
    }
    desenhando = true;
    inicio = pos(e);
    ultimo = inicio;
    if (ferramenta === "lapis" || ferramenta === "borracha")
    {
        const c = (ferramenta === "borracha") ? FUNDO : cor;
        atual = { kind: "linha", cor: c, espessura: espessura, pts: [inicio.x, inicio.y] };
    }
    else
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

    if (atual)
    {
        if (p.x === ultimo.x && p.y === ultimo.y) return;
        // desenha so o segmento novo; a linha inteira entra em itens no pointerup
        prepararTraco(atual.cor, atual.espessura);
        ctx.beginPath();
        ctx.moveTo(ultimo.x, ultimo.y);
        ctx.lineTo(p.x, p.y);
        ctx.stroke();
        atual.pts.push(p.x, p.y);
        ultimo = p;
    }
    else
    {
        // preview da forma: restaura snapshot e desenha por cima
        ctx.putImageData(snapshot, 0, 0);
        const dim = dimsForma(inicio, p, ferramenta);
        prepararTraco(cor, espessura);
        desenharForma(ferramenta, dim.x, dim.y, dim.w, dim.h);
    }
});

function terminar(e, cancelado)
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
            cresceu = false;
        }
        return;
    }
    if (!desenhando) return;
    desenhando = false;

    if (atual)
    {
        // clique sem arrastar vira um ponto
        if (atual.pts.length === 2) atual.pts.push(atual.pts[0] + 0.1, atual.pts[1]);
        const linha = atual;
        atual = null;
        adicionarItem(linha);
        redesenhar();
        return;
    }

    if (cancelado)
    {
        if (snapshot) ctx.putImageData(snapshot, 0, 0);
        snapshot = null;
        return;
    }

    const p = pos(e);
    const dim = dimsForma(inicio, p, ferramenta);
    const forma =
    {
        kind: "forma",
        figura: ferramenta,
        x: dim.x, y: dim.y, w: arred(dim.w), h: arred(dim.h),
        cor: cor, espessura: espessura
    };
    if (snapshot) ctx.putImageData(snapshot, 0, 0);
    snapshot = null;
    desenharItem(forma);
    adicionarItem(forma);
}

canvas.addEventListener("pointerup", function (e) { terminar(e, false); });
canvas.addEventListener("pointercancel", function (e) { terminar(e, true); });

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

// ---------- inicio ----------
carregar();
