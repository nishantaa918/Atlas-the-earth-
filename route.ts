import { handle, strParam, HttpError } from "@/server/http";
import { summaryByTitle, wikiMeta } from "@/server/providers/wiki";

export const GET = handle(async (req) => {
  const title = strParam(req, "title", 120);
  const s = await summaryByTitle(title);
  if (!s) throw new HttpError("No encyclopedia article found", 404);
  return { data: s, meta: [wikiMeta()], maxAge: 86400 };
});
