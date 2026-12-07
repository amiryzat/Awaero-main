import { gsap } from "gsap";
import "./live.js";

const chapters = [...document.querySelectorAll(".chapter")];
const nav = [...document.querySelectorAll(".chapters a")];
const previous = document.querySelector("#previous");
const next = document.querySelector("#next");
const indicator = document.querySelector("#chapter-indicator");
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
const clips = [...document.querySelectorAll("video[data-src]")];
let current = -1;
let entrance;

reducedMotion.addEventListener("change", () => {
  if (reducedMotion.matches) entrance?.revert();
});

const scenarioControls = document.querySelector(".scenario-controls");
const pipelineStages = [...document.querySelectorAll(".pipeline li")];
const stageReadouts = pipelineStages.map(stage => stage.querySelector("span"));
const outputLights = [...document.querySelectorAll(".output-lights li")];
const scenarioResult = document.querySelector(".scenario-result");
const scenarios = {
  desk: {
    stages: [
      "Camera sees an occupant at the desk",
      "Passive mode",
      "MediaPipe detects presence. Moondream confirms a seated occupant.",
      "Sitting profile with desk lamp",
      "Mac sends the output states to Arduino over USB",
    ],
    on: [0, 1, 3],
    result: "The main light, fan and desk lamp turn on. The TV and air conditioner stay off.",
  },
  palm: {
    stages: [
      "Camera sees a standing occupant raise a hand",
      "Active gesture mode",
      "MediaPipe Hands recognises an open palm",
      "Toggle the TV from off to on",
      "Arduino switches on the TV indicator and display",
    ],
    on: [0, 1, 2],
    result: "The TV switches on. The main light and fan keep the states they had before the gesture.",
  },
  empty: {
    stages: [
      "The occupant leaves the camera’s view",
      "Passive mode",
      "Presence stays unconfirmed through the absence delay",
      "Apply the unoccupied profile and clear overrides",
      "Arduino switches off all five outputs",
    ],
    on: [],
    result: "All five outputs switch off once the room is confirmed empty.",
  },
};
let scenarioTimeline;

function renderOutputs(scenario) {
  outputLights.forEach((light, index) => {
    const on = scenario.on.includes(index);
    light.toggleAttribute("data-on", on);
    light.querySelector("b").textContent = on ? "On" : "Off";
  });
  scenarioResult.textContent = scenario.result;
}

scenarioControls.hidden = false;
scenarioControls.addEventListener("click", event => {
  const button = event.target.closest("button[data-scenario]");
  if (!button) return;
  const scenario = scenarios[button.dataset.scenario];
  scenarioControls.querySelectorAll("button").forEach(choice => {
    choice.setAttribute("aria-pressed", String(choice === button));
  });
  scenarioTimeline?.kill();
  gsap.set(pipelineStages, { clearProps: "opacity,transform" });
  pipelineStages.forEach(stage => stage.removeAttribute("data-step-active"));

  if (reducedMotion.matches) {
    stageReadouts.forEach((readout, i) => { readout.textContent = scenario.stages[i]; });
    renderOutputs(scenario);
    return;
  }
  scenarioTimeline = gsap.timeline({ onComplete: () => {
    pipelineStages.at(-1).removeAttribute("data-step-active");
    renderOutputs(scenario);
  } });
  pipelineStages.forEach((stage, i) => {
    const at = i * 0.19;
    scenarioTimeline.call(() => {
      pipelineStages[i - 1]?.removeAttribute("data-step-active");
      stage.dataset.stepActive = "";
      stageReadouts[i].textContent = scenario.stages[i];
    }, [], at);
    scenarioTimeline.fromTo(stage, { opacity: 0.55, y: 4 }, {
      opacity: 1, y: 0, duration: 0.26, ease: "power3.out", immediateRender: false, clearProps: "opacity,transform",
    }, at);
  });
});

const gallery = document.querySelector(".hardware-gallery");
const photos = [...gallery.querySelectorAll("figure")];
const photoButtons = photos.map(photo => photo.querySelector("button"));
const canHover = matchMedia("(hover: hover) and (pointer: fine)");
const appliancePreview = gallery.querySelector("[data-hover-preview]");
const previewFrame = appliancePreview.parentElement;
const stackedGallery = matchMedia("(max-width: 620px)");
const expandRatio = 0.52;
const expandedGrowth = expandRatio * (photos.length - 1) / (1 - expandRatio);
let selectedPhoto = 2;

previewFrame.closest("figure").addEventListener("pointerenter", event => {
  if (event.pointerType === "touch" || !canHover.matches || reducedMotion.matches) return;
  if (!appliancePreview.hasAttribute("src")) appliancePreview.src = appliancePreview.dataset.hoverPreview;
  appliancePreview.play().catch(() => {});
});
previewFrame.closest("figure").addEventListener("pointerleave", () => appliancePreview.pause());
appliancePreview.addEventListener("playing", () => { previewFrame.dataset.previewPlaying = ""; });
appliancePreview.addEventListener("pause", () => previewFrame.removeAttribute("data-preview-playing"));

function selectPhoto(index, animate) {
  selectedPhoto = index;
  gsap.killTweensOf(photos);
  const flat = stackedGallery.matches || reducedMotion.matches;
  if (flat) gsap.set(photos, { clearProps: "transform" });
  photos.forEach((photo, i) => {
    const selected = i === index;
    photo.toggleAttribute("data-selected", selected);
    photoButtons[i].setAttribute("aria-pressed", String(selected));
    gsap.to(photo, {
      flexGrow: selected ? expandedGrowth : 1,
      ...(flat ? {} : { rotateY: selected ? 0 : i < index ? 8 : -8 }),
      duration: animate && !reducedMotion.matches ? 0.6 : 0,
      ease: "power3.out",
    });
  });
}

