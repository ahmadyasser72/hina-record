import { defineParams } from "@sveltejs/kit/params";
import { z } from "zod";

import { TrackerId } from "@hina-record/shared/db/types";

export const params = defineParams({
	id: z.coerce.number(),
	uid: z.string().regex(/^\d+$/),
	tracker: TrackerId,
	"iso-date": z.iso.date(),
});
