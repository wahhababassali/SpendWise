/** Features, About, Contact, Privacy and Terms. Every statement here describes what the code does. */
import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { Frame } from "./Public";
import hero from "../assets/hero-art.webp";
import spheres from "../assets/art-spheres.webp";
import bars from "../assets/art-bars.webp";
import goal from "../assets/art-goal.webp";
import shield from "../assets/art-shield.webp";

const contact = import.meta.env.VITE_CONTACT_EMAIL as string | undefined;

function Page({ title, lead, art, children }: { title: string; lead: string; art: string; children: ReactNode }) {
  return (
    <Frame heat>
      <div className="on-heat page-hero">
        <div className="wrap">
          <div>
            <h1>{title}</h1>
            <p>{lead}</p>
          </div>
          <img src={art} alt="" />
        </div>
      </div>
      {children}
    </Frame>
  );
}

function Block({ title, art, children }: { title: string; art?: string; children: ReactNode }) {
  return (
    <section className={`wrap info${art ? " with-art" : ""}`}>
      <div>
        <h2>{title}</h2>
        {children}
      </div>
      {art && <img src={art} alt="" loading="lazy" />}
    </section>
  );
}

const Tiles = ({ items }: { items: [string, string][] }) => (
  <ul className="tiles">
    {items.map(([name, text]) => (
      <li className="card" key={name}><h3>{name}</h3><p>{text}</p></li>
    ))}
  </ul>
);

const Faq = ({ items }: { items: [string, ReactNode][] }) => (
  <div className="faq">
    {items.map(([question, answer]) => (
      <details key={question}><summary>{question}</summary><p>{answer}</p></details>
    ))}
  </div>
);

const Start = () => (
  <section className="wrap info">
    <div className="actions">
      <Link className="btn" to="/signup">Create free account</Link>
      <Link className="btn secondary" to="/demo">Explore the sample</Link>
    </div>
  </section>
);

export function Features() {
  return (
    <Page title="Everything your money does, in one place." lead="Record it in the currency you paid. See it in the currency you think in." art={bars}>
      <Block title="Every day">
        <Tiles items={[
          ["Income and expenses", "Add an entry with an amount, account, category, date and note. Press N on a keyboard to start one."],
          ["Transfers", "Move money between your accounts. Across currencies you enter both amounts, exactly as they left and arrived."],
          ["Accounts", "Cash, bank and mobile money, each in its own currency. Balances are worked out from your entries."],
          ["Categories", "Start with a set of common ones, add your own, and archive those you stop using."],
          ["Search and filter", "Find entries by note, category or type."],
          ["Recurring entries", "Set rent, salary or subscriptions once. Each waits for you to confirm when it is due."],
          ["Undo", "Just added or deleted something by mistake? Undo it from the message that appears."],
        ]} />
      </Block>
      <Block title="Many currencies" art={hero}>
        <p>Each account keeps its own currency, including those with no decimals or three. A foreign entry stores the rate, its date and its source, so last month's figures do not move when rates do.</p>
        <p>With the rate service connected, today's entries pick up a rate that updates daily. For an older date you can type the rate you actually got. Without one, the entry shows as rate pending and stays out of converted totals.</p>
      </Block>
      <Block title="Seeing where it goes" art={spheres}>
        <p>The expense view draws each category as a bubble sized by what you spent, with the biggest in gold. Analytics compares a period with the one before, and the dashboard shows six months side by side.</p>
      </Block>
      <Block title="Planning ahead" art={goal}>
        <p>Set a monthly limit for one category or for all spending. SpendWise flags a budget at 80% and again when you pass it.</p>
        <p>Savings goals earmark money already in an account. Add a target date and you will see roughly how much to set aside each month.</p>
      </Block>
      <Block title="Taking it with you">
        <Tiles items={[
          ["Transfer costs", "See roughly what you lose moving money between currencies, and which route is cheapest. An estimate against the market rate."],
          ["Smart insights", "A month-end estimate, unusual expenses and repeat payments, worked out on your device. Ask the AI about any of them if you choose."],
          ["Weekly summary", "See what you spent this week, how it compares with last week, and what is due next."],
          ["CSV import", "Bring in past income and expenses from a file. You check a preview first, and repeats are skipped."],
          ["Reports and CSV", "Pick a date range and export your entries with original amounts, converted values and rates."],
          ["Advice", "Tips worked out on your device, plus optional AI suggestions from a monthly summary you approve first."],
          ["Notifications", "Budget warnings, missing rates and reached goals appear inside the app. No emails or push messages."],
          ["On your phone", "Install it to your home screen. It opens without a connection, and light and dark themes are built in."],
        ]} />
      </Block>
      <Start />
    </Page>
  );
}

