"use client";
import {FormEvent,useEffect,useState} from "react";
import {ArrowRight,Gem,ShieldCheck} from "lucide-react";
import {authClient} from "@/lib/auth-client";

type Setup={ready:boolean;databaseConfigured:boolean;authConfigured:boolean;ownerCreated:boolean;databaseReachable?:boolean};
export default function SignInPage(){
  const [setup,setSetup]=useState<Setup|null>(null);
  const [name,setName]=useState(""); const [email,setEmail]=useState(""); const [password,setPassword]=useState("");
  const [error,setError]=useState(""); const [busy,setBusy]=useState(false);
  useEffect(()=>{fetch("/api/setup/status").then(r=>r.json()).then(setSetup).catch(()=>setSetup({ready:false,databaseConfigured:false,authConfigured:false,ownerCreated:false}));},[]);
  async function submit(event:FormEvent<HTMLFormElement>){
    event.preventDefault();setBusy(true);setError("");
    try{
      const result=setup?.ownerCreated
        ? await authClient.signIn.email({email,password})
        : await authClient.signUp.email({name,email,password});
      if(result.error) setError(result.error.message||"Unable to authenticate. Check your details and try again.");
      else window.location.assign("/");
    }catch{setError("The request could not be completed. Please try again.");}
    finally{setBusy(false);}
  }
  const ready=setup?.ready&&setup.databaseConfigured&&setup.authConfigured;
  return <main className="auth-screen">
    <section className="auth-panel">
      <a className="brand-lockup" href="/"><span className="brand-mark"><Gem size={23}/></span><span><strong>GEMHOUSE</strong><small>INVENTORY MANAGEMENT</small></span></a>
      <div className="auth-copy"><span className="eyebrow">YOUR PRIVATE WORKSPACE</span><h1>{setup?.ownerCreated?"Welcome back.":"Set up your workspace."}</h1><p>{setup?.ownerCreated?"Sign in to manage your gemstone and jewellery inventory.":"Create the owner account to begin managing your stock in one place."}</p></div>
      {setup===null?<div className="setup-message">Checking workspace configuration…</div>:!ready?
        <div className="setup-message setup-warning"><ShieldCheck size={21}/><div><strong>Workspace setup is not complete</strong><p>{setup.databaseReachable===false?"The database could not be reached. Check DATABASE_URL and apply the database migration.":!setup.databaseConfigured?"Connect Neon PostgreSQL to the Gemhouse Vercel project.":"Add BETTER_AUTH_SECRET to the Gemhouse project environment variables."}</p><span>Refresh this page after connecting the database and applying migrations.</span></div></div>
        :<form className="auth-form" onSubmit={submit}>
          {!setup.ownerCreated&&<label>Your name<input value={name} onChange={e=>setName(e.target.value)} autoComplete="name" required/></label>}
          <label>Email address<input type="email" value={email} onChange={e=>setEmail(e.target.value)} autoComplete="email" required/></label>
          <label>Password<input type="password" value={password} onChange={e=>setPassword(e.target.value)} minLength={10} autoComplete={setup.ownerCreated?"current-password":"new-password"} required/>{!setup.ownerCreated&&<small>Use at least 10 characters. The first account becomes the workspace owner.</small>}</label>
          {error&&<div className="form-error" role="alert">{error}</div>}
          <button className="primary-button auth-submit" type="submit" disabled={busy}>{busy?"Please wait…":setup.ownerCreated?"Sign in":"Create owner account"}<ArrowRight size={17}/></button>
        </form>}
      <div className="auth-footnote"><ShieldCheck size={15}/> Private access. Inventory is available only after signing in.</div>
    </section>
    <aside className="auth-aside"><div className="auth-aside-grid"/><span className="eyebrow">BUILT FOR THE TRADE</span><h2>Every stone.<br/>Every detail.<br/><em>In its place.</em></h2><p>A clear record of what you own, what you hold for others, and where every item belongs.</p><div className="auth-aside-bottom">GEMHOUSE <span>·</span> SRI LANKA</div></aside>
  </main>;
}
