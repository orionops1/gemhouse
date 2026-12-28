"use client";
import {FormEvent,useEffect,useState} from "react";
import {ArrowRight,ShieldCheck} from "lucide-react";
import {authClient} from "@/lib/auth-client";

type Setup={ready:boolean;databaseConfigured:boolean;authConfigured:boolean;ownerCreated:boolean;databaseReachable?:boolean;setupKeyConfigured?:boolean};
export default function SignInPage(){
  const [setup,setSetup]=useState<Setup|null>(null);
  const [name,setName]=useState(""); const [email,setEmail]=useState(""); const [password,setPassword]=useState("");const [setupKey,setSetupKey]=useState("");
  const [error,setError]=useState(""); const [busy,setBusy]=useState(false); const [idleLocked,setIdleLocked]=useState(false);
  useEffect(()=>{
    if(new URLSearchParams(window.location.search).get("reason")==="idle") setIdleLocked(true);
    fetch("/api/setup/status").then(r=>r.json()).then(setSetup).catch(()=>setSetup({ready:false,databaseConfigured:false,authConfigured:false,ownerCreated:false}));
  },[]);
  async function submit(event:FormEvent<HTMLFormElement>){
    event.preventDefault();setBusy(true);setError("");
    try{
      if(setup?.ownerCreated) {
        const result=await authClient.signIn.email({email,password});
        if(result.error) setError(result.error.message||"Unable to sign in. Check your details and try again.");
        else { try{localStorage.setItem("gemhouse_last_activity_at",String(Date.now()));}catch{} window.location.assign("/"); }
      } else {
        const response=await fetch("/api/auth/sign-up/email",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({name,email,password,setupKey})});
        const result=await response.json().catch(()=>({}));
        if(!response.ok) setError(result.message||"Unable to create the owner account. Check the setup key and try again.");
        else { try{localStorage.setItem("gemhouse_last_activity_at",String(Date.now()));}catch{} window.location.assign("/"); }
      }
    }catch{setError("The request could not be completed. Please try again.");}
    finally{setBusy(false);}
  }
  const ready=setup?.ready&&setup.databaseConfigured&&setup.authConfigured;
  const setupBlocked=!!setup&&!setup.ownerCreated&&!setup.setupKeyConfigured;
  return <main className="auth-screen">
    <section className="auth-panel">
      <a className="brand-lockup" href="/"><span className="brand-mark brand-mark-logo"><img src="/assets/aistudio/Disanayake_-_logo_fed27c19.png" alt="Disanayake Gem Studio" className="brand-logo-img" /></span><span><strong>DISANAYAKE GEM STUDIO</strong><small>INVENTORY &amp; POS</small></span></a>
      <div className="auth-copy"><span className="eyebrow">YOUR PRIVATE WORKSPACE</span><h1>{setup?.ownerCreated?"Welcome back.":"Set up your workspace."}</h1><p>{setup?.ownerCreated?"Sign in to manage your gemstone and jewellery inventory.":"Create the single owner account to begin managing your stock in one place."}</p></div>
      {idleLocked&&<div className="setup-message setup-warning" style={{marginTop:16,marginBottom:0}}><ShieldCheck size={19}/><div><strong>Workspace locked for security</strong><p>Your session was locked after 5 minutes of inactivity. Sign in again to unlock.</p></div></div>}
      {setup===null?<div className="setup-message">Checking workspace configuration…</div>:!ready?
        <div className="setup-message setup-warning"><ShieldCheck size={21}/><div><strong>Workspace setup is not complete</strong><p>{setup.databaseReachable===false?"The database could not be reached. Check DATABASE_URL and apply the database migration.":!setup.databaseConfigured?"Connect PostgreSQL and set DATABASE_URL to activate the workspace.":!setup.authConfigured?"Add BETTER_AUTH_SECRET to your project environment variables.":"The workspace is not ready yet."}</p><span>Refresh this page after correcting the configuration.</span></div></div>
        :setupBlocked?
        <div className="setup-message setup-warning"><ShieldCheck size={21}/><div><strong>Private owner setup is locked</strong><p>The one-time owner setup key is not configured. No registration will be accepted until it is set.</p></div></div>
        :<form className="auth-form" onSubmit={submit}>
          {!setup.ownerCreated&&<label>Your name<input value={name} onChange={e=>setName(e.target.value)} autoComplete="name" required/></label>}
          <label>Email address<input type="email" value={email} onChange={e=>setEmail(e.target.value)} autoComplete="email" required/></label>
          <label>Password<input type="password" value={password} onChange={e=>setPassword(e.target.value)} minLength={10} autoComplete={setup.ownerCreated?"current-password":"new-password"} required/>{!setup.ownerCreated&&<small>Use at least 10 characters.</small>}</label>
          {!setup.ownerCreated&&<label>Private setup key<input type="password" value={setupKey} onChange={e=>setSetupKey(e.target.value)} autoComplete="one-time-code" required/><small>Required for the first owner registration. Public registration is disabled after setup.</small></label>}
          {error&&<div className="form-error" role="alert">{error}</div>}
          <button className="primary-button auth-submit" type="submit" disabled={busy}>{busy?"Please wait…":setup.ownerCreated?"Sign in":"Create owner account"}<ArrowRight size={17}/></button>
        </form>}
      <div className="auth-footnote"><ShieldCheck size={15}/> Private access. Only the workspace owner can sign in.</div>
    </section>
    <aside className="auth-aside"><div className="auth-aside-grid"/><img src="/assets/aistudio/Disanayake_-_logo_fed27c19.png" alt="Disanayake Gem Studio" className="auth-aside-logo"/><span className="eyebrow">BUILT FOR THE TRADE</span><h2>Every stone.<br/>Every detail.<br/><em>In its place.</em></h2><p>A clear record of what you own, what you hold for others, and where every item belongs.</p><div className="auth-aside-bottom">DISANAYAKE GEM STUDIO <span>·</span> SRI LANKA</div></aside>
  </main>;
}
