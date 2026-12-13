import { handleProject } from "@/server/projects/http";

export const GET = (req: Request) => handleProject(req);
export const POST = GET;
