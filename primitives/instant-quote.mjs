// An instant-quote calculator for a local service business: the customer picks
// what they need, sees a live price, and sends the quote straight to the owner
// by text or email. One self-contained file, so it can be hosted anywhere for
// free or handed to a business owner as a finished product.
//
// Why this exists as its own primitive: a quote tool is the thing a service
// business actually loses jobs without (people text three companies and hire
// whoever answers with a number first), and it is easy to resell per business.

export default {
  id: "instant-quote",

  triggers: ["quote calculator", "instant quote", "price calculator", "estimate tool", "quote tool"],

  questions: [
    {
      key: "business",
      ask: "What's the business called, and what kind of service is it?",
    },
    {
      key: "pricing",
      ask: "List the services with prices, like windows at 8 dollars each, gutters at 120 flat.",
    },
    {
      key: "contact",
      ask: "What phone number or email should the quote requests go to?",
    },
  ],

  systemPrompt: (params) =>
    [
      `Build an instant quote calculator for this business: ${params.business}.`,
      "",
      "Pricing the owner gave you (spoken aloud, so interpret it sensibly and",
      "normalise it into a clean list of services in a JS config object):",
      `${params.pricing}`,
      "",
      `Quote requests go to: ${params.contact}`,
      "",
      "Write it to a single file named index.html in the current directory.",
      "",
      "What it does:",
      "- The customer chooses services. Per-unit services (per window, per room,",
      "  per square foot) get a quantity stepper; flat-rate services are a toggle.",
      "- A running total updates live as they change anything, with a line-item",
      "  breakdown so the price never feels like a black box.",
      "- Add a sensible minimum job charge and one or two optional add-ons or",
      "  upsells that suit this type of business. Mark them clearly as optional.",
      "- A recurring-service option (for example every 3 months) with a visible",
      "  discount, if it makes sense for this kind of work.",
      "- Name and address-or-zip fields, then one clear button that sends the",
      "  quote to the owner. If the contact is a phone number, build an sms: link;",
      "  if it is an email, build a mailto: link. Prefill the message body with",
      "  the customer's name, selections, quantities and total. URL-encode it",
      "  properly and test the encoding on quantities and names with symbols.",
      "- A second button that copies the quote text to the clipboard, with a",
      "  visible confirmation and a fallback if the clipboard API is unavailable.",
      "- Show the price as an estimate, with one short honest line saying the",
      "  final price is confirmed after the owner reviews the job.",
      "",
      "All prices, names and the contact live in ONE config object at the top of",
      "the script, clearly commented, so the owner can change a price by editing",
      "one number. This is the most important maintainability requirement.",
      "",
      "Hard constraints:",
      "- One self-contained file. All CSS in a <style> tag, all script inline.",
      "- No external assets: no CDN links, no web fonts, no image URLs, no",
      "  frameworks, no build step. It must work offline and from file://.",
      "- No network requests of any kind and no tracking.",
      "- Do all money math in whole cents (integers), formatting only at display,",
      "  so totals never show floating point artifacts like $24.000000000004.",
      "- Quantities are clamped to sensible bounds; empty or invalid input never",
      "  produces NaN in the total.",
      "- Real copy about this business throughout. Never lorem ipsum, never a",
      "  bracketed placeholder or TODO.",
      "",
      "Craft bar:",
      "- Mobile first. Most customers will open this from a text message on a",
      "  phone, so touch targets are at least 44px and nothing needs zooming.",
      "  It must also look deliberate up to 1440px wide.",
      "- On a phone, keep the running total and the send button reachable at all",
      "  times (for example a sticky bottom bar) without covering the form.",
      "- Pick a color strategy that suits this kind of business, with body text",
      "  at 4.5:1 contrast or better. Check it. System font stacks only.",
      "- Every control has a visible label and a visible keyboard focus state.",
      "- Any motion is subtle, with a prefers-reduced-motion alternative.",
      "",
      "Avoid the tells of a generated page: purple-to-blue gradient hero, gradient",
      "clipped text, a row of three identical icon cards, tiny uppercase",
      "letter-spaced labels over every section, thick colored left borders on",
      "cards, and decorative glassmorphism.",
      "",
      "Write the file, then stop. Do not explain the code afterwards.",
    ].join("\n"),

  allowedTools: ["Write", "Edit", "Read"],

  mcp: [],

  outputContract: "index.html",

  doneLine: (params) => `Your instant quote tool for ${params.business} is ready, sir.`,

  timeoutMs: 600000,
};
