// validacao dos campos de usuario (mesmas regras dos CHECKs em db/schema.sql)

const USUARIO_RE = /^[a-z0-9_.-]{3,30}$/;
const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

function normUsuario(v) { return String(v || "").trim().toLowerCase(); }
function normEmail(v) { return String(v || "").trim().toLowerCase(); }
function normNome(v) { return String(v || "").trim().replace(/\s+/g, " "); }

// devolve {ok:true, dados:{username, name, email, password}} ou {ok:false, erro}
function validarCadastro(b)
{
    const username = normUsuario(b.username);
    const name = normNome(b.name);
    const email = normEmail(b.email);
    const password = String(b.password || "");

    if (!name || name.length > 80)
    {
        return { ok: false, erro: "Nome deve ter entre 1 e 80 caracteres" };
    }
    if (!EMAIL_RE.test(email) || email.length > 254)
    {
        return { ok: false, erro: "E-mail inválido" };
    }
    if (!USUARIO_RE.test(username))
    {
        return { ok: false, erro: "Usuário deve ter 3 a 30 caracteres: letras, números, _ . -" };
    }
    if (password.length < 6 || password.length > 72)
    {
        return { ok: false, erro: "Senha deve ter entre 6 e 72 caracteres" };
    }
    return { ok: true, dados: { username: username, name: name, email: email, password: password } };
}

module.exports = { validarCadastro, normUsuario, normEmail };
