// Node 26 defines a storage getter even without a backing file. Use the test DOM's origin instead.
if (globalThis.jsdom) {
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: globalThis.jsdom.window.localStorage,
  });
}
