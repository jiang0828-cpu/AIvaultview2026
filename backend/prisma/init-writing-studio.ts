import "../src/config.js";
import { PrismaClient } from "@prisma/client";
import { seedWritingStudio } from "./seed-writing-studio.js";

const db = new PrismaClient();
try {
  const result = await seedWritingStudio(db);
  console.log(JSON.stringify({ ...result, url: `${process.env.FRONTEND_ORIGIN || "http://localhost:5173"}/home?project=${result.projectId}` }));
} finally { await db.$disconnect(); }