gallery.dataset.accordion = "";
selectPhoto(selectedPhoto, false);
reducedMotion.addEventListener("change", () => {
  selectPhoto(selectedPhoto, false);
  if (reducedMotion.matches) appliancePreview.pause();
});
stackedGallery.addEventListener("change", () => selectPhoto(selectedPhoto, false));

photoButtons.forEach((button, index) => {
  button.hidden = false;
  button.addEventListener("pointerenter", event => {
    if (event.pointerType !== "touch" && canHover.matches && selectedPhoto !== index) selectPhoto(index, true);
  });
  button.addEventListener("click", event => {
    if (selectedPhoto !== index) selectPhoto(index, event.detail > 0);
  });
  button.addEventListener("focus", () => {
    if (button.matches(":focus-visible") && selectedPhoto !== index) selectPhoto(index, false);
  });
  button.addEventListener("keydown", event => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
    if (!step || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
    event.preventDefault();
    const nextPhoto = (index + step + photos.length) % photos.length;
    selectPhoto(nextPhoto, false);
    photoButtons[nextPhoto].focus({ preventScroll: true });
  });
});

clips.forEach(video => {
  const status = video.parentElement.querySelector(".clip-status");
  if (status) {
    video.addEventListener("loadedmetadata", () => {
      status.hidden = true;
      video.hidden = false;
    });
    video.addEventListener("error", () => {
      video.hidden = true;
      status.hidden = false;
    });
  }
});

function showChapter(hash, interaction = "initial") {
  const index = Math.max(0, chapters.findIndex(chapter => `#${chapter.id}` === hash));
  if (index === current) return;
  current = index;
  const chapter = chapters[index];
  entrance?.revert();
  if (!chapter.contains(appliancePreview)) appliancePreview.pause();
  chapters.forEach(item => { item.hidden = item !== chapter; });
  clips.forEach(video => {
    if (!chapter.contains(video)) {
      video.pause();
      return;
    }
    if (!video.hasAttribute("src")) video.src = video.dataset.src;
    if (video.hasAttribute("data-loop-preview") && !reducedMotion.matches) {
      // A missing recording or browser autoplay block leaves the player in its current state.
      video.play().catch(() => {});
    }
  });
  nav.forEach(link => {
    if (link.hash === `#${chapter.id}`) link.setAttribute("aria-current", "location");
    else link.removeAttribute("aria-current");
  });
  previous.hidden = index === 0;
  next.hidden = index === chapters.length - 1;
  if (!previous.hidden) previous.href = `#${chapters[index - 1].id}`;
  if (!next.hidden) next.href = `#${chapters[index + 1].id}`;
  indicator.textContent = `${index + 1} / ${chapters.length} · ${nav[index].textContent}`;
  nav[index].parentElement.scrollLeft = Math.max(0, nav[index].offsetLeft - nav[0].offsetLeft - 18);

  if (interaction !== "initial") {
    window.scrollTo(0, 0);
    chapter.querySelector("h1, h2").focus({ preventScroll: true });
  }
  if (reducedMotion.matches || (interaction === "keyboard" && chapter.id !== "evaluation")) return;
  entrance = gsap.context(() => {
    if (index === 0) {
      gsap.from("[data-enter]", { y: 12, opacity: 0, duration: 0.52, ease: "power3.out", stagger: 0.06 });
      gsap.from("[data-hero-image]", { opacity: 0.85, duration: 0.5, ease: "power3.out" });
    } else if (chapter.id === "evaluation") {
      const reveal = gsap.timeline({ defaults: { ease: "power3.out" } });
      reveal.from("[data-result]", { y: 8, opacity: 0.65, duration: 0.42 }, 0);
      reveal.from(".chart-fill", { scaleX: 0.05, duration: 0.62, stagger: { amount: 0.22, ease: "power2.out" } }, 0.06);
    } else {
      gsap.from(chapter, { opacity: 0.72, y: 5, duration: 0.2, ease: "power3.out" });
    }
  }, chapter);
}

function navigate(hash, interaction) {
  if (hash !== location.hash) history.pushState(null, "", hash);
  showChapter(hash, interaction);
}

document.documentElement.dataset.presenting = "";
document.querySelector(".player").hidden = false;
showChapter(location.hash);

document.addEventListener("click", event => {
  const link = event.target.closest('a[href^="#"]');
  if (!link || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  if (link.hash === "#main") {
    event.preventDefault();
    document.querySelector("#main").focus();
  } else if (chapters.some(chapter => `#${chapter.id}` === link.hash)) {
    event.preventDefault();
    navigate(link.hash, event.detail === 0 ? "keyboard" : "pointer");
  }
});
window.addEventListener("hashchange", () => showChapter(location.hash, "keyboard"));
document.addEventListener("keydown", event => {
  if (event.defaultPrevented || event.repeat || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey ||
      event.target.closest?.("summary, input, textarea, select, video, [contenteditable]")) return;
  const link = event.key === "ArrowRight" ? next : event.key === "ArrowLeft" ? previous : null;
  if (!link || link.hidden) return;
  event.preventDefault();
  navigate(link.hash, "keyboard");
});
