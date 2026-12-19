import { useEffect, useRef, useState } from "react";
import {
  Bot,
  ChevronDown,
  MessageCircle,
  Send,
  Sparkles,
  X,
} from "lucide-react";

import { useApp } from "../../app/providers";
import { auth } from "../../firebase/firebase";
import { portfolioFeatures, howItWorks } from "../../constants/siteData";
import { plans } from "../../constants/pricingData";
import { services } from "../../constants/servicesData";
import { apiRequest } from "../../utils/api";
import "../../styles/chatbot.css";

/*
|--------------------------------------------------------------------------
| Welcome message
|--------------------------------------------------------------------------
|
| IMPORTANT:
| This message is displayed to the user but is NOT sent to Gemini as
| conversation history.
|
*/

const WELCOME_MESSAGE = {
  role: "model",
  text: "Hello! How can I help you today?",
};

/*
|--------------------------------------------------------------------------
| Generic local responses
|--------------------------------------------------------------------------
|
| These common questions are answered instantly.
| They do NOT consume Gemini requests.
|
| More specific questions automatically go to Gemini.
|
*/

const LOCAL_RESPONSES = [
  {
    test: /^(hi|hello|hey|hiya|howdy|good morning|good afternoon|good evening)\b/i,

    response:
      "Hello! I’m WestForce AI. I can help with WestForce services, portfolios, plans, and how to get started. What would you like to know?",
  },

  {
    test: /^(who are you|what are you|what is westforce ai|tell me about yourself)\??$/i,

    response:
      "I’m WestForce AI, the website assistant for WestForce. I can answer questions about our services, professional portfolios, pricing, and how the platform works.",
  },

  {
    test:
      /^(what can you do|how can you help|what do you help with|help me|what can i ask you)\??$/i,

    response:
      "I can answer questions about WestForce services, portfolio features, pricing, and how to create and share your portfolio. You can also ask about any service listed on this website.",
  },

  {
    test:
      /^(what is westforce|tell me about westforce|what does westforce do|what is westforce portfolio)\??$/i,

    response:
      "WestForce helps candidates present their professional profile through a shareable portfolio, with services and tools for resumes, skills reports, coaching, employer matching, and career preparation.",
  },

  {
    test:
      /^(thanks|thank you|thanks a lot|thx|thankyou|appreciate it)([.! ]*)$/i,

    response: "You’re welcome! Is there anything else about WestForce I can help with?",
  },

  {
    test: /^(bye|goodbye|see you|see ya|talk to you later)([.! ]*)$/i,

    response: "Goodbye! Feel free to come back if you have questions about WestForce.",
  },
  {
    test: /^(what services (does|do) westforce (offer|provide)|westforce services|what services do you offer)\??$/i,
    response: `WestForce offers:\n\n${services
      .map(({ title, description }) => `• ${title}: ${description}`)
      .join("\n\n")}`,
  },
  {
    test: /^(how does (the )?portfolio work|how do i create (a )?(portfolio|profile)|how does it work|how do i get started)\??$/i,
    response: `Getting started is simple:\n\n${howItWorks
      .map(({ number, title, description }) => `${number}. ${title}: ${description}`)
      .join("\n\n")}`,
  },
  {
    test: /^(what is included|what do i get|what is included in (a |the )?(solo|group|portfolio|plan)|what features are included|what does (the )?(solo|group|group of 5|solo plan|group plan) include)\??$/i,
    response: `Plan features:\n\n${plans
      .map((plan) => `• ${plan.name}: ${plan.features.join("; ")}`)
      .join("\n\n")}`,
  },
  {
    test: /^(what can i include in (my )?(portfolio|profile)|what features does (the )?portfolio have|what can a portfolio include)\??$/i,
    response: `Your portfolio can include:\n\n${portfolioFeatures
      .map(({ title, description }) => `• ${title}: ${description}`)
      .join("\n\n")}`,
  },
  {
    test: /^(how much does (it|westforce|a portfolio) cost|what are the prices|what is the pricing|pricing|how much is (the )?(solo|group of 5) plan)\??$/i,
    response: `WestForce plans:\n\n${plans
      .map((plan) => `• ${plan.name}: $${plan.price} CAD per person`)
      .join("\n")}\n\nThese are listed as one-time fees, not monthly subscriptions. Checkout is temporarily unavailable. Portfolio publishing is free for now; existing paid-feature access is unchanged.`,
  },
  {
    test: /^(is there a monthly fee|is it a subscription|do you have a subscription)\??$/i,
    response: "No. WestForce plans have a one-time fee, with no monthly subscription. Prices are listed in CAD on the Pricing page.",
  },
  {
    test: /^(what is (the )?passcode|why does (my )?portfolio need a passcode|who can see my portfolio)\??$/i,
    response: "Your portfolio link is protected by a passcode. You share the link and passcode with employers you want to view your portfolio.",
  },

  {
    test:
      /^(bye|goodbye|see you|see ya|talk to you later)([.! ]*)$/i,

    response:
      "Goodbye! 👋 Whenever you need help with your career, resume, interviews, or WestForce, I’ll be here.",
  },
];

