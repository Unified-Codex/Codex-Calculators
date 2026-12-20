using Workerd = import "/workerd/workerd.capnp";
const config :Workerd.Config = (services = [
  (name = "account-runtime", worker = (
    modules = [
      (name = "runtime-test.mjs", esModule = embed "runtime-test.mjs"),
      (name = "worker.mjs", esModule = embed "worker.mjs"),
      (name = "identity.mjs", esModule = embed "identity.mjs"),
      (name = "preferences.mjs", esModule = embed "preferences.mjs"),
      (name = "routes.mjs", esModule = embed "routes.mjs"),
      (name = "rotations.mjs", esModule = embed "rotations.mjs"),
      (name = "rotation-recovery.mjs", esModule = embed "rotation-recovery.mjs"),
      (name = "rotation-nodes.mjs", esModule = embed "rotation-nodes.mjs"),
      (name = "dashboard.mjs", esModule = embed "dashboard.mjs")
    ],
    compatibilityDate = "2026-01-01",
    globalOutbound = "fixture",
    durableObjectNamespaces = [(className = "AccountVault", uniqueKey = "test-sessions", enableSql = true)],
    durableObjectStorage = (inMemory = void),
    bindings = [
      (name = "VAULT", durableObjectNamespace = "AccountVault"),
      (name = "SUPABASE_URL", text = "https://fixture.invalid"),
      (name = "SUPABASE_PUBLISHABLE_KEY", text = "runtime-fixture")
    ]
  )),
  (name = "fixture", worker = (
    modules = [(name = "runtime-fixture.mjs", esModule = embed "runtime-fixture.mjs")],
    compatibilityDate = "2026-01-01",
    globalOutbound = "denied"
  )),
  (name = "denied", network = (allow = []))
]);
