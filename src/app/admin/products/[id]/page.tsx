import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ImageUpload } from "@/components/image-upload";
import { QuestionForm } from "@/components/question-form";
import { ShareLink } from "@/components/share-link";
import { imageUrl } from "@/lib/supabase/env";
import { requireAdmin } from "@/lib/supabase/server";
import { MAX_IMAGES, QUESTION_TYPES, type Question } from "@/lib/types";
import { SubmitButton } from "@/components/submit-button";
import {
  deleteImage,
  deleteProduct,
  deleteQuestion,
  moveQuestion,
  saveQuestion,
  setSurveyOpen,
  updateProduct,
} from "../../actions";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string }> };

export default async function EditProduct({ params, searchParams }: Props) {
  const [{ id }, { error }] = await Promise.all([params, searchParams]);
  const supabase = await requireAdmin();
  const { data: product } = await supabase
    .from("products")
    .select("*, product_images(id, path, position), questions(*), responses(count)")
    .eq("id", id)
    .order("position", { referencedTable: "product_images" })
    .order("position", { referencedTable: "questions" })
    .maybeSingle();
  if (!product) notFound();

  const images = product.product_images as { id: string; path: string; position: number }[];
  const questions = product.questions as Question[];
  const locked = (product.responses[0]?.count ?? 0) > 0;
  const here = `/admin/products/${id}`;

  return (
    <>
      <h1>{product.name}</h1>
      <p className="row">
        <Link className="button" href={`${here}/results`}>Results</Link>
        <Link className="button" href={`${here}/preview`}>Preview</Link>
        <Link className="button" href={`/s/${product.slug}`}>Survey page</Link>
      </p>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}

      <section className="card">
        <h2>Share</h2>
        <p>
          Survey is <strong>{product.survey_open ? "open" : "closed"}</strong>.
        </p>
        <form action={setSurveyOpen.bind(null, id, !product.survey_open, here)}>
          <SubmitButton>{product.survey_open ? "Close survey" : "Open survey"}</SubmitButton>
        </form>
        <ShareLink path={`/s/${product.slug}`} />
      </section>

      <section className="card">
        <h2>Details</h2>
        <form action={updateProduct.bind(null, id)} className="stack">
          <label className="stack">
            Name
            <input name="name" required maxLength={120} defaultValue={product.name} />
          </label>
          <label className="stack">
            Description
            <textarea name="description" rows={5} maxLength={5000} defaultValue={product.description} />
          </label>
          <SubmitButton>Save details</SubmitButton>
        </form>
      </section>

      <section className="card">
        <h2>
          Images ({images.length} of {MAX_IMAGES})
        </h2>
        <div className="thumbs">
          {images.map((image, index) => (
            <figure key={image.id}>
              <Image src={imageUrl(image.path)} alt={`Image ${index + 1}`} width={200} height={200} unoptimized />
              <form action={deleteImage.bind(null, id, image.id, image.path)}>
                <SubmitButton className="secondary">Remove</SubmitButton>
              </form>
            </figure>
          ))}
        </div>
        {images.length < MAX_IMAGES && (
          <ImageUpload
            productId={id}
            remaining={MAX_IMAGES - images.length}
            nextPosition={(images.at(-1)?.position ?? -1) + 1}
          />
        )}
      </section>

      <section className="card">
        <h2>Questions</h2>
        {locked && (
          <p className="notice">
            Answers have come in, so the questions are locked. To change them, delete the answers on the{" "}
            <Link href={`${here}/results`}>results page</Link>.
          </p>
        )}
        <ol className="stack">
          {questions.map((question, index) => (
            <li key={question.id}>
              <strong>{question.prompt}</strong>
              <div className="hint">
                {QUESTION_TYPES[question.type]}
                {question.required && ", required"}
                {question.options.length > 0 && `: ${question.options.join(" / ")}`}
              </div>
              {!locked && (
                <>
                  <div className="row">
                    <form action={moveQuestion.bind(null, id, question.id, -1)}>
                      <SubmitButton className="secondary" disabled={index === 0}>
                        Move up
                      </SubmitButton>
                    </form>
                    <form action={moveQuestion.bind(null, id, question.id, 1)}>
                      <SubmitButton className="secondary" disabled={index === questions.length - 1}>
                        Move down
                      </SubmitButton>
                    </form>
                    <form action={deleteQuestion.bind(null, id, question.id)}>
                      <SubmitButton className="secondary">Delete</SubmitButton>
                    </form>
                  </div>
                  <details>
                    <summary>Edit</summary>
                    <QuestionForm
                      key={JSON.stringify(question)}
                      action={saveQuestion.bind(null, id, question.id)}
                      question={question}
                    />
                  </details>
                </>
              )}
            </li>
          ))}
        </ol>
        {!locked && (
          <>
            <h3>Add a question</h3>
            <QuestionForm key={questions.length} action={saveQuestion.bind(null, id, null)} />
          </>
        )}
      </section>

      <section className="card danger-zone">
        <h2>Delete product</h2>
        <p className="hint">
          Removes the product, its images, its questions and all its answers. This cannot be undone.
        </p>
        <form action={deleteProduct.bind(null, id)}>
          <SubmitButton className="danger" confirm={`Delete "${product.name}" and all its answers? This cannot be undone.`}>
            Delete product
          </SubmitButton>
        </form>
      </section>
    </>
  );
}
