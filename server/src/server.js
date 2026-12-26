import "dotenv/config";
import app from "./app.js";
import { connectDB } from "./utils/db.js";
await connectDB();
const port = Number(process.env.PORT || 5001);
const server = app.listen(port, () =>
  console.log("CampusConnect API on port", server.address().port),
);
