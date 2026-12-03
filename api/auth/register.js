const bcrypt = require("bcryptjs");
const { db } = require("../../lib/db");
const { emitirToken } = require("../../lib/auth");
const { metodoNaoPermitido, corpo, tratar } = require("../../lib/http");
const { validarCadastro } = require("../../lib/usuario");

module.exports = tratar(async function (req, res)
{
    if (req.method !== "POST") return metodoNaoPermitido(res, ["POST"]);

    const v = validarCadastro(corpo(req));
    if (!v.ok) return res.status(400).json({ erro: v.erro });
    const d = v.dados;

    const hash = await bcrypt.hash(d.password, 10);
    const sql = db();
    // sem alvo no ON CONFLICT: cobre os dois UNIQUE (username e email)
    const linhas = await sql`
        INSERT INTO users (username, name, email, password_hash)
        VALUES (${d.username}, ${d.name}, ${d.email}, ${hash})
        ON CONFLICT DO NOTHING
        RETURNING id, username, name, email`;

    if (linhas.length === 0)
    {
        const existe = await sql`SELECT 1 FROM users WHERE username = ${d.username}`;
        const erro = existe.length > 0 ? "Esse usuário já existe" : "Esse e-mail já está cadastrado";
        return res.status(409).json({ erro: erro });
    }

    emitirToken(req, res, linhas[0]);
    res.status(201).json({ usuario: linhas[0] });
});
