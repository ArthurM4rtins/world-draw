const { db } = require("../../lib/db");
const { exigirUsuario } = require("../../lib/auth");
const { metodoNaoPermitido, tratar } = require("../../lib/http");

module.exports = tratar(async function (req, res)
{
    if (req.method !== "GET") return metodoNaoPermitido(res, ["GET"]);

    const u = exigirUsuario(req, res);
    if (!u) return;

    // busca no banco: nome/email atuais (o token so carrega id e username)
    const linhas = await db()`SELECT id, username, name, email FROM users WHERE id = ${u.id}`;
    if (linhas.length === 0)
    {
        return res.status(401).json({ erro: "Nao autenticado" });
    }
    res.status(200).json({ usuario: linhas[0] });
});
