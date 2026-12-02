// Plain-language help for every card. Short sentences, everyday words, no jargon:
// anyone should understand it without knowing what a "model" or "latency" is.
// The same text lives in awaero-app/src/lib/info.ts. Change both together.
export const INFO = {
  "home-state": {
    title: "Current state",
    text: [
      "This shows what the system thinks you are doing right now.",
      "Active means sitting. Transitional means standing or walking. Resting means lying down. Unoccupied means nobody is in the room.",
      "The highlighted card is the one happening now. The percentage is how much of the time the room was in that state.",
    ],
  },
  "home-appliances": {
    title: "Appliances",
    text: [
      "These are the things the system can switch on or off: light, fan, TV, desk lamp and air conditioner.",
      "In this project small lights stand in for the real appliances. A lit tile means that appliance is on.",
    ],
  },
  "home-recent": {
    title: "Recent activity",
    text: [
      "A list of the last things the system decided, with the newest at the top.",
      "Each line shows the state it saw and the time it happened.",
    ],
  },
  "live-pipeline": {
    title: "Decision pipeline",
    text: [
      "This shows the steps the system takes, one after another.",
      "First it counts the people it can see. Then it works out what they are doing. Then it decides what to switch. Last, it switches the appliances.",
    ],
  },
  "live-vlm": {
    title: "Picture-reading time",
    text: [
      "The system uses a program that looks at the camera picture and says what the person is doing.",
      "This number is how many seconds that program took to answer last time. A smaller number means a faster answer.",
    ],
  },
  "live-phone": {
    title: "Phone flag",
    text: [
      "This says if a phone was seen in the camera picture.",
      "It is only extra information. It never changes what the system does.",
    ],
  },
  "stats-logs": {
    title: "Logs",
    text: [
      "These are the records the system saves while it runs: what it saw, what it decided, and the results of every test.",
      "Download a file to keep a copy or to open it in a spreadsheet. The newest files are at the top.",
    ],
  },
  "live-local": {
    title: "Runs on this computer",
    text: [
      "Everything is worked out on this computer. No pictures or data are sent over the internet.",
      "That means it keeps working with no internet connection.",
    ],
  },
  "controls": {
    title: "Controls",
    text: [
      "This shows which appliances are on right now.",
      "You cannot switch them from here yet. The system decides by itself from what the camera sees.",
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
      "A longer bar means the room spent more time in that state.",
    ],
  },
  "trials-now": {
    title: "System reads now",
    text: [
      "This is what the system thinks is happening this moment.",
      "If it says offline, the system is not running yet, so tests cannot be recorded.",
    ],
  },
  "trials-delay": {
    title: "Capture delay",
    text: [
      "After you tap a test, the system waits this many seconds before it checks. This gives you time to move into position.",
      "Use 20 seconds for Unoccupied, because the room needs time to look empty.",
    ],
  },
  "trials-posture": {
    title: "Record a posture trial",
    text: [
      "Tap what the system should see, then sit, stand, lie down or leave before the countdown ends.",
      "The system checks its own answer at the end of the countdown and counts it as right or wrong.",
      "The ticks show progress. Ten ticks means 10 tests are done, which is the number we aim for.",
    ],
  },
  "trials-gesture": {
    title: "Record a gesture trial",
    text: [
      "Tap the hand sign you will make, then make it before the countdown ends.",
      "The system checks its own answer at the end and counts it as right or wrong.",
      "The ticks show progress. Ten ticks means 10 tests are done.",
    ],
  },
  "trials-recent": {
    title: "Recent",
    text: [
      "The latest test results. The first word is what you asked for. The word after the arrow is what the system saw.",
      "A tick means the system was right. A cross means it was wrong.",
      "Undo last removes the newest result if you made a mistake.",
    ],
  },
  "capture-camera": {
    title: "Capture",
    text: [
      "Use this to build a set of photos for testing the picture-reading programs.",
      "Get into a position, then tap the matching name. The system saves the current camera picture with that name.",
      "Try to save 10 photos for each name. The camera must be running.",
    ],
  },
  "capture-review": {
    title: "Review and fix labels",
    text: [
      "These are the photos you saved. Check that each one matches its name.",
      "If a photo is wrong or blurry, tap the X to delete it.",
    ],
  },
} as const;

export type InfoId = keyof typeof INFO;
