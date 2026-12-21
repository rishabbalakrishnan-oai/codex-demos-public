# Provenance — 101 Lane Runner

- The original eight-file Lane Runner starter is pinned by its Git tree ID in `demo.json`. Verification compares paths, contents and executable modes.
- Toolkit runtime metadata is not stored in that snapshot or its generated working tree. `prepare` records the demo identity in local Git configuration so the tracked 101 tree remains exact.
- The game code and generated primitive visuals are original synthetic training material.
- The only browser dependency is the public, version-pinned Three.js 0.161.0 ES module served by unpkg through the import map in `index.html`.
- The score tests use Node's built-in test runner. The local server uses Python's standard library.
- No customer data, internal repository code, restricted fixtures, private prompts, credentials, or proprietary assets are included.
