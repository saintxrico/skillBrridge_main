const GROQ_CHAT_URL = "https://api.groq.com/openai/v1/chat/completions";

export const generateGroqResponse = async (req, res) => {
  try {
    const prompt = typeof req.body?.prompt === "string" ? req.body.prompt.trim() : "";

    if (!prompt) {
      return res.status(400).json({
        success: false,
        message: "Please enter a question or prompt."
      });
    }

    if (prompt.length > 4000) {
      return res.status(400).json({
        success: false,
        message: "Your prompt is too long. Please keep it under 4,000 characters."
      });
    }

    if (!process.env.GROQ_API_KEY) {
      return res.status(503).json({
        success: false,
        message: "The AI assistant is not configured yet. Add GROQ_API_KEY to the backend environment."
      });
    }

    const groqResponse = await fetch(GROQ_CHAT_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.GROQ_API_KEY}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model: process.env.GROQ_MODEL || "openai/gpt-oss-120b",
        temperature: 0.5,
        max_completion_tokens: 1200,
        messages: [
          {
            role: "system",
            content: "You are SkillBridge Career Assistant. Help job seekers with career planning, CVs, interviews, job applications, professional communication, and skills development. Give practical, clear, ethical advice. Do not claim to apply for jobs, verify vacancies, or guarantee employment. If a question is unrelated to careers or professional development, politely guide the user back to SkillBridge topics."
          },
          { role: "user", content: prompt }
        ]
      })
    });

    const data = await groqResponse.json();

    if (!groqResponse.ok) {
      console.error("Groq API error:", data);
      return res.status(502).json({
        success: false,
        message: data.error?.message || "The AI service could not process your request."
      });
    }

    const response = data.choices?.[0]?.message?.content?.trim();

    if (!response) {
      return res.status(502).json({
        success: false,
        message: "The AI service returned an empty response. Please try again."
      });
    }

    return res.status(200).json({ success: true, response });
  } catch (error) {
    console.error("Groq request failed:", error.message);
    return res.status(502).json({
      success: false,
      message: "Unable to reach the AI assistant. Please try again."
    });
  }
};
