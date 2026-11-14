import { startCompanionGuiServer } from "./gui-server.js";
import { exec } from "node:child_process";

startCompanionGuiServer((port) => {
  const url = `http://127.0.0.1:${port}`;
  console.log(`[Axes Agent Companion] GUI active at ${url}`);
  
  if (process.platform === "win32") {
    // Launch default browser window for the user
    exec(`start ${url}`);
  } else if (process.platform === "darwin") {
    exec(`open ${url}`);
  } else {
    exec(`xdg-open ${url}`);
  }
});
