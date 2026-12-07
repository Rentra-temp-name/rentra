import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const sourcePath = path.join(repoRoot, "apps/web/src/components/listing-icon-review.tsx");
const outputDir = path.join(repoRoot, "apps/web/public/icons/listing-detail");
const source = await readFile(sourcePath, "utf8");
const iconIds = [...new Set([...source.matchAll(/icon: "([^"]+)"/g)].map((match) => match[1]))].sort();
const collections = new Map();
for (const iconId of iconIds) {
  const [prefix, name] = iconId.split(":");
  collections.set(prefix, [...(collections.get(prefix) ?? []), name]);
}

await mkdir(outputDir, { recursive: true });

const failures = [];
let saved = 0;
for (const [prefix, allNames] of collections) {
  for (let offset = 0; offset < allNames.length; offset += 5) {
    const names = allNames.slice(offset, offset + 5);
    const response = await fetch(`https://api.iconify.design/${prefix}.json?icons=${names.join(",")}`);
    if (!response.ok) {
      failures.push(`${prefix}: HTTP ${response.status}`);
      continue;
    }

    const iconSet = await response.json();
    for (const name of names) {
      const icon = iconSet.icons?.[name];
      if (!icon?.body) {
        const singleResponse = await fetch(`https://api.iconify.design/${prefix}/${name}.svg`);
        const singleSvg = singleResponse.ok ? await singleResponse.text() : "";
        if (!singleResponse.ok || !singleSvg.includes("<svg")) {
          failures.push(`${prefix}:${name}: Iconify did not return an SVG (${singleResponse.status})`);
          continue;
        }
        await writeFile(path.join(outputDir, `${prefix}--${name}.svg`), singleSvg, "utf8");
        saved += 1;
        await new Promise((resolve) => setTimeout(resolve, 700));
        continue;
      }

      const width = icon.width ?? iconSet.width ?? 24;
      const height = icon.height ?? iconSet.height ?? 24;
      const left = icon.left ?? 0;
      const top = icon.top ?? 0;
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="${left} ${top} ${width} ${height}">${icon.body}</svg>`;
      await writeFile(path.join(outputDir, `${prefix}--${name}.svg`), svg, "utf8");
      saved += 1;
    }

    await new Promise((resolve) => setTimeout(resolve, 900));
  }
}

if (failures.length) {
  console.error(`Saved ${saved}/${iconIds.length} icons. Failed icons:\n${failures.join("\n")}`);
  process.exitCode = 1;
} else {
  console.log(`Saved ${saved} reviewed icons to apps/web/public/icons/listing-detail/.`);
}
