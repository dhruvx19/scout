import { looksLikeSite } from "../lib/site-link";
import { ShopMemoryPanel } from "./ShopMemoryPanel";
import { Coach, coachSeen, type CoachStep } from "../lib/coach";
import { readMoveIntent } from "../lib/move-reel";
import { showLang } from "../landing/street-viz";

/** Arriving from "Make this reel": Scout says the one step left, and what happens after it. */
const SIGN_IN_STEPS: CoachStep[] = [
  { sel: ".signin-google", say: { en: "One tap with Google and you're in. Scout never sees your password. Then I'll ask about your shop and write the reel.", hi: "Google से एक टैप में अंदर। आपका पासवर्ड मैं कभी नहीं देखती। फिर मैं आपकी दुकान के बारे में पूछूँगी और रील लिखूँगी।" } },
];
import { createContext, useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Mark } from "../landing/Landing";
import { VoiceWelcome } from "./VoiceWelcome";
import { chirp } from "../lib/feel";
import { play } from "../lib/sound";
import { PasswordSignIn, type PasswordMode } from "./PasswordSignIn";
import { accountsApi, legacyProject, openWorkspace, selectionKey, selectWorkspace, type AccountSession, type AccountType, type WorkspaceSummary } from "../lib/accounts";
import { api } from "../lib/api";
import { blocksUntilProfileConfirmed, businessSetupHref, setupDestination } from "../lib/workflow";
import { isMapsLink, linksFromText } from "../lib/onboarding-intent";
import { MapsHelp, RolePicker, ScoutStage, type Gaze } from "./Onboarding";
import { ScoutLoader } from "./ScoutLoader";
import "../styles/workflow.css";

/** Set by "See a demo workspace" on the sign-in page; the demo is read-only and needs no account. */
const demoKey = "scout.demo";
export const inDemo = () => { try { return sessionStorage.getItem(demoKey) === "on"; } catch { return false; } };
/** Once this tab has seen a workspace's profile confirmed, later pages skip the extra round trip that checks it. */
const confirmedKey = "scout.confirmed";
const knownConfirmed = (projectId: string) => { try { return sessionStorage.getItem(confirmedKey) === projectId; } catch { return false; } };
const rememberConfirmed = (projectId: string) => { try { sessionStorage.setItem(confirmedKey, projectId); } catch { /* storage disabled */ } };
function setDemo(on: boolean) { try { if (on) sessionStorage.setItem(demoKey, "on"); else sessionStorage.removeItem(demoKey); } catch { /* storage disabled */ } }
const accountPage = "/app/account";
type SignedIn = Extract<AccountSession, { signedIn: true }>;
export const AccountControls = createContext<ReactNode>(null);

export function AppBrand({ className = "creative-brand" }: { className?: string }) {
  return <a href="/" className={className} aria-label="Scout home" onPointerEnter={(e) => chirp(e.currentTarget)}><Mark size={26} /> Scout</a>;
}

const roles = {
  business: { label: "Business", description: "Create campaigns for your own business.", title: "Set up your business" },
  freelancer: { label: "Marketer", description: "Create campaigns for a brand you work with.", title: "Set up the brand you market" },
  agency: { label: "Marketing agency", description: "Set up a workspace for a client.", title: "Set up a client business" },
} satisfies Record<AccountType, { label: string; description: string; title: string }>;
const roleChoices: AccountType[] = ["business", "freelancer", "agency"];

function remember(id: string) {
  try { sessionStorage.setItem(selectionKey, id); } catch { /* reopen the first workspace if storage is disabled */ }
}

function AccountScreen({ title, lede, controls, back, variant, aside, children }: {
  title: string; lede?: ReactNode; controls?: ReactNode; back?: string; variant?: "signin"; aside?: ReactNode; children: ReactNode;
}) {
  const panel = <section className="account-panel" aria-labelledby="account-heading">
    {back && <a className="account-back" href={back}><span aria-hidden="true">←</span> Choose a different role</a>}
    <h1 id="account-heading" aria-live={variant === "signin" ? "polite" : undefined}>{title}</h1>
    {lede && <p className="account-lede">{lede}</p>}
    {children}
  </section>;
  return <div className="account-screen">
    <header className="creative-header"><AppBrand /><div className="header-end">{controls}</div></header>
    <main className={`account-main ${variant === "signin" ? "account-main-signin" : ""} ${aside ? "account-main-onb" : ""}`}>
      {aside ? <div className="onb-grid">{aside}{panel}</div> : panel}
    </main>
  </div>;
}

