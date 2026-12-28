// Runs on every LMS page but only acts inside the window opened by Cortex.
(async () => {
  const send = (message) => chrome.runtime.sendMessage(message);
  if (!(await send({ type: "job" }))?.active) return;

  const say = CortexEngine.banner();
  const step = (message) => {
    say(message);
    send({ type: "status", message });
  };

  try {
    const client = CortexEngine.createClient(location.origin);
    // Signing in reloads the page, which runs this script again.
    if (!(await client.uid())) {
      say("Sign in and tick \"I'm not a robot\". The sync starts by itself.");
      return;
    }
    const snapshot = await CortexEngine.collect(client, step);
    step("Saving to Cortex");
    const result = await send({ type: "snapshot", snapshot });
    if (result?.error) say(result.error);
  } catch (e) {
    say(e.message);
    send({ type: "failed", message: e.message });
  }
})();
