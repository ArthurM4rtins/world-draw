// ---------- helpers de API compartilhados pelas paginas ----------

// chama a API com JSON; em 401 manda pro login (exceto se pedirem p/ nao redirecionar)
function api(metodo, url, dados, opcoes)
{
    opcoes = opcoes || {};
    const init = { method: metodo, headers: {}, credentials: "same-origin" };
    if (dados !== undefined)
    {
        init.headers["Content-Type"] = "application/json";
        init.body = JSON.stringify(dados);
    }
    return fetch(url, init).then(function (r)
    {
        return r.json().catch(function () { return {}; }).then(function (corpo)
        {
            if (r.status === 401 && !opcoes.semRedirecionar)
            {
                location.href = "/login";
                return new Promise(function () {}); // para a cadeia: a pagina vai sair
            }
            if (!r.ok)
            {
                const err = new Error(corpo.erro || ("Erro " + r.status));
                err.status = r.status;
                throw err;
            }
            return corpo;
        });
    });
}

function sair()
{
    return api("POST", "/api/auth/logout", undefined, { semRedirecionar: true })
        .catch(function () {})
        .then(function () { location.href = "/login"; });
}

// ---------- PWA: registra service worker ----------
if ("serviceWorker" in navigator)
{
    window.addEventListener("load", function ()
    {
        navigator.serviceWorker.register("/sw.js").catch(function (err)
        {
            console.log("SW falhou:", err);
        });
    });
}
