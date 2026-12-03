// popula o banco com usuarios ficticios e desenhos de exemplo
//   node --env-file=.env.local scripts/seed.js            -> grava no banco
//   node scripts/seed.js --dry-run <pasta>                -> so gera as miniaturas em <pasta>
// as senhas geradas sao gravadas em seed-credenciais.txt (na pasta passada em --out, ou na atual)
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const bcrypt = require("bcryptjs");
const sharp = require("sharp");

const LARGURA = 1000;
const ALTURA = 1400;
const TOTAL_DESENHOS = 100;

// usuarios ficticios (nomes plausiveis, nao sao pessoas reais; e-mails no dominio reservado exemplo.com)
const NOMES =
[
    "Ana Carvalho", "Bruno Mendes", "Camila Rocha", "Diego Ferreira", "Eduarda Lima",
    "Felipe Azevedo", "Gabriela Souza", "Henrique Costa", "Isabela Martins", "João Pereira"
];
function slug(nome) { return nome.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/ /g, "."); }
const USUARIOS = NOMES.map(slug);

const CORES = ["#e63946", "#f4a261", "#2a9d8f", "#264653", "#e9c46a", "#457b9d", "#8338ec", "#ff006e", "#3a86ff", "#06d6a0", "#222222", "#6d4c41"];

// ---------- aleatorio com semente (resultado reproduzivel) ----------
let semente = 20261203;
function rnd()
{
    semente = (semente * 1664525 + 1013904223) % 4294967296;
    return semente / 4294967296;
}
function entre(a, b) { return a + rnd() * (b - a); }
function inteiro(a, b) { return Math.floor(entre(a, b + 1)); }
function escolher(lista) { return lista[Math.floor(rnd() * lista.length)]; }
function arred(v) { return Math.round(v * 10) / 10; }

// ---------- itens no formato do editor ----------
function linha(cor, esp, pts) { return { kind: "linha", cor: cor, espessura: esp, pts: pts.map(arred) }; }
function forma(figura, cor, esp, x, y, w, h) { return { kind: "forma", figura: figura, cor: cor, espessura: esp, x: arred(x), y: arred(y), w: arred(w), h: arred(h) }; }

// linha "a mao": pontos com pequeno tremor entre (x1,y1) e (x2,y2)
function tracoMao(cor, esp, x1, y1, x2, y2)
{
    const n = 12;
    const pts = [];
    for (let i = 0; i <= n; i++)
    {
        const t = i / n;
        pts.push(x1 + (x2 - x1) * t + entre(-2, 2), y1 + (y2 - y1) * t + entre(-2, 2));
    }
    return linha(cor, esp, pts);
}

function onda(cor, esp, y, amp, freq)
{
    const pts = [];
    for (let x = 0; x <= LARGURA; x += 20)
    {
        pts.push(x, y + Math.sin(x / freq) * amp);
    }
    return linha(cor, esp, pts);
}

function sol(x, y, r)
{
    const cor = escolher(["#f4a261", "#e9c46a", "#ffb703"]);
    const it = [forma("circulo", cor, 8, x - r, y - r, r * 2, r * 2)];
    for (let i = 0; i < 12; i++)
    {
        const a = (i / 12) * Math.PI * 2;
        it.push(tracoMao(cor, 6, x + Math.cos(a) * r * 1.3, y + Math.sin(a) * r * 1.3, x + Math.cos(a) * r * 1.8, y + Math.sin(a) * r * 1.8));
    }
    return it;
}

function arvore(x, base, alt)
{
    return [
        tracoMao("#6d4c41", 14, x, base, x, base - alt * 0.45),
        forma("circulo", escolher(["#2a9d8f", "#06d6a0", "#2d6a4f"]), 10, x - alt * 0.3, base - alt, alt * 0.6, alt * 0.6)
    ];
}

function casa(x, base, l)
{
    const cor = escolher(CORES);
    const h = l * 0.8;
    return [
        forma("retangulo", cor, 8, x, base - h, l, h),
        tracoMao(escolher(CORES), 8, x - 20, base - h, x + l / 2, base - h - l * 0.55),
        tracoMao(escolher(CORES), 8, x + l / 2, base - h - l * 0.55, x + l + 20, base - h),
        forma("retangulo", "#6d4c41", 6, x + l * 0.4, base - h * 0.5, l * 0.2, h * 0.5),
        forma("retangulo", "#457b9d", 5, x + l * 0.1, base - h * 0.8, l * 0.2, l * 0.2),
        forma("retangulo", "#457b9d", 5, x + l * 0.7, base - h * 0.8, l * 0.2, l * 0.2)
    ];
}

