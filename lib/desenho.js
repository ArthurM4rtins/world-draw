// validacao dos campos de um desenho vindos do cliente

const MAX_LADO = 20000;
const MAX_THUMB = 200 * 1024;

// devolve {ok:true, dados:{...}} so com os campos presentes, ou {ok:false, erro}
function validar(b)
{
    const dados = {};

    if (b.title !== undefined)
    {
        const t = String(b.title).trim().slice(0, 100);
        dados.title = t || "Sem título";
    }
    if (b.width !== undefined || b.height !== undefined)
    {
        const w = parseInt(b.width, 10);
        const h = parseInt(b.height, 10);
        if (!(w > 0 && w <= MAX_LADO && h > 0 && h <= MAX_LADO))
        {
            return { ok: false, erro: "Tamanho do desenho inválido" };
        }
        dados.width = w;
        dados.height = h;
    }
    if (b.items !== undefined)
    {
        if (!Array.isArray(b.items))
        {
            return { ok: false, erro: "items deve ser uma lista" };
        }
        dados.items = JSON.stringify(b.items);
    }
    if (b.thumbnail !== undefined && b.thumbnail !== null)
    {
        const th = String(b.thumbnail);
        if (!/^data:image\/(png|jpeg|webp);base64,/.test(th) || th.length > MAX_THUMB)
        {
            return { ok: false, erro: "Miniatura inválida" };
        }
        dados.thumbnail = th;
    }
    return { ok: true, dados: dados };
}

function idValido(v)
{
    const id = parseInt(v, 10);
    return (String(id) === String(v) && id > 0) ? id : null;
}

module.exports = { validar, idValido };
