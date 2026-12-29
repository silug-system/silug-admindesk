# Third-party notices

`app/components/VueBitsCountUp.vue` is the CountUp component from
[Vue Bits by David Haz](https://github.com/DavidHDev/vue-bits/blob/15416786da0a39a844c95b06e324fa8b78cd3251/src/content/TextAnimations/CountUp/CountUp.vue),
retrieved 28 December 2026, source revision `15416786da0a39a844c95b06e324fa8b78cd3251`.
It is used for inventory totals, with a 0.35-second duration and upstream support
for the operating system's reduced-motion preference.
Three array/string lookups have null-safe defaults for Nuxt's strict indexed-access
type checking; the animation and rendering implementation otherwise follows upstream.

Copyright (c) 2025 David Haz. The full **MIT + Commons Clause License Condition v1.0**
is retained in [licenses/vue-bits-LICENSE.md](licenses/vue-bits-LICENSE.md).
The component is included as part of the AdminDesk application. Its license does
not permit selling or redistributing the components themselves as a component
library, template, bundle, or port.

`patches/mapbox-node-pre-gyp-2.0.3-tar8.patch` modifies the exact upstream
[`@mapbox/node-pre-gyp` 2.0.3 package](https://www.npmjs.com/package/@mapbox/node-pre-gyp/v/2.0.3)
under its BSD-3-Clause license. The original license is retained in
[licenses/mapbox-node-pre-gyp-LICENSE](licenses/mapbox-node-pre-gyp-LICENSE).
The patch adapts archive creation and installation to tar 8's Promise/async-input
APIs, awaits completed extraction, closes the input stream and uses Node's standard
file URL decoding. It does not relax archive extraction security options.
It is pinned through pnpm's `patchedDependencies` and lockfile integrity.
Remove it when upstream supports the patched tar version directly; the real-parent
compatibility checks must pass before removal or updates.

Nuxt, Vue, Tailwind CSS, Motion for Vue, Lucide and Tauri retain their respective
upstream licenses in the installed packages and the Rust dependency graph.

Anime.js **5.1.0** is used for short, enter-only page/sign-in/feedback transitions.
It is distributed under the MIT license; the complete upstream license is retained
in [licenses/animejs-LICENSE.md](licenses/animejs-LICENSE.md). Its public `animate`
API and `revert` cleanup follow the [official documentation](https://animejs.com/documentation/animation/).
The module loads progressively: content remains visible if loading fails or a
component is unmounted before it finishes. Live reduced-motion preferences skip
or immediately revert active animations. No exit animation delays authorization,
navigation, dialog closure or one-time-password clearing.

`@playwright/test` **1.66.1** is a development-only browser-test dependency under
Apache-2.0. Its upstream license remains in the installed package. It is not
included in the production frontend dependency graph.


## Tauri updater

The application uses `@tauri-apps/plugin-updater` and `tauri-plugin-updater` 2.14.1, published by the Tauri Programme within The Commons Conservancy under MIT OR Apache-2.0. Source: https://github.com/tauri-apps/plugins-workspace/tree/v2/plugins/updater . Official documentation: https://v2.tauri.app/plugin/updater/ . Dependencies are linked through npm/Cargo with lockfile integrity; the updater verifies release signatures using the configured public key. The private signing key is not part of this repository.
