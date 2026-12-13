import { handleProject, type ProjectContext } from "@/server/projects/http";

export async function GET(req: Request, { params }: ProjectContext) {
  return handleProject(req, (await params).id);
}
export const PUT = GET;
export const DELETE = GET;
