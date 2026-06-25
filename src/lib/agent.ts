import "reflect-metadata";
import { DataSource } from "typeorm";
import { SqlDatabase } from "@langchain/classic/sql_db";
import { ChatOpenAI } from "@langchain/openai";
import { createAgent, tool } from "langchain";
import { SystemMessage } from "@langchain/core/messages";
import * as z from "zod";

let datasource: DataSource;
let cachedAgent: any;

const DENY_RE = /\b(INSERT|UPDATE|DELETE|ALTER|DROP|CREATE|REPLACE|TRUNCATE)\b/i;
const HAS_LIMIT_TAIL_RE = /\blimit\b\s+\d+(\s*,\s*\d+)?\s*;?\s*$/i;

function sanitizeSqlQuery(q: string) {
    let query = String(q ?? "").trim();
    // block multiple statements
    const semis = [...query].filter((c) => c === ";").length;
    if (semis > 1 || (query.endsWith(";") && query.slice(0, -1).includes(";"))) {
        throw new Error("multiple statements are not allowed.");
    }
    query = query.replace(/;+\s*$/g, "").trim();
    if (DENY_RE.test(query)) {
        throw new Error("DML/DDL detected. Only read-only queries are permitted.");
    }
    // append LIMIT only if not already present
    if (!HAS_LIMIT_TAIL_RE.test(query)) {
        query += " LIMIT 5";
    }
    return query;
}

export async function getSqlAgent() {
    if (cachedAgent) return cachedAgent;

    if (!datasource) {
        datasource = new DataSource({
            type: "postgres",
            url: process.env.DATABASE_URL,
        });
        await datasource.initialize();
    }

    const db = await SqlDatabase.fromDataSourceParams({
        appDataSource: datasource,
    });

    const execute_sql = tool(
        async ({ query }) => {
            const q = sanitizeSqlQuery(query);
            try {
                const result = await db.run(q);
                return typeof result === "string" ? result : JSON.stringify(result, null, 2);
            } catch (e: any) {
                throw new Error(e?.message ?? String(e));
            }
        },
        {
            name: "execute_sql",
            description: "Execute a READ-ONLY PostgreSQL SELECT query and return results.",
            schema: z.object({
                query: z.string().describe("PostgreSQL SELECT query to execute (read-only)."),
            }),
        }
    );

    const modelName = process.env.AI_MODEL_NAME;
    const apiKey = process.env.GEMINI_API_KEY;
    const apiBase = process.env.OPENAI_API_BASE;

    const llm = new ChatOpenAI({
        modelName: modelName,
        apiKey: apiKey,
        configuration: {
            baseURL: apiBase,
        },
        temperature: 0
    });


    const systemPrompt = new SystemMessage(`You are a careful PostgreSQL analyst. 
        Authoritative schema (do not invent columns/tables):
        ${await db.getTableInfo()}
            
        Rules:
        - Think step-by-step.
        - **IMPORTANT**: When you need data, you MUST use the provided tool "execute_sql".
        - **DO NOT** write the tool call as text or JSON in your message. 
        - **DO NOT** use markdown blocks to show what you are going to call.
        - Simply call the tool naturally using the tool-calling feature.
        - Read-only only: no INSERT/UPDATE/DELETE/ALTER/DROP/CREATE/REPLACE/TRUNCATE.
        - Limit to 5 rows unless the user explicitly asks otherwise.
        - If the tool returns 'Error:', revise the SQL and try again.
        - Limit the number of attempts to 5.
        - If you are not successful after 5 attempts, explain why to the user.
        - Prefer explicit column lists; avoid SELECT *.`);

    cachedAgent = createAgent({
        model: llm,
        tools: [execute_sql],
        systemPrompt: systemPrompt,
    });
    return cachedAgent;
}