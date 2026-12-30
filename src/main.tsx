import { Weekly } from "./features/Weekly";
import { Fees } from "./features/Fees";
import { ImportPage } from "./features/Import";
import { RecurringPage } from "./features/Recurring";
import { SignedOut } from "./public/AuthShell";
import { lazy, StrictMode, Suspense, useEffect } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, HashRouter, Route, Routes, useLocation } from "react-router-dom";
import "./design/styles.css";
import { SampleLedger } from "./data/sample";
import { AppShell } from "./shell/AppShell";
import { Dashboard } from "./features/Dashboard";
import { Accounts, Categories, Settings, Transactions } from "./features/Pages";
import { Expenses } from "./features/Expenses";
import { Advice } from "./features/Advice";
import { Budgets } from "./features/Budgets";
import { Goals } from "./features/Goals";
import { Analytics } from "./features/Analytics";
import { Reports } from "./features/Reports";
import { Notifications } from "./features/Notifications";
import { Draft, Landing } from "./public/Public";
import { ErrorBoundary } from "./design/ErrorBoundary";
import { registerApp } from "./pwa";

// The single-file preview has no server, so it routes with the URL hash.
const Router = import.meta.env.MODE === "preview" ? HashRouter : BrowserRouter;

function ScrollTop() {
  const { pathname } = useLocation();
  useEffect(() => { scrollTo(0, 0); }, [pathname]);
  return null;
}

const Account = lazy(() => import("./account"));
const Features = lazy(() => import("./public/Info").then((m) => ({ default: m.Features })));
const About = lazy(() => import("./public/Info").then((m) => ({ default: m.About })));
const Contact = lazy(() => import("./public/Info").then((m) => ({ default: m.Contact })));
const Privacy = lazy(() => import("./public/Info").then((m) => ({ default: m.Privacy })));
const Terms = lazy(() => import("./public/Info").then((m) => ({ default: m.Terms })));

const appPages = [
  <Route key="home" index element={<Dashboard />} />,
  <Route key="tx" path="transactions" element={<Transactions />} />,
  <Route key="accounts" path="accounts" element={<Accounts />} />,
  <Route key="categories" path="categories" element={<Categories />} />,
  <Route key="settings" path="settings" element={<Settings />} />,
  <Route key="expenses" path="expenses" element={<Expenses />} />,
  <Route key="advice" path="advice" element={<Advice />} />,
  <Route key="recurring" path="recurring" element={<RecurringPage />} />,
  <Route key="import" path="import" element={<ImportPage />} />,
  <Route key="fees" path="fees" element={<Fees />} />,
  <Route key="weekly" path="weekly" element={<Weekly />} />,
  <Route key="budgets" path="budgets" element={<Budgets />} />,
  <Route key="goals" path="goals" element={<Goals />} />,
  <Route key="analytics" path="analytics" element={<Analytics />} />,
  <Route key="reports" path="reports" element={<Reports />} />,
  <Route key="notifications" path="notifications" element={<Notifications />} />,
];

registerApp();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Router>
      <ScrollTop />
      <ErrorBoundary>
      <Suspense fallback={<p className="auth" role="status">Loading…</p>}>
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/signup" element={<Account page="signup" />} />
          <Route path="/signin" element={<Account page="signin" />} />
          <Route path="/reset-password" element={<Account page="reset" />} />
          <Route path="/delete-account" element={<Account page="delete" />} />
          <Route path="/signed-out" element={<SignedOut />} />
          <Route path="/features" element={<Features />} />
          <Route path="/about" element={<About />} />
          <Route path="/contact" element={<Contact />} />
          <Route path="/privacy" element={<Privacy />} />
          <Route path="/terms" element={<Terms />} />
          <Route path="/demo" element={<SampleLedger><AppShell /></SampleLedger>}>{appPages}</Route>
          <Route path="/app" element={<Account page="app" />}>{appPages}</Route>
          <Route path="*" element={<Draft title="Page not found">The address does not match a SpendWise page.</Draft>} />
        </Routes>
      </Suspense>
      </ErrorBoundary>
    </Router>
  </StrictMode>,
);
