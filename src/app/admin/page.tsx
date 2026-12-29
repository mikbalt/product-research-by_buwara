import Link from "next/link";
import { requireAdmin } from "@/lib/supabase/server";
import { DECISIONS, type Decision } from "@/lib/types";
import { createProduct, setSurveyOpen } from "./actions";
import { SubmitButton } from "@/components/submit-button";

export default async function AdminHome({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  const supabase = await requireAdmin();
  const { data: products, error: loadError } = await supabase
    .from("products")
    .select("id, slug, name, survey_open, product_decisions(decision), responses(count)")
    .order("created_at", { ascending: false });
  if (loadError) throw new Error(loadError.message);

  return (
    <>
      <h1 className="title">Products</h1>
      <section className="card">
        <h2>New product</h2>
        <form action={createProduct} className="stack">
          <label className="stack">
            Name
            <input name="name" required maxLength={120} />
          </label>
          <label className="stack">
            Description
            <textarea name="description" rows={4} maxLength={5000} />
          </label>
          <SubmitButton>Create product</SubmitButton>
        </form>
      </section>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <ul className="stack list">
        {products.map((product) => {
          // One-to-one embeds come back as an object; the client's types cannot know that.
          const row = product.product_decisions as unknown as { decision: Decision } | null;
          const respondents = product.responses[0]?.count ?? 0;
          return (
            <li key={product.id} className="card">
              <div className="bar">
                <h2>{product.name}</h2>
                <span className={`badge${product.survey_open ? " on" : ""}`}>{product.survey_open ? "Open" : "Closed"}</span>
              </div>
              <p className="hint">
                Decision: {DECISIONS[row?.decision ?? "research"]} · {respondents} {respondents === 1 ? "respondent" : "respondents"}
              </p>
              <div className="row">
                <Link className="button" href={`/admin/products/${product.id}`}>Edit</Link>
                <Link className="button" href={`/admin/products/${product.id}/results`}>Results</Link>
                <Link className="button" href={`/admin/products/${product.id}/preview`}>Preview</Link>
                <form action={setSurveyOpen.bind(null, product.id, !product.survey_open, "/admin")}>
                  <SubmitButton className="secondary">{product.survey_open ? "Close survey" : "Open survey"}</SubmitButton>
                </form>
                <Link href={`/s/${product.slug}`}>Survey page ↗</Link>
              </div>
            </li>
          );
        })}
      </ul>
    </>
  );
}