/** Scout's bubble and gaze, shared by the stage and the form beside it. */
function useStage(initial: ReactNode) {
  const [stage, setStage] = useState<{ say: ReactNode; look: Gaze; listening?: boolean }>({ say: initial, look: undefined });
  const onLook = useCallback((say: ReactNode, look: Gaze, listening?: boolean) => setStage({ say, look, listening }), []);
  return [stage, onLook] as const;
}

function RoleScreen({ controls, setupQuery }: { controls: ReactNode; setupQuery: string }) {
  const [stage, onLook] = useStage(<>Hi, I’m <b>Scout</b>. I turn what you notice into reels that sell. Who are we making them for?</>);
  return <AccountScreen title="How will you use Scout?" lede="Pick one, or say it. You can add more workspaces later." controls={controls}
    aside={<ScoutStage say={stage.say} look={stage.look} listening={stage.listening} />}>
    <RolePicker choices={roleChoices} hrefFor={(type) => `${accountPage}/${type}${setupQuery}`} onLook={onLook} />
  </AccountScreen>;
}

function SetupScreen({ session, type, controls, back, footer }: {
  session: SignedIn; type: AccountType; controls: ReactNode; back?: string; footer?: ReactNode;
}) {
  const [stage, onLook] = useStage(type === "business"
    ? <>Paste your <b>website</b>, your <b>Google Maps</b> listing, or both. Maps brings your real customer reviews.</>
    : <>Give me the brand’s website or Google Maps listing. I’ll read it and draft a profile you can correct.</>);
  return <AccountScreen title={roles[type].title} lede="Scout reads the page and the listing, then drafts a profile you can correct." controls={controls} back={back}
    aside={<ScoutStage say={stage.say} look={stage.look} />}>
    <WorkspaceForm session={session} type={type} onLook={onLook} />
    {footer}
  </AccountScreen>;
}

/** A readable workspace name from a link: a Maps place name, or the site's host. */
function nameFromLink(url: URL) {
  const place = url.pathname.match(/\/maps\/place\/([^/]+)/)?.[1];
  if (place) {
    try { return decodeURIComponent(place.replace(/\+/g, " ")).slice(0, 100); } catch { /* fall back to the host */ }
  }
  return isMapsLink(url.href) ? "My business" : url.hostname.replace(/^www\./, "").slice(0, 100);
}

function readLink(raw: string): URL | null {
  const link = raw.trim();
  if (!link) return null;
  if (!looksLikeSite(link)) throw new Error();
  const source = new URL(link.includes("://") ? link : `https://${link}`);
  if (source.protocol !== "https:" || source.username || source.password || source.href.length > 500) throw new Error();
  return source;
}

const READING_LINES = {
  website: ["Opening your website…", "Reading what you sell and how you talk…", "Looking for your Google Maps listing…", "Collecting real customer reviews…", "Drafting your profile…"],
  maps: ["Opening your Google Maps listing…", "Reading your rating and reviews…", "Visiting the website on your listing…", "Picking out what customers say, word for word…", "Drafting your profile…"],
  both: ["Opening your website…", "Pinning your Google Maps listing…", "Collecting real customer reviews…", "Picking out what customers say, word for word…", "Drafting your profile…"],
} as const;

function savedProject() {
  try { return legacyProject(); } catch { return undefined; }
}

