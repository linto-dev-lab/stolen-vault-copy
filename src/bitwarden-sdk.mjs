// The same check with the library Bitwarden's own clients ship (@bitwarden/sdk-internal, GPL-3.0).
import { createRequire } from "node:module";
const { PureCrypto } = createRequire(import.meta.url)("@bitwarden/sdk-internal");
const SALT = "user-1", OLD = "sunflower2019", NEW = "a-much-longer-new-passphrase", kdf = { pBKDF2: { iterations: 600_000 } };
const userKey = PureCrypto.make_user_key_aes256_cbc_hmac();
const item = PureCrypto.symmetric_encrypt_string("site-secret-7", userKey);
const before = { wrapped: PureCrypto.encrypt_user_key_with_master_password(userKey, OLD, SALT, kdf), item };
// An ordinary passphrase change in the clients wraps the same user key again and leaves the items alone.
const after = { wrapped: PureCrypto.encrypt_user_key_with_master_password(userKey, NEW, SALT, kdf), item };
const tryOpen = (server, pass) => {
  try { return PureCrypto.symmetric_decrypt_string(server.item, PureCrypto.decrypt_user_key_with_master_password(server.wrapped, pass, SALT, kdf)); }
  catch { return null; }
};
console.log(JSON.stringify({
  library: "@bitwarden/sdk-internal@0.2.0-main.1389",
  currentServerOldPassphrase: tryOpen(after, OLD), currentServerNewPassphrase: tryOpen(after, NEW),
  stolenCopyOldPassphrase: tryOpen(before, OLD), stolenCopyNewPassphrase: tryOpen(before, NEW),
}, null, 2));
