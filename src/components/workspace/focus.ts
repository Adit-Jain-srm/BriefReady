export function focusWorkspace() {
  document.getElementById("workspace-content")?.focus({ preventScroll: true });
  window.scrollTo({ top: 0, behavior: "instant" });
}
