// Plain-language help for the cards on the Statistics page. Short sentences, everyday words, no jargon:
// anyone should understand it without knowing what a "model" or "latency" is.
// The same text lives in awaero-app/src/lib/info.ts. Change both together.
export const INFO = {
  "stats-logs": {
    title: "Logs",
    text: [
      "These are the records the system saves while it runs: what it saw, what it decided, and the results of every test.",
      "Download a file to keep a copy or to open it in a spreadsheet. The newest files are at the top.",
    ],
  },
  "stats-path": {
    title: "Accuracy by response path",
    text: [
      "We tested the system many times. Each time, someone sat, stood, lay down or made a hand sign, and we checked if the system got it right.",
      "Each bar is one situation. A taller bar means the system was right more often. 100 means right every time.",
      "A number like 9/10 means 9 right answers out of 10 tries. The overall figure is all the tests together.",
      "The range next to the overall figure shows where the true score probably is. We only ran a limited number of tests, so it is a range and not one exact number.",
    ],
  },
  "stats-time": {
    title: "Response time",
    text: [
      "This is how long the system takes to react after it sees you do something, until the appliance command is sent.",
      "Passive means the system watches you by itself. It must understand the whole picture first, so it takes longer.",
      "Active means you make a hand sign. It is much quicker because the system only has to spot your hand.",
      "ms means thousandths of a second. SD shows how much the time changes from one try to the next: a small SD means it is steady. n is how many tries were measured.",
    ],
  },
  "stats-models": {
    title: "Model latency",
    text: [
      "The system needs a picture-reading program. We tried two, called Moondream and Qwen, on the same photos.",
      "The big number is how many seconds each one needs to answer. Smaller is faster. Accuracy is how often it was right.",
      "The chart shows the time for each photo, one after another. Moondream is the one we use because it is much faster and about as accurate.",
    ],
  },
  "stats-scenario": {
    title: "Scripted session",
    text: [
      "We act out the same short routine every time: sit, stand, lie down, leave, and come back.",
      "We then compare how long the appliances were on with how long they would be on if they never switched off.",
      "The result is the share of on-time that was saved. It is a simulation. Small lights stand in for real appliances, so this is not a real electricity measurement.",
    ],
  },
  "stats-timeline": {
    title: "Session timeline",
    text: [
      "A coloured bar that shows what the room was doing from the start to the end of the session.",
      "Each colour is one state. A wider block means that state lasted longer.",
    ],
  },
  "stats-latency": {
    title: "Response latency",
    text: [
      "These are the small steps the system takes between seeing the camera picture and switching an appliance, and how long each one takes.",
      "Average is the usual time. SD shows how much the time changes. Slow cases is the time of the slowest 1 in 20 tries. n is how many tries were measured.",
    ],
  },
  "stats-activation": {
    title: "Simulated Appliance Activation Reduction",
    text: [
      "This shows how much appliance on-time the system saved compared with leaving everything on all the time.",
      "The big percentage is the average across all appliances. A longer dark bar means that appliance was on for more of the time.",
      "It is a simulation. Small lights stand in for real appliances, so it is not a real electricity measurement.",
    ],
  },
  "stats-distribution": {
    title: "Profile distribution",
    text: [
      "This shows how the time was shared between the four states while someone was in the room.",
      "A bigger slice means the room spent more time in that state.",
    ],
  },
} as const;

export type InfoId = keyof typeof INFO;
