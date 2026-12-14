using Workerd = import "/workerd/workerd.capnp";
const config :Workerd.Config = (
  services = [
    (name = "feedback", worker = (
      modules = [(name = "qa-test.mjs", esModule = embed "qa-test.mjs"),
                 (name = "worker.mjs", esModule = embed "worker.mjs")],
      compatibilityDate = "2026-10-29",
      globalOutbound = "mock"
    )),
    (name = "mock", worker = (
      modules = [(name = "qa-mock.mjs", esModule = embed "qa-mock.mjs")],
      compatibilityDate = "2026-10-29",
      globalOutbound = "network-denied"
    )),
    (name = "network-denied", network = (allow = []))
  ]
);
