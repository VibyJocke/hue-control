(() => {
  const params = new URLSearchParams(window.location.search);
  const hasConnectionParams = Boolean(params.get("hueIp")?.trim() && params.get("username")?.trim());
  const bridgeInput = document.querySelector("#bridge-input");
  const usernameInput = document.querySelector("#username-input");
  const connectionForm = document.querySelector("#connection-form");
  const settingsPanel = document.querySelector("#settings-panel");
  const dashboard = document.querySelector("#dashboard");
  const lightsGrid = document.querySelector("#lights-grid");
  const scenesGrid = document.querySelector("#scenes-grid");
  const scenesSection = document.querySelector("#scenes-section");
  const appError = document.querySelector("#app-error");
  const status = document.querySelector("#connection-status");
  const statusLabel = document.querySelector("#status-label");
  const toast = document.querySelector("#toast");
  const lightCount = document.querySelector("#light-count");
  const emptyLights = document.querySelector("#empty-lights");
  const refreshButton = document.querySelector("#refresh-button");

  let bridge = null;
  let lights = {};
  let scenes = {};
  let toastTimer;

  bridgeInput.value = params.get("hueIp") || "";
  usernameInput.value = params.get("username") || "";

  function setStatus(value, label) {
    status.className = `connection-status ${value}`;
    statusLabel.textContent = label;
  }

  function showError(message) {
    appError.textContent = message;
    appError.hidden = false;
  }

  function clearError() {
    appError.textContent = "";
    appError.hidden = true;
  }

  function showToast(message, isError = false) {
    window.clearTimeout(toastTimer);
    toast.textContent = message;
    toast.className = `toast show${isError ? " error" : ""}`;
    toastTimer = window.setTimeout(() => {
      toast.className = "toast";
    }, 2800);
  }

  function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>"']/g, (character) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    })[character]);
  }

  function makeBridgeUrl(address, username, endpoint) {
    let base;
    try {
      base = new URL(address.includes("://") ? address : `http://${address}`);
    } catch {
      throw new Error("Enter a valid Hue Bridge IP address or URL.");
    }
    if (base.protocol !== "http:" && base.protocol !== "https:") {
      throw new Error("The bridge address must use HTTP or HTTPS.");
    }
    base.pathname = `/api/${encodeURIComponent(username)}${endpoint}`;
    base.search = "";
    base.hash = "";
    return base.toString();
  }

  function getBridgeEndpoint(endpoint) {
    return makeBridgeUrl(bridge.address, bridge.username, endpoint);
  }

  async function bridgeRequest(endpoint, options = {}) {
    let response;
    try {
      response = await fetch(getBridgeEndpoint(endpoint), {
        cache: "no-store",
        ...options,
        headers: {
          Accept: "application/json",
          ...(options.body ? { "Content-Type": "application/json" } : {}),
          ...options.headers,
        },
      });
    } catch (error) {
      if (error instanceof TypeError) {
        throw new Error("Could not reach the bridge. Check that the address is correct, both devices are on the same network, and your browser can access the Hue Bridge.");
      }
      throw error;
    }

    let data;
    try {
      data = await response.json();
    } catch {
      throw new Error(`The bridge returned an unreadable response (HTTP ${response.status}).`);
    }
    const bridgeError = Array.isArray(data) && data.find((item) => item?.error)?.error;
    if (bridgeError) {
      throw new Error(bridgeError.description || "The Hue Bridge rejected the request.");
    }
    if (!response.ok) {
      throw new Error(`The bridge returned HTTP ${response.status}.`);
    }
    return data;
  }

  function bulbIcon() {
    return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 21h6v-1H9v1Zm3-20a7 7 0 0 0-4.2 12.6c.8.6 1.2 1.2 1.2 2.4h6c0-1.2.4-1.8 1.2-2.4A7 7 0 0 0 12 1Zm2.7 11c-1 .8-1.5 1.7-1.6 3h-2.2c-.1-1.3-.6-2.2-1.6-3a5 5 0 1 1 5.4 0Z"/></svg>';
  }

  function supportsColor(light) {
    return /color light|extended color/i.test(light.type || "");
  }

  function renderLights() {
    const entries = Object.entries(lights);
    lightCount.textContent = String(entries.length);
    emptyLights.hidden = entries.length !== 0;
    lightsGrid.innerHTML = entries.map(([id, light]) => {
      const state = light.state || {};
      const isOn = Boolean(state.on);
      const reachable = state.reachable !== false;
      const brightness = Math.max(1, Math.min(254, Number(state.bri) || 127));
      const hue = Math.max(0, Math.min(65535, Number(state.hue) || 0));
      const saturation = Math.max(0, Math.min(254, Number(state.sat) || 200));
      const colorControls = supportsColor(light) ? `
        <div class="color-control">
          <label class="control-label" for="hue-${escapeHtml(id)}"><span>Color</span><span class="control-value">${Math.round(hue / 65535 * 360)}°</span></label>
          <input id="hue-${escapeHtml(id)}" class="color-range" data-control="hue" data-id="${escapeHtml(id)}" type="range" min="0" max="65535" value="${hue}" aria-label="Color hue for ${escapeHtml(light.name)}">
        </div>
        <div class="color-control">
          <label class="control-label" for="sat-${escapeHtml(id)}"><span>Saturation</span><span class="control-value">${Math.round(saturation / 254 * 100)}%</span></label>
          <input id="sat-${escapeHtml(id)}" data-control="sat" data-id="${escapeHtml(id)}" type="range" min="0" max="254" value="${saturation}" aria-label="Color saturation for ${escapeHtml(light.name)}">
        </div>` : "";
      return `
        <article class="light-card${isOn ? " is-on" : ""}${reachable ? "" : " is-unreachable"}" data-light-card="${escapeHtml(id)}">
          <div class="light-topline">
            <div class="light-ident">
              <span class="bulb-icon">${bulbIcon()}</span>
              <div class="light-meta">
                <h3 class="light-name" title="${escapeHtml(light.name)}">${escapeHtml(light.name || `Light ${id}`)}</h3>
                <p class="light-product" title="${escapeHtml(light.productname || light.type || "Hue light")}">${escapeHtml(light.productname || light.type || "Hue light")}</p>
              </div>
            </div>
            <button class="switch" type="button" role="switch" aria-checked="${isOn}" aria-label="${isOn ? "Turn off" : "Turn on"} ${escapeHtml(light.name)}" data-action="toggle" data-id="${escapeHtml(id)}" ${reachable ? "" : "disabled"}></button>
          </div>
          <div class="light-control">
            <label class="control-label" for="bri-${escapeHtml(id)}"><span>Brightness</span><span class="control-value">${Math.round(brightness / 254 * 100)}%</span></label>
            <input id="bri-${escapeHtml(id)}" data-control="bri" data-id="${escapeHtml(id)}" type="range" min="1" max="254" value="${brightness}" aria-label="Brightness for ${escapeHtml(light.name)}" ${reachable ? "" : "disabled"}>
          </div>
          ${colorControls}
          <div class="light-divider"></div>
          <div class="light-foot"><span class="state-text"><span class="mini-dot"></span>${reachable ? (isOn ? "On" : "Off") : "Unreachable"}</span><span>${escapeHtml(light.type || "Light")}</span></div>
        </article>`;
    }).join("");
  }

  function renderScenes() {
    const entries = Object.entries(scenes);
    scenesSection.hidden = entries.length === 0;
    scenesGrid.innerHTML = entries.map(([id, scene]) => `
      <div class="scene-card">
        <span class="scene-name" title="${escapeHtml(scene.name)}">${escapeHtml(scene.name || "Untitled scene")}</span>
        <button class="scene-apply" type="button" data-action="scene" data-id="${escapeHtml(id)}" aria-label="Activate ${escapeHtml(scene.name || "scene")}" title="Activate scene">↗</button>
      </div>`).join("");
  }

  async function loadDashboard() {
    clearError();
    setStatus("connecting", "Connecting…");
    try {
      const [nextLights, nextScenes] = await Promise.all([
        bridgeRequest("/lights"),
        bridgeRequest("/scenes"),
      ]);
      if (!nextLights || typeof nextLights !== "object" || Array.isArray(nextLights)) {
        throw new Error("The bridge returned an invalid lights list.");
      }
      lights = nextLights;
      scenes = nextScenes && typeof nextScenes === "object" && !Array.isArray(nextScenes) ? nextScenes : {};
      renderLights();
      renderScenes();
      settingsPanel.hidden = true;
      dashboard.hidden = false;
      setStatus("connected", "Bridge connected");
    } catch (error) {
      setStatus("", "Connection failed");
      showError(`${error.message} If the bridge reports an authentication error, check the API username and create a Hue API user with the bridge's link button.`);
      settingsPanel.hidden = false;
      dashboard.hidden = true;
    }
  }

  async function updateLight(id, values, successMessage) {
    try {
      await bridgeRequest(`/lights/${encodeURIComponent(id)}/state`, {
        method: "PUT",
        body: JSON.stringify(values),
      });
      if (Object.hasOwn(lights, id)) {
        lights[id].state = { ...lights[id].state, ...values };
      }
      renderLights();
      if (successMessage) showToast(successMessage);
    } catch (error) {
      showToast(error.message, true);
      await loadDashboard();
    }
  }

  connectionForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const address = bridgeInput.value.trim();
    const username = usernameInput.value.trim();
    if (!address || !username) {
      showError("Enter both the Hue Bridge address and API username.");
      return;
    }
    try {
      makeBridgeUrl(address, username, "/lights");
    } catch (error) {
      showError(error.message);
      return;
    }
    bridge = { address, username };
    void loadDashboard();
  });

  document.querySelector("#settings-toggle").addEventListener("click", () => {
    settingsPanel.hidden = !settingsPanel.hidden;
    if (!settingsPanel.hidden) bridgeInput.focus();
  });

  refreshButton.addEventListener("click", () => {
    if (bridge) void loadDashboard();
  });

  lightsGrid.addEventListener("click", (event) => {
    const button = event.target.closest('[data-action="toggle"]');
    if (!button || button.disabled) return;
    const id = button.dataset.id;
    const isOn = button.getAttribute("aria-checked") === "true";
    button.disabled = true;
    void updateLight(id, { on: !isOn }, `${lights[id]?.name || "Light"} turned ${isOn ? "off" : "on"}.`);
  });

  lightsGrid.addEventListener("input", (event) => {
    const input = event.target.closest("[data-control]");
    if (!input) return;
    const valueLabel = input.closest(".light-control, .color-control")?.querySelector(".control-value");
    if (!valueLabel) return;
    if (input.dataset.control === "bri") valueLabel.textContent = `${Math.round(Number(input.value) / 254 * 100)}%`;
    if (input.dataset.control === "hue") valueLabel.textContent = `${Math.round(Number(input.value) / 65535 * 360)}°`;
    if (input.dataset.control === "sat") valueLabel.textContent = `${Math.round(Number(input.value) / 254 * 100)}%`;
  });

  lightsGrid.addEventListener("change", (event) => {
    const input = event.target.closest("[data-control]");
    if (!input) return;
    const id = input.dataset.id;
    const control = input.dataset.control;
    const value = Number(input.value);
    const values = control === "bri" ? { bri: value } : { [control]: value };
    void updateLight(id, values);
  });

  scenesGrid.addEventListener("click", async (event) => {
    const button = event.target.closest('[data-action="scene"]');
    if (!button || button.disabled) return;
    const scene = scenes[button.dataset.id];
    if (!scene?.group) {
      showToast("This scene does not have a Hue group assigned.", true);
      return;
    }
    button.disabled = true;
    try {
      await bridgeRequest(`/groups/${encodeURIComponent(scene.group)}/action`, {
        method: "PUT",
        body: JSON.stringify({ scene: button.dataset.id }),
      });
      showToast(`Scene “${scene.name || "Untitled scene"}” activated.`);
      window.setTimeout(() => void loadDashboard(), 700);
    } catch (error) {
      showToast(error.message, true);
      button.disabled = false;
    }
  });

  if (params.get("hueIp") && params.get("username")) {
    bridge = { address: params.get("hueIp").trim(), username: params.get("username").trim() };
    if (bridge.address && bridge.username) void loadDashboard();
  }

  let wasHidden = document.visibilityState === "hidden";
  let lastResumeReconnect = 0;
  function reconnectOnResume() {
    if (!hasConnectionParams || !bridge) return;
    const now = Date.now();
    if (now - lastResumeReconnect < 1000) return;
    lastResumeReconnect = now;
    void loadDashboard();
  }

  document.addEventListener("visibilitychange", () => {
    const isHidden = document.visibilityState === "hidden";
    if (wasHidden && !isHidden) reconnectOnResume();
    wasHidden = isHidden;
  });

  window.addEventListener("pageshow", (event) => {
    if (event.persisted) reconnectOnResume();
  });
})();
