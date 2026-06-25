import { NextRequest, NextResponse } from "next/server";
import { getSqlAgent } from "@/lib/agent";
import { HumanMessage, AIMessage, ToolMessage } from "@langchain/core/messages";
import { ConsoleCallbackHandler } from "@langchain/core/tracers/console";

export const maxDuration = 60; // Set max duration for agents (usually takes longer than standard API routes)

export async function POST(req: NextRequest) {
    try {
        const { messages } = await req.json();

        if (!messages || !Array.isArray(messages) || messages.length === 0) {
            return NextResponse.json(
                { error: "Missing or invalid messages." },
                { status: 400 },
            );
        }

        // Initialize agent (Cached schema info inside)
        const agent = await getSqlAgent();

        // Match the modern agent expectations
        console.log("Invoking agent with modern interface...");

        try {
            const result = await agent.invoke(
                {
                    messages: messages.map((m: any) => ({
                        role: m.role,
                        content: m.content,
                    })),
                },
                {
                    recursionLimit: 50,
                    callbacks: [new ConsoleCallbackHandler()],
                }
            );

            console.log("Agent response received:", result);

            // Extract the last message from the result
            const messagesList = result.messages || [];
            const finalMessage = messagesList[messagesList.length - 1];

            return NextResponse.json({
                role: "assistant",
                content: finalMessage?.content || "I couldn't generate a clear response from the database.",
            });
        } catch (invokeError: any) {
            console.error("Invocation error details:", invokeError);
            throw invokeError;
        }
    } catch (error: any) {
        console.error("Agent error:", error);
        return NextResponse.json(
            { error: error.message || "An error occurred while processing your query." },
            { status: 500 },
        );
    }
}