function WorkspaceForm({ session, type, onLook }: { session: SignedIn; type: AccountType; onLook: (say: ReactNode, look: Gaze) => void }) {
  const [legacy] = useState(savedProject);
  const [busy, setBusy] = useState(false);
  const [reading, setReading] = useState<keyof typeof READING_LINES>("website");
  const [language, setLanguage] = useState<WorkspaceSummary["language"]>("en-IN");
  const siteRef = useRef<HTMLInputElement>(null);
  const mapsRef = useRef<HTMLInputElement>(null);

  /** A Maps link pasted into the website box (or both pasted together) goes where it belongs. */
  function sortPasted(from: "site" | "maps", text: string) {
    const found = linksFromText(text);
    if (!found.website && !found.maps) return false;
    if (siteRef.current && found.website) siteRef.current.value = found.website;
    if (mapsRef.current && found.maps) mapsRef.current.value = found.maps;
    if (from === "site" && found.maps && !found.website && siteRef.current) siteRef.current.value = "";
    if (from === "maps" && found.website && !found.maps && mapsRef.current) mapsRef.current.value = "";
    onLook(found.maps ? <>Got your Google Maps listing. That’s where your reviews live.</> : <>Got the website. Add the Maps link too, if you have one.</>, found.maps ? "right" : "left");
    return true;
  }
  const [error, setError] = useState("");
  const request = useRef<{ body: string; id: string }>(undefined);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const data = new FormData(event.currentTarget);
    const previous = data.has("bring") ? legacy : undefined;
    let site: URL | null;
    let maps: URL | null;
    try {
      site = readLink(String(data.get("source") ?? ""));
      maps = readLink(String(data.get("maps") ?? ""));
    } catch {
      setError("That doesn’t look like a website or a Google Maps link. Paste the full link, e.g. https://yourshop.com.");
      return;
    }
    if (site && isMapsLink(site.href) && !maps) { maps = site; site = null; }
    if (maps && !isMapsLink(maps.href)) {
      setError("That second link isn’t a Google Maps link. Put the website in the first box.");
      return;
    }
    const source = site ?? maps;
    if (!source) {
      setError("Add your website or your Google Maps link. Both is best.");
      onLook(<>I need at least one link to start. Your Google Maps link is enough.</>, undefined);
      return;
    }
    const mapsLink = site && maps ? maps.href : undefined;
    const input = {
      accountType: type, legacyProject: previous,
      agencyName: type === "agency" ? session.agencyName ?? String(data.get("agency")) : undefined,
      // the owner's own words for the shop win; a link only names it when they left the box empty
      name: String(data.get("shopName") ?? "").trim().slice(0, 100) || nameFromLink(source),
      sourceLink: source.href,
      language,
      goal: "Find creative ideas and build a campaign for this business.",
    };
    const body = JSON.stringify(input);
    if (request.current?.body !== body) request.current = { body, id: crypto.randomUUID() };
    setReading(site && maps ? "both" : site ? "website" : "maps");
    setBusy(true);
    setError("");
    onLook(<>On it. Give me a few seconds…</>, "scan");
    play("whoosh", 0.6);
    try {
      const { projectId } = await accountsApi.create({ ...input, requestId: request.current.id });
      remember(projectId);
      openWorkspace({ ...input, projectId }, type);
      if (previous) {
        try { localStorage.removeItem("scout.project"); } catch { /* the server already owns the workspace */ }
      }
      try {
        const profile = await api.profile();
        if (!profile) await api.createProfile(input.sourceLink, mapsLink);
        if (profile?.confirmed) {
          location.assign(setupDestination());
          return;
        }
      } catch {
        const next = new URL(businessSetupHref(), location.origin);
        // The link stays on the saved workspace. The next page can retry it.
        next.searchParams.set("sourceError", "1");
        location.assign(next.pathname + next.search);
        return;
      }
      location.assign(businessSetupHref());
    } catch (e) {
      setError(e instanceof Error ? e.message : "Scout could not set up your workspace.");
      onLook(<>That didn’t work. Check the link and try again?</>, undefined);
      setBusy(false);
    }
  }

  if (busy) return <ScoutLoader lines={READING_LINES[reading]} />;

  return <form className="account-form" onSubmit={submit} noValidate>
    <fieldset>
      {type === "agency" && !session.agencyName && <label className="creative-field">Agency name
        <input name="agency" required maxLength={100} autoComplete="organization" />
      </label>}
      <label className="creative-field">
        {type === "business" ? "What should Scout call your shop?" : "What should Scout call this brand?"} <small>optional</small>
        <input name="shopName" maxLength={100} autoComplete="organization" placeholder="Ajanta Sweets"
          onFocus={() => onLook(<>This is the name I'll use when I talk to you, and the name on your workspace.</>, "left")} />
      </label>
      <div className="onb-links">
        <label className="creative-field onb-link">
          <span className="onb-link-label"><span className="onb-link-icon onb-link-web" aria-hidden="true" />{type === "business" ? "Your website" : "Brand website"} <small>optional if you add Maps</small></span>
          <input ref={siteRef} name="source" inputMode="url" maxLength={500} placeholder="your-business.com" autoComplete="url"
            onFocus={() => onLook(<>Your website tells me what you sell and how you talk.</>, "left")}
            onPaste={(event) => { if (sortPasted("site", event.clipboardData.getData("text"))) event.preventDefault(); }} />
        </label>
        <label className="creative-field onb-link">
          <span className="onb-link-label"><span className="onb-link-icon onb-link-maps" aria-hidden="true" />Google Maps link <small>brings real reviews</small></span>
          <input ref={mapsRef} name="maps" inputMode="url" maxLength={500} placeholder="maps.app.goo.gl/…"
            onFocus={() => onLook(<>Your Maps listing has your rating and what customers actually say.</>, "right")}
            onPaste={(event) => { if (sortPasted("maps", event.clipboardData.getData("text"))) event.preventDefault(); }} />
        </label>
        <MapsHelp />
      </div>
      <div className="creative-field" role="radiogroup" aria-label="Preferred language">
        <span>Scout speaks to you in</span>
        <div className="onb-lang">
          {([["en-IN", "English"], ["hi-IN", "हिन्दी"]] as const).map(([value, label]) =>
            <label key={value} className={language === value ? "is-on" : undefined}>
              <input type="radio" name="language" value={value} checked={language === value} onChange={() => { setLanguage(value); play("tick", 0.5); }} />{label}
            </label>)}
        </div>
      </div>
      {legacy && <label className="account-bring">
        <input type="checkbox" name="bring" /> Bring the saved research and storyboards from this browser.
      </label>}
      {error && <p className="creative-error" role="alert">{error}</p>}
      <button className="btn btn-primary">Let Scout read it <span aria-hidden="true">→</span></button>
    </fieldset>
  </form>;
}

export function AccountGate({ children }: { children: ReactNode }) {
  const [passwordMode, setPasswordMode] = useState<PasswordMode>("signin");
  const [session, setSession] = useState<AccountSession>();
  const [workspace, setWorkspace] = useState<WorkspaceSummary>();
  const [error, setError] = useState("");
  const path = location.pathname.replace(/\/$/, "");
  const signIn = path === "/app/sign-in";
  const setup = path === "/app/onboarding";
  const managing = path === accountPage;
  const role = roleChoices.find((type) => path === `${accountPage}/${type}`);
  const setupQuery = new URL(businessSetupHref(), location.origin).search;

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    async function load() {
      try {
        const result = await accountsApi.session(signal);
        if (signal.aborted) return;
        // No Google sign-in on this server (a keyless Docker run, local development): every "Sign in" and
        // "Research it" link on the landing page goes straight into the app, keeping the question it carried.
        if (!result.enabled && signIn) {
          location.replace(`/app${location.search}`);
          return;
        }
        // "See the demo" on the landing page: straight into the read-only demo workspace
        if (signIn && result.enabled && !result.signedIn && result.demo && new URLSearchParams(location.search).get("demo") === "1") {
          setDemo(true);
          location.replace("/app");
          return;
        }
        if (result.enabled && !result.signedIn && result.demo && inDemo() && !signIn && !managing && !role) {
          openWorkspace(result.demo, null);
          setWorkspace(result.demo);
          setSession(result);
          return;
        }
        const signedIn = result.enabled && result.signedIn;
        const selected = signedIn ? selectWorkspace(result.workspaces) : undefined;
        openWorkspace(selected, signedIn ? result.accountType : undefined);
        if (signedIn && signIn) {
          location.replace(setupDestination());
          return;
        }
        if (selected && !managing && !setup && !role && !knownConfirmed(selected.projectId)) {
          const profile = await api.profile(signal);
          if (signal.aborted) return;
          if (blocksUntilProfileConfirmed(path, profile)) {
            const section = path === "/app/profile" && /^#(generated-reels|memory)/.test(location.hash) ? location.hash : "";
            location.replace(businessSetupHref() + section);
            return;
          }
          if (profile?.confirmed) rememberConfirmed(selected.projectId);
        }
        setWorkspace(selected);
        setSession(result);
      } catch {
        if (!signal.aborted) setError("Scout couldn’t load your workspace. Reload to try again.");
      }
    }
    void load();
    return () => controller.abort();
  }, [managing, role, setup, signIn]);

  async function logout() {
    try {
      await accountsApi.logout();
      try { sessionStorage.removeItem(selectionKey); } catch { /* the session has ended */ }
      location.replace("/");
    } catch {
      setError("Scout couldn’t sign you out. Try again.");
    }
  }

  // While the account loads, show nothing but the bird, and only if it takes a while: changing pages should not
  // flash a "Loading" card.
  if (!session) return error
    ? <AccountScreen title="Scout workspace" variant="signin"><p role="alert">{error}</p></AccountScreen>
    : <div className="gate-wait"><span><ScoutLoader lines={[]} size={72} compact /></span></div>;
  if (!session.enabled && !signIn && !managing && !role) return children;
  if (!session.enabled) {
    return <AccountScreen title="No accounts on this server" variant="signin"><div className="account-signin">
      <p>Accounts aren’t switched on for this Scout server, so there is nothing to manage here. Research, the business profile and storyboards work without one.</p>
      <a className="btn btn-primary" href="/app">Open Scout</a>
    </div></AccountScreen>;
  }
  if (!session.signedIn) {
    const signUp = passwordMode === "signup";
    const returnTo = new URL(location.href);
    const signInStatus = returnTo.searchParams.get("signin");
    returnTo.searchParams.delete("signin");
    const login = `/v1/auth/google?${new URLSearchParams({ returnTo: returnTo.pathname + returnTo.search })}`;
    if (session.demo && workspace && inDemo() && !signIn) {
      const demoControls = <div className="demo-pill">
        <span>Demo · {session.demo.name} · read-only</span>
        <a className="btn btn-primary" href="/app/sign-in" onClick={() => setDemo(false)}>Sign in</a>
      </div>;
      return <AccountControls.Provider value={demoControls}>{children}</AccountControls.Provider>;
    }
    return <AccountScreen title={signUp ? "Create your Scout account" : "Sign in to Scout"} variant="signin"><div className="account-signin">
      <p>{signUp ? "Get started with Google or your email." : "Open your workspace with Google or your email."}</p>
      {signInStatus === "failed" && <p className="creative-error" role="alert">Google sign-in didn’t finish. Try again.</p>}
      {!signUp && signInStatus === "email-confirmation" && (
        <p className="signin-note" role="status">If you confirmed your email, sign in with your password. Otherwise, open the confirmation link in the browser you used to sign up.</p>
      )}
      <a className="btn btn-primary signin-google" href={login} onClick={() => setDemo(false)}>Continue with Google</a>
      {readMoveIntent() && !coachSeen("sign-in") && <Coach id="sign-in" lang={showLang()} steps={SIGN_IN_STEPS} />}
      <PasswordSignIn mode={passwordMode} onModeChange={setPasswordMode}
        returnTo={returnTo.pathname + returnTo.search} onStart={() => setDemo(false)} />
      {session.demo && <>
        <p className="demo-or">or look around first</p>
        <a className="btn btn-quiet" href="/app" onClick={() => setDemo(true)}>See a demo workspace</a>
        <p className="demo-note">A real business set up in Scout: its profile, research, storyboard, images and video. Read-only, no account needed.</p>
      </>}
    </div></AccountScreen>;
  }

  const signOut = <button type="button" className="account-text-action" onClick={() => void logout()}>Sign out</button>;
  const controls = workspace && !setup
    ? <details className="account-menu">
      <summary>Account <span aria-hidden="true">⌄</span></summary>
      <div className="account-menu-panel">
        <label className="creative-field">Workspace
          <select value={workspace.projectId} onChange={(event) => {
            remember(event.target.value);
            location.assign("/app");
          }}>
            {session.workspaces.map((item) => <option key={item.projectId} value={item.projectId}>{item.name}</option>)}
          </select>
        </label>
        <WorkspaceEdit key={workspace.projectId} projectId={workspace.projectId} name={workspace.name} />
        <ShopMemoryPanel key={`m-${workspace.projectId}`} />
        <a className="account-text-action" href="/app/profile#generated-reels" onClick={(event) => {
          event.currentTarget.closest("details")?.removeAttribute("open");
          const reels = document.getElementById("generated-reels");
          if (reels instanceof HTMLDetailsElement) reels.open = true;
        }}>Generated reels</a>
        <a className="account-text-action" href={managing ? "/app" : accountPage}>{managing ? "Back to research" : "Manage workspaces"}</a>
        {signOut}
        {error && <p className="creative-error" role="alert">{error}</p>}
      </div>
    </details>
    : <div className="account-header-action">{error && <p role="alert">{error}</p>}{signOut}</div>;

  // A new account has not said how it will use Scout, so that is the first question. The voice shop lookup is for an
  // account that already chose "business" and has no workspace yet; it never replaces the role question.
  if (!workspace && !managing && !role && session.accountType === "business") {
    return <VoiceWelcome controls={controls} onCreate={async (input, requestId) => {
      const { projectId } = await accountsApi.create({ ...input, accountType: "business", requestId });
      remember(projectId);
      openWorkspace({ ...input, projectId }, "business");
      // The profile is drafted from the shop's listing, then setup walks the owner through it: photos, a short call,
      // and a check of the details (owner, 11 Dec).
      try {
        const profile = await api.profile();
        if (!profile) await api.createProfile(input.sourceLink);
      } catch { /* setup offers to build it from a link */ }
      location.assign(businessSetupHref());
    }} />;
  }

  if (!workspace && !session.accountType && !role) {
    return <RoleScreen controls={controls} setupQuery={setupQuery} />;
  }

  if (!workspace || managing || role) {
    const type = session.accountType ?? role ?? "business";
    return <SetupScreen session={session} type={type} controls={controls}
      back={session.accountType ? undefined : `/app${setupQuery}`}
      footer={managing && workspace ? <a className="account-back" href="/app/profile">View workspace profile</a> : undefined} />;
  }
  return <AccountControls.Provider value={controls}>{children}</AccountControls.Provider>;
}

