import { readFile } from "node:fs/promises";
import { JSDOM } from "jsdom";

function assert(condition: unknown, message: string) {
  if (!condition) throw new Error(`FAILED: ${message}`);
  console.log(`  ✓ ${message}`);
}

async function runWidgetTests() {
  console.log("\nGuideKit widget UI tests");
  const bundle = await readFile(new URL("../dist/guidekit-sdk.iife.js", import.meta.url), "utf8");
  const dom = new JSDOM("<!doctype html><html><body></body></html>", {
    url: "http://localhost:3000/demo",
    runScripts: "dangerously",
    pretendToBeVisual: true,
  });

  dom.window.eval(bundle);

  let soundStarts = 0;
  class FakeAudioContext {
    state = "running";
    currentTime = 0;
    destination = {};
    createOscillator() {
      return {
        type: "sine",
        frequency: { setValueAtTime() {}, exponentialRampToValueAtTime() {} },
        connect() {},
        disconnect() {},
        start() {
          soundStarts += 1;
        },
        stop() {},
        addEventListener(_name: string, callback: () => void) {
          callback();
        },
      };
    }
    createGain() {
      return {
        gain: { setValueAtTime() {}, exponentialRampToValueAtTime() {} },
        connect() {},
        disconnect() {},
      };
    }
    resume() {
      return Promise.resolve();
    }
    close() {
      return Promise.resolve();
    }
  }
  (dom.window as any).AudioContext = FakeAudioContext;

  const widget = dom.window.document.createElement("guidekit-widget") as HTMLElement & {
    open: () => void;
    close: () => void;
    setActiveTourProgress: (title: string | null) => void;
    setOptions: (options: Record<string, unknown>) => void;
  };
  dom.window.document.body.appendChild(widget);

  const root = widget.shadowRoot;
  assert(root, "widget renders inside Shadow DOM");
  assert(root?.querySelector('#gk-launcher[aria-label="Ask Guide"]'), "launcher exposes the concise default label");
  assert(root?.querySelector("#gk-launcher svg"), "launcher uses a chatbot glyph instead of a search glyph");
  assert(root?.querySelector(".mascot-body")?.getAttribute("src")?.startsWith("data:image/webp;base64,"), "launcher embeds lightweight WebP mascot body behind button");
  assert(root?.querySelector(".mascot-paws")?.getAttribute("src")?.startsWith("data:image/webp;base64,"), "launcher overlays hugging mascot paws over button rim");
  assert(root?.querySelector(".gk-root")?.classList.contains("justify-center"), "launcher defaults to bottom-center alignment");

  widget.open();
  assert(root?.querySelector('[role="dialog"]'), "launcher opens an accessible guide dialog");
  assert(root?.querySelector(".chat-panel")?.classList.contains("gk-panel-opening"), "dialog uses the smooth opening transition");
  assert(root?.querySelector('input[type="text"][enterkeyhint="send"]'), "dialog exposes a message composer");
  assert(root?.querySelector('button[aria-label="Send message"]'), "composer exposes a named send action");
  assert(root?.querySelector('button[aria-label="Minimize assistant"]'), "header exposes an explicit minimize control");
  assert(root?.querySelectorAll(".icon-btn").length === 1, "default header keeps only the essential minimize control");
  (root?.querySelector('button[aria-label="Minimize assistant"]') as HTMLButtonElement | null)?.click();
  assert(!root?.querySelector('[role="dialog"]'), "minimize control collapses the assistant without removing its launcher");

  widget.open();
  widget.setActiveTourProgress("Book a ride");
  assert(root?.querySelector("#gk-stop-tour"), "active tours expose a visible stop action in the open assistant");
  (root?.querySelector("#gk-stop-tour") as HTMLButtonElement | null)?.click();
  assert(!root?.querySelector("#gk-stop-tour"), "stop action clears the active tour state");
  assert(root?.textContent?.includes("Tour stopped."), "stopping a tour confirms the outcome in the conversation");

  widget.setActiveTourProgress("Book a ride");
  widget.close();
  assert(root?.querySelector("#gk-stop-tour-compact"), "active tours keep a stop action available when minimized");
  (root?.querySelector("#gk-stop-tour-compact") as HTMLButtonElement | null)?.click();
  assert(!root?.querySelector("#gk-stop-tour-compact"), "minimized stop action also clears the active tour state");

  widget.setOptions({
    position: "bottom-right",
    panelWidth: 480,
    theme: { accent: "#38bdf8" },
  });
  assert(root?.querySelector(".gk-root")?.classList.contains("justify-end"), "position can be changed after mount");
  assert(widget.style.getPropertyValue("--gk-panel-width") === "480px", "panel width is exposed through a safe theme token");
  assert(widget.style.getPropertyValue("--gk-accent") === "#38bdf8", "accent color is customizable");

  widget.open();
  const input = root?.querySelector<HTMLInputElement>("#gk-input");
  input!.value = "How do I book?";
  input?.dispatchEvent(new dom.window.Event("input", { bubbles: true }));
  root?.querySelector("#gk-search-form")?.dispatchEvent(new dom.window.Event("submit", { bubbles: true, cancelable: true }));
  assert(soundStarts === 1, "sending a message plays one restrained audio cue");
  await Promise.resolve();
  await Promise.resolve();

  widget.setOptions({ soundEnabled: false });
  const silentInput = root?.querySelector<HTMLInputElement>("#gk-input");
  silentInput!.value = "Stay quiet";
  silentInput?.dispatchEvent(new dom.window.Event("input", { bubbles: true }));
  root?.querySelector("#gk-search-form")?.dispatchEvent(new dom.window.Event("submit", { bubbles: true, cancelable: true }));
  assert(soundStarts === 1, "audio feedback can be disabled through widget options");

  assert(!root?.querySelector("#gk-drag-handle"), "dragging is disabled until explicitly enabled");

  widget.setOptions({ draggable: true });
  const dragHandle = root?.querySelector<HTMLButtonElement>("#gk-drag-handle");
  const panelShell = root?.querySelector<HTMLElement>(".chat-panel-shell");
  assert(dragHandle && panelShell, "enabling draggable exposes a dedicated drag handle button");

  const pointerDown = new dom.window.Event("pointerdown", { bubbles: true, cancelable: true });
  Object.assign(pointerDown, { clientX: 400, clientY: 500, button: 0 });
  dragHandle?.dispatchEvent(pointerDown);
  assert(panelShell?.classList.contains("is-dragging"), "pointerdown activates dragging state");

  const pointerMove = new dom.window.Event("pointermove", { bubbles: true });
  Object.assign(pointerMove, { clientX: 520, clientY: 420 });
  dom.window.dispatchEvent(pointerMove);
  assert(panelShell?.style.transform === "translate3d(120px, -80px, 0)", "dragging moves the chat shell smoothly");

  dom.window.dispatchEvent(new dom.window.Event("pointerup", { bubbles: true }));
  assert(!panelShell?.classList.contains("is-dragging"), "pointerup ends dragging state");

  dragHandle?.dispatchEvent(new dom.window.KeyboardEvent("keydown", { key: "ArrowLeft", bubbles: true }));
  assert(panelShell?.style.transform === "translate3d(96px, -80px, 0)", "arrow keys nudge the chat window");

  dragHandle?.dispatchEvent(new dom.window.KeyboardEvent("keydown", { key: "Home", bubbles: true }));
  assert(panelShell?.style.transform === "translate3d(0px, 0px, 0)", "Home resets the chat window position");

  widget.close();
  widget.setOptions({ mascot: "cat", mascotSize: "lg", assistantName: "Cyber Cat" });
  assert(root?.querySelector(".mascot-body")?.getAttribute("src")?.startsWith("data:image/webp;base64,"), "mascot can switch to Cyber Cat");
  assert(root?.querySelector(".mascot-body")?.getAttribute("width") === "88", "mascotSize='lg' scales mascot to 88px");
  widget.open();
  assert(root?.querySelector(".header-mascot-avatar img"), "open chat header renders the selected mascot avatar");
  assert(root?.querySelector("header h2")?.textContent === "Cyber Cat", "assistantName overrides open chat header title");
  widget.setOptions({
    showSuggestions: true,
    suggestions: [{ label: "Custom Help", query: "How do I start?" }],
  });
  assert(root?.querySelectorAll(".chip").length === 1 && root?.querySelector(".chip")?.textContent === "Custom Help", "custom suggestion chips override default workflow chips");
  widget.setOptions({ showSuggestions: false });
  assert(root?.querySelectorAll(".chip").length === 0, "showSuggestions=false hides suggested prompt chips");
  widget.close();
  widget.setOptions({ mascot: "none" });
  assert(!root?.querySelector(".mascot-body") && !root?.querySelector(".mascot-paws"), "minimal mascot='none' mode hides mascot layers");

  console.log("✓ Widget UI tests passed");
}

runWidgetTests().catch((error) => {
  console.error(error);
  process.exit(1);
});
