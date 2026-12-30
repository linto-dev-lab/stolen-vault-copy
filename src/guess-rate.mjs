// Guesses per second on ONE thread of ONE machine. Only the ratios inside a machine are meaningful.
import { argon2Sync, pbkdf2Sync, randomBytes } from "node:crypto";
import { cpus } from "node:os";
const SECONDS = Number(process.env.SECONDS ?? 6), seed = Number(process.env.SEED ?? 1);
const salt = randomBytes(16);
const argon = (memory, passes, parallelism) => (g) => argon2Sync("argon2id", { message: g, nonce: salt, parallelism, tagLength: 32, memory, passes });
const conditions = {
  "pbkdf2-5000": (g) => pbkdf2Sync(g, salt, 5_000, 32, "sha256"),
  "pbkdf2-100100": (g) => pbkdf2Sync(g, salt, 100_100, 32, "sha256"),
  "pbkdf2-600000": (g) => pbkdf2Sync(g, salt, 600_000, 32, "sha256"),
  "argon2id-32MiB-6-4": argon(32 * 1024, 6, 4),
};
let s = seed; const random = () => ((s = (s * 1103515245 + 12345) % 2147483648) / 2147483648);
const order = [...Object.keys(conditions), ...Object.keys(conditions)].map((k) => [random(), k]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
const runs = [];
for (const name of order) {
  const f = conditions[name]; f("warm-up");
  let n = 0; const start = performance.now();
  while (performance.now() - start < SECONDS * 1000) f(`guess-${n++}`);
  runs.push({ name, perSecond: n / ((performance.now() - start) / 1000) });
}
console.log(JSON.stringify({ cpu: cpus()[0].model, cores: cpus().length, arch: process.arch, node: process.version, seed, secondsPerRun: SECONDS, runs }, null, 2));
