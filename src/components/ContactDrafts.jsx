import { createContext, useRef, useState } from "react";

export const ContactDrafts = createContext(null);

// Keep drafts and in-flight retries across route changes, only for this document.
// Nothing is written to browser storage or to the navigation history.
export function ContactDraftProvider({ children }) {
  const [topic, setTopic] = useState(0);
  const [body, setBody] = useState("");
  const [expanded, setExpanded] = useState(false);
  const [message, setMessage] = useState("");
  const [status, setStatus] = useState("idle");
  const submissionRef = useRef(null);

  return (
    <ContactDrafts.Provider
      value={{
        topic,
        setTopic,
        body,
        setBody,
        expanded,
        setExpanded,
        message,
        setMessage,
        status,
        setStatus,
        submissionRef,
      }}
    >
      {children}
    </ContactDrafts.Provider>
  );
}
