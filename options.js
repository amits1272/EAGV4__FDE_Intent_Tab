const apiKeyEl = document.getElementById("apiKey");
const modelEl = document.getElementById("model");
const msg = document.getElementById("msg");

chrome.storage.local.get(["apiKey", "model"]).then(({ apiKey, model }) => {
  apiKeyEl.value = apiKey || "";
  modelEl.value = model || "";
});

document.getElementById("save").addEventListener("click", async () => {
  await chrome.storage.local.set({
    apiKey: apiKeyEl.value.trim(),
    model: modelEl.value.trim() || "gemini-3.5-flash-lite",
  });
  msg.textContent = " Saved.";
  setTimeout(() => (msg.textContent = ""), 1500);
});
