import { NextResponse } from "next/server";
import { enqueueResearchJob } from "@/lib/jobs/research-job";
import { ResearchRequestSchema } from "@/lib/contracts/research";
import { createJob, listJobs } from "@/lib/store/job-store";

export async function POST(request: Request) {
  try {
    const json = await request.json();
    const parsed = ResearchRequestSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Validation failed",
          details: parsed.error.flatten()
        },
        { status: 400 }
      );
    }

    const job = createJob(parsed.data);
    const mode = await enqueueResearchJob(job.id, parsed.data);

    return NextResponse.json(
      {
        jobId: job.id,
        mode
      },
      { status: 202 }
    );
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }
}

export async function GET() {
  return NextResponse.json({
    jobs: listJobs()
  });
}
