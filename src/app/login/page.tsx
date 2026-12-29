import { login } from "./actions";
import { SubmitButton } from "@/components/submit-button";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  return (
    <main className="narrow">
      <h1 className="title">Admin login</h1>
      <section className="card">
        <form action={login} className="stack">
          <label className="stack">
            Email
            <input type="email" name="email" required autoComplete="username" />
          </label>
          <label className="stack">
            Password
            <input type="password" name="password" required autoComplete="current-password" />
          </label>
          {error && (
            <p className="error" role="alert">
              Wrong email or password, or this account is not an admin.
            </p>
          )}
          <SubmitButton>Log in</SubmitButton>
        </form>
      </section>
    </main>
  );
}