function flor(x, base, alt)
{
    const cor = escolher(["#ff006e", "#e63946", "#8338ec", "#ffb703", "#f4a261"]);
    const cy = base - alt;
    const it = [tracoMao("#2a9d8f", 7, x, base, x, cy)];
    for (let i = 0; i < 6; i++)
    {
        const a = (i / 6) * Math.PI * 2;
        it.push(forma("circulo", cor, 5, x + Math.cos(a) * 35 - 25, cy + Math.sin(a) * 35 - 25, 50, 50));
    }
    it.push(forma("circulo", "#e9c46a", 6, x - 18, cy - 18, 36, 36));
    return it;
}

function rosto(x, y, r)
{
    const cor = escolher(CORES);
    const boca = [];
    for (let a = 0.15; a <= 0.85; a += 0.05)
    {
        boca.push(x + Math.cos(a * Math.PI) * r * 0.55, y + r * 0.1 + Math.sin(a * Math.PI) * r * 0.45);
    }
    return [
        forma("circulo", cor, 10, x - r, y - r, r * 2, r * 2),
        forma("circulo", "#222222", 8, x - r * 0.45, y - r * 0.35, r * 0.2, r * 0.25),
        forma("circulo", "#222222", 8, x + r * 0.25, y - r * 0.35, r * 0.2, r * 0.25),
        linha("#e63946", 8, boca)
    ];
}

function montanhas()
{
    const it = [];
    let x = -100;
    while (x < LARGURA)
    {
        const l = entre(300, 500);
        const topo = entre(450, 750);
        it.push(linha(escolher(["#264653", "#457b9d", "#6d4c41"]), 10, [x, 1000, x + l / 2, topo, x + l, 1000]));
        it.push(linha("#ffffff", 8, [x + l * 0.4, topo + 70, x + l / 2, topo + 10, x + l * 0.6, topo + 70]));
        x += l * 0.7;
    }
    return it;
}

function barco(x, y)
{
    return [
        linha("#6d4c41", 10, [x, y, x + 300, y, x + 250, y + 80, x + 50, y + 80, x, y]),
        tracoMao("#222222", 8, x + 150, y, x + 150, y - 260),
        linha(escolher(["#e63946", "#ffffff", "#e9c46a"]), 8, [x + 150, y - 250, x + 150, y - 30, x + 280, y - 30, x + 150, y - 250])
    ];
}

function gato(x, y)
{
    const cor = escolher(["#222222", "#f4a261", "#6d4c41"]);
    return [
        forma("circulo", cor, 9, x - 150, y, 300, 260),
        forma("circulo", cor, 9, x - 110, y - 200, 220, 200),
        linha(cor, 9, [x - 100, y - 150, x - 85, y - 250, x - 30, y - 195]),
        linha(cor, 9, [x + 100, y - 150, x + 85, y - 250, x + 30, y - 195]),
        forma("circulo", "#2a9d8f", 6, x - 60, y - 130, 30, 35),
        forma("circulo", "#2a9d8f", 6, x + 30, y - 130, 30, 35),
        tracoMao("#222222", 3, x - 20, y - 70, x - 120, y - 85),
        tracoMao("#222222", 3, x - 20, y - 65, x - 120, y - 55),
        tracoMao("#222222", 3, x + 20, y - 70, x + 120, y - 85),
        tracoMao("#222222", 3, x + 20, y - 65, x + 120, y - 55),
        linha(cor, 10, [x + 140, y + 200, x + 230, y + 150, x + 260, y + 50, x + 230, y - 20])
    ];
}

function rabisco()
{
    const pts = [];
    let x = entre(200, 800), y = entre(300, 1100);
    for (let i = 0; i < 60; i++)
    {
        x = Math.min(LARGURA - 40, Math.max(40, x + entre(-70, 70)));
        y = Math.min(ALTURA - 40, Math.max(40, y + entre(-70, 70)));
        pts.push(x, y);
    }
    return linha(escolher(CORES), inteiro(3, 14), pts);
}