/** Rename the open workspace, or take it off the list (two steps, no browser dialog). */
function WorkspaceEdit({ projectId, name }: { projectId: string; name: string }) {
  const [value, setValue] = useState(name);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const run = async (work: () => Promise<void>, after: () => void) => {
    setBusy(true);
    setError("");
    try { await work(); after(); } catch (e) { setError(e instanceof Error ? e.message : "That didn’t work. Try again."); } finally { setBusy(false); }
  };
  return (
    <div className="workspace-edit">
      <form onSubmit={(e) => { e.preventDefault(); const next = value.trim(); if (next && next !== name) void run(() => accountsApi.rename(projectId, next), () => location.reload()); }}>
        <label className="creative-field">Name
          <input value={value} maxLength={100} onChange={(e) => setValue(e.target.value)} disabled={busy} />
        </label>
        <button type="submit" className="account-text-action" disabled={busy || !value.trim() || value.trim() === name}>Rename</button>
      </form>
      {confirming ? (
        <p className="workspace-remove">
          Remove “{name}” from your list?{" "}
          <button type="button" className="account-text-action" disabled={busy} onClick={() => void run(() => accountsApi.remove(projectId), () => { try { sessionStorage.removeItem(selectionKey); } catch { /* storage off */ } location.assign("/app"); })}>Remove</button>{" "}
          <button type="button" className="account-text-action" onClick={() => setConfirming(false)}>Keep</button>
        </p>
      ) : (
        <button type="button" className="account-text-action" onClick={() => setConfirming(true)}>Remove from my list</button>
      )}
      {error && <p className="creative-error" role="alert">{error}</p>}
    </div>
  );
}
