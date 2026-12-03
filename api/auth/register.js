const bcrypt = require("bcryptjs");
const { db } = require("../../lib/db");
const { emitirToken } = require("../../lib/auth");
const { metodoNaoPermitido, corpo, tratar } = require("../../lib/http");

const USUARIO_RE = /^[a-z0-9_.-]{3,30}$/;

module.exports = tratar(async function (req, res)
{
    if (req.method !== "POST") return metodoNaoPermitido(res, ["POST"]);

    const b = corpo(req);
    const username = String(b.username || "").trim().toLowerCase();
    const senha = String(b.password || "");

    if (!USUARIO_RE.test(username))
    {
        return res.status(400).json({ erro: "Usuário deve ter 3 a 30 caracteres: letras, números, _ . -" });
    }
    if (senha.length < 6 || senha.length > 72)
    {
        return res.status(400).json({ erro: "Senha deve ter entre 6 e 72 caracteres" });
    }

    const hash = await bcrypt.hash(senha, 10);
    const sql = db();
    const linhas = await sql`
        INSERT INTO users (username, password_hash)
        VALUES (${username}, ${hash})
        ON CONFLICT (username) DO NOTHING
        RETURNING id, username`;

    if (linhas.length === 0)
    {
        return res.status(409).json({ erro: "Esse usuário já existe" });
    }

    emitirToken(req, res, linhas[0]);
    res.status(201).json({ usuario: linhas[0] });
});
