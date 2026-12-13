// Shared limits for the "speak your question" mic button on the lesson assistant.
// A question is a short spoken sentence, longer than the single letter/word the
// pronunciation trial records, so it gets its own, slightly larger limits.
export const MAX_QUESTION_SECONDS = 20;
export const MAX_QUESTION_BYTES = 2_000_000;
// Longest answer text we will read aloud in one request.
export const MAX_SPEECH_CHARS = 4000;
