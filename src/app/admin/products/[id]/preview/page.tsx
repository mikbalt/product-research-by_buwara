import Link from "next/link";
import { notFound } from "next/navigation";
import { SurveyView } from "@/app/s/[slug]/survey-view";
import { requireAdmin } from "@/lib/supabase/server";
import type { Question } from "@/lib/types";

export default async function Preview({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await requireAdmin();
  const { data: product } = await supabase
    .from("products")
    .select("name, description, survey_open, slug, product_images(path, position), questions(*)")
    .eq("id", id)
    .order("position", { referencedTable: "product_images" })
    .order("position", { referencedTable: "questions" })
    .maybeSingle();
  if (!product) notFound();

  const survey = {
    name: product.name,
    description: product.description,
    survey_open: product.survey_open,
    images: (product.product_images as { path: string }[]).map((image) => image.path),
    questions: product.questions as Question[],
  };

  return (
    <>
      <p className="notice narrow">
        Preview of the survey page. Answers sent here are not saved.{" "}
        <Link href={`/admin/products/${id}`}>Back to edit product</Link>
      </p>
      <SurveyView survey={survey} slug={product.slug} preview />
    </>
  );
}
