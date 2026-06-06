import { Hono } from "hono";

import type { AppEnv } from "../../types";
import { createRecord } from "./procedures/create-record";
import { deleteRecord } from "./procedures/delete-record";
import { listRecords } from "./procedures/list-records";
import { listZones } from "./procedures/list-zones";
import { updateRecord } from "./procedures/update-record";

const cloudflareRouter = new Hono<AppEnv>();

cloudflareRouter.get("/zones", listZones);
cloudflareRouter.get("/zones/:zoneId/records", listRecords);
cloudflareRouter.post("/zones/:zoneId/records", createRecord);
cloudflareRouter.patch(
  "/zones/:zoneId/records/:recordId",
  updateRecord,
);
cloudflareRouter.delete(
  "/zones/:zoneId/records/:recordId",
  deleteRecord,
);

export default cloudflareRouter;
