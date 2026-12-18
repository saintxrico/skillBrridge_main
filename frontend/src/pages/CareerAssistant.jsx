import { useState } from "react";
import axios from "axios";
import { useSelector } from "react-redux";
import { FaRobot, FaPaperPlane, FaUser, FaLightbulb } from "react-icons/fa";

const CareerAssistant = () => {
    const backendLink = useSelector((state) => state.prod.link);
    const [prompt, setPrompt] = useState("");
    const [messages, setMessages] = useState([
        {
            role: "assistant",
            content: "Hello! I’m the SkillBridge Career Assistant. Ask me about CV writing, interview preparation, career planning, job applications, or professional skills."
        }
    ]);
    const [loading, setLoading] = useState(false);

    const sendPrompt = async (event) => {
        event.preventDefault();
        const question = prompt.trim();

        if (!question || loading) return;

        setMessages((current) => [...current, { role: "user", content: question }]);
        setPrompt("");
        setLoading(true);

        try {
            const result = await axios.post(
                `${backendLink}/api/v1/ai/groq-prompt`,
                { prompt: question },
                { headers: { "Content-Type": "application/json" } }
            );

            setMessages((current) => [
                ...current,
                { role: "assistant", content: result.data.response }
            ]);
        } catch (error) {
            setMessages((current) => [
                ...current,
                {
                    role: "assistant",
                    content: error.response?.data?.message || "I couldn't reach the AI assistant. Please try again."
                }
            ]);
        } finally {
            setLoading(false);
        }
    };

    const suggestions = [
        "Help me improve my CV for an entry-level data analyst role.",
        "Give me five common interview questions and sample answers.",
        "Create a 30-day plan to improve my employability."
    ];

    return (
        <div className="container py-5" style={{ maxWidth: "960px" }}>
            <div className="text-center mb-4">
                <div
                    className="d-inline-flex align-items-center justify-content-center rounded-circle mb-3"
                    style={{ width: 64, height: 64, backgroundColor: "#e8f1f8", color: "#3368A0" }}
                >
                    <FaRobot size={28} />
                </div>
                <h2 className="fw-bold">SkillBridge Career Assistant</h2>
                <p className="text-muted mb-0">
                    Practical AI support for your career journey, powered by Groq.
                </p>
            </div>

            <div className="card border-0 shadow-sm">
                <div className="card-body p-3 p-md-4">
                    <div
                        className="d-flex flex-column gap-3 mb-4"
                        aria-live="polite"
                        style={{ minHeight: 260, maxHeight: 480, overflowY: "auto" }}
                    >
                        {messages.map((message, index) => (
                            <div
                                key={`${message.role}-${index}`}
                                className={`d-flex gap-2 ${message.role === "user" ? "justify-content-end" : "justify-content-start"}`}
                            >
                                {message.role === "assistant" && (
                                    <span className="rounded-circle d-flex align-items-center justify-content-center flex-shrink-0"
                                        style={{ width: 34, height: 34, backgroundColor: "#e8f1f8", color: "#3368A0" }}>
                                        <FaRobot />
                                    </span>
                                )}
                                <div
                                    className="p-3 rounded-3"
                                    style={{
                                        maxWidth: "85%",
                                        whiteSpace: "pre-wrap",
                                        backgroundColor: message.role === "user" ? "#3368A0" : "#f3f5f7",
                                        color: message.role === "user" ? "#fff" : "#212529"
                                    }}
                                >
                                    {message.content}
                                </div>
                                {message.role === "user" && (
                                    <span className="rounded-circle d-flex align-items-center justify-content-center flex-shrink-0"
                                        style={{ width: 34, height: 34, backgroundColor: "#e8e085", color: "#133458" }}>
                                        <FaUser />
                                    </span>
                                )}
                            </div>
                        ))}
                        {loading && (
                            <div className="text-muted small">
                                <span className="spinner-border spinner-border-sm me-2" role="status" />
                                SkillBridge is preparing a response...
                            </div>
                        )}
                    </div>

                    <form onSubmit={sendPrompt}>
                        <label htmlFor="careerPrompt" className="form-label fw-semibold">
                            What would you like help with?
                        </label>
                        <div className="input-group">
                            <textarea
                                id="careerPrompt"
                                className="form-control"
                                rows="2"
                                maxLength="4000"
                                placeholder="Ask a career-related question..."
                                value={prompt}
                                onChange={(event) => setPrompt(event.target.value)}
                                disabled={loading}
                                required
                            />
                            <button
                                type="submit"
                                className="btn btn-primary px-3"
                                disabled={loading || !prompt.trim()}
                                aria-label="Send prompt"
                            >
                                <FaPaperPlane />
                            </button>
                        </div>
                        <div className="d-flex justify-content-between mt-2">
                            <small className="text-muted">Keep your prompt under 4,000 characters.</small>
                            <small className="text-muted">{prompt.length}/4000</small>
                        </div>
                    </form>
                </div>
            </div>

            <div className="mt-4">
                <h6 className="fw-bold mb-3">
                    <FaLightbulb className="me-2 text-warning" />
                    Try asking
                </h6>
                <div className="d-flex flex-column gap-2">
                    {suggestions.map((suggestion) => (
                        <button
                            type="button"
                            key={suggestion}
                            className="btn btn-outline-secondary text-start"
                            onClick={() => setPrompt(suggestion)}
                            disabled={loading}
                        >
                            {suggestion}
                        </button>
                    ))}
                </div>
            </div>

            <p className="small text-muted mt-4 mb-0">
                AI-generated guidance can contain mistakes. Review important career, legal, or employment decisions independently.
            </p>
        </div>
    );
};

export default CareerAssistant;
