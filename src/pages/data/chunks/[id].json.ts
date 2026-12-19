/* Serves data/chunks/<id>.json for src/scripts/app.js, one file per chunk. */
import type { APIRoute, GetStaticPaths } from "astro";
import { getCourseData, type Chunk } from "../../../lib/course";

export const getStaticPaths = (async () => {
  const { chunks } = await getCourseData();
  return chunks.map((chunk) => ({ params: { id: chunk.id }, props: { chunk } }));
}) satisfies GetStaticPaths;

export const GET: APIRoute<{ chunk: Chunk }> = ({ props }) => Response.json(props.chunk);
