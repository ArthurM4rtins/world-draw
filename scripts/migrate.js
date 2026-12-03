// cria as tabelas no Neon: node --env-file=.env.local scripts/migrate.js
const fs = require("fs");
const path = require("path");
const { db } = require("../lib/db");

async function main()
{
    const sql = db();
    const texto = fs.readFileSync(path.join(__dirname, "..", "db", "schema.sql"), "utf8");
    // tira comentarios de linha antes de separar (um ";" num comentario quebraria o split)
    const semComentarios = texto.split(/\r?\n/).filter(function (l) { return !l.trim().startsWith("--"); }).join("\n");
    const comandos = semComentarios.split(";").map(function (c) { return c.trim(); }).filter(Boolean);
    for (const c of comandos)
    {
        await sql.query(c);
    }
    console.log("schema aplicado (" + comandos.length + " comandos)");
}

main().catch(function (err)
{
    console.error(err);
    process.exit(1);
});
