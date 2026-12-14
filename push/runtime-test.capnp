using Workerd = import "/workerd/workerd.capnp";
const config :Workerd.Config = (
  services = [
    (name = "alert-transport", worker = (
      modules = [
        (name = "runtime-test.mjs", esModule = embed "runtime-test.mjs"),
        (name = "webpush.mjs", esModule = embed "webpush.mjs"),
        (name = "missions.mjs", esModule = embed "missions.mjs"),
        (name = "generated.mjs", esModule = embed "generated.mjs")
      ],
      compatibilityDate = "2026-12-01",
      globalOutbound = "fixture-outbound",
      bindings = [(name = "FIXTURE", service = "fixture-outbound")]
    )),
    (name = "fixture-outbound", worker = (
      modules = [(name = "runtime-fixture.mjs", esModule = embed "runtime-fixture.mjs")],
      compatibilityDate = "2026-12-01",
      globalOutbound = "network-denied"
    )),
    (name = "network-denied", network = (allow = []))
  ]
);
