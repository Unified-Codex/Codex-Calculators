# Artwork and audio

- `source/` holds the original tool masks and Steel Essence artwork. The filenames match the tools that use them. These inputs stay out of the published site.
- `icons/` holds the optimized tool icons. After changing originals, follow the pinned Sharp instructions in [prepare-icons.mjs](../scripts/prepare-icons.mjs) and commit the updated WebPs. Normal builds use those files directly.
- [alerts/](alerts/README.md) holds the bundled notification sounds.

Keep `lotus.webp`, `natah.webp` and `void.png` at their public URLs here. The manifest, legacy installs, redirects and account pages also use the four install icons at the repository root.