export function About() {
  return (
    <Page title="Money in more than one currency, without the guesswork." lead="SpendWise is a free personal finance app for people who earn, save or spend in several currencies." art={hero}>
      <Block title="Why it exists" art={spheres}>
        <p>You might be paid in dollars, buy food in cedis and send money home in something else. Adding those up by hand means hunting for rates and wondering which one you used last time.</p>
        <p>SpendWise keeps what you actually paid, shows the converted value beside it, and says which rate it used.</p>
      </Block>
      <Block title="What we hold to">
        <Tiles items={[
          ["Originals stay original", "A dollar payment is stored as dollars. Conversion never overwrites it."],
          ["No invented rates", "When a rate is missing, the app says so. It never assumes one unit equals another."],
          ["Exact arithmetic", "Money is stored as whole minor units, such as pesewas or cents, so rounding errors do not creep in."],
          ["Transfers are not spending", "Moving money between your own accounts never counts as income or expense."],
          ["Your records only", "Database rules limit each signed-in person to their own records."],
          ["No bank logins", "You enter transactions yourself. There is nowhere to type a bank password or card number."],
        ]} />
      </Block>
      <Block title="What SpendWise is not" art={shield}>
        <p>It is not a bank, a wallet or a payment service, and it cannot move real money. Its tips and AI suggestions are general budgeting help, not professional financial advice. Converted totals are estimates from published rates, which may differ from what your bank charges.</p>
        <p>It does not connect to your bank, so it only knows what you record.</p>
      </Block>
      <Start />
    </Page>
  );
}

export function Contact() {
  return (
    <Page title="Questions and help." lead="Answers to common questions, and where to write if yours is not here." art={shield}>
      <Block title="Get in touch">
        {contact
          ? <p>Email <a href={`mailto:${contact}`}>{contact}</a>. Never send passwords or card numbers.</p>
          : <p>A contact address has not been set up yet.</p>}
      </Block>
      <Block title="Common questions">
        <Faq items={[
          ["Why does an entry say rate pending?", "There is no exchange rate saved for it. Open the entry and type the rate, and it will join your totals."],
          ["Why did my total leave out an account?", "No current rate is available for that account's currency. The account still shows its own balance."],
          ["Can I change my base currency?", "Yes, in Settings. Original amounts stay as they are. Entries converted to the old currency need a rate again, and budgets need to be entered again."],
          ["Why can't I archive an account?", "It still has money in it. Bring the balance to zero first."],
          ["Does it work offline?", "The app opens, and records already on screen can be read. Changes are refused until you are back online, so nothing is lost quietly."],
          ["I forgot my password.", <>Use the <Link to="/reset-password">password reset page</Link>. If you sign in with Google or GitHub, there is no SpendWise password to reset.</>],
          ["Can I get my data out?", "Yes. Reports exports your transactions as a CSV file for any date range."],
          ["Can I delete my account?", "Yes. Go to Settings, then Delete account. It erases your records and login for good, so export anything you want first."],
        ]} />
      </Block>
    </Page>
  );
}

function Legal({ title, lead, sections }: { title: string; lead: string; sections: [string, ReactNode][] }) {
  return (
    <Page title={title} lead={lead} art={shield}>
      <section className="wrap info">
        <p className="notice"><strong>Draft, not yet in force.</strong> It describes how the app is built. The operator's legal name, country and contact details are still missing, and it needs legal review before real users sign up.</p>
      </section>
      {sections.map(([heading, body]) => <Block key={heading} title={heading}>{body}</Block>)}
    </Page>
  );
}

export const Privacy = () => (
  <Legal title="Privacy policy" lead="What SpendWise stores, where it goes and what you can do about it." sections={[
    ["What we store", <><p>Your email address and sign-in details, handled by Firebase Authentication. If you use Google or GitHub, that service shares your name, email address and profile picture with Firebase. SpendWise's own database does not hold your password.</p><p>The records you create: base currency, accounts, categories, transactions and their notes, budgets, savings goals and recurring entries.</p></>],
    ["What we do not collect", <p>No bank logins, card numbers or access to your bank. The app contains no advertising or analytics trackers.</p>],
    ["Services involved", <p>Google Firebase stores accounts and records. Cloudflare runs the exchange-rate service, which checks your sign-in and receives the currency code being looked up. That code, not your records, is passed to ExchangeRate-API. Vercel serves the website. Each provider may keep technical logs, such as IP addresses, under its own policy.</p>],
    ["AI advice", <p>Nothing is sent unless you tick the box and ask. The request then holds your question, this month's income and spending totals, category names with their amounts, and budget figures. It leaves out notes, account names and balances. It goes through our Cloudflare service to a model on Cloudflare Workers AI. SpendWise does not store the question or the answer.</p>],
    ["On your device", <p>Your theme choice, your sign-in session and a copy of the app's own files. Financial records are held in memory and are not saved on the device by SpendWise. A CSV file you export is yours to look after.</p>],
    ["Your choices", <p>You can view, correct and delete transactions, budgets and goals, and export your transactions. Accounts and categories can be archived. You can delete your whole account in Settings, which erases your records and login. Providers may keep their technical logs and backups for a time under their own policies.</p>],
  ]} />
);

export const Terms = () => (
  <Legal title="Terms of service" lead="The ground rules for using SpendWise." sections={[
    ["The service", <p>SpendWise is a free tool for recording and reviewing your own finances. It does not hold, send or receive money.</p>],
    ["Your account", <p>Give an email address you control, keep your password private and use the service only for records you are entitled to keep. Do not try to reach other people's data or disrupt the service.</p>],
    ["Accuracy", <p>Totals depend on what you enter and on published exchange rates, which can be late, missing or different from your bank's. Check important figures against your own statements. Nothing here is financial, tax or legal advice.</p>],
    ["Availability", <p>The service may change, pause or end, and no particular uptime is promised. Export your records if you need to keep them.</p>],
    ["Changes to these terms", <p>If the terms change, the new version will be posted on this page.</p>],
  ]} />
);
