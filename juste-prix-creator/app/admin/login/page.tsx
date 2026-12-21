import { redirect } from "next/navigation";
import { authClient, isConfigured } from "@/lib/supabase/server";

export default function Login({ searchParams }: { searchParams: { denied?: string; error?: string } }) {
  async function signIn(f: FormData) {
    "use server";
    const { error } = await authClient().auth.signInWithPassword({ email: String(f.get("email")), password: String(f.get("password")) });
    redirect(error ? "/admin/login?error=1" : "/admin");
  }
  return (
    <div className="mx-auto max-w-sm space-y-4">
      <h1 className="text-2xl font-semibold text-green-deep">Admin sign in</h1>
      {!isConfigured() && <p className="card text-sm">Supabase isn't configured. Add the keys from <code>.env.example</code> to enable the admin area.</p>}
      {searchParams.denied && <p className="text-sm text-pink-accent">This account isn't an admin.</p>}
      {searchParams.error && <p className="text-sm text-pink-accent">Wrong email or password.</p>}
      <form action={signIn} className="card space-y-3">
        <input name="email" type="email" required placeholder="Email" className="input" />
        <input name="password" type="password" required placeholder="Password" className="input" />
        <button className="btn w-full" disabled={!isConfigured()}>Sign in</button>
      </form>
    </div>
  );
}
