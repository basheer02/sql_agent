# Building an SQL Agent with LangChain.js

This guide outlines the steps to build a LangChain SQL Agent in your Node.js/PostgreSQL application. A SQL Agent translates natural language questions into SQL queries, executes them against your database, and returns a natural language answer.

## 1. Install Dependencies

LangChain.js relies on `typeorm` to inspect the database schema and execute queries on the fly. You'll also need the LangChain packages and your LLM provider (e.g., OpenAI).

```bash
npm install langchain @langchain/core @langchain/openai typeorm pg
```

## 2. Initialize the Database Connection

Create a TypeORM `DataSource` instance. Even though your main app uses Prisma, LangChain's pre-built SQL tools use TypeORM under the hood to introspect the schema.

```javascript
import { DataSource } from "typeorm";
import { SqlDatabase } from "langchain/sql_db";
import "dotenv/config";

const datasource = new DataSource({
  type: "postgres",
  url: process.env.DATABASE_URL,
});

await datasource.initialize();

const db = await SqlDatabase.fromDataSourceParams({
  appDataSource: datasource,
});
```

## 3. Initialize the LLM

Choose an LLM that supports function/tool calling (like OpenAI's `gpt-4o` or `gpt-3.5-turbo`).

```javascript
import { ChatOpenAI } from "@langchain/openai";

const llm = new ChatOpenAI({
  modelName: "gpt-4o",
  temperature: 0,
  openAIApiKey: process.env.OPENAI_API_KEY,
});
```

## 4. Create the SQL Toolkit and Agent

LangChain provides a `SqlToolkit` which bundles tools for inspecting tables, running queries, and catching syntax errors so the agent can self-correct.

```javascript
import { SqlToolkit } from "langchain/agents/toolkits/sql";
import { createSqlAgent } from "langchain/agents/toolkits/sql";

const toolkit = new SqlToolkit(db, llm);

// Define a custom prompt prefix instructing the agent to only perform read operations
const customPrefix = `You are an agent designed to interact with a SQL database.
Given an input question, create a syntactically correct postgres query to run, then look at the results of the query and return the answer.
Unless the user specifies a specific number of examples they wish to obtain, always limit your query to at most {top_k} results.
You can order the results by a relevant column to return the most interesting examples in the database.
Never query for all the columns from a specific table, only ask for the relevant columns given the question.
You have access to tools for interacting with the database.
Only use the below tools. Only use the information returned by the below tools to construct your final answer.
You MUST double check your query before executing it. If you get an error while executing a query, rewrite the query and try again.

CRITICAL INSTRUCTION: DO NOT make any DML statements (INSERT, UPDATE, DELETE, DROP, ALTER, TRUNCATE, etc.) to the database. 
You are strictly limited to read-only SELECT queries.
If the question does not seem related to the database, just return "I don't know" as the answer.`;

const agent = createSqlAgent(llm, toolkit, {
  prefix: customPrefix,
});
```

## 5. Execute Queries!

Now you can ask the agent questions in plain English. The agent will autonomously:
1. Look at your database tables (e.g., `machines`, `orders`, `transactions`).
2. Write a precise Postgres SQL query.
3. Run the query.
4. Read the results and summarize them for you.

```javascript
async function runAgent() {
  const result = await agent.invoke({
    input: "What is the total revenue collected across all machines this month?"
  });

  console.log(result.output);
}

runAgent();
```

---

## ⚠️ Important Production Considerations

> [!CAUTION]
> **Read-Only Credentials:** For security, it is highly recommended to provide the agent with a `DATABASE_URL` that maps to a Postgres user with **only** `SELECT` permissions. This prevents the LLM from accidentally or maliciously modifying or dropping tables if prompted aggressively.

> [!TIP]
> **Schema Filtering:** If your database has hundreds of tables, the schema might exceed the LLM's read context window. You can pass the `includesTables` array when creating the `SqlDatabase` to restrict exactly which tables the agent is allowed to see and query.
>
> ```javascript
> const db = await SqlDatabase.fromDataSourceParams({
>  appDataSource: datasource,
>  includesTables: ["machines", "orders", "revenue"] 
> });
> ```
