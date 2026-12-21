export const apiVersion = 1;
export default function ({ frames, log }) {
  let count = 0;
  for (const { page, frame } of frames()) {
    if (
      page.sealed ||
      frame.locked ||
      frame.masterItem ||
      frame.kind !== "Text" ||
      frame.label !== "Headline"
    )
      continue;
    frame.balance = true;
    frame.optical = true;
    count++;
  }
  log("Balanced headlines", count);
}
