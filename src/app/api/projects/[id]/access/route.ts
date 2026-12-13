import { handleProject, type ProjectContext } from "@/server/projects/http";

export async function POST(req: Request, { params }: ProjectContext) {
  return handleProject(req, (await params).id, true);
}
export const DELETE = POST;
