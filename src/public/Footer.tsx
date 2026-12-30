/** Site footer for the public pages. Every link goes somewhere real. */
import { Link } from "react-router-dom";
import { Brand } from "../design/ui";
import { SOURCE } from "../data/source";
import { Peaks } from "./Peaks";

const columns: [string, [string, string][]][] = [
  ["Product", [["Features", "/features"], ["Try the sample", "/demo"], ["Create account", "/signup"], ["Sign in", "/signin"]]],
  ["Company", [["About", "/about"], ["Contact", "/contact"]]],
  ["Legal", [["Privacy", "/privacy"], ["Terms", "/terms"]]],
];

export function Footer() {
  return (
    <footer className="site-foot on-dark">
      <div className="wrap foot-text">
        <div className="foot-main">
          <div className="foot-brand">
            <Brand />
            <p>Clear money tools for people who earn and spend in more than one currency.</p>
          </div>
          {columns.map(([title, links]) => (
            <nav key={title} aria-label={title}>
              <h2>{title}</h2>
              <ul>{links.map(([label, to]) => <li key={to}><Link to={to}>{label}</Link></li>)}</ul>
            </nav>
          ))}
        </div>
        <div className="foot-base">
          <p>© {new Date().getFullYear()} SpendWise. Not financial advice.</p>
          <p>Rates by <a href="https://www.exchangerate-api.com" target="_blank" rel="noopener">{SOURCE}</a></p>
          <button type="button" onClick={() => scrollTo({ top: 0 })}>Back to top ↑</button>
        </div>
      </div>
      <div className="foot-stage" aria-hidden="true">
        <Peaks />
        <svg className="foot-word" viewBox="0 0 1000 262" focusable="false">
          <defs>
            <linearGradient id="word-face" gradientUnits="userSpaceOnUse" x1="0" y1="20" x2="0" y2="214">
              <stop offset=".35" stopColor="#fffdfb" />
              <stop offset="1" stopColor="#ffc9a0" />
            </linearGradient>
            {/* In the mirrored copy's own coordinates: clear at the letter tops, strongest at the baseline. */}
            <linearGradient id="word-mirror" gradientUnits="userSpaceOnUse" x1="0" y1="74" x2="0" y2="172">
              <stop offset="0" stopColor="#ffb27a" stopOpacity="0" />
              <stop offset=".9" stopColor="#ffd9bd" stopOpacity=".5" />
              <stop offset="1" stopColor="#ffd9bd" stopOpacity="0" />
            </linearGradient>
          </defs>
          <text className="foot-mirror" x="0" y="164" textLength="1000" lengthAdjust="spacingAndGlyphs" transform="translate(0 334) scale(1 -1)">SpendWise</text>
          <text className="foot-face" x="0" y="164" textLength="1000" lengthAdjust="spacingAndGlyphs">SpendWise</text>
        </svg>
      </div>
    </footer>
  );
}
