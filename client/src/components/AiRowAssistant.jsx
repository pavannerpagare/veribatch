import { useState } from "react";
import { apiRequest } from "../services/api";

function AiRowAssistant({ batchId, record, onReviewSuggestion }) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [assistance, setAssistance] = useState(null);

  const handleExplain = async () => {
    try {
      setLoading(true);
      setError("");
      setAssistance(null);

      const response = await apiRequest(
        `/api/imports/${batchId}/rows/${record._id}/ai-assist`,
        { method: "POST" }
      );

      setAssistance(response.data);
    } catch (err) {
      setError(err.message || "Unable to get AI assistance.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="ai-assistant">
      <div className="ai-assistant-heading">
        <div>
          <h4>AI Data Quality Assistant</h4>
          <p>Get a plain-language explanation and possible next steps for this row.</p>
        </div>
        <button
          type="button"
          className="view-button"
          onClick={handleExplain}
          disabled={loading}
        >
          {loading ? "Analyzing..." : assistance ? "Analyze Again" : "Explain with AI"}
        </button>
      </div>

      <p className="ai-privacy-note">
        This sends this row's product fields and validation errors to Groq. Review every suggestion before saving.
      </p>

      {error && <p className="error-message">{error}</p>}

      {assistance && (
        <div className="ai-assistant-result">
          <p><strong>Summary:</strong> {assistance.summary}</p>

          {assistance.issues?.length > 0 && (
            <div>
              <h5>What needs attention</h5>
              {assistance.issues.map((issue, index) => (
                <div className="ai-issue" key={issue.field + index}>
                  <strong>{issue.field}</strong>
                  {issue.explanation && <p>{issue.explanation}</p>}
                  {issue.recommendedAction && (
                    <p><strong>Next step:</strong> {issue.recommendedAction}</p>
                  )}
                </div>
              ))}
            </div>
          )}

          {assistance.suggestions?.length > 0 && (
            <div>
              <h5>Possible corrections</h5>
              {assistance.suggestions.map((suggestion, index) => (
                <div className="ai-suggestion" key={suggestion.field + index}>
                  <div>
                    <strong>{suggestion.field}</strong>
                    <p>{suggestion.reason}</p>
                    <p>
                      <strong>Suggested value:</strong>{" "}
                      {suggestion.suggestedValue === null
                        ? "No safe value can be inferred. Verify the source file."
                        : suggestion.suggestedValue}
                    </p>
                  </div>
                  {suggestion.suggestedValue !== null && (
                    <button
                      type="button"
                      className="refresh-button"
                      onClick={() => onReviewSuggestion(suggestion)}
                    >
                      Review suggestion
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}

          <p className="ai-disclaimer">
            AI suggestions are not validation results. Save a reviewed change and run the normal validation again.
          </p>
          <p className="ai-model">Model: {assistance.model}</p>
        </div>
      )}
    </section>
  );
}

export default AiRowAssistant;
