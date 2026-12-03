const jwt = require("jsonwebtoken");

const COOKIE = "wd_token";
const DURACAO_S = 60 * 60 * 24 * 7; // 7 dias

function segredo()
{
    const s = process.env.JWT_SECRET;
    if (!s || s.length < 32)
    {
        throw new Error("JWT_SECRET ausente ou curto demais (min. 32 caracteres)");
    }
    return s;
}

function lerCookies(req)
{
    const saida = {};
    const bruto = req.headers.cookie || "";
    bruto.split(";").forEach(function (parte)
    {
        const i = parte.indexOf("=");
        if (i === -1) return;
        const nome = parte.slice(0, i).trim();
        const valor = parte.slice(i + 1).trim();
        try
        {
            saida[nome] = decodeURIComponent(valor);
        }
        catch (e)
        {
            saida[nome] = valor;
        }
    });
    return saida;
}

// Secure so fora do localhost (no http local o navegador descartaria o cookie)
function ehLocal(req)
{
    const host = (req.headers.host || "").split(":")[0];
    return host === "localhost" || host === "127.0.0.1";
}

function montarCookie(req, valor, maxAge)
{
    const partes =
    [
        COOKIE + "=" + encodeURIComponent(valor),
        "Path=/",
        "HttpOnly",
        "SameSite=Lax",
        "Max-Age=" + maxAge
    ];
    if (!ehLocal(req)) partes.push("Secure");
    return partes.join("; ");
}

function emitirToken(req, res, usuario)
{
    const token = jwt.sign(
        { sub: String(usuario.id), username: usuario.username },
        segredo(),
        { algorithm: "HS256", expiresIn: DURACAO_S }
    );
    res.setHeader("Set-Cookie", montarCookie(req, token, DURACAO_S));
}

function limparToken(req, res)
{
    res.setHeader("Set-Cookie", montarCookie(req, "", 0));
}

// devolve {id, username} ou null
function usuarioDoRequest(req)
{
    const token = lerCookies(req)[COOKIE];
    if (!token) return null;
    try
    {
        const p = jwt.verify(token, segredo(), { algorithms: ["HS256"] });
        return { id: parseInt(p.sub, 10), username: p.username };
    }
    catch (e)
    {
        return null;
    }
}

// responde 401 e devolve null se nao estiver logado
function exigirUsuario(req, res)
{
    const u = usuarioDoRequest(req);
    if (!u)
    {
        res.status(401).json({ erro: "Nao autenticado" });
        return null;
    }
    return u;
}

module.exports = { emitirToken, limparToken, usuarioDoRequest, exigirUsuario };
