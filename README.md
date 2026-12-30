# stolen-vault-copy

What can a thief read after copying the whole server of an encrypted vault service, and does changing the master passphrase afterwards help?

All data is generated inside the scripts. The passphrases in the source are made-up examples, not real credentials.

## Questions and acceptance criteria (written before the measured runs)

1. **Designs** (`npm run designs`, deterministic). Five ways to hold the key. For each: how many of 300 items a passphrase change rewrites, and whether a copy taken *before* the change still opens with the *old* passphrase. A result is used only if every machine gives the same answer.
2. **Real library** (`npm run sdk`, deterministic). The same check for the wrapped-key design using `@bitwarden/sdk-internal`, the library Bitwarden's clients ship. Same criterion.
3. **Guess rate** (`npm run rate`). Guesses per second on one CPU thread for PBKDF2-SHA256 with 5,000, 100,100 and 600,000 iterations, and Argon2id (32 MiB, 6 passes, 4 lanes). Each condition runs twice per machine in shuffled order. Only ratios inside one machine are used. "A is slower to guess than B" is claimed only if all machines agree and the gap is at least 5 times the difference between the two repeats.

## Method

- 5 x64 and 5 arm64 GitHub-hosted runners, Node.js version pinned in the workflow.
- Each guess-rate run lasts 6 seconds. That is short for a benchmark, but the work is a fixed amount of CPU per guess with no I/O, and the repeat shows the noise.
- Key construction follows Bitwarden's public documentation: PBKDF2-SHA256, HKDF-Expand, AES-256-CBC with HMAC-SHA256. The "device secret" variant is a simplified illustration of mixing in a second secret. It is not any product's exact construction.

## What this does not show

- Attackers use GPUs. The absolute rates here are not attack speeds, and the CPU ratio between PBKDF2 and Argon2id does not carry over to GPUs.
- It does not test a server that lies to clients, malware on the device, sharing, or account recovery.
- The real-library check exercises the wrap and unwrap functions, not a running Bitwarden server.

## Results (run 52724127765, 10 machines)

- Question 1: all 10 machines gave the same answers. After an ordinary change (wrapped key), 0 of 300 items were rewritten, and all 300 items in the stolen copy still opened with the old passphrase.
- Question 2: with Bitwarden's own library, the one item in the stolen copy opened with the old passphrase and not with the new one, on all 10 machines.
- Question 3: 600,000 iterations took 117 to 120 times as long per guess as 5,000. The criterion is met on every machine.
- Argon2id against PBKDF2 with 600,000 iterations: the criterion is **not** met on every machine, so nothing is claimed.

An earlier run, 52716109123, is kept in `results/`. Its design check opened only one sample item instead of all 300, so the code was corrected and run again. Its answers were the same, and its ratio for question 3 was 118 to 120.

## Run it

```console
npm ci --ignore-scripts
npm run designs && npm run sdk && npm run rate
```

Results of the measured runs are in `results/<run id>/`.

## Licence

GPL-3.0-only, because it runs a GPL-3.0 library. Not affiliated with or endorsed by Bitwarden, Inc.
