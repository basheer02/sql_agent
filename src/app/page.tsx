"use client";

import { useState, useRef, useEffect } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

type Message = {
    role: "user" | "assistant";
    content: string;
};

export default function Home() {
    const [messages, setMessages] = useState<Message[]>([]);
    const [input, setInput] = useState("");
    const [isLoading, setIsLoading] = useState(false);
    const messagesEndRef = useRef<HTMLDivElement>(null);
    const inputRef = useRef<HTMLInputElement>(null);

    const scrollToBottom = () => {
        messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    };

    useEffect(() => {
        scrollToBottom();
    }, [messages]);

    useEffect(() => {
        if (!isLoading) {
            inputRef.current?.focus();
        }
    }, [isLoading]);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!input.trim() || isLoading) return;

        const userMessage: Message = { role: "user", content: input };
        setMessages((prev) => [...prev, userMessage]);
        setInput("");
        setIsLoading(true);

        try {
            const response = await fetch("/api/chat", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({
                    messages: [...messages, userMessage],
                }),
            });

            if (!response.ok) {
                throw new Error("Failed to fetch response");
            }

            const data = await response.json();
            //console.log("Agent response:", data);
            setMessages((prev) => [
                ...prev,
                { role: "assistant", content: data.content },
            ]);
        } catch (error) {
            console.error(error);
            setMessages((prev) => [
                ...prev,
                {
                    role: "assistant",
                    content:
                        "Sorry, I encountered an error while processing your request.",
                },
            ]);
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <div className="flex flex-col h-screen bg-gradient-to-br from-gray-900 via-slate-900 to-black text-slate-100 font-sans overflow-hidden">
            <header className="bg-slate-900/60 backdrop-blur-md border-b border-white/5 py-4 px-6 flex-shrink-0 flex items-center gap-4 z-20 shadow-sm shadow-black/20">
                <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center">
                    <svg
                        className="w-5 h-5 text-white"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                        xmlns="http://www.w3.org/2000/svg"
                    >
                        <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={2}
                            d="M4 7v10c0 2.21 3.582 4 8 4s8-1.79 8-4V7M4 7c0 2.21 3.582 4 8 4s8-1.79 8-4M4 7c0-2.21 3.582-4 8-4s8 1.79 8 4m0 5c0 2.21-3.582 4-8 4s-8-1.79-8-4"
                        />
                    </svg>
                </div>
                <h1 className="text-xl font-bold font-sans">
                    SQL Database Agent
                </h1>
            </header>

            <main className="flex-1 overflow-y-auto w-full scroll-smooth">
                <div className="p-4 sm:p-6 pb-8 flex flex-col max-w-5xl mx-auto w-full h-full">
                    {messages.length === 0 ? (
                        <div className="h-full flex flex-col items-center justify-center text-center opacity-90 animate-in fade-in duration-500">
                            <div className="w-20 h-20 bg-gradient-to-tr from-blue-600 to-indigo-500 text-white rounded-2xl flex items-center justify-center mb-6 shadow-lg shadow-blue-500/20">
                                <svg
                                    className="w-8 h-8"
                                    fill="none"
                                    stroke="currentColor"
                                    viewBox="0 0 24 24"
                                    xmlns="http://www.w3.org/2000/svg"
                                >
                                    <path
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                        strokeWidth={2}
                                        d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z"
                                    />
                                </svg>
                            </div>
                            <h2 className="text-2xl font-bold mb-2 text-slate-100">
                                Ask your Database
                            </h2>
                            <p className="max-w-md text-slate-300">
                                I am a LangChain-powered SQL agent. I can translate
                                your plain English questions into Postgres queries
                                and return the answers.
                            </p>
                            <div className="mt-8 flex flex-col gap-2 w-full max-w-sm">
                                <button
                                    onClick={() =>
                                        setInput(
                                            "What tables exist in the database?",
                                        )
                                    }
                                    className="text-sm bg-white/5 border border-white/10 hover:border-blue-500/50 hover:bg-white/10 px-5 py-3 rounded-2xl transition-all duration-200 text-left text-slate-300 hover:text-white"
                                >
                                    What tables exist in the database?
                                </button>
                                <button
                                    onClick={() =>
                                        setInput(
                                            "Can you summarize the most recently added records?",
                                        )
                                    }
                                    className="text-sm bg-white/5 border border-white/10 hover:border-blue-500/50 hover:bg-white/10 px-5 py-3 rounded-2xl transition-all duration-200 text-left text-slate-300 hover:text-white"
                                >
                                    Can you summarize the most recently added
                                    records?
                                </button>
                            </div>
                        </div>
                    ) : (
                        <div className="space-y-6">
                            {messages.map((m, idx) => (
                                <div
                                    key={idx}
                                    className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}
                                >
                                    <div
                                        className={`px-6 py-4 max-w-[90%] sm:max-w-[85%] shadow-sm overflow-x-auto text-sm sm:text-base ${m.role === "user"
                                            ? "bg-blue-900 border border-white/20 text-white rounded-3xl rounded-br-sm backdrop-blur-md"
                                            : "bg-slate-900 border border-white/10 text-slate-200 rounded-3xl rounded-bl-sm font-normal leading-relaxed backdrop-blur-sm"
                                            }`}
                                    >
                                        {m.role === "assistant" ? (
                                            <div className="prose prose-sm prose-invert max-w-none break-words">
                                                <ReactMarkdown remarkPlugins={[remarkGfm]}>
                                                    {m.content || " "}
                                                </ReactMarkdown>
                                            </div>
                                        ) : (
                                            m.content
                                        )}
                                    </div>
                                </div>
                            ))}
                            {isLoading && (
                                <div className="flex justify-start">
                                    <div className="bg-white/5 border border-white/10 px-6 py-4 rounded-3xl rounded-bl-sm shadow-sm flex items-center gap-2 backdrop-blur-sm">
                                        <div className="w-2 h-2 bg-blue-400 rounded-full animate-pulse"></div>
                                        <div className="w-2 h-2 bg-blue-400 rounded-full animate-pulse delay-75"></div>
                                        <div className="w-2 h-2 bg-blue-400 rounded-full animate-pulse delay-150"></div>
                                    </div>
                                </div>
                            )}
                            <div ref={messagesEndRef} />
                        </div>
                    )}
                </div>
            </main>

            <footer className="w-full bg-slate-900/80 backdrop-blur-lg border-t border-white/5 p-4 sm:p-6 flex-shrink-0 z-20">
                <div className="max-w-4xl mx-auto">
                    <form
                        onSubmit={handleSubmit}
                        className="relative shadow-2xl ring-1 ring-white/10 rounded-2xl bg-black/40 overflow-hidden transition-all duration-300 focus-within:ring-2 focus-within:ring-blue-500/50 focus-within:bg-black/60 focus-within:shadow-blue-500/10"
                    >
                        <input
                            ref={inputRef}
                            autoFocus
                            disabled={isLoading}
                            className="w-full px-6 py-4 pr-16 text-slate-100 placeholder-slate-500 focus:outline-none bg-transparent disabled:opacity-50 text-base"
                            value={input}
                            onChange={(e) => setInput(e.target.value)}
                            placeholder="Ask a question about your database..."
                        />
                        <button
                            type="submit"
                            disabled={!input.trim() || isLoading}
                            className="absolute right-2 top-1/2 -translate-y-1/2 p-2.5 bg-blue-600 text-white rounded-xl hover:bg-indigo-600 disabled:bg-white/5 disabled:text-slate-600 transition-all duration-200"
                        >
                            <svg
                                className="w-5 h-5"
                                fill="none"
                                stroke="currentColor"
                                viewBox="0 0 24 24"
                                xmlns="http://www.w3.org/2000/svg"
                            >
                                <path
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    strokeWidth={2}
                                    d="M14 5l7 7m0 0l-7 7m7-7H3"
                                />
                            </svg>
                        </button>
                    </form>
                    <div className="text-center mt-3 text-xs text-slate-500">
                        AI can make mistakes. Note: DML operations
                        (updates/deletes) are restricted.
                    </div>
                </div>
            </footer>
        </div>
    );
}
