// ---------- World Draw - login / cadastro ----------
let modo = "entrar";

const form = document.getElementById("form-login");
const inputUsuario = document.getElementById("usuario");
const inputSenha = document.getElementById("senha");
const erroEl = document.getElementById("erro");
const botao = document.getElementById("enviar");

// ja logado? vai direto pra lista
api("GET", "/api/auth/me", undefined, { semRedirecionar: true })
    .then(function () { location.replace("/"); })
    .catch(function () {});

document.querySelectorAll(".aba").forEach(function (aba)
{
    aba.addEventListener("click", function ()
    {
        document.querySelectorAll(".aba").forEach(function (a) { a.classList.remove("ativo"); });
        aba.classList.add("ativo");
        modo = aba.dataset.modo;
        botao.textContent = (modo === "entrar") ? "Entrar" : "Criar conta";
        inputSenha.autocomplete = (modo === "entrar") ? "current-password" : "new-password";
        document.querySelectorAll(".so-criar").forEach(function (el) { el.hidden = (modo === "entrar"); });
        document.getElementById("rotulo-usuario").textContent = (modo === "entrar") ? "Usuário ou e-mail" : "Usuário";
        erroEl.textContent = "";
    });
});

form.addEventListener("submit", function (e)
{
    e.preventDefault();
    erroEl.textContent = "";
    botao.disabled = true;

    const url = (modo === "entrar") ? "/api/auth/login" : "/api/auth/register";
    const dados = { username: inputUsuario.value, password: inputSenha.value };
    if (modo === "criar")
    {
        dados.name = document.getElementById("nome").value;
        dados.email = document.getElementById("email").value;
    }

    api("POST", url, dados, { semRedirecionar: true })
        .then(function ()
        {
            location.replace("/");
        })
        .catch(function (err)
        {
            erroEl.textContent = err.message;
            botao.disabled = false;
        });
});
