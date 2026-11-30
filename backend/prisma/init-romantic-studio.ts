import "../src/config.js";
import { PrismaClient } from "@prisma/client";
import { seedRomanticStudio } from "./seed-romantic-studio.js";
const db = new PrismaClient();
try { const result = await seedRomanticStudio(db); console.log(JSON.stringify({ ...result, url: `${process.env.FRONTEND_ORIGIN || "http://localhost:5173"}/home?project=${result.projectId}` })); }
finally { await db.$disconnect(); }
