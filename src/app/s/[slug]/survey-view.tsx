import { Gallery } from "@/components/gallery";
import type { Survey } from "@/lib/types";
import { SurveyForm } from "./survey-form";

export function SurveyView({ survey, slug, preview = false }: { survey: Survey; slug: string; preview?: boolean }) {
  return (
    <article className="narrow survey-view">
      <h1>{survey.name}</h1>
      {survey.images.length > 0 && <Gallery images={survey.images} name={survey.name} />}
      <p className="prewrap">{survey.description}</p>
      {!survey.survey_open && !preview ? (
        <p className="notice" role="status">
          This survey is closed. Thank you for your interest.
        </p>
      ) : survey.questions.length === 0 ? (
        <p className="notice">The questions are not ready yet. Please check back soon.</p>
      ) : (
        <SurveyForm slug={slug} questions={survey.questions} preview={preview} />
      )}
    </article>
  );
}
