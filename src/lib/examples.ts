/** Beginner example questions. Clicking one fills the question box and asks it. */
export const EXAMPLE_QUESTIONS = [
  "Should I start an ETF savings plan with 100 euros a month?",
  "Should I pay off debt or save first?",
  "Is it smart to buy a single popular stock?",
  "How big should my emergency fund be?",
  "Should I put money into crypto because everyone talks about it?",
] as const;

export const HOW_IT_WORKS = [
  { title: "Ask", text: "Type a money question, or pick an example." },
  {
    title: "The council votes",
    text: "Eight famous investors' ideas each give a vote and a reason.",
  },
  {
    title: "The final call",
    text: "The centre of the table sums up the votes and what it means for you.",
  },
] as const;
