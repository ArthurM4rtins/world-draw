const express = require("express");
const http = require("http");
const { Server } = require("socket.io");

const app = express();
const server = http.createServer(app);
const io = new Server(server);

app.use(express.static("public"));

// Estado compartilhado (em memoria)
let tamanho = { largura: 1000, altura: 1400 };
let itens = []; // cada item: {kind:"traco"|"forma", ...}

io.on("connection", function (socket)
{
    console.log("conectou:", socket.id);

    // manda o estado atual pro novo cliente (tamanho + tudo que ja foi desenhado)
    socket.emit("historico", { tamanho: tamanho, itens: itens });

    socket.on("traco", function (dado)
    {
        const item = Object.assign({ kind: "traco" }, dado);
        itens.push(item);
        socket.broadcast.emit("traco", dado);
    });

    socket.on("forma", function (dado)
    {
        const item = Object.assign({ kind: "forma" }, dado);
        itens.push(item);
        socket.broadcast.emit("forma", dado);
    });

    socket.on("redimensionar", function (dado)
    {
        tamanho = { largura: dado.largura, altura: dado.altura };
        socket.broadcast.emit("redimensionar", dado);
    });

    socket.on("desfazer", function (dado)
    {
        itens = itens.filter(function (it) { return it.grupo !== dado.grupo; });
        socket.broadcast.emit("desfazer", dado);
    });

    socket.on("disconnect", function ()
    {
        console.log("saiu:", socket.id);
    });
});

const PORT = process.env.PORT || 4200;
server.listen(PORT, function ()
{
    console.log("World Draw rodando em http://localhost:" + PORT);
    console.log("No celular (mesma rede Wi-Fi): http://SEU-IP:" + PORT);
});
