import { readdirSync, readFileSync, writeFileSync } from "node:fs";
const dir = process.argv[2], hosts = readdirSync(dir, { withFileTypes: true }).filter((x) => x.isDirectory()).map((x) => x.name).sort();
const read = (h, f) => JSON.parse(readFileSync(`${dir}/${h}/${f}`, "utf8"));
const same = (f, pick) => new Set(hosts.map((h) => JSON.stringify(pick(read(h, f))))).size === 1;
const rates = hosts.map((h) => {
  const r = read(h, "rate.json"), by = {};
  for (const x of r.runs) (by[x.name] ??= []).push(x.perSecond);
  const mean = (k) => by[k].reduce((a, b) => a + b) / by[k].length;
  const repeatGap = Math.max(...Object.values(by).map(([a, b]) => Math.abs(a - b) / Math.min(a, b)));
  return { host: h, cpu: r.cpu, perSecond: Object.fromEntries(Object.keys(by).sort().map((k) => [k, +mean(k).toFixed(2)])),
    slower600kVs5k: +(mean("pbkdf2-5000") / mean("pbkdf2-600000")).toFixed(1), slower600kVs100k: +(mean("pbkdf2-100100") / mean("pbkdf2-600000")).toFixed(2),
    argonVs600k: +(mean("argon2id-32MiB-6-4") / mean("pbkdf2-600000")).toFixed(2), largestRepeatGapPercent: +(repeatGap * 100).toFixed(2) };
});
const out = { machines: hosts.length, designsAgree: same("designs.json", (x) => x.rows), sdkAgree: same("sdk.json", (x) => x), designs: read(hosts[0], "designs.json").rows, sdk: read(hosts[0], "sdk.json"), rates };
writeFileSync(`${dir}/summary.json`, JSON.stringify(out, null, 2) + "\n");
console.log(JSON.stringify({ machines: out.machines, designsAgree: out.designsAgree, sdkAgree: out.sdkAgree, sdk: out.sdk }, null, 1));
console.table(rates.map(({ perSecond, ...r }) => ({ ...r, ...perSecond })));
