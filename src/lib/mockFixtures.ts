import type { Stance } from "./answer";

/**
 * Offline fixtures for the mock engine. They are written interpretations of each
 * member's published principles, not quotations. No buy or sell orders.
 * Each scenario fixes one stance, one reason and one question back per member.
 */
export interface FixtureVote {
  stance: Stance;
  reason: string;
  questionBack: string;
}

export interface Scenario {
  id: "index-fund" | "single-stock" | "hype" | "general";
  /** Lowercase words that select this scenario. "general" is the fallback. */
  keywords: readonly string[];
  votes: Record<string, FixtureVote>;
  decision: { verdict: Stance; consensus: string; keyDissent: string; forYou: string };
}

export const SCENARIOS: readonly Scenario[] = [
  {
    id: "index-fund",
    keywords: ["index", "etf", "msci", "sparplan", "world fund", "all-world"],
    votes: {
      buffett: {
        stance: "For",
        reason:
          "Broad, low-cost index funds are what he has long suggested for people who will not study businesses. Time in the market and low fees do most of the work.",
        questionBack: "Could you keep adding to it through a 30 percent drop?",
      },
      lynch: {
        stance: "For",
        reason:
          "For someone who has no edge in picking companies, a broad fund is a sound default. If you do have an edge from your own job, that is a separate and smaller bucket.",
        questionBack: "Is this your core holding or your whole plan?",
      },
      bogle: {
        stance: "For",
        reason:
          "This is the core idea of his work: own the whole market, keep costs near zero and stay put. Every fee you avoid stays in your pocket.",
        questionBack: "What is the total yearly cost of the fund and the broker?",
      },
      graham: {
        stance: "For",
        reason:
          "A diversified holding fits the defensive investor who wants safety and little effort. He would still ask you to split between stocks and bonds by what you can bear.",
        questionBack: "What share of your money must stay out of stocks?",
      },
      munger: {
        stance: "Neutral",
        reason:
          "It is a reasonable default, and he would rather you avoid foolish mistakes than hunt for clever ones. He would ask whether you understand what you are holding.",
        questionBack: "Can you explain in two sentences what this fund owns?",
      },
      marks: {
        stance: "Neutral",
        reason:
          "Broad funds are fine, but prices and risk move with the cycle. He would ask what is already priced in and how you will act when markets fall.",
        questionBack: "How would you feel if the fund lost half its value?",
      },
      housel: {
        stance: "For",
        reason:
          "Behaviour matters more than cleverness, and a simple plan you can stick to beats a perfect one you abandon. Automatic saving removes many chances to make an emotional choice.",
        questionBack: "Will you still hold it in the worst year?",
      },
      kostolany: {
        stance: "Neutral",
        reason:
          "He would remind you that markets swing between fear and greed, and patience is the main skill. A fund is fine if you can sleep well and wait for years.",
        questionBack: "Could you leave the money alone for ten years?",
      },
    },
    decision: {
      verdict: "For",
      consensus:
        "Most of the council sees a broad, low-cost fund held for many years as a sensible default for someone without a specific edge.",
      keyDissent:
        "Munger, Marks and Kostolany are neutral: they care about whether you understand it and can hold it through a crash, more than about the product.",
      forYou:
        "The open question is your own staying power and costs. Check the yearly fee and decide how much loss you could bear before you begin.",
    },
  },
  {
    id: "single-stock",
    keywords: ["stock", "aktie", "share", "company", "shares", "tesla", "apple", "nvidia"],
    votes: {
      buffett: {
        stance: "Neutral",
        reason:
          "He would look at the business first: its earnings, its moat and the honesty of its managers. Without understanding those, he would suggest staying away.",
        questionBack: "Could you explain how this company makes its money?",
      },
      lynch: {
        stance: "Neutral",
        reason:
          "He likes companies you know from daily life, but he wants the numbers checked against the story. A good business can still be a bad purchase at the wrong price.",
        questionBack: "What do you know about it that the market may not?",
      },
      bogle: {
        stance: "Against",
        reason:
          "Picking single stocks is a hard game, and most people lose to the market after costs. A broad fund gives the return of business without the risk of one name.",
        questionBack: "Why not own it through a broad fund?",
      },
      graham: {
        stance: "Neutral",
        reason:
          "He asks for a margin of safety: a price well below a careful estimate of value. Without that gap, a good company is still a risky purchase.",
        questionBack: "What is your estimate of its value, and what price gives you a cushion?",
      },
      munger: {
        stance: "Neutral",
        reason:
          "He would want to see the company inside your circle of competence and ask what could go wrong. Invert the question and find the ways it fails before you think about the upside.",
        questionBack: "What are the three most likely ways this loses you money?",
      },
      marks: {
        stance: "Neutral",
        reason:
          "He asks where the price stands against value and where sentiment is in the cycle. Good news that everyone already knows is often priced in.",
        questionBack: "What does the current price assume?",
      },
      housel: {
        stance: "Against",
        reason:
          "Single stocks add a lot of risk for a small chance of outsized gain, and they invite regret. If you do it, keep it small enough that a loss does not change your life.",
        questionBack: "How much could you lose without it changing your plans?",
      },
      kostolany: {
        stance: "Neutral",
        reason:
          "He would ask which phase the market and the stock are in, and whether the crowd is euphoric or fearful. He valued conviction and patience over short-term moves.",
        questionBack: "Are you buying because of the story or because others are buying?",
      },
    },
    decision: {
      verdict: "Neutral",
      consensus:
        "No one gives a clear yes: the council wants the business understood and the price checked before anything else.",
      keyDissent:
        "Bogle and Housel are against: single stocks add risk that most people are not paid for, and a fund covers the same idea more safely.",
      forYou:
        "Write down why the company earns money, what price you think is fair, and how much you could lose. If you cannot, the council would wait.",
    },
  },
  {
    id: "hype",
    keywords: [
      "crypto",
      "bitcoin",
      "meme",
      "gamestop",
      "hype",
      "leverage",
      "options",
      "all in",
      "all-in",
      "tip",
    ],
    votes: {
      buffett: {
        stance: "Against",
        reason:
          "He has warned against assets that produce nothing and rely on the next buyer paying more. Leverage and fast money can end an investing career in one bad year.",
        questionBack: "What does this asset produce on its own?",
      },
      lynch: {
        stance: "Against",
        reason:
          "He did not chase hot tips and wanted to know the business behind every ticker. If you cannot say what you own and why, it is a bet rather than an investment.",
        questionBack: "Who told you about it, and what do they gain?",
      },
      bogle: {
        stance: "Against",
        reason:
          "Trading costs, taxes and bad timing eat the returns of people who chase what is hot. Simple, cheap and diversified has a much better record.",
        questionBack: "What is your plan if it falls by 80 percent?",
      },
      graham: {
        stance: "Against",
        reason:
          "He separated investing, which rests on analysis and safety, from speculation, which does not. If you speculate, he asked that you keep it to a small sum you can lose.",
        questionBack: "Is this money you could afford to lose entirely?",
      },
      munger: {
        stance: "Against",
        reason:
          "He was known for blunt warnings about gambling-like products and for avoiding what he did not understand. Staying out of stupidity is a real advantage.",
        questionBack: "Which of your own incentives might be fooling you here?",
      },
      marks: {
        stance: "Against",
        reason:
          "When prices rise because of excitement rather than value, risk is high exactly when it feels low. He would ask what is assumed to go right.",
        questionBack: "Is the crowd driving the price here?",
      },
      housel: {
        stance: "Against",
        reason:
          "Stories of fast riches are memorable because they are rare. The cost of being wrong is large, and survival comes before returns.",
        questionBack: "If this goes wrong, can you still reach your main goals?",
      },
      kostolany: {
        stance: "Neutral",
        reason:
          "He spoke of speculation as a legitimate activity for those who have money to lose and strong nerves. He also described how crowds turn euphoric near the top.",
        questionBack: "Do you have money that you can leave alone for years and lose without harm?",
      },
    },
    decision: {
      verdict: "Against",
      consensus:
        "Seven of the eight advise against chasing hype or leverage: the risk of ruin is high and the return is not an edge you have.",
      keyDissent:
        "Kostolany accepts speculation for people with spare money and strong nerves, but only with money they can afford to lose.",
      forYou:
        "If you still want exposure, the council would limit it to a small share of your wealth and keep your core plan separate and boring.",
    },
  },
  {
    id: "general",
    keywords: [],
    votes: {
      buffett: {
        stance: "Neutral",
        reason:
          "He would first ask what you are trying to achieve and over what time. He prefers simple choices within what you understand.",
        questionBack: "What is the goal and the time horizon for this money?",
      },
      lynch: {
        stance: "Neutral",
        reason:
          "He would want to know what you understand from your own work or life. An edge you can explain is worth more than a hunch.",
        questionBack: "What do you know here that most people do not?",
      },
      bogle: {
        stance: "Neutral",
        reason:
          "He would ask about costs, diversification and whether the plan is simple enough to keep. Most good answers are boring.",
        questionBack: "What does this cost you per year in all fees?",
      },
      graham: {
        stance: "Neutral",
        reason:
          "He asks for a margin of safety and a clear difference between investing and speculating. Without the facts about price and value, he holds back.",
        questionBack: "What is the downside if your assumptions are wrong?",
      },
      munger: {
        stance: "Neutral",
        reason:
          "He would invert the problem and ask how this could fail. He values a few clear ideas and avoiding avoidable errors.",
        questionBack: "What is the most likely way this goes wrong?",
      },
      marks: {
        stance: "Neutral",
        reason:
          "He would ask where we are in the cycle and what the price already assumes. Risk is easiest to miss when things look safe.",
        questionBack: "What would have to be true for this to work?",
      },
      housel: {
        stance: "Neutral",
        reason:
          "He would ask whether the plan fits your life and whether you can stick to it. A decision that lets you sleep well often beats a clever one.",
        questionBack: "Which part of this plan would be hardest to keep in a bad year?",
      },
      kostolany: {
        stance: "Neutral",
        reason:
          "He looked at how sentiment, credit and patience move markets. He valued a long view and a calm temperament.",
        questionBack: "Can you wait years without needing the money?",
      },
    },
    decision: {
      verdict: "Neutral",
      consensus:
        "With so little information the council does not take a side: each member asks about your goal, time horizon and what could go wrong.",
      keyDissent: "No one dissents yet, because no one has enough facts to vote for or against.",
      forYou:
        "Add the product, your time horizon and how much you could lose. A sharper question gets sharper votes.",
    },
  },
];
