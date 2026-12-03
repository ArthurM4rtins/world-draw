const { limparToken } = require("../../lib/auth");
const { metodoNaoPermitido, tratar } = require("../../lib/http");

module.exports = tratar(async function (req, res)
{
    if (req.method !== "POST") return metodoNaoPermitido(res, ["POST"]);

    limparToken(req, res);
    res.status(200).json({ ok: true });
});
