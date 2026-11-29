import { useEffect, useRef } from "react";

export default function DiffViewer({ filename, patch, activeLine }) {
  const scrollRef = useRef(null);
  const activeLineRef = useRef(null);

  const lines = (patch || "").split("\n");

  useEffect(() => {
    if (activeLineRef.current) {
      const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      activeLineRef.current.scrollIntoView({
        behavior: reduceMotion ? "auto" : "smooth",
        block: "center",
      });
    }
  }, [activeLine, patch]);

  let newLineCounter = 0;

  return (
    <div className="diff-viewer">
      <div className="diff-header">
        <svg
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
          <polyline points="14 2 14 8 20 8" />
          <line x1="16" y1="13" x2="8" y2="13" />
          <line x1="16" y1="17" x2="8" y2="17" />
          <polyline points="10 9 9 9 8 9" />
        </svg>
        <span className="diff-filename">{filename || "Patch"}</span>
      </div>
      <div className="diff-content" ref={scrollRef}>
        {lines.map((line, idx) => {
          let lineType = "context";
          let currentLineNumber = null;

          if (line.startsWith("@@")) {
            lineType = "hunk";
            // Extract starting line number of new file hunk: @@ -a,b +c,d @@
            const match = line.match(/\+(\d+)/);
            if (match) {
              newLineCounter = parseInt(match[1], 10) - 1;
            }
          } else if (line.startsWith("+")) {
            lineType = "added";
            newLineCounter += 1;
            currentLineNumber = newLineCounter;
          } else if (line.startsWith("-")) {
            lineType = "deleted";
          } else {
            newLineCounter += 1;
            currentLineNumber = newLineCounter;
          }

          const isHighlighted = activeLine && currentLineNumber === activeLine && lineType === "added";

          return (
            <div
              key={idx}
              ref={isHighlighted ? activeLineRef : null}
              className={`diff-line diff-${lineType} ${isHighlighted ? "is-highlighted" : ""}`}
            >
              <span className="diff-ln">{currentLineNumber || ""}</span>
              <span className="diff-marker">{line[0] === "+" || line[0] === "-" ? line[0] : " "}</span>
              <span className="diff-text">{line.substring(1) || " "}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
