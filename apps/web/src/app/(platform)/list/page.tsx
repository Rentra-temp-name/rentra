import { Suspense } from "react";
import { ListingDraftForm } from "@/components/listing-draft-form";

export default function ListPage() {
  return <Suspense fallback={<section className="listing-flow-state">Preparing your listing flow…</section>}><ListingDraftForm /></Suspense>;
}
