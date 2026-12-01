import { Suspense } from "react";
import { TraceDetail } from "./trace-detail";

// Next.js 16: reading params is dynamic, so it happens inside Suspense.
export default function TracePage({ params }: PageProps<"/traces/[id]">) {
  return (
    <Suspense fallback={null}>
      <Loader params={params} />
    </Suspense>
  );
}

async function Loader({ params }: { params: PageProps<"/traces/[id]">["params"] }) {
  const { id } = await params;
  return <TraceDetail id={id} />;
}
