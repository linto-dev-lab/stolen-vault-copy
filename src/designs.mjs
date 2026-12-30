// For each design: steal the server, change the master passphrase, then see what each side still opens.
import { randomBytes } from "node:crypto";
import { derive, deriveWithDevice, ITERATIONS, newKey, open, seal, stretch } from "./crypto.mjs";

const SALT = "user-1", OLD = "sunflower2019", NEW = "a-much-longer-new-passphrase", COUNT = 300;
const items = Array.from({ length: COUNT }, (_, i) => Buffer.from(`site-secret-${i}`));
const device = randomBytes(16);
const wrapKey = (pass, dev) => stretch(dev ? deriveWithDevice(pass, SALT, dev) : derive(pass, SALT));
const sealAll = (key) => items.map((x) => seal(key, x));
const changed = (a, b) => b.items.filter((x, i) => !x.data.equals(a.items[i].data)).length;

// Each design returns the server before and after the change, a reader for a copy, and the key used for items added later.
const designs = {
  "key on the server": () => {
    const key = newKey(), server = { key, items: sealAll(key) };
    return { before: server, after: server, unlock: (copy) => copy.key, later: key };
  },
  "passphrase key encrypts items": () => {
    const a = wrapKey(OLD), b = wrapKey(NEW);
    return { before: { items: sealAll(a) }, after: { items: sealAll(b) }, unlock: (copy, pass) => wrapKey(pass), later: b };
  },
  "wrapped key": () => {
    const key = newKey(), kept = sealAll(key);
    return { before: { wrapped: seal(wrapKey(OLD), key), items: kept }, after: { wrapped: seal(wrapKey(NEW), key), items: kept },
      unlock: (copy, pass) => open(wrapKey(pass), copy.wrapped), later: key };
  },
  "wrapped key, also replaced": () => {
    const key = newKey(), next = newKey();
    return { before: { wrapped: seal(wrapKey(OLD), key), items: sealAll(key) }, after: { wrapped: seal(wrapKey(NEW), next), items: sealAll(next) },
      unlock: (copy, pass) => open(wrapKey(pass), copy.wrapped), later: next };
  },
  "wrapped key + device secret": () => {
    const key = newKey(), kept = sealAll(key);
    return { before: { wrapped: seal(wrapKey(OLD, device), key), items: kept }, after: { wrapped: seal(wrapKey(NEW, device), key), items: kept },
      unlock: (copy, pass, dev) => open(wrapKey(pass, dev), copy.wrapped), later: key, needsDevice: true };
  },
};

const reads = (key, box) => (key ? open(key, box) !== null : false);
// true only if every one of the COUNT items opens; false only if none does; otherwise the count.
const readsAll = (key, boxes) => { const n = boxes.filter((b) => reads(key, b)).length; return n === boxes.length ? true : n === 0 ? false : n; };
const rows = Object.entries(designs).map(([name, make]) => {
  const d = make();
  const thief = d.unlock(d.before, OLD); // the thief has the copy and has guessed the OLD passphrase
  return {
    design: name,
    itemsRewrittenByChange: changed(d.before, d.after),
    copyOpensWithWrongPassphrase: readsAll(d.unlock(d.before, "not-the-passphrase"), d.before.items),
    stolenCopyOpensWithOldPassphrase: readsAll(thief, d.before.items),
    currentServerOpensWithOldPassphrase: readsAll(d.unlock(d.after, OLD), d.after.items),
    stolenKeyReadsItemsAddedLater: reads(thief, seal(d.later, Buffer.from("added later"))),
    ...(d.needsDevice ? { stolenCopyOpensWithOldPassphraseAndDevice: readsAll(d.unlock(d.before, OLD, device), d.before.items) } : {}),
  };
});
console.log(JSON.stringify({ node: process.version, iterations: ITERATIONS, items: COUNT, rows }, null, 2));
