// The "Awaero" title on the Overview, drawn with React Bits TechText (the dashboard's copy).
// The h1 stays as the heading and focus target; its font size drives the canvas text.
import { createRoot } from "react-dom/client";
import TechText from "../src/ui/TechText.jsx";

const title = document.querySelector("#overview-title");
const root = createRoot(title);
const draw = () => root.render(
  <TechText
    text="Awaero"
    fontWeight={300}
    fontSize={parseFloat(getComputedStyle(title).fontSize)}
    letterSpacing={-0.03}
    align="left"
    accentColor="#0007cb"
  />,
);
draw();
addEventListener("resize", draw);
