import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { serverSupabase } from "@/lib/supabase/server";
import type { Survey } from "@/lib/types";
import { SurveyView } from "./survey-view";

const getSurvey = cache(async (slug: string) => {
  const supabase = await serverSupabase();
  const { data, error } = await supabase.rpc("get_survey", { p_slug: slug });
  if (error) throw new Error(error.message);
  return data as Survey | null;
});

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const survey = await getSurvey((await params).slug);
  return survey ? { title: survey.name, description: survey.description.slice(0, 160) } : {};
}

export default async function SurveyPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const survey = await getSurvey(slug);
  if (!survey) notFound();

  return (
    <main>
      <SurveyView survey={survey} slug={slug} />
    </main>
  );
}
