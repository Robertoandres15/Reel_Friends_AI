import { z } from "zod"

export const titleRef = z.object({ tmdb_id: z.number().int().positive(), media_type: z.enum(["movie", "tv"]) })

export const newTitle = titleRef.extend({
  title: z.string().min(1).max(500),
  poster_path: z.string().max(200).nullable(),
  release_date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}/)
    .nullable(),
})
