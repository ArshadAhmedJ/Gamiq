/** Returns the Forge bridge inside Jira and the in-browser mock otherwise (or with ?mock=1). */
export function createBridge(loadMock) {
  const isMock = new URLSearchParams(location.search).has('mock') || typeof window.__bridge === 'undefined';
  let mock, forge;
  const getMock = () => (mock ||= loadMock());
  // The Forge bridge throws on import outside Jira, so it is only loaded when it is needed.
  const getForge = () => (forge ||= import('@forge/bridge'));

  async function invoke(name, payload) {
    if (isMock) return (await getMock()).invoke(name, payload);
    return (await getForge()).invoke(name, payload);
  }

  async function getContext() {
    if (isMock) return (await getMock()).getContext();
    return (await getForge()).view.getContext();
  }

  async function initTheme() {
    if (isMock) return (await getMock()).initTheme();
    await (await getForge()).view.theme.enable();
  }

  async function openLink(url) {
    if (isMock) { window.open(url, '_blank', 'noopener'); return; }
    await (await getForge()).router.open(url);
  }

  return { isMock, invoke, getContext, initTheme, openLink };
}
