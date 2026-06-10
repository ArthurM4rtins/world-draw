const sharp = require("sharp");
const fs = require("fs");
const path = require("path");

const svg = fs.readFileSync(path.join(__dirname, "public", "icon.svg"));

[192, 512].forEach(function (size)
{
    sharp(svg)
        .resize(size, size)
        .png()
        .toFile(path.join(__dirname, "public", "icon-" + size + ".png"))
        .then(function ()
        {
            console.log("ok icon-" + size + ".png");
        })
        .catch(function (err)
        {
            console.error(err);
            process.exit(1);
        });
});