/*
|--------------------------------------------------------------------------
| Quick suggestions
|--------------------------------------------------------------------------
|
| These appear after every assistant answer.
|
*/

const SUGGESTIONS = [
  "What services does WestForce offer?",
  "How does the portfolio work?",
  "What is included in a plan?",
  "What are the prices?",
];

/*
|--------------------------------------------------------------------------
| Local response helper
|--------------------------------------------------------------------------
*/

function getLocalResponse(message) {
  const normalized = String(message || "").trim();

  if (!normalized) {
    return null;
  }

  const match = LOCAL_RESPONSES.find((item) =>
    item.test.test(normalized)
  );

  return match?.response || null;
}

/*
|--------------------------------------------------------------------------
| Component
|--------------------------------------------------------------------------
*/

export default function WestForceChatbot() {
  const { openPaymentModal } = useApp();
  const [open, setOpen] = useState(true);

  const [input, setInput] = useState("");

  const [messages, setMessages] = useState([
    WELCOME_MESSAGE,
  ]);

  const [loading, setLoading] = useState(false);

  const [error, setError] = useState("");

  const messagesEndRef = useRef(null);

  const inputRef = useRef(null);

  /*
  |--------------------------------------------------------------------------
  | Auto scroll
  |--------------------------------------------------------------------------
  */

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({
      behavior: "smooth",
    });
  }, [messages, loading, open]);

  /*
  |--------------------------------------------------------------------------
  | Focus input when chatbot opens
  |--------------------------------------------------------------------------
  */

  useEffect(() => {
    if (!open) {
      return;
    }

    const timer = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 100);

    return () => {
      window.clearTimeout(timer);
    };
  }, [open]);

  /*
  |--------------------------------------------------------------------------
  | Send message
  |--------------------------------------------------------------------------
  */

  async function sendMessage(messageOverride = null) {
    const message = String(
      messageOverride ?? input
    ).trim();

    if (!message || loading) {
      return;
    }

    /*
    |--------------------------------------------------------------------------
    | Answer website FAQs locally
    |--------------------------------------------------------------------------
    */

    const localResponse = getLocalResponse(message);

    if (localResponse) {
      setInput("");
      setError("");
      setMessages((current) => [
        ...current,
        { role: "user", text: message },
      ]);
      setLoading(true);

      /*
      |--------------------------------------------------------------------------
      | Small delay so local responses still feel like an assistant response.
      |--------------------------------------------------------------------------
      */

      window.setTimeout(() => {
        setMessages((current) => [
          ...current,
          {
            role: "model",
            text: localResponse,
          },
        ]);

        setLoading(false);
      }, 250);

      return;
    }

    if (auth.currentUser) {
      try {
        const entitlement = await apiRequest("/api/payments/me");

        if (!entitlement.isPaid) {
          openPaymentModal(
            "Choose a plan to use the WestForce AI assistant."
          );
          return;
        }
      } catch (entitlementError) {
        setError(
          entitlementError.message ||
            "Unable to verify your access. Please try again."
        );
        return;
      }
    }

    setInput("");
    setError("");
    setMessages((current) => [
      ...current,
      { role: "user", text: message },
    ]);

    /*
    |--------------------------------------------------------------------------
    | Gemini request
    |--------------------------------------------------------------------------
    */

    setLoading(true);

    try {
      /*
      |--------------------------------------------------------------------------
      | Build Gemini conversation history.
      |--------------------------------------------------------------------------
      |
      | The first message is our artificial welcome message.
      | It MUST NOT be sent to Gemini.
      |
      */

      const history = messages
        .filter((item, index) => index > 0)
        .slice(-12)
        .map((item) => ({
          role: item.role,
          text: item.text,
        }));

      /*
      |--------------------------------------------------------------------------
      | Send request
      |--------------------------------------------------------------------------
      */

      const response = await fetch("/api/chat", {
        method: "POST",

        headers: {
          "Content-Type": "application/json",
          ...(auth.currentUser
            ? {
                Authorization: `Bearer ${await auth.currentUser.getIdToken()}`,
              }
            : {}),
        },

        body: JSON.stringify({
          message,
          history,
        }),
      });

      /*
      |--------------------------------------------------------------------------
      | Parse response safely
      |--------------------------------------------------------------------------
      */

      const result = await response
        .json()
        .catch(() => ({}));

      /*
      |--------------------------------------------------------------------------
      | Handle backend errors
      |--------------------------------------------------------------------------
      */

      if (!response.ok) {
        if (response.status === 402) {
          openPaymentModal(
            "Choose a plan to use the WestForce AI assistant."
          );
          return;
        }

        throw new Error(
          result.message ||
            `WestForce AI request failed (${response.status}).`
        );
      }

      /*
      |--------------------------------------------------------------------------
      | Add Gemini response
      |--------------------------------------------------------------------------
      */

      setMessages((current) => [
        ...current,
        {
          role: "model",
          text:
            result.message ||
            "I couldn't generate a response right now.",
        },
      ]);
    } catch (chatError) {
      console.error(
        "WestForce chatbot error:",
        chatError
      );

      setError(
        chatError.message ||
          "The AI assistant is temporarily unavailable. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }

  /*
  |--------------------------------------------------------------------------
  | Form submit
  |--------------------------------------------------------------------------
  */

  function handleSubmit(event) {
    event.preventDefault();

    sendMessage();
  }

  /*
  |--------------------------------------------------------------------------
  | Keyboard handling
  |--------------------------------------------------------------------------
  */

  function handleKeyDown(event) {
    if (
      event.key === "Enter" &&
      !event.shiftKey
    ) {
      event.preventDefault();

      sendMessage();
    }
  }

  /*
  |--------------------------------------------------------------------------
  | Clear conversation
  |--------------------------------------------------------------------------
  */

  function clearChat() {
    setMessages([
      WELCOME_MESSAGE,
    ]);

    setInput("");

    setError("");

    setLoading(false);

    window.setTimeout(() => {
      inputRef.current?.focus();
    }, 100);
  }

  /*
  |--------------------------------------------------------------------------
  | Render
  |--------------------------------------------------------------------------
  */

  return (
    <div className="westforce-chatbot">
      {open && (
        <section
          className="westforce-chatbot-panel"
          aria-label="WestForce AI Assistant"
        >
          {/*
          |--------------------------------------------------------------------------
          | Header
          |--------------------------------------------------------------------------
          */}

          <header className="westforce-chatbot-header">
            <div className="westforce-chatbot-brand">
              <div className="westforce-chatbot-avatar">
                <Bot size={20} />
              </div>

              <div>
                <strong>
                  WestForce AI
                </strong>

                <span>
                  <i />
                  Website Assistant
                </span>
              </div>
            </div>

            <div className="westforce-chatbot-header-actions">
              <button
                type="button"
                onClick={clearChat}
                aria-label="Clear chat"
                title="Clear chat"
              >
                <ChevronDown size={18} />
              </button>

              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close chatbot"
                title="Close chatbot"
              >
                <X size={18} />
              </button>
            </div>
          </header>

          {/*
          |--------------------------------------------------------------------------
          | Chat body
          |--------------------------------------------------------------------------
          */}

          <div className="westforce-chatbot-body">
            {/*
            |--------------------------------------------------------------------------
            | Intro
            |--------------------------------------------------------------------------
            */}

            <div className="westforce-chatbot-intro">
              <Sparkles size={16} />

              <span>
                Ask about WestForce services, portfolios, plans, or how the website works.
              </span>
            </div>

            {/*
            |--------------------------------------------------------------------------
            | Messages
            |--------------------------------------------------------------------------
            */}

            <div className="westforce-chatbot-messages">
              {messages.map(
                (message, index) => (
                  <div
                    key={`${message.role}-${index}`}
                    className={`westforce-chatbot-message ${
                      message.role === "user"
                        ? "user"
                        : "assistant"
                    }`}
                  >
                    {message.role === "model" && (
                      <div className="westforce-chatbot-message-avatar">
                        <Bot size={13} />
                      </div>
                    )}

                    <div className="westforce-chatbot-bubble">
                      {message.text}
                    </div>
                  </div>
                )
              )}

              {/*
              |--------------------------------------------------------------------------
              | Typing indicator
              |--------------------------------------------------------------------------
              */}

              {loading && (
                <div className="westforce-chatbot-message assistant">
                  <div className="westforce-chatbot-message-avatar">
                    <Bot size={13} />
                  </div>

                  <div className="westforce-chatbot-bubble westforce-chatbot-typing">
                    <span />
                    <span />
                    <span />
                  </div>
                </div>
              )}

              <div ref={messagesEndRef} />
            </div>

            {/*
            |--------------------------------------------------------------------------
            | Quick suggestions
            |--------------------------------------------------------------------------
            |
            | IMPORTANT:
            | These are intentionally shown after EVERY assistant response.
            |
            */}

            {!loading &&
              messages.length > 0 &&
              messages[
                messages.length - 1
              ]?.role === "model" && (
                <div className="westforce-chatbot-suggestions">
                  <div className="westforce-chatbot-suggestions-label">
                    FAQs
                  </div>

                  <div className="westforce-chatbot-suggestions-list">
                    {SUGGESTIONS.map(
                      (suggestion) => (
                        <button
                          key={suggestion}
                          type="button"
                          onClick={() =>
                            sendMessage(
                              suggestion
                            )
                          }
                          disabled={loading}
                        >
                          {suggestion}
                        </button>
                      )
                    )}
                  </div>
                </div>
              )}

            {/*
            |--------------------------------------------------------------------------
            | Error
            |--------------------------------------------------------------------------
            */}

            {error && (
              <div
                className="westforce-chatbot-error"
                role="alert"
              >
                {error}
              </div>
            )}
          </div>

          {/*
          |--------------------------------------------------------------------------
          | Input
          |--------------------------------------------------------------------------
          */}

          <form
            className="westforce-chatbot-input-area"
            onSubmit={handleSubmit}
          >
            <textarea
              ref={inputRef}
              value={input}
              onChange={(event) =>
                setInput(
                  event.target.value.slice(
                    0,
                    2000
                  )
                )
              }
              onKeyDown={handleKeyDown}
              placeholder="Ask WestForce AI..."
              rows={1}
              maxLength={2000}
              aria-label="Message WestForce AI"
            />

            <button
              type="submit"
              disabled={
                !input.trim() ||
                loading
              }
              aria-label="Send message"
              title="Send message"
            >
              <Send size={17} />
            </button>
          </form>

          {/*
          |--------------------------------------------------------------------------
          | Disclaimer
          |--------------------------------------------------------------------------
          */}

          <div className="westforce-chatbot-disclaimer">
            Answers are based on WestForce website information. Contact WestForce for details not listed here.
          </div>
        </section>
      )}

      {/*
      |--------------------------------------------------------------------------
      | Floating launcher
      |--------------------------------------------------------------------------
      */}

      <button
        type="button"
        className={`westforce-chatbot-launcher ${
          open ? "open" : ""
        }`}
        onClick={() =>
          setOpen((current) => !current)
        }
        aria-label={
          open
            ? "Close WestForce AI Assistant"
            : "Open WestForce AI Assistant"
        }
        aria-expanded={open}
      >
        {open ? (
          <X size={23} />
        ) : (
          <MessageCircle size={24} />
        )}

        {!open && (
          <span className="westforce-chatbot-launcher-pulse" />
        )}
      </button>
    </div>
  );
}