const { db } = require("../../lib/db");
const { exigirUsuario } = require("../../lib/auth");
const { metodoNaoPermitido, corpo, tratar } = require("../../lib/http");
const { validar } = require("../../lib/desenho");

module.exports = tratar(async function (req, res)
{
    const u = exigirUsuario(req, res);
    if (!u) return;
    const sql = db();

    // lista os desenhos do usuario (sem os itens, que sao pesados)
    if (req.method === "GET")
    {
        const linhas = await sql`
            SELECT id, title, thumbnail, width, height, created_at, updated_at
            FROM drawings
            WHERE user_id = ${u.id}
            ORDER BY updated_at DESC`;
        return res.status(200).json({ desenhos: linhas });
    }

    // cria um desenho novo
    if (req.method === "POST")
    {
        const v = validar(corpo(req));
        if (!v.ok) return res.status(400).json({ erro: v.erro });
        const d = v.dados;

        const linhas = await sql`
            INSERT INTO drawings (user_id, title, width, height, items, thumbnail)
            VALUES (
                ${u.id},
                ${d.title || "Sem título"},
                ${d.width || 1000},
                ${d.height || 1400},
                ${d.items || "[]"}::jsonb,
                ${d.thumbnail || null}
            )
            RETURNING id, title, width, height, created_at, updated_at`;
        return res.status(201).json({ desenho: linhas[0] });
    }

    metodoNaoPermitido(res, ["GET", "POST"]);
});
