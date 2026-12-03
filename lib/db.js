const { neon } = require("@neondatabase/serverless");

let sql = null;

// conexao HTTP com o Neon (serverless: sem pool, uma query por request)
function db()
{
    if (!sql)
    {
        if (!process.env.DATABASE_URL)
        {
            throw new Error("DATABASE_URL nao definida");
        }
        sql = neon(process.env.DATABASE_URL);
    }
    return sql;
}

module.exports = { db };
