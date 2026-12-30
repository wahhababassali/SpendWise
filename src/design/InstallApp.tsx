import { useInstall } from "../pwa";

export function InstallApp() {
  const install = useInstall();
  if (matchMedia("(display-mode: standalone)").matches) return null;
  return install ? (
    <button className="btn secondary" onClick={install}>Install app</button>
  ) : (
    <p className="muted small">To add SpendWise to your home screen, use your browser's menu. On iPhone, tap Share, then Add to Home Screen.</p>
  );
}