// ---------- temas ----------
const TEMAS =
[
    { nome: "Casa no campo", gerar: function () { return [].concat(sol(entre(750, 880), 200, 70), [tracoMao("#2a9d8f", 10, 0, 1100, LARGURA, 1100)], casa(entre(150, 400), 1100, 320), arvore(entre(780, 880), 1100, 380)); } },
    { nome: "Dia de sol", gerar: function () { return [].concat(sol(500, 450, 140), [onda("#3a86ff", 8, 1050, 25, 60), onda("#457b9d", 8, 1150, 20, 45)]); } },
    { nome: "Jardim", gerar: function () { let it = [tracoMao("#2a9d8f", 10, 0, 1150, LARGURA, 1150)]; for (let i = 0; i < inteiro(3, 6); i++) it = it.concat(flor(entre(100, 900), 1150, entre(250, 550))); return it; } },
    { nome: "Carinha feliz", gerar: function () { return rosto(500, 650, entre(220, 320)); } },
    { nome: "Montanhas", gerar: function () { return [].concat(sol(entre(150, 850), 250, 60), montanhas(), [tracoMao("#2a9d8f", 10, 0, 1000, LARGURA, 1000)]); } },
    { nome: "Barquinho", gerar: function () { return [].concat(sol(820, 220, 60), barco(entre(200, 450), 800), [onda("#3a86ff", 10, 900, 20, 50), onda("#457b9d", 8, 1000, 15, 40), onda("#3a86ff", 8, 1100, 18, 55)]); } },
    { nome: "Gato", gerar: function () { return gato(450, 800); } },
    { nome: "Floresta", gerar: function () { let it = [tracoMao("#6d4c41", 10, 0, 1150, LARGURA, 1150)]; for (let i = 0; i < inteiro(4, 7); i++) it = it.concat(arvore(entre(80, 920), 1150, entre(300, 600))); return it; } },
    { nome: "Formas", gerar: function () { const it = []; for (let i = 0; i < inteiro(8, 16); i++) { const w = entre(80, 350), h = entre(80, 350); it.push(forma(escolher(["circulo", "retangulo"]), escolher(CORES), inteiro(4, 14), entre(30, LARGURA - w - 30), entre(30, ALTURA - h - 30), w, h)); } return it; } },
    { nome: "Rabiscos", gerar: function () { const it = []; for (let i = 0; i < inteiro(3, 7); i++) it.push(rabisco()); return it; } }
];

const SUFIXOS = ["", " 2", " (rascunho)", " - versão final", " para a vó", " v2", " de domingo", " do caderno"];

// ---------- miniatura: itens -> SVG -> JPEG data URL (igual a do editor: cabe em 320x320) ----------
function svgDe(itens, w, h)
{
    const partes = [`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><rect width="100%" height="100%" fill="#ffffff"/>`];
    for (const it of itens)
    {
        const tr = `fill="none" stroke="${it.cor}" stroke-width="${it.espessura}" stroke-linecap="round" stroke-linejoin="round"`;
        if (it.kind === "linha")
        {
            const p = [];
            for (let i = 0; i < it.pts.length; i += 2) p.push(it.pts[i] + "," + it.pts[i + 1]);
            partes.push(`<polyline points="${p.join(" ")}" ${tr}/>`);
        }
        else if (it.figura === "circulo")
        {
            partes.push(`<ellipse cx="${it.x + it.w / 2}" cy="${it.y + it.h / 2}" rx="${Math.abs(it.w / 2)}" ry="${Math.abs(it.h / 2)}" ${tr}/>`);
        }
        else
        {
            partes.push(`<rect x="${Math.min(it.x, it.x + it.w)}" y="${Math.min(it.y, it.y + it.h)}" width="${Math.abs(it.w)}" height="${Math.abs(it.h)}" ${tr}/>`);
        }
    }
    partes.push("</svg>");
    return partes.join("");
}

async function miniatura(itens, w, h)
{
    const esc = Math.min(1, 320 / w, 320 / h);
    const buf = await sharp(Buffer.from(svgDe(itens, w, h)))
        .resize(Math.max(1, Math.round(w * esc)), Math.max(1, Math.round(h * esc)))
        .jpeg({ quality: 70 })
        .toBuffer();
    return "data:image/jpeg;base64," + buf.toString("base64");
}

