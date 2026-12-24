import { login } from "./actions";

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
          <button>Log in</button>
        </form>
      </section>
    </main>
  );
}
