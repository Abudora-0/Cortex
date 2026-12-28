// Passes messages between the Cortex page and the extension.
(() => {
  const toPage = (message) =>
    window.postMessage({ ...message, source: "cortex-extension" }, location.origin);

  window.addEventListener("message", (event) => {
    if (event.source !== window || event.origin !== location.origin) return;
    const message = event.data;
    if (message?.source !== "cortex-page") return;
    if (message.type === "ping") toPage({ type: "ready" });
    if (message.type === "connect") {
      chrome.runtime.sendMessage({ type: "connect", token: String(message.token) });
    }
  });

  chrome.runtime.onMessage.addListener(toPage);
  toPage({ type: "ready" });
})();
