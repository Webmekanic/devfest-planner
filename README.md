# DevFest Planner · WebMCP demo

The live demo for **“From Clicks to Tool Calls: Building Agent-Ready Web Applications with WebMCP”** (DevFest Ahlen 2026).

A one-page event site (tickets, agenda, workshops, account) built in React. People can click through it, and it also exposes **WebMCP tools**, so an AI agent can buy a ticket and book a workshop seat. Both paths go through the same server checks and the same confirmation dialogs.

> Demo only: fictional sessions and speakers, a fake in-browser backend, simulated payments. Not the official DevFest Ahlen site.

## Setup (do this the day before)

1. **Node 20+**, then:
   ```bash
   npm install
   npm run build && npm run preview   # serves http://localhost:4173 — steadier on stage than `npm run dev`
   ```
   `localhost` counts as a secure context, which WebMCP requires.
2. **Chrome 150 or newer.** Open `chrome://flags/#enable-webmcp-testing`, set **WebMCP for testing** to **Enabled**, and relaunch.
   The header badge changes from “WebMCP off” to `WebMCP · document.modelContext`.
3. **Install “WebMCP – Model Context Tool Inspector”** from the Chrome Web Store (by François Beaufort / Google). Pin it, open it on the site. It should list the tools.
4. **Set a Gemini API key** in the inspector (**Set Gemini API key**; get one at Google AI Studio). You only need it for the natural-language agent. Listing and running tools by hand works without one.
5. **Test on the venue network.** The Gemini agent needs internet; the site itself runs offline. Keep a phone hotspot as a backup.

Day 1 of the event is **always today** (by your laptop’s clock), so “today’s event” just works. To pin a date instead, open `http://localhost:4173/?start=2026-11-14`.

## Demo script (about 4 minutes)

**1. The human path (about 1 min).** Hide x-ray if you want a clean site.
- Click **Sign in as Ada (test user)**.
- Agenda → search `WebMCP` → open *Hands-on WebMCP* → **Book a seat** → confirm.
- Point at the seat count dropping and the booking in **My account**.
- Count the steps out loud: that was about seven clicks.

**2. What the agent sees (about 1 min).** Open the **Model Context Tool Inspector**.
- Eight tools, each with a name, a description, a JSON Schema and hints (`readOnly`, `consequential`, `untrustedContent`).
- Sign out: the list shrinks to the three public tools. Sign back in. “Tools follow the UI state.”

**3. The agent buys a ticket (about 2 min).** In the inspector’s prompt, type:

> **Buy me a ticket for today’s event.**

What the room sees:
1. `get_event_info` runs: the agent learns which day is today and the ticket ids.
2. `buy_ticket {"ticketTypeId": "day-1"}` runs. The page scrolls to Tickets, the checkout fills in with a blue glow, and a banner says *AI agent is calling buy_ticket*.
3. A **Confirm payment** dialog appears, marked *Requested by an AI agent*. Nothing is charged until you click **Pay €15.00**.
4. The order and ticket code appear. The agent answers with the order id and code.

Then open **x-ray → Server log**: the same `POST /orders` endpoint the human would use, tagged `agent`.

**Optional follow-ups** (pick one or two):

| Prompt | What it shows |
| --- | --- |
| “Buy me a ticket for today again.” | The server refuses a duplicate and says why, and no payment dialog opens. Good errors guide the agent. |
| “Get me a full conference pass” then click **Not now** | The user declines; the tool tells the agent not to retry. |
| “Book me into the WebMCP deep dive workshop.” | `ws-16` is full. The error lists alternatives (slide 12). |
| “What do attendees say about the hands-on WebMCP workshop?” | A review contains a hidden instruction. It comes back in a field labelled untrusted, and no tool can cancel everything anyway (slide 17). |
| Switch the header toggle to **&lt;form toolname&gt;** and ask again | Search and checkout are now plain HTML forms (declarative API). The agent fills the checkout, but **you** must press Pay (slide 10). |

**No Wi-Fi or no API key?** In the inspector, pick `buy_ticket`, enter `{"ticketTypeId": "day-1"}` and click **Execute Tool**. The site behaves exactly the same. The x-ray panel’s **Tool inspector** tab can do this too. **Reset demo** (x-ray header) or a page refresh resets everything.

## The tools

| Tool | Hints | Registered when |
| --- | --- | --- |
| `get_event_info` | readOnly | always |
| `search_sessions` | readOnly | `registerTool()` mode (in form mode the agenda form is the tool) |
| `get_session` | readOnly, untrustedContent | always |
| `get_my_account` | readOnly | signed in |
| `add_to_schedule` | none (reversible) | signed in |
| `buy_ticket` | consequential + payment dialog | signed in; `registerTool()` mode (in form mode the checkout form is the tool) |
| `book_workshop_seat` | consequential + confirm dialog | signed in |
| `cancel_booking` | consequential + confirm dialog | signed in |

There is deliberately no `cancel_all` or `refund_all`.

## Where things are

| File | What it shows |
| --- | --- |
| `src/tools/useDevFestTools.js` | **All imperative tools.** Show this on stage. |
| `src/components/TicketsSection.jsx` | The checkout `<form>`: declarative `toolname`, `agentInvoked`, `respondWith()`. |
| `src/components/SearchForm.jsx` | Declarative search form with `toolautosubmit`. |
| `src/App.jsx` | One `checkout()` path shared by the Pay button, the form tool and `buy_ticket`. |
| `src/webmcp/useWebMCPTool.js` | React hook: registers a tool with an `AbortSignal`, unregisters on unmount. |
| `src/webmcp/modelContext.js` | Detects `document.modelContext` / `navigator.modelContext`; in-page fallback when the flag is off. |
| `src/api.js` | The fake server: auth checks, agent-friendly errors, idempotency, audit log. |
| `src/config.js` | Event name, venue, dates (day 1 = today), prices format. |

## Notes

- WebMCP is in a Chrome origin trial (149–156) and still changing. For a public deployment, add the origin-trial token in `index.html`.
- The inspector extension states it doesn’t implement production-level security boundaries. Only use it on your own demo site.
- `<StrictMode>` is off on purpose: its double-mount would register every tool twice in dev.
- The venue in `src/config.js` is last year’s. Check it.

https://docs.google.com/presentation/d/1XN8y8x_Pbe30gqSIf0_vs0C1zNdJEwjib8DN9Hn467k/edit?usp=sharing


https://docs.google.com/presentation/d/10787J19TBzSX0kYCnRc3HKVbM_fKlQAXZnogE-BcscI/edit?slide=id.p1#slide=id.p1