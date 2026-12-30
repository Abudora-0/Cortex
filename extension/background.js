// Opens the LMS window, takes the data read there and sends it to Cortex.
const LMS = "https://lms.uet.edu.pk";
// Where LMS data may be sent. Add your own address here if you self-host.
const APPS = ["https://cortexlms.vercel.app", "http://localhost:3001"];

// The service worker can be stopped at any time, so the running job is stored.
const getJob = async () => (await chrome.storage.session.get("job")).job ?? null;
const setJob = (job) => chrome.storage.session.set({ job });
const clearJob = () => chrome.storage.session.remove("job");

function tell(job, message) {
  // The Cortex tab may have been closed in the meantime.
  chrome.tabs.sendMessage(job.cortexTabId, message).catch(() => {});
}

async function connect(token, sender) {
  const app = new URL(sender.url).origin;
  if (!APPS.includes(app)) return;

  const previous = await getJob();
  if (previous) {
    await clearJob();
    await chrome.windows.remove(previous.windowId).catch(() => {});
  }
  const popup = await chrome.windows.create({
    url: `${LMS}/web/login`,
    type: "popup",
    width: 480,
    height: 720,
  });
  const job = {
    token,
    app,
    cortexTabId: sender.tab.id,
    tabId: popup.tabs[0].id,
    windowId: popup.id,
  };
  await setJob(job);
  tell(job, { type: "status", message: "Sign in to the LMS in the small window." });
}

async function save(job, snapshot) {
  const res = await fetch(`${job.app}/api/lms/ingest`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ token: job.token, snapshot }),
  });
  const out = await res.json().catch(() => null);
  if (!out?.ok) throw new Error(out?.error ?? `Cortex replied with HTTP ${res.status}.`);
  return out.message;
}

async function handle(message, sender) {
  if (message.type === "connect") return connect(message.token, sender);

  // Everything else must come from the LMS window this extension opened.
  const job = await getJob();
  if (!job || sender.tab?.id !== job.tabId || !sender.url?.startsWith(`${LMS}/`)) return null;

  if (message.type === "job") return { active: true };
  if (message.type === "status") tell(job, { type: "status", message: message.message });
  if (message.type === "failed") tell(job, { type: "error", message: message.message });
  if (message.type === "snapshot") {
    try {
      const result = await save(job, message.snapshot);
      await clearJob();
      tell(job, { type: "done", message: result });
      await chrome.windows.remove(job.windowId);
    } catch (e) {
      tell(job, { type: "error", message: e.message });
      return { error: e.message };
    }
  }
  return null;
}

chrome.runtime.onMessage.addListener((message, sender, reply) => {
  handle(message, sender).then(reply, (e) => reply({ error: e.message }));
  return true;
});

chrome.windows.onRemoved.addListener(async (windowId) => {
  const job = await getJob();
  if (job?.windowId !== windowId) return;
  await clearJob();
  tell(job, { type: "error", message: "The LMS window was closed before the sync finished." });
});

chrome.action.onClicked.addListener(() => chrome.tabs.create({ url: APPS[0] }));