// ---------- geracao ----------
// distribui TOTAL_DESENHOS entre os usuarios de forma desigual (min 3 cada)
function distribuir(n)
{
    const pesos = USUARIOS.map(function () { return entre(0.3, 2); });
    const soma = pesos.reduce(function (a, b) { return a + b; }, 0);
    const resto = TOTAL_DESENHOS - n * 3;
    const qtd = pesos.map(function (p) { return 3 + Math.floor((p / soma) * resto); });
    let falta = TOTAL_DESENHOS - qtd.reduce(function (a, b) { return a + b; }, 0);
    for (let i = 0; falta > 0; i = (i + 1) % n, falta--) qtd[i]++;
    return qtd;
}

function gerarDesenhos()
{
    const qtd = distribuir(USUARIOS.length);
    const agora = Date.now();
    const lista = [];
    USUARIOS.forEach(function (username, u)
    {
        for (let i = 0; i < qtd[u]; i++)
        {
            const tema = escolher(TEMAS);
            const criado = new Date(agora - entre(1, 180) * 86400000);
            const editado = new Date(Math.min(agora, criado.getTime() + entre(0, 20) * 86400000));
            lista.push({
                username: username,
                title: tema.nome + escolher(SUFIXOS),
                items: tema.gerar(),
                created_at: criado.toISOString(),
                updated_at: editado.toISOString()
            });
        }
    });
    return lista;
}

function senhaAleatoria()
{
    return crypto.randomBytes(9).toString("base64url");
}

async function main()
{
    const args = process.argv.slice(2);
    const iSeco = args.indexOf("--dry-run");
    const iOut = args.indexOf("--out");
    const desenhos = gerarDesenhos();

    if (iSeco >= 0)
    {
        const pasta = args[iSeco + 1] || ".";
        fs.mkdirSync(pasta, { recursive: true });
        for (let i = 0; i < 10; i++)
        {
            const d = desenhos[i * 10];
            const b64 = (await miniatura(d.items, LARGURA, ALTURA)).split(",")[1];
            fs.writeFileSync(path.join(pasta, `thumb-${i}.jpg`), Buffer.from(b64, "base64"));
        }
        const porUsuario = {};
        for (const d of desenhos) porUsuario[d.username] = (porUsuario[d.username] || 0) + 1;
        console.log("dry-run: " + desenhos.length + " desenhos", porUsuario);
        return;
    }

    const { db } = require("../lib/db");
    const sql = db();
    const credenciais = [];
    const ids = {};

    for (let u = 0; u < USUARIOS.length; u++)
    {
        const username = USUARIOS[u];
        const nome = NOMES[u];
        const email = username + "@exemplo.com";
        const senha = senhaAleatoria();
        const linhas = await sql`
            INSERT INTO users (username, name, email, password_hash, created_at)
            VALUES (${username}, ${nome}, ${email}, ${await bcrypt.hash(senha, 10)}, ${new Date(Date.now() - 200 * 86400000).toISOString()})
            ON CONFLICT DO NOTHING
            RETURNING id`;
        if (linhas.length === 0)
        {
            // ja existe: so completa nome/email se estiverem vazios (senha e desenhos ficam como estao)
            await sql`UPDATE users SET name = COALESCE(name, ${nome}), email = COALESCE(email, ${email}) WHERE username = ${username}`;
            console.log("ja existe, completado nome/email e pulando desenhos: " + username);
            continue;
        }
        ids[username] = linhas[0].id;
        credenciais.push(username + "  " + senha);
    }

    let n = 0;
    for (const d of desenhos)
    {
        const userId = ids[d.username];
        if (!userId) continue;
        await sql`
            INSERT INTO drawings (user_id, title, width, height, items, thumbnail, created_at, updated_at)
            VALUES (${userId}, ${d.title}, ${LARGURA}, ${ALTURA}, ${JSON.stringify(d.items)}::jsonb,
                    ${await miniatura(d.items, LARGURA, ALTURA)}, ${d.created_at}, ${d.updated_at})`;
        n++;
    }

    if (credenciais.length > 0)
    {
        const arquivo = path.join(iOut >= 0 ? args[iOut + 1] : ".", "seed-credenciais.txt");
        fs.writeFileSync(arquivo, credenciais.join("\n") + "\n");
        console.log("credenciais gravadas em " + arquivo);
    }
    console.log("usuarios criados: " + credenciais.length + " | desenhos criados: " + n);
}

main().catch(function (err)
{
    console.error(err);
    process.exit(1);
});
