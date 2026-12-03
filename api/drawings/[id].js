const { db } = require("../../lib/db");
const { exigirUsuario } = require("../../lib/auth");
const { metodoNaoPermitido, corpo, tratar } = require("../../lib/http");
const { validar, idValido } = require("../../lib/desenho");

module.exports = tratar(async function (req, res)
{
    const u = exigirUsuario(req, res);
    if (!u) return;

    const id = idValido(req.query.id);
    if (!id) return res.status(404).json({ erro: "Desenho não encontrado" });

    const sql = db();

    // toda query filtra por user_id: ninguem acessa desenho dos outros
    if (req.method === "GET")
    {
        const linhas = await sql`
            SELECT id, title, width, height, items, created_at, updated_at
            FROM drawings
            WHERE id = ${id} AND user_id = ${u.id}`;
        if (linhas.length === 0) return res.status(404).json({ erro: "Desenho não encontrado" });
        return res.status(200).json({ desenho: linhas[0] });
    }

    if (req.method === "PUT")
    {
        const v = validar(corpo(req));
        if (!v.ok) return res.status(400).json({ erro: v.erro });
        const d = v.dados;

        // COALESCE: campo ausente mantem o valor atual
        const linhas = await sql`
            UPDATE drawings SET
                title      = COALESCE(${d.title === undefined ? null : d.title}, title),
                width      = COALESCE(${d.width === undefined ? null : d.width}::int, width),
                height     = COALESCE(${d.height === undefined ? null : d.height}::int, height),
                items      = COALESCE(${d.items === undefined ? null : d.items}::jsonb, items),
                thumbnail  = COALESCE(${d.thumbnail === undefined ? null : d.thumbnail}, thumbnail),
                updated_at = now()
            WHERE id = ${id} AND user_id = ${u.id}
            RETURNING id, title, width, height, updated_at`;
        if (linhas.length === 0) return res.status(404).json({ erro: "Desenho não encontrado" });
        return res.status(200).json({ desenho: linhas[0] });
    }

    if (req.method === "DELETE")
    {
        const linhas = await sql`
            DELETE FROM drawings
            WHERE id = ${id} AND user_id = ${u.id}
            RETURNING id`;
        if (linhas.length === 0) return res.status(404).json({ erro: "Desenho não encontrado" });
        return res.status(200).json({ ok: true });
    }

    metodoNaoPermitido(res, ["GET", "PUT", "DELETE"]);
});
