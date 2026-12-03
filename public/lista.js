// ---------- World Draw - lista de desenhos do usuario ----------
const listaEl = document.getElementById("lista");
const vazioEl = document.getElementById("vazio");
const carregandoEl = document.getElementById("carregando");

document.getElementById("sair").addEventListener("click", sair);

function formatarData(iso)
{
    const d = new Date(iso);
    return d.toLocaleDateString("pt-BR") + " " + d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
}

// monta com createElement/textContent: titulo vem do usuario, nunca vira HTML
function cartao(d)
{
    const li = document.createElement("li");
    li.className = "cartao";

    const link = document.createElement("a");
    link.href = "/editor?id=" + d.id;
    link.className = "cartao-link";

    const mini = document.createElement("div");
    mini.className = "miniatura";
    if (d.thumbnail)
    {
        const img = document.createElement("img");
        img.src = d.thumbnail;
        img.alt = "";
        mini.appendChild(img);
    }
    link.appendChild(mini);

    const titulo = document.createElement("strong");
    titulo.textContent = d.title;
    link.appendChild(titulo);

    const data = document.createElement("small");
    data.textContent = "Editado em " + formatarData(d.updated_at);
    link.appendChild(data);

    li.appendChild(link);

    const excluir = document.createElement("button");
    excluir.className = "excluir";
    excluir.title = "Excluir desenho";
    excluir.setAttribute("aria-label", "Excluir " + d.title);
    excluir.textContent = "🗑";
    excluir.addEventListener("click", function ()
    {
        if (!confirm("Excluir \"" + d.title + "\"? Isso não pode ser desfeito.")) return;
        excluir.disabled = true;
        api("DELETE", "/api/drawings/" + d.id)
            .then(function ()
            {
                li.remove();
                vazioEl.hidden = listaEl.children.length > 0;
            })
            .catch(function (err)
            {
                alert(err.message);
                excluir.disabled = false;
            });
    });
    li.appendChild(excluir);

    return li;
}

api("GET", "/api/auth/me").then(function (r)
{
    // contas antigas nao tem nome: cai no username
    const quem = document.getElementById("quem");
    quem.textContent = r.usuario.name || r.usuario.username;
    quem.title = "@" + r.usuario.username + (r.usuario.email ? " · " + r.usuario.email : "");
    return api("GET", "/api/drawings");
}).then(function (r)
{
    carregandoEl.hidden = true;
    vazioEl.hidden = r.desenhos.length > 0;
    r.desenhos.forEach(function (d) { listaEl.appendChild(cartao(d)); });
}).catch(function (err)
{
    carregandoEl.textContent = "Erro ao carregar: " + err.message;
});
