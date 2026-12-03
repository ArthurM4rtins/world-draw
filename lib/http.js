// helpers comuns das funcoes da API

function metodoNaoPermitido(res, permitidos)
{
    res.setHeader("Allow", permitidos.join(", "));
    res.status(405).json({ erro: "Metodo nao permitido" });
}

function corpo(req)
{
    const b = req.body;
    if (!b) return {};
    if (typeof b === "string")
    {
        try
        {
            return JSON.parse(b);
        }
        catch (e)
        {
            return {};
        }
    }
    return b;
}

// envolve o handler p/ nunca vazar stack trace pro cliente
function tratar(handler)
{
    return async function (req, res)
    {
        res.setHeader("Cache-Control", "no-store");
        try
        {
            await handler(req, res);
        }
        catch (err)
        {
            console.error(err);
            if (!res.headersSent)
            {
                res.status(500).json({ erro: "Erro interno" });
            }
        }
    };
}

module.exports = { metodoNaoPermitido, corpo, tratar };
