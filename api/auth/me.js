const { exigirUsuario } = require("../../lib/auth");
const { metodoNaoPermitido, tratar } = require("../../lib/http");

module.exports = tratar(async function (req, res)
{
    if (req.method !== "GET") return metodoNaoPermitido(res, ["GET"]);

    const u = exigirUsuario(req, res);
    if (!u) return;

    res.status(200).json({ usuario: u });
});
