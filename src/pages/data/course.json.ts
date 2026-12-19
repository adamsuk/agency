/* Serves data/course.json for src/scripts/app.js, from the checked content collection. */
import type { APIRoute } from "astro";
import { getCourse } from "../../lib/course";

export const GET: APIRoute = async () => Response.json(await getCourse());
