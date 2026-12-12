import { readFileSync, existsSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const read = (path) => readFileSync(resolve(root, path), "utf8");
const config = vm.runInNewContext(read("data/config.js") + ";hub");
const catalog = vm.runInNewContext(read("data/catalog.js") + ";catalog");
const paths = new Set();
for (const file of ["index.html", "404.html"]) {
  for (const [, url] of read(file).matchAll(/(?:src|href)="([^"]+)"/g)) {
    if (!/^(?:[a-z]+:|#|\/\/)/i.test(url)) paths.add(url);
  }
}
for (const mod of config.mods) {
  const entry = catalog[mod[1].split("-").pop()];
  if (!entry?.gallery?.length) throw Error("Missing gallery: " + mod[0]);
  entry.gallery.forEach((path) => paths.add(path));
}
for (const [i] of config.scenes.entries())
  for (const dir of ["video", "mobile", "posters", "thumbs"])
    paths.add(
      "assets/" +
        dir +
        "/" +
        i +
        (["video", "mobile"].includes(dir) ? ".mp4" : ".webp"),
    );
for (const [i] of config.scenes.entries()) paths.add("assets/webm/"+i+".webm");
for (const [i, song] of config.songs.entries()) {
  paths.add("assets/music/" + song[2]);
  paths.add("assets/covers/" + i + ".webp");
}
for (const icon of JSON.parse(read("manifest.webmanifest")).icons)
  paths.add(icon.src);
for (const path of paths)
  if (!existsSync(resolve(root, path.replace(/^\//, ""))))
    throw Error("Missing file: " + path);
console.log(
  "Verified " +
    paths.size +
    " local paths and " +
    config.mods.length +
    " mod records",
);
