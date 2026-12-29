import Link from "next/link";
import { logout } from "@/app/login/actions";
import { requireAdmin } from "@/lib/supabase/server";
import { SubmitButton } from "@/components/submit-button";

export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin();
  return (
    <main>
      <nav className="bar admin-nav">
        <span className="row">
          <Link href="/admin">All products</Link>
          <Link href="/">Collage</Link>
        </span>
        <form action={logout}>
          <SubmitButton className="secondary">Log out</SubmitButton>
        </form>
      </nav>
      {children}
    </main>
  );
}
