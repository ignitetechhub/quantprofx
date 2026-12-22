import { proxyToBackend } from "@/lib/backend";

async function handler(req: Request, ctx: { params: Promise<{ path: string[] }> }) {
  const { path } = await ctx.params;
  const joined = path.map(encodeURIComponent).join("/");
  const search = new URL(req.url).search;
  return proxyToBackend(req, `/mini/${joined}${search}`);
}

export async function GET(req: Request, ctx: { params: Promise<{ path: string[] }> }) {
  return handler(req, ctx);
}

export async function POST(req: Request, ctx: { params: Promise<{ path: string[] }> }) {
  return handler(req, ctx);
}
