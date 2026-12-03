// Servidor so p/ desenvolvimento local: imita o roteamento do Vercel
// (estaticos de public/ + funcoes de api/). Em producao o Vercel faz isso sozinho.
const express = require("express");

const app = express();
app.use(express.json({ limit: "4.5mb" })); // mesmo limite de body do Vercel

// no Vercel o parametro de rota dinamica chega em req.query
function rota(handler)
{
    return function (req, res)
    {
        const q = Object.assign({}, req.query, req.params);
        Object.defineProperty(req, "query", { value: q, writable: true });
        return handler(req, res);
    };
}

app.all("/api/auth/register", rota(require("./api/auth/register")));
app.all("/api/auth/login", rota(require("./api/auth/login")));
app.all("/api/auth/logout", rota(require("./api/auth/logout")));
app.all("/api/auth/me", rota(require("./api/auth/me")));
app.all("/api/drawings", rota(require("./api/drawings/index")));
app.all("/api/drawings/:id", rota(require("./api/drawings/[id]")));

app.use(express.static("public", { extensions: ["html"] }));

const PORT = process.env.PORT || 4200;
app.listen(PORT, function ()
{
    console.log("World Draw rodando em http://localhost:" + PORT);
});
