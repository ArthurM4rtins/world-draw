const bcrypt = require("bcryptjs");
const { db } = require("../../lib/db");
const { emitirToken } = require("../../lib/auth");
const { metodoNaoPermitido, corpo, tratar } = require("../../lib/http");

// hash qualquer p/ gastar o mesmo tempo quando o usuario nao existe
const HASH_FALSO = "$2b$10$MgWWw.4PeeGVV31aI.gwR.GgXZErEOEYnN5jLu/kNKGf5d5gYAjwG";

module.exports = tratar(async function (req, res)
{
    if (req.method !== "POST") return metodoNaoPermitido(res, ["POST"]);

    const b = corpo(req);
    // aceita usuario ou e-mail (os dois sao guardados em minusculo)
    const login = String(b.username || "").trim().toLowerCase();
    const senha = String(b.password || "");

    const sql = db();
    const coluna = login.includes("@") ? "email" : "username";
    const linhas = coluna === "email"
        ? await sql`SELECT id, username, name, email, password_hash FROM users WHERE email = ${login}`
        : await sql`SELECT id, username, name, email, password_hash FROM users WHERE username = ${login}`;
    const u = linhas[0];
    const ok = await bcrypt.compare(senha, u ? u.password_hash : HASH_FALSO);

    if (!u || !ok)
    {
        return res.status(401).json({ erro: "Usuário/e-mail ou senha inválidos" });
    }

    emitirToken(req, res, u);
    res.status(200).json({ usuario: { id: u.id, username: u.username, name: u.name, email: u.email } });
});
